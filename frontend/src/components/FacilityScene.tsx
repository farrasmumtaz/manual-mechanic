import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ACESFilmicToneMapping, CanvasTexture, Group, Mesh, MeshStandardMaterial, PCFSoftShadowMap, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Pump } from '../types';
import { alertState } from '../plain';
import { FactoryProps, PipeRack } from './FactoryProps';
import { ConcreteFloor, MachineBay, MachinePlinth, zoneOf } from './FacilityFloor';
import { BayOutline, FloorGlow, StackLight } from './StatusBeacon';
import { MachineLabel } from './MachineLabel';
import { FacilityZones, ZoneLabels, type ZonePage } from './FacilityZones';
import { TechnicianCrew, type CrewLayout } from './TechnicianCrew';
import { ZOOM_MS, easeInOutCubic, environmentOpacity, type ExplosionPhase } from '../scene/explosionStateMachine';
import { DEFAULT_TILT, EXPLODED_BOUNDS, MIN_OVERVIEW_TILT, type SensorGroup } from '../scene/hydraulicConfig';
import { floorCorners, siteBounds, siteCenter, siteCorners, siteHalfExtent, zoneLayout, type SiteBounds, type ZoneId } from '../scene/facilityZones';
import type { Tab } from '../navigation';
import type { IsolatedBounds, ProjectedCalloutResult, SelectedSceneItem } from '../scene/DetailedHydraulicUnit';
import type { PartTelemetryState, SensorTelemetryState } from '../scene/useHydraulicMlData';
import { useMachineHover } from './useMachineHover';

const loadDetailedUnit = () => import('../scene/DetailedHydraulicUnit');
const DetailedHydraulicUnit = lazy(loadDetailedUnit);
const DETAILED_MODEL_URL = `${import.meta.env.BASE_URL}models/hydraulic-unit-detailed.glb`;

/** Fetch the detailed model and its code while the overview is idle, so the first click has no loading jump. */
function usePreloadDetailedUnit() {
  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    const run = () => {
      void loadDetailedUnit();
      useLoader.preload(GLTFLoader, DETAILED_MODEL_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
    };
    const hasIdle = 'requestIdleCallback' in window;
    const handle = hasIdle ? window.requestIdleCallback(run) : window.setTimeout(run, 1500);
    return () => { if (hasIdle) window.cancelIdleCallback(handle); else window.clearTimeout(handle); };
  }, []);
}

/** Multiply every material under `root` by `opacity`, remembering each material's own opacity and flags. */
function applyFade(root: Object3D, opacity: number) {
  root.visible = opacity > 0.001;
  const fading = opacity < 0.999;
  root.traverse((object) => {
    const material = (object as Mesh).material as Material | Material[] | undefined;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) {
      const ud = m.userData;
      if (ud.fadeBase === undefined) {
        if (!fading) continue;
        ud.fadeBase = m.opacity;
        ud.fadeTransparent = m.transparent;
        ud.fadeDepthWrite = m.depthWrite;
      }
      const transparent = ud.fadeTransparent || fading;
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.needsUpdate = true;
      }
      m.opacity = ud.fadeBase * opacity;
      m.depthWrite = fading ? false : ud.fadeDepthWrite;
    }
  });
}

/** Fades its children with the explode phases instead of popping them in and out. */
function FadeGroup({ phase, phaseStartMs, instant, children }: { phase: ExplosionPhase; phaseStartMs: number; instant: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  // Starts unset: models kept by the loader can come back still transparent from the last fade-out.
  const last = useRef(NaN);
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [phase, phaseStartMs, invalidate]);
  useFrame(() => {
    const group = ref.current;
    if (!group) return;
    const opacity = instant ? (phase === 'overview' ? 1 : 0) : environmentOpacity(phase, performance.now() - phaseStartMs);
    if (opacity === last.current && (opacity === 0 || opacity === 1)) return;
    last.current = opacity;
    applyFade(group, opacity);
    if (opacity > 0 && opacity < 1) invalidate();
  });
  return <group ref={ref}>{children}</group>;
}


/** Far enough back that no room is ever cut off by the camera; the view is orthographic, so size does not change. */
const CAMERA_DISTANCE = 40;
/** Below this canvas width the overview frames the machines only; the rooms run off the edges so machines stay big enough to tap. */
const PHONE_WIDTH = 700;
const BASE_HEADING = Math.atan2(10, 12);

/** CameraController: smooth 800 ms easeInOutCubic zoom transition without per-frame React state updates. */
function Camera({
  focus,
  zoom,
  rotation,
  tilt,
  corners,
  center,
  lookY,
  isExploding,
  isolated,
  reducedMotion,
  skipAnimation,
}: {
  focus: [number, number];
  zoom: number;
  rotation: number;
  /** Camera height in degrees: 90 looks straight down, below 0 looks up from underneath. */
  tilt: number;
  /** Corners of the whole site and the ground point the overview is centred on. */
  corners: [number, number, number][];
  center: [number, number];
  /** Height the camera looks at when no machine is open. */
  lookY: number;
  isExploding: boolean;
  isolated: IsolatedBounds | null;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const { camera, invalidate, size } = useThree();
  const angle = rotation * Math.PI / 2;
  const elevation = tilt * Math.PI / 180;
  // Zoom out when a high view needs the room, but never in for a low one: labels scale with the zoom.
  const rise = Math.max(Math.sin(DEFAULT_TILT * Math.PI / 180), Math.abs(Math.sin(elevation)));
  const run = Math.cos(elevation);
  const horizontal = CAMERA_DISTANCE * run;
  const heading = BASE_HEADING + angle;
  const xOffset = horizontal * Math.sin(heading);
  const zOffset = horizontal * Math.cos(heading);
  const projectedWidth = (w: number, d: number) => w * Math.abs(Math.cos(heading)) + d * Math.abs(Math.sin(heading));
  const projectedHeight = (w: number, d: number, h: number) => (w * Math.abs(Math.sin(heading)) + d * Math.abs(Math.cos(heading))) * rise + h * run;

  const [halfW, halfH] = siteHalfExtent(corners, center, heading, rise, run);
  const overviewZoom = Math.min(Math.max(1, size.width - (size.width < PHONE_WIDTH ? 50 : 100)) / (2 * halfW), Math.max(1, size.height - 40) / (2 * halfH)) * zoom;

  const expProjectedWidth = projectedWidth(EXPLODED_BOUNDS.width, EXPLODED_BOUNDS.depth);
  const expProjectedHeight = projectedHeight(EXPLODED_BOUNDS.width, EXPLODED_BOUNDS.depth, EXPLODED_BOUNDS.height);
  const labelSideReserve = size.width < 900 ? 150 : 350;
  const availW = Math.max(240, size.width - labelSideReserve);
  const availH = Math.max(240, size.height - 56);
  const explodedZoom = Math.min((availW * 0.94) / expProjectedWidth, (availH * 0.88) / expProjectedHeight) * (zoom / 2);

  // One part on its own: fit it to three quarters of the view, but never magnify a tiny sensor past recognition.
  const isolatedZoom = isolated
    ? Math.min((availW * 0.75) / Math.max(0.7, projectedWidth(isolated.size[0], isolated.size[2])), (availH * 0.75) / Math.max(0.7, projectedHeight(isolated.size[0], isolated.size[2], isolated.size[1]))) * (zoom / 2)
    : 0;

  const targetZoom = isolated ? isolatedZoom : isExploding ? explodedZoom : overviewZoom;
  const targetY = isolated ? isolated.center[1] : isExploding ? EXPLODED_BOUNDS.centerY : lookY;
  const camY = targetY + CAMERA_DISTANCE * Math.sin(elevation);

  const anim = useRef<{
    startMs: number;
    fromFocus: [number, number];
    fromLookY: number;
    fromPos: [number, number, number];
    fromZoom: number;
    active: boolean;
  }>({
    startMs: 0,
    fromFocus: [focus[0], focus[1]],
    fromLookY: targetY,
    fromPos: [focus[0] + xOffset, camY, focus[1] + zOffset],
    fromZoom: targetZoom,
    active: false,
  });
  const ready = useRef(false);
  const last = useRef({ rotation, tilt, zoom, isExploding, targetY, focus: [focus[0], focus[1]] as [number, number] });
  const curFocus = useRef<[number, number]>([focus[0], focus[1]]);
  const curLookY = useRef<number>(targetY);

  useLayoutEffect(() => {
    const prev = last.current;
    // Mouse drag and wheel change rotation/zoom a little at a time: follow them directly instead of easing.
    const direct = prev.isExploding === isExploding && prev.targetY === targetY && prev.focus[0] === focus[0] && prev.focus[1] === focus[1]
      && Math.abs(rotation - prev.rotation) < 0.5 && Math.abs(tilt - prev.tilt) < 10 && Math.abs(zoom - prev.zoom) < 0.2;
    last.current = { rotation, tilt, zoom, isExploding, targetY, focus: [focus[0], focus[1]] };
    if (direct && anim.current.active) { invalidate(); return; }
    if (reducedMotion || skipAnimation || !ready.current || direct) {
      curFocus.current = [focus[0], focus[1]];
      curLookY.current = targetY;
      camera.position.set(focus[0] + xOffset, camY, focus[1] + zOffset);
      camera.lookAt(focus[0], targetY, focus[1]);
      camera.zoom = targetZoom;
      camera.updateProjectionMatrix();
      anim.current.active = false;
      ready.current = true;
    } else {
      anim.current = {
        startMs: performance.now(),
        fromFocus: [curFocus.current[0], curFocus.current[1]],
        fromLookY: curLookY.current,
        fromPos: [camera.position.x, camera.position.y, camera.position.z],
        fromZoom: camera.zoom,
        active: true,
      };
    }
    invalidate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, focus[0], focus[1], xOffset, zOffset, camY, targetY, targetZoom, invalidate, reducedMotion, skipAnimation]);

  useFrame(() => {
    if (reducedMotion || skipAnimation || !anim.current.active) return;
    const t = Math.min(1, (performance.now() - anim.current.startMs) / ZOOM_MS);
    const e = easeInOutCubic(t);
    const fx = anim.current.fromFocus[0] + (focus[0] - anim.current.fromFocus[0]) * e;
    const fy = anim.current.fromLookY + (targetY - anim.current.fromLookY) * e;
    const fz = anim.current.fromFocus[1] + (focus[1] - anim.current.fromFocus[1]) * e;
    curFocus.current = [fx, fz];
    curLookY.current = fy;
    camera.position.x = anim.current.fromPos[0] + (focus[0] + xOffset - anim.current.fromPos[0]) * e;
    camera.position.y = anim.current.fromPos[1] + (camY - anim.current.fromPos[1]) * e;
    camera.position.z = anim.current.fromPos[2] + (focus[1] + zOffset - anim.current.fromPos[2]) * e;
    camera.zoom = anim.current.fromZoom + (targetZoom - anim.current.fromZoom) * e;
    camera.updateProjectionMatrix();
    camera.lookAt(fx, fy, fz);
    if (t < 1) invalidate();
    else anim.current.active = false;
  });

  return null;
}

/** Quarter turns per pixel of horizontal drag: a 200 px drag turns the view 90 degrees. */
const ROTATE_PER_PX = 1 / 200;
/** Degrees of camera height per pixel of vertical drag: dragging down looks from higher up. */
const TILT_PER_PX = 0.3;
/** Zoom change per wheel notch (100 px of deltaY). */
const ZOOM_PER_NOTCH = 0.15;

/**
 * Mouse and touch controls on the canvas. Left-drag (or a one-finger drag when not zoomed in) turns the view
 * sideways and up or down, the wheel
 * zooms (up = in), and right-drag or shift-drag (or a one-finger drag when zoomed in) pans. A drag never counts as a click.
 */
function MapControls({ panEnabled, focus, bounds, setPan, onRotate, onTilt, onZoom }: {
  panEnabled: boolean; focus: [number, number]; bounds: SiteBounds;
  setPan: Dispatch<SetStateAction<[number, number]>>;
  onRotate?: (quarterTurns: number) => void;
  onTilt?: (degrees: number) => void;
  onZoom?: (delta: number) => void;
}) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.style.touchAction = panEnabled ? 'none' : 'pan-y';
    let drag: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean; mode: 'rotate' | 'pan' } | null = null;
    let suppressClick = false;
    const down = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      const touchPan = event.pointerType === 'touch' && panEnabled;
      const mode = event.button === 2 || event.shiftKey || touchPan ? 'pan' : event.button === 0 ? 'rotate' : null;
      if (!mode || (mode === 'pan' && !panEnabled) || (mode === 'rotate' && !onRotate)) return;
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false, mode };
    };
    const move = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
      if (!drag.moved) { drag.moved = true; canvas.setPointerCapture(event.pointerId); canvas.style.cursor = drag.mode === 'rotate' ? 'grabbing' : 'move'; }
      event.preventDefault();
      const rawDx = event.clientX - drag.x;
      const rawDy = event.clientY - drag.y;
      drag.x = event.clientX; drag.y = event.clientY;
      if (drag.mode === 'rotate') { onRotate?.(-rawDx * ROTATE_PER_PX); onTilt?.(rawDy * TILT_PER_PX); return; }
      const dx = rawDx / camera.zoom;
      const forward = camera.getWorldDirection(new Vector3());
      const dy = (forward.y > 0 ? -rawDy : rawDy) / camera.zoom;
      const vx = -forward.x, vz = -forward.z, length = Math.hypot(vx, vz) || 1;
      const rightX = vz / length, rightZ = -vx / length;
      setPan(([x, z]) => [Math.max(bounds.minX - focus[0], Math.min(bounds.maxX - focus[0], x - dx * rightX + dy * vx / length)), Math.max(bounds.minZ - focus[1], Math.min(bounds.maxZ - focus[1], z - dx * rightZ + dy * vz / length))]);
    };
    const up = (event: PointerEvent) => { if (drag?.id === event.pointerId) { suppressClick = drag.moved; drag = null; canvas.style.cursor = ''; } };
    const click = (event: MouseEvent) => { if (suppressClick) { event.stopImmediatePropagation(); event.preventDefault(); suppressClick = false; } };
    const menu = (event: MouseEvent) => { if (panEnabled) event.preventDefault(); };
    const wheel = (event: WheelEvent) => {
      if (!onZoom || event.ctrlKey) return;
      event.preventDefault();
      const notches = event.deltaMode === 1 ? event.deltaY / 3 : event.deltaY / 100;
      onZoom(-Math.max(-3, Math.min(3, notches)) * ZOOM_PER_NOTCH);
    };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', click, true); canvas.addEventListener('contextmenu', menu); canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.style.touchAction = ''; canvas.style.cursor = '';
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('click', click, true); canvas.removeEventListener('contextmenu', menu); canvas.removeEventListener('wheel', wheel);
    };
  }, [camera, gl, panEnabled, focus[0], focus[1], bounds, setPan, onRotate, onTilt, onZoom]);
  return null;
}

const HOVER_LIFT = 0.06;

/** Lifts a hovered machine slightly so it reads as picked up; snaps when motion is reduced. */
function HoverLift({ lifted, instant, children }: { lifted: boolean; instant: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [lifted, invalidate]);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    const target = lifted ? HOVER_LIFT : 0;
    const next = instant ? target : group.position.y + (target - group.position.y) * Math.min(1, delta * 14);
    group.position.y = Math.abs(next - target) < 0.0005 ? target : next;
    if (group.position.y !== target) invalidate();
  });
  return <group ref={ref}>{children}</group>;
}

function HydraulicUnit({ dimmed, highlight = false }: { dimmed: boolean; highlight?: boolean }) {
  const model = useLoader(GLTFLoader, `${import.meta.env.BASE_URL}models/hydraulic-unit-lite.glb`, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const { gl, invalidate } = useThree();
  const scene = useMemo(() => {
    const clone = model.scene.clone(true);
    clone.traverse((object) => {
      if (object instanceof Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        object.material = Array.isArray(object.material) ? object.material.map((m) => m.clone()) : object.material.clone();
      }
    });
    return clone;
  }, [model.scene]);

  useEffect(() => {
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      for (const m of mats) {
        if (m instanceof MeshStandardMaterial) {
          m.transparent = dimmed;
          m.opacity = dimmed ? 0.28 : 1;
          if (m.userData.baseEmissive === undefined) m.userData.baseEmissive = m.emissive.getHex();
          m.emissive.setHex(highlight ? 0x1d3a66 : m.userData.baseEmissive);
          m.needsUpdate = true;
        }
      }
    });
    invalidate();
  }, [scene, dimmed, highlight, invalidate]);

  useLayoutEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, scene]);
  return <primitive object={scene} position={[0, 0.17, 0]} />;
}

/** Tells the scene, which sits outside the canvas, whether the canvas is phone-sized. */
function WatchWidth({ onPhone }: { onPhone: (phone: boolean) => void }) {
  const phone = useThree((state) => state.size.width < PHONE_WIDTH);
  useLayoutEffect(() => { onPhone(phone); }, [onPhone, phone]);
  return null;
}

function RefreshShadows({ layout }: { layout: string }) {
  const { gl, invalidate } = useThree();
  useLayoutEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, layout]);
  return null;
}

function Apron({ size, dark }: { size: number; dark: boolean }) {
  const alphaMap = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
      gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.55, '#888888'); gradient.addColorStop(1, '#000000');
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256);
    }
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => alphaMap.dispose(), [alphaMap]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]} receiveShadow><planeGeometry args={[size, size]} /><meshStandardMaterial color={dark ? '#171b20' : '#acaeaa'} transparent opacity={0.55} alphaMap={alphaMap} depthWrite={false} roughness={1} /></mesh>;
}

function Machine({
  pump,
  position,
  active,
  dimmed,
  isExploding,
  labelled,
  index,
  direction,
  onSelect,
  pulse,
  dark,
  explosionPhase,
  phaseStartMs,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  onSelectItem,
  onIsolate,
  onProjectCallouts,
  reducedMotion,
  skipAnimation,
}: {
  pump: Pump;
  position: [number, number];
  active: boolean;
  dimmed: boolean;
  isExploding: boolean;
  /** Off while the camera is on a room, where enlarged machine labels would cover the panels. */
  labelled: boolean;
  index: number;
  direction: [number, number];
  onSelect: (id: string) => void;
  pulse: boolean;
  dark: boolean;
  explosionPhase: ExplosionPhase;
  phaseStartMs: number;
  partsState: Record<string, PartTelemetryState>;
  sensorsState: Record<string, SensorTelemetryState>;
  activeSensorGroup: SensorGroup | 'all';
  selectedItem: SelectedSceneItem;
  onSelectItem: (item: SelectedSceneItem) => void;
  onIsolate: (bounds: IsolatedBounds | null) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const { hovered: machineHovered, handlers: hoverHandlers } = useMachineHover();
  // The label covers the canvas. Without this, its card would open under the pointer, end the hover, close, and start again.
  const [labelHovered, setLabelHovered] = useState(false);
  const hovered = machineHovered || labelHovered;
  const { size } = useThree();
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const fadingOut = explosionPhase === 'zooming' || explosionPhase === 'closing';
  if (isExploding && !active && !fadingOut) return null;
  const showSurroundings = !isExploding || fadingOut;
  const instantFade = reducedMotion || skipAnimation;

  const zone = zoneOf(pump.location);
  const useDetailed = active && explosionPhase !== 'overview';

  return (
    <group
      position={[position[0], 0, position[1]]}
      onPointerDown={(event) => {
        pointerDownPos.current = { x: event.clientX, y: event.clientY };
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (pointerDownPos.current && Math.hypot(event.clientX - pointerDownPos.current.x, event.clientY - pointerDownPos.current.y) >= 6) {
          return;
        }
        if (!useDetailed) onSelect(pump.id);
      }}
      {...hoverHandlers}
    >
      {showSurroundings && (
        <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}>
          <MachineBay zone={zone} dark={dark} dimmed={dimmed} />
        </FadeGroup>
      )}
      <group rotation={[0, index % 2 ? Math.PI / 2 : 0, 0]}>
        {showSurroundings && <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}><MachinePlinth dark={dark} dimmed={dimmed} /><StackLight state={alertState(pump)} pulse={pulse} /></FadeGroup>}
        {useDetailed ? (
          <Suspense fallback={<HydraulicUnit dimmed={false} />}>
            <DetailedHydraulicUnit
              phase={explosionPhase}
              phaseStartMs={phaseStartMs}
              partsState={partsState}
              sensorsState={sensorsState}
              activeSensorGroup={activeSensorGroup}
              selectedItem={selectedItem}
              onSelectItem={onSelectItem}
              onIsolate={onIsolate}
              onProjectCallouts={onProjectCallouts}
              dark={dark}
              reducedMotion={reducedMotion}
              skipAnimation={skipAnimation}
            />
          </Suspense>
        ) : (
          <HoverLift lifted={hovered && !isExploding} instant={instantFade}>
            {active ? <HydraulicUnit dimmed={dimmed} highlight={hovered && !isExploding} /> : (
              <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}><HydraulicUnit dimmed={false} highlight={hovered && !isExploding} /></FadeGroup>
            )}
          </HoverLift>
        )}
      </group>
      {showSurroundings && (
        <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}>
          <FloorGlow state={alertState(pump)} pulse={pulse} dark={dark} />
          <BayOutline selected={active} hovered={hovered} dark={dark} />
        </FadeGroup>
      )}
      {!isExploding && labelled && (
        <>
          <MachineLabel position={[direction[0] * 0.95, 0.2, direction[1] * 1.85]} compact={size.width <= 700} pump={pump} hovered={hovered} active={active} dimmed={dimmed} onSelect={onSelect} onHover={setLabelHovered} />
        </>
      )}
    </group>
  );
}

export default function FacilityScene({
  pumps,
  selected,
  focusSelected,
  onSelect,
  onRequestClose,
  zoom,
  rotation,
  tilt = DEFAULT_TILT,
  pan,
  setPan,
  onRotate,
  onTilt,
  onZoom,
  reducedMotion,
  dark = false,
  explosionPhase = 'overview',
  phaseStartMs = 0,
  partsState = {},
  sensorsState = {},
  activeSensorGroup = 'pressure',
  selectedItem = null,
  onSelectItem,
  onProjectCallouts,
  skipAnimation = false,
  zone = null,
  onSelectZone,
  zonePages = [],
  onOpenPage,
}: {
  pumps: Pump[];
  selected: string | null;
  focusSelected: boolean;
  onSelect: (id: string) => void;
  onRequestClose?: () => void;
  zoom: number;
  rotation: number;
  tilt?: number;
  pan: [number, number];
  setPan: Dispatch<SetStateAction<[number, number]>>;
  /** Turn the view by this many quarter turns (mouse drag). */
  onRotate?: (quarterTurns: number) => void;
  /** Raise (positive) or lower the camera by this many degrees (mouse drag). */
  onTilt?: (degrees: number) => void;
  /** Change the zoom by this amount (mouse wheel; positive zooms in). */
  onZoom?: (delta: number) => void;
  reducedMotion: boolean;
  dark?: boolean;
  explosionPhase?: ExplosionPhase;
  phaseStartMs?: number;
  partsState?: Record<string, PartTelemetryState>;
  sensorsState?: Record<string, SensorTelemetryState>;
  activeSensorGroup?: SensorGroup | 'all';
  selectedItem?: SelectedSceneItem;
  onSelectItem?: (item: SelectedSceneItem) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  skipAnimation?: boolean;
  /** Room the camera is looking at. */
  zone?: ZoneId | null;
  onSelectZone?: (id: ZoneId) => void;
  /** Pages this user may open from a room label. */
  zonePages?: ZonePage[];
  onOpenPage?: (page: Tab) => void;
}) {
  const columns = Math.max(2, Math.ceil(Math.sqrt(pumps.length)));
  const rows = Math.ceil(pumps.length / columns);
  const position = (index: number): [number, number] => {
    const location = (pumps[index].location ?? '').toLowerCase();
    const offset = location.includes('produksi') ? -0.08 : location.includes('gudang') ? 0.08 : 0;
    return [(index % columns - (columns - 1) / 2) * 3.6 + offset, (Math.floor(index / columns) - (rows - 1) / 2) * 4.3];
  };
  const selectedIndex = pumps.findIndex((pump) => pump.id === selected);
  const [isolated, setIsolated] = useState<IsolatedBounds | null>(null);
  const slabW = columns * 3.6 + 3.2;
  const slabD = rows * 4.3 + 3.2;
  const [phone, setPhone] = useState(false);
  const site = useMemo(() => {
    const corners = phone ? floorCorners(slabW, slabD) : siteCorners(slabW, slabD);
    const elevation = DEFAULT_TILT * Math.PI / 180;
    const bounds = siteBounds(slabW, slabD);
    return {
      corners, bounds,
      center: phone ? [0, 0] as [number, number] : siteCenter(corners, BASE_HEADING, Math.sin(elevation), Math.cos(elevation)),
      reach: Math.hypot(Math.max(-bounds.minX, bounds.maxX), Math.max(-bounds.minZ, bounds.maxZ)),
      zones: zoneLayout(slabW, slabD),
    };
  }, [slabW, slabD, phone]);
  const baseFocus: [number, number] = isolated ? [isolated.center[0], isolated.center[2]]
    : zone && explosionPhase === 'overview' ? [site.zones[zone].x, site.zones[zone].z]
      : selectedIndex < 0 || !focusSelected ? site.center : position(selectedIndex);
  const focus: [number, number] = [baseFocus[0] + pan[0], baseFocus[1] + pan[1]];
  const angle = rotation * Math.PI / 2;
  const direction: [number, number] = [Math.sign(10 * Math.cos(angle) + 12 * Math.sin(angle)), Math.sign(12 * Math.cos(angle) - 10 * Math.sin(angle))];
  const alertKey = JSON.stringify(pumps.map((pump) => [pump.id, alertState(pump)]));
  const hasAlert = pumps.some((pump) => ['kritis', 'waspada'].includes(alertState(pump)));
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const update = () => { window.clearTimeout(timer); const active = hasAlert && !reducedMotion && !document.hidden; setAnimated(active); if (active) timer = window.setTimeout(() => setAnimated(false), 8000); };
    update(); document.addEventListener('visibilitychange', update);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', update); };
  }, [alertKey, hasAlert, reducedMotion]);
  const layout = JSON.stringify(pumps.map((pump) => [pump.id, pump.location]));
  const padRects = pumps.map((_, index) => { const [x, z] = position(index); return { x: x + 0.2, z: z + 0.45, w: 3.3, d: 3.5 }; });
  // Fixed against the wall that is at the back in the starting view, so it never jumps while the map turns.
  const benchSide = 1;
  const benchX = -benchSide * (slabW / 2 - 0.55);
  const keepOut = [...padRects, { x: benchX, z: 0, w: 1.2, d: 2.6 }, { x: 0, z: 0, w: 0.8, d: slabD }, { x: 0, z: -slabD / 2 + 0.35, w: slabW, d: 0.7 }];
  const wallColor = dark ? '#343b41' : '#c4c8c2';
  const skirtColor = dark ? '#1f2428' : '#5d6863';
  const capColor = dark ? '#4a535a' : '#e2e4df';
  const railColor = dark ? '#58646b' : '#889596';
  const isExploding = explosionPhase !== 'overview';
  const showEnvironment = !isExploding || explosionPhase === 'zooming' || explosionPhase === 'closing';
  usePreloadDetailedUnit();
  const crewLayout = useMemo<CrewLayout>(() => {
    const rowZ = Array.from({ length: rows }, (_, r) => (r - (rows - 1) / 2) * 4.3);
    const aisles = rowZ.map((z) => z + 2.15);
    return {
      machines: pumps.map((pump, index) => ({ id: pump.id, position: position(index) })),
      bench: { position: [benchX, 0], rotationY: benchSide * Math.PI / 2 },
      lanes: { aisleX: benchX + benchSide * 0.85, aisleZ: (z: number) => aisles.find((a) => a >= z - 0.01) ?? aisles[aisles.length - 1] },
    };
    // position() depends only on pumps, columns and rows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, rows, columns, benchX, benchSide]);

  return (
    <Canvas
      orthographic
      frameloop={animated ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      shadows={{ type: PCFSoftShadowMap }}
      camera={{ position: [10, 12, 12], zoom: 50, near: 0.1, far: 100 }}
      gl={{ alpha: true, antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: dark ? 1.08 : 1.16 }}
      onCreated={({ gl }) => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; }}
      onPointerMissed={() => { if (selectedItem && isExploding) onSelectItem?.(null); else if (isExploding) onRequestClose?.(); }}
    >
      <WatchWidth onPhone={setPhone} />
      <Camera focus={focus} zoom={zoom} rotation={rotation} tilt={isExploding ? tilt : Math.max(MIN_OVERVIEW_TILT, tilt)} corners={site.corners} center={site.center} lookY={zone && !isExploding ? site.zones[zone].height / 2 : 0} isExploding={isExploding} isolated={isolated} reducedMotion={reducedMotion} skipAnimation={skipAnimation} />
      <MapControls panEnabled={zoom > 1} focus={baseFocus} bounds={site.bounds} setPan={setPan} onRotate={onRotate} onTilt={onTilt} onZoom={onZoom} />
      <RefreshShadows layout={`${layout}-${rotation}-${dark ? 'd' : 'l'}-${isExploding ? 'e' : 'o'}`} />
      <hemisphereLight args={dark ? ['#93a8b8', '#22282e', isExploding ? 0.7 : 0.55] : ['#f1f3ef', '#a39d92', isExploding ? 0.78 : 0.62]} />
      <directionalLight position={[8, 12, 6]} color={dark ? '#dfe8ff' : '#fff0da'} intensity={dark ? (isExploding ? 1.75 : 1.35) : (isExploding ? 2.1 : 1.7)} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-site.reach} shadow-camera-right={site.reach} shadow-camera-top={site.reach} shadow-camera-bottom={-site.reach} shadow-camera-near={-20} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      {isExploding && (
        <>
          <directionalLight position={[-8, 6, 5]} intensity={dark ? 0.85 : 0.95} color={dark ? '#bae6fd' : '#e0f2fe'} />
          <directionalLight position={[-6, 8, -9]} intensity={dark ? 1.15 : 1.05} color={dark ? '#93c5fd' : '#ffffff'} />
        </>
      )}
      <Environment resolution={128} frames={1}><Lightformer form="rect" intensity={dark ? 1.4 : 2} position={[0, 6, 4]} scale={[10, 4, 1]} /><Lightformer form="rect" intensity={0.8} position={[-6, 3, -4]} scale={[8, 3, 1]} /></Environment>

      {showEnvironment && (
        <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={reducedMotion || skipAnimation}>
          <Apron size={Math.hypot(slabW, slabD) * 3} dark={dark} />
          <mesh position={[0, -0.18, 0]} receiveShadow><boxGeometry args={[slabW, 0.3, slabD]} /><meshStandardMaterial color={dark ? '#232b31' : '#aabec2'} /></mesh>
          <mesh position={[0, 0, 0]} receiveShadow><boxGeometry args={[slabW - 0.2, 0.08, slabD - 0.2]} /><meshStandardMaterial color={dark ? '#262c31' : '#b6bab4'} /></mesh>
          <ConcreteFloor width={slabW} depth={slabD} dark={dark} />
          {[-0.08, 0.08].map((x) => <mesh key={x} position={[x, 0.05, 0]}><boxGeometry args={[0.06, 0.02, slabD - 0.3]} /><meshStandardMaterial color={dark ? '#8a795f' : '#b5a283'} /></mesh>)}
          {[
            { pos: [0, -direction[1] * (slabD / 2 - 0.1)] as const, size: [slabW, 0.16] as const },
            { pos: [-direction[0] * (slabW / 2 - 0.1), 0] as const, size: [0.16, slabD] as const },
          ].map(({ pos, size: [w, d] }, i) => (
            <group key={i} position={[pos[0], 0, pos[1]]}>
              <mesh position={[0, 0.5, 0]} receiveShadow castShadow><boxGeometry args={[w, 0.92, d]} /><meshStandardMaterial color={wallColor} roughness={0.85} /></mesh>
              <mesh position={[0, 0.16, 0]}><boxGeometry args={[w + 0.02, 0.24, d + 0.02]} /><meshStandardMaterial color={skirtColor} roughness={0.7} /></mesh>
              <mesh position={[0, 0.975, 0]}><boxGeometry args={[w + 0.04, 0.035, d + 0.04]} /><meshStandardMaterial color={capColor} roughness={0.6} /></mesh>
            </group>
          ))}
          {[-0.32, 0, 0.32].map((part) => <mesh key={part} position={[-direction[0] * (slabW / 2 - 0.22), 0.5, part * slabD]} castShadow><boxGeometry args={[0.12, 1.0, 0.12]} /><meshStandardMaterial color={dark ? '#434d55' : '#7d8784'} metalness={0.3} roughness={0.5} /></mesh>)}
          <group position={[0, 0.04, -direction[1] * (slabD / 2 - 0.4)]}><PipeRack length={slabW - 1} /></group>
          {Array.from({ length: columns }, (_, index) => <mesh key={index} position={[(index - (columns - 1) / 2) * 3.6 + 1.5, 0.055, 0]} receiveShadow><boxGeometry args={[0.12, 0.03, slabD - 1]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh>)}
          {pumps.map((pump, index) => { const [x, z] = position(index); return <group key={pump.id} position={[x + 1.35, 0, z]}><mesh position={[0, 0.055, 0]}><boxGeometry args={[0.42, 0.03, 0.12]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh><mesh position={[-0.18, 0.2, 0]}><boxGeometry args={[0.09, 0.3, 0.09]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh></group>; })}
          <FactoryProps width={slabW} depth={slabD} keepOut={keepOut} direction={direction} />
          <FacilityZones slabW={slabW} slabD={slabD} dark={dark} />
          <TechnicianCrew layout={crewLayout} reducedMotion={reducedMotion} />
          <ContactShadows key={`${layout}-${rotation}-${dark ? 'd' : 'l'}`} position={[0, 0.16, 0]} scale={[slabW, slabD]} opacity={dark ? 0.45 : 0.3} blur={2.5} far={4} resolution={512} frames={1} />
        </FadeGroup>
      )}
      {!isExploding && onSelectZone && <ZoneLabels phone={phone} slabW={slabW} slabD={slabD} active={zone} pages={zonePages} onSelect={onSelectZone} onOpenPage={onOpenPage} />}
      {isExploding && !isolated && (
        <ContactShadows
          key={`studio-${selected ?? 'none'}-${dark ? 'd' : 'l'}`}
          position={[baseFocus[0], 0.14, baseFocus[1]]}
          scale={[8.2, 8.2]}
          opacity={dark ? 0.55 : 0.36}
          blur={2.4}
          far={5.5}
          resolution={512}
          frames={1}
        />
      )}

      {pumps.map((pump, index) => {
        const [x, z] = position(index);
        const isActive = pump.id === selected;
        return (
          <Machine
            key={pump.id}
            pump={pump}
            position={[x, z]}
            active={isActive}
            dimmed={isExploding && !isActive}
            isExploding={isExploding}
            labelled={!zone}
            index={index}
            direction={direction}
            onSelect={onSelect}
            pulse={animated}
            dark={dark}
            explosionPhase={explosionPhase}
            phaseStartMs={phaseStartMs}
            partsState={partsState}
            sensorsState={sensorsState}
            activeSensorGroup={activeSensorGroup}
            selectedItem={selectedItem}
            onSelectItem={onSelectItem ?? (() => undefined)}
            onIsolate={setIsolated}
            onProjectCallouts={onProjectCallouts}
            reducedMotion={reducedMotion}
            skipAnimation={skipAnimation}
          />
        );
      })}
    </Canvas>
  );
}
