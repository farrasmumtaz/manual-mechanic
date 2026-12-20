import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer } from '@react-three/drei';
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ACESFilmicToneMapping, CanvasTexture, Group, Mesh, MeshStandardMaterial, PCFSoftShadowMap, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Pump } from '../types';
import { FactoryProps, PipeRack } from './FactoryProps';
import { ZOOM_MS, easeInOutCubic, environmentOpacity, type ExplosionPhase } from '../scene/explosionStateMachine';
import { EXPLODED_BOUNDS, type SensorGroup } from '../scene/hydraulicConfig';
import type { ProjectedCalloutResult, SelectedSceneItem } from '../scene/DetailedHydraulicUnit';
import type { PartTelemetryState, SensorTelemetryState } from '../scene/useHydraulicMlData';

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
  const last = useRef(1);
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

const colors: Record<Pump['status']['state'], string> = {
  normal: '#16845a', waspada: '#df9b22', kritis: '#d74438', sensor: '#778899',
  ml_error: '#778899', 'tidak ada data': '#778899',
};
const stateLabels: Record<Pump['status']['state'], string> = {
  normal: 'Normal', waspada: 'Waspada', kritis: 'Kritis', sensor: 'Sensor bermasalah',
  ml_error: 'Belum bisa dinilai', 'tidak ada data': 'Tidak ada data',
};

function zoneColor(location: string | null | undefined, dark: boolean) {
  const text = (location ?? '').toLowerCase();
  if (dark) {
    if (text.includes('produksi')) return '#3b5c73';
    if (text.includes('fabrikasi')) return '#6e5c47';
    if (text.includes('gudang')) return '#4c6656';
    return '#4b555b';
  }
  if (text.includes('produksi')) return '#6594b1';
  if (text.includes('fabrikasi')) return '#a48c6d';
  if (text.includes('gudang')) return '#81a18d';
  return '#a6b3b6';
}

/** CameraController: smooth 800 ms easeInOutCubic zoom transition without per-frame React state updates. */
function Camera({
  focus,
  zoom,
  rotation,
  width,
  depth,
  isExploding,
  reducedMotion,
  skipAnimation,
}: {
  focus: [number, number];
  zoom: number;
  rotation: number;
  width: number;
  depth: number;
  isExploding: boolean;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const { camera, invalidate, size } = useThree();
  const angle = rotation * Math.PI / 2;
  const xOffset = 10 * Math.cos(angle) + 12 * Math.sin(angle);
  const zOffset = 12 * Math.cos(angle) - 10 * Math.sin(angle);
  const horizontal = Math.hypot(xOffset, zOffset);

  const overviewProjectedWidth = (width * Math.abs(zOffset) + depth * Math.abs(xOffset)) / horizontal;
  const overviewProjectedHeight = (width * Math.abs(xOffset) + depth * Math.abs(zOffset)) / horizontal * 0.61 + 2.5 * 0.79;
  const overviewZoom = Math.min(Math.max(1, size.width - (size.width < 700 ? 50 : 100)) / overviewProjectedWidth, Math.max(1, size.height - 100) / overviewProjectedHeight) * zoom;

  const expW = EXPLODED_BOUNDS.width;
  const expD = EXPLODED_BOUNDS.depth;
  const expH = EXPLODED_BOUNDS.height;
  const expProjectedWidth = (expW * Math.abs(zOffset) + expD * Math.abs(xOffset)) / horizontal;
  const expProjectedHeight = (expW * Math.abs(xOffset) + expD * Math.abs(zOffset)) / horizontal * 0.61 + expH * 0.79;
  const labelSideReserve = size.width < 900 ? 150 : 350;
  const availW = Math.max(240, size.width - labelSideReserve);
  const availH = Math.max(240, size.height - 56);
  const explodedZoom = Math.min((availW * 0.94) / expProjectedWidth, (availH * 0.88) / expProjectedHeight) * (zoom / 2);

  const targetZoom = isExploding ? explodedZoom : overviewZoom;
  const targetY = isExploding ? EXPLODED_BOUNDS.centerY : 0;
  const camY = isExploding ? 12 + EXPLODED_BOUNDS.centerY : 12;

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
  const curFocus = useRef<[number, number]>([focus[0], focus[1]]);
  const curLookY = useRef<number>(targetY);

  useLayoutEffect(() => {
    if (reducedMotion || skipAnimation || !ready.current) {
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

function PanControls({ enabled, focus, width, depth, setPan }: { enabled: boolean; focus: [number, number]; width: number; depth: number; setPan: Dispatch<SetStateAction<[number, number]>> }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.style.touchAction = enabled ? 'none' : 'pan-y';
    let drag: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
    let suppressClick = false;
    const down = (event: PointerEvent) => { if (enabled && event.isPrimary && event.button === 0) { suppressClick = false; drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }; } };
    const move = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
      if (!drag.moved) { drag.moved = true; canvas.setPointerCapture(event.pointerId); }
      event.preventDefault();
      const dx = (event.clientX - drag.x) / camera.zoom;
      const dy = (event.clientY - drag.y) / camera.zoom;
      drag.x = event.clientX; drag.y = event.clientY;
      const forward = camera.getWorldDirection(new Vector3());
      const vx = -forward.x, vz = -forward.z, length = Math.hypot(vx, vz) || 1;
      const rightX = vz / length, rightZ = -vx / length;
      setPan(([x, z]) => [Math.max(-width / 2 - focus[0], Math.min(width / 2 - focus[0], x - dx * rightX + dy * vx / length)), Math.max(-depth / 2 - focus[1], Math.min(depth / 2 - focus[1], z - dx * rightZ + dy * vz / length))]);
    };
    const up = (event: PointerEvent) => { if (drag?.id === event.pointerId) { suppressClick = drag.moved; drag = null; } };
    const click = (event: MouseEvent) => { if (suppressClick) { event.stopImmediatePropagation(); event.preventDefault(); suppressClick = false; } };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('click', click, true);
    return () => { canvas.style.touchAction = ''; canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('click', click, true); };
  }, [camera, gl, enabled, focus[0], focus[1], width, depth, setPan]);
  return null;
}

function StatusLight({ state, pulse }: { state: Pump['status']['state']; pulse: boolean }) {
  const light = useRef<Mesh>(null);
  const alert = state === 'kritis' || state === 'waspada';
  useLayoutEffect(() => { light.current?.scale.setScalar(1); }, [state, pulse]);
  useFrame(({ clock }) => {
    if (light.current && alert && pulse) {
      const pulse = 1 + (0.5 + Math.sin(clock.elapsedTime * (state === 'kritis' ? 4 : 2)) * 0.5) * 0.4;
      light.current.scale.setScalar(pulse);
    }
  });
  return <mesh ref={light} position={[1.02, 1.05, 0.80]} scale={1}><sphereGeometry args={[0.13, 16, 12]} /><meshStandardMaterial color={colors[state] ?? '#778899'} emissive={colors[state] ?? '#778899'} emissiveIntensity={0.45} /></mesh>;
}

function HydraulicUnit({ dimmed }: { dimmed: boolean }) {
  const model = useLoader(GLTFLoader, `${import.meta.env.BASE_URL}models/hydraulic-unit.glb`, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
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
          m.needsUpdate = true;
        }
      }
    });
    invalidate();
  }, [scene, dimmed, invalidate]);

  useLayoutEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, scene]);
  return <primitive object={scene} position={[0, 0.17, 0]} />;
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

function FloorMarkings({ width, depth, dark }: { width: number; depth: number; dark: boolean }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = dark ? 'rgba(160, 178, 190, 0.42)' : 'rgba(105, 119, 116, 0.65)'; ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.moveTo(20, 460); ctx.lineTo(492, 460); ctx.stroke();
      ctx.setLineDash([]); for (const x of [90, 422]) { ctx.beginPath(); ctx.moveTo(x - 18, 435); ctx.lineTo(x + 18, 435); ctx.moveTo(x + 7, 425); ctx.lineTo(x + 18, 435); ctx.lineTo(x + 7, 445); ctx.stroke(); }
    }
    return new CanvasTexture(canvas);
  }, [dark]);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.043, 0]}><planeGeometry args={[width - 0.2, depth - 0.2]} /><meshBasicMaterial map={map} transparent depthWrite={false} /></mesh>;
}

function StatusRing({ state, selected, hovered, pulse, dark }: { state: Pump['status']['state']; selected: boolean; hovered: boolean; pulse: boolean; dark: boolean }) {
  const ring = useRef<Mesh>(null);
  const { invalidate } = useThree();
  const alert = state === 'waspada' || state === 'kritis';
  useLayoutEffect(() => { if (ring.current) { ring.current.scale.setScalar(1); (ring.current.material as MeshStandardMaterial).emissiveIntensity = 0.35; invalidate(); } }, [state, pulse, dark, invalidate]);
  useFrame(({ clock }) => {
    if (ring.current && alert && pulse) {
      const pulse = 0.5 + Math.sin(clock.elapsedTime * (state === 'kritis' ? 4 : 2)) * 0.5;
      ring.current.scale.setScalar(1 + pulse * 0.07);
      (ring.current.material as MeshStandardMaterial).emissiveIntensity = 0.25 + pulse * 0.55;
    }
  });
  if (!alert && !selected && !hovered) return null;
  const color = alert ? colors[state] : dark ? '#60a5fa' : '#1d4ed8';
  return <mesh ref={ring} position={[0, 0.157, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.87, 0.95, 48]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} toneMapped={false} /></mesh>;
}

function Machine({
  pump,
  position,
  active,
  dimmed,
  isExploding,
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
  hoveredItem,
  onSelectItem,
  onHoverItem,
  onProjectCallouts,
  reducedMotion,
  skipAnimation,
}: {
  pump: Pump;
  position: [number, number];
  active: boolean;
  dimmed: boolean;
  isExploding: boolean;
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
  hoveredItem: SelectedSceneItem;
  onSelectItem: (item: SelectedSceneItem) => void;
  onHoverItem: (item: SelectedSceneItem) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const { gl, size } = useThree();
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => () => { gl.domElement.style.cursor = ''; }, [gl]);

  const fadingOut = explosionPhase === 'zooming' || explosionPhase === 'closing';
  if (isExploding && !active && !fadingOut) return null;
  const showSurroundings = !isExploding || fadingOut;
  const instantFade = reducedMotion || skipAnimation;

  const padColor = zoneColor(pump.location, dark);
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
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        gl.domElement.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        gl.domElement.style.cursor = '';
      }}
    >
      {showSurroundings && (
        <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}>
          <mesh position={[0, 0.09, 0]} receiveShadow><boxGeometry args={[2.45, 0.12, 2.05]} /><meshStandardMaterial color={padColor} transparent={dimmed} opacity={dimmed ? 0.35 : 1} /></mesh>
          <mesh position={[0, 0.158, 0.92]}><boxGeometry args={[2.15, 0.015, 0.065]} /><meshStandardMaterial color={padColor} transparent={dimmed} opacity={dimmed ? 0.35 : 1} /></mesh>
        </FadeGroup>
      )}
      <group rotation={[0, index % 2 ? Math.PI / 2 : 0, 0]}>
        {useDetailed ? (
          <Suspense fallback={<HydraulicUnit dimmed={false} />}>
            <DetailedHydraulicUnit
              phase={explosionPhase}
              phaseStartMs={phaseStartMs}
              partsState={partsState}
              sensorsState={sensorsState}
              activeSensorGroup={activeSensorGroup}
              selectedItem={selectedItem}
              hoveredItem={hoveredItem}
              onSelectItem={onSelectItem}
              onHoverItem={onHoverItem}
              onProjectCallouts={onProjectCallouts}
              dark={dark}
              reducedMotion={reducedMotion}
              skipAnimation={skipAnimation}
            />
          </Suspense>
        ) : (
          active ? <HydraulicUnit dimmed={dimmed} /> : (
            <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}><HydraulicUnit dimmed={false} /></FadeGroup>
          )
        )}
      </group>
      {showSurroundings && (
        <FadeGroup phase={explosionPhase} phaseStartMs={phaseStartMs} instant={instantFade}>
          <StatusLight state={pump.status.state} pulse={pulse} />
          <StatusRing state={pump.status.state} selected={active} hovered={hovered} pulse={pulse} dark={dark} />
          {active && <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.02, 1.055, 48]} /><meshBasicMaterial color={dark ? '#60a5fa' : '#1d4ed8'} /></mesh>}
          <mesh position={[1.02, 0.59, 0.80]}><cylinderGeometry args={[0.035, 0.035, 0.86, 8]} /><meshStandardMaterial color={dark ? '#5a6870' : '#71858c'} /></mesh>
        </FadeGroup>
      )}
      {!isExploding && (
        <>
          <Html position={[direction[0] * 1.05, 0.18, direction[1] * 1.48]} center distanceFactor={size.width > 700 ? 0.025 : undefined} zIndexRange={[5, 0]}>
            <button type="button" className="unit-chip" style={dimmed ? { opacity: 0.4 } : undefined} data-status={pump.status.state} aria-pressed={active} aria-label={`${pump.id}, ${stateLabels[pump.status.state] ?? pump.status.state}`} onClick={(event) => { event.stopPropagation(); onSelect(pump.id); }}>
              <span className="unit-chip-symbol" aria-hidden="true">{pump.status.state === 'normal' ? '●' : pump.status.state === 'waspada' ? '▲' : pump.status.state === 'kritis' ? '✖' : '◆'}</span>
              <span className="unit-chip-id">{pump.id}{pump.status.state !== 'normal' && <span className="unit-chip-status"> {pump.status.state === 'sensor' ? 'Sensor' : pump.status.state === 'ml_error' ? 'Belum dinilai' : pump.status.state === 'tidak ada data' ? 'Tanpa data' : stateLabels[pump.status.state]}</span>}</span>
            </button>
          </Html>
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
  pan,
  setPan,
  reducedMotion,
  dark = false,
  explosionPhase = 'overview',
  phaseStartMs = 0,
  partsState = {},
  sensorsState = {},
  activeSensorGroup = 'pressure',
  selectedItem = null,
  hoveredItem = null,
  onSelectItem,
  onHoverItem,
  onProjectCallouts,
  skipAnimation = false,
}: {
  pumps: Pump[];
  selected: string | null;
  focusSelected: boolean;
  onSelect: (id: string) => void;
  onRequestClose?: () => void;
  zoom: number;
  rotation: number;
  pan: [number, number];
  setPan: Dispatch<SetStateAction<[number, number]>>;
  reducedMotion: boolean;
  dark?: boolean;
  explosionPhase?: ExplosionPhase;
  phaseStartMs?: number;
  partsState?: Record<string, PartTelemetryState>;
  sensorsState?: Record<string, SensorTelemetryState>;
  activeSensorGroup?: SensorGroup | 'all';
  selectedItem?: SelectedSceneItem;
  hoveredItem?: SelectedSceneItem;
  onSelectItem?: (item: SelectedSceneItem) => void;
  onHoverItem?: (item: SelectedSceneItem) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  skipAnimation?: boolean;
}) {
  const columns = Math.max(2, Math.ceil(Math.sqrt(pumps.length)));
  const rows = Math.ceil(pumps.length / columns);
  const position = (index: number): [number, number] => {
    const location = (pumps[index].location ?? '').toLowerCase();
    const offset = location.includes('produksi') ? -0.08 : location.includes('gudang') ? 0.08 : 0;
    return [(index % columns - (columns - 1) / 2) * 3.6 + offset, (Math.floor(index / columns) - (rows - 1) / 2) * 4.3];
  };
  const selectedIndex = pumps.findIndex((pump) => pump.id === selected);
  const baseFocus = selectedIndex < 0 || !focusSelected ? [0, 0] as [number, number] : position(selectedIndex);
  const focus: [number, number] = [baseFocus[0] + pan[0], baseFocus[1] + pan[1]];
  const angle = rotation * Math.PI / 2;
  const direction: [number, number] = [Math.sign(10 * Math.cos(angle) + 12 * Math.sin(angle)), Math.sign(12 * Math.cos(angle) - 10 * Math.sin(angle))];
  const alertKey = JSON.stringify(pumps.map((pump) => [pump.id, pump.status.state]));
  const hasAlert = pumps.some((pump) => pump.status.state === 'kritis' || pump.status.state === 'waspada');
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const update = () => { window.clearTimeout(timer); const active = hasAlert && !reducedMotion && !document.hidden; setAnimated(active); if (active) timer = window.setTimeout(() => setAnimated(false), 8000); };
    update(); document.addEventListener('visibilitychange', update);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', update); };
  }, [alertKey, hasAlert, reducedMotion]);
  const layout = JSON.stringify(pumps.map((pump) => [pump.id, pump.location]));
  const slabW = columns * 3.6 + 3.2;
  const slabD = rows * 4.3 + 3.2;
  const padRects = pumps.map((_, index) => { const [x, z] = position(index); return { x: x + 0.2, z: z + 0.45, w: 3.3, d: 3.5 }; });
  const keepOut = [...padRects, { x: 0, z: 0, w: 0.8, d: slabD }, { x: 0, z: -slabD / 2 + 0.35, w: slabW, d: 0.7 }];
  const wallColor = dark ? '#323a42' : '#b3c1c2';
  const railColor = dark ? '#58646b' : '#889596';
  const isExploding = explosionPhase !== 'overview';
  const showEnvironment = !isExploding || explosionPhase === 'zooming' || explosionPhase === 'closing';
  usePreloadDetailedUnit();

  return (
    <Canvas
      orthographic
      frameloop={animated ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      shadows={{ type: PCFSoftShadowMap }}
      camera={{ position: [10, 12, 12], zoom: 50, near: 0.1, far: 100 }}
      gl={{ alpha: true, antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: dark ? 1.08 : 1.16 }}
      onCreated={({ gl }) => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; }}
      onPointerMissed={() => { if (isExploding) onRequestClose?.(); }}
    >
      <Camera focus={focus} zoom={zoom} rotation={rotation} width={slabW} depth={slabD} isExploding={isExploding} reducedMotion={reducedMotion} skipAnimation={skipAnimation} />
      <PanControls enabled={zoom > 1} focus={baseFocus} width={slabW} depth={slabD} setPan={setPan} />
      <RefreshShadows layout={`${layout}-${rotation}-${dark ? 'd' : 'l'}-${isExploding ? 'e' : 'o'}`} />
      <hemisphereLight args={dark ? ['#93a8b8', '#22282e', isExploding ? 0.7 : 0.55] : ['#e4eef2', '#9aabae', isExploding ? 0.78 : 0.65]} />
      <directionalLight position={[8, 12, 6]} intensity={dark ? (isExploding ? 1.75 : 1.35) : (isExploding ? 2.1 : 1.7)} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-slabW} shadow-camera-right={slabW} shadow-camera-top={slabD} shadow-camera-bottom={-slabD} shadow-bias={-0.0004} shadow-normalBias={0.02} />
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
          <mesh position={[0, 0, 0]} receiveShadow><boxGeometry args={[slabW - 0.2, 0.08, slabD - 0.2]} /><meshStandardMaterial color={dark ? '#2b333a' : '#e6eeec'} /></mesh>
          <FloorMarkings width={slabW} depth={slabD} dark={dark} />
          {[-0.08, 0.08].map((x) => <mesh key={x} position={[x, 0.05, 0]}><boxGeometry args={[0.06, 0.02, slabD - 0.3]} /><meshStandardMaterial color={dark ? '#8a795f' : '#b5a283'} /></mesh>)}
          <mesh position={[0, 0.55, -direction[1] * (slabD / 2 - 0.1)]} receiveShadow><boxGeometry args={[slabW, 1.1, 0.16]} /><meshStandardMaterial color={wallColor} /></mesh>
          <mesh position={[-direction[0] * (slabW / 2 - 0.1), 0.55, 0]} receiveShadow><boxGeometry args={[0.16, 1.1, slabD]} /><meshStandardMaterial color={wallColor} /></mesh>
          {[-0.32, 0, 0.32].map((part) => <mesh key={part} position={[-direction[0] * (slabW / 2 - 0.2), 0.58, part * slabD]}><boxGeometry args={[0.16, 1.16, 0.12]} /><meshStandardMaterial color={dark ? '#434d55' : '#839493'} metalness={0.2} /></mesh>)}
          <group position={[0, 0.04, -direction[1] * (slabD / 2 - 0.4)]}><PipeRack length={slabW - 1} /></group>
          {Array.from({ length: columns }, (_, index) => <mesh key={index} position={[(index - (columns - 1) / 2) * 3.6 + 1.5, 0.055, 0]} receiveShadow><boxGeometry args={[0.12, 0.03, slabD - 1]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh>)}
          {pumps.map((pump, index) => { const [x, z] = position(index); return <group key={pump.id} position={[x + 1.35, 0, z]}><mesh position={[0, 0.055, 0]}><boxGeometry args={[0.42, 0.03, 0.12]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh><mesh position={[-0.18, 0.2, 0]}><boxGeometry args={[0.09, 0.3, 0.09]} /><meshStandardMaterial color={railColor} metalness={0.4} /></mesh></group>; })}
          <FactoryProps width={slabW} depth={slabD} keepOut={keepOut} direction={direction} />
          <ContactShadows key={`${layout}-${rotation}-${dark ? 'd' : 'l'}`} position={[0, 0.16, 0]} scale={[slabW, slabD]} opacity={dark ? 0.45 : 0.3} blur={2.5} far={4} resolution={512} frames={1} />
        </FadeGroup>
      )}
      {isExploding && (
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
            hoveredItem={hoveredItem}
            onSelectItem={onSelectItem ?? (() => undefined)}
            onHoverItem={onHoverItem ?? (() => undefined)}
            onProjectCallouts={onProjectCallouts}
            reducedMotion={reducedMotion}
            skipAnimation={skipAnimation}
          />
        );
      })}
    </Canvas>
  );
}
