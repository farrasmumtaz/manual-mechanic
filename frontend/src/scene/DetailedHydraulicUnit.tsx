import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  CLOSE_MS,
  OPEN_MS,
  PART_OUT_MS,
  STAGGER_MS,
  easeInOutCubic,
  staggerProgress,
  type ExplosionPhase,
} from './explosionStateMachine';
import { PARTS_3D, SENSORS_3D, type SensorGroup } from './hydraulicConfig';
import { STATUS_COLORS, type PartTelemetryState, type SensorTelemetryState } from './useHydraulicMlData';
import type { CalloutAnchor } from './calloutLayout';

const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`;
const MODEL_URL = `${import.meta.env.BASE_URL}models/hydraulic-unit-detailed.glb`;

export type SelectedSceneItem =
  | { kind: 'part'; id: string }
  | { kind: 'sensor'; id: string }
  | null;

export interface ProjectedCalloutResult {
  anchors: CalloutAnchor[];
  width: number;
  height: number;
}

export default function DetailedHydraulicUnit({
  phase,
  phaseStartMs,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  hoveredItem = null,
  onSelectItem,
  onHoverItem,
  onProjectCallouts,
  dark = false,
  reducedMotion,
  skipAnimation,
}: {
  phase: ExplosionPhase;
  phaseStartMs: number;
  partsState: Record<string, PartTelemetryState>;
  sensorsState: Record<string, SensorTelemetryState>;
  activeSensorGroup: SensorGroup | 'all';
  selectedItem: SelectedSceneItem;
  hoveredItem?: SelectedSceneItem;
  onSelectItem: (item: SelectedSceneItem) => void;
  onHoverItem?: (item: SelectedSceneItem) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  dark?: boolean;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    loader.setDRACOLoader(draco);
  });

  const { camera, size, invalidate } = useThree();
  const rootGroupRef = useRef<any>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const lastProjectionSig = useRef<string>('');
  const tmpVec = useMemo(() => new Vector3(), []);

  // Clone scene + materials + attach thin edge outlines once
  const { scene, basePositions, outlines } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const bases = new Map<string, Vector3>();
    const edgeList: { ownerName: string; isSensor: boolean; line: LineSegments; mat: LineBasicMaterial }[] = [];

    clone.traverse((obj) => {
      if (obj.name) bases.set(obj.name, obj.position.clone());
      if (obj instanceof Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((m) => m.clone())
          : obj.material.clone();

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m instanceof MeshStandardMaterial) {
            m.userData.origOpacity = m.opacity;
            m.userData.origTransparent = m.transparent;
            m.userData.origColor = m.color.clone();
          }
        }

        // Determine logical owner name for outline styling
        let owner = obj.name;
        let cur = obj.parent;
        while (cur && !owner.startsWith('sensor_') && !PARTS_3D.some((p) => p.id === owner)) {
          if (cur.name) owner = cur.name;
          cur = cur.parent;
        }
        const isSensor = owner.startsWith('sensor_');

        const edges = new EdgesGeometry(obj.geometry, isSensor ? 22 : 28);
        const lineMat = new LineBasicMaterial({
          color: isSensor ? '#0f172a' : '#1e293b',
          transparent: true,
          opacity: isSensor ? 0.58 : 0.24,
          depthWrite: false,
        });
        const line = new LineSegments(edges, lineMat);
        line.raycast = () => undefined;
        obj.add(line);
        edgeList.push({ ownerName: owner, isSensor, line, mat: lineMat });
      }
    });
    return { scene: clone, basePositions: bases, outlines: edgeList };
  }, [gltf.scene]);

  const activeFocus = hoveredItem ?? selectedItem;

  // Apply ML status emissive highlights, outline colors, and focus dimming
  useEffect(() => {
    const hasFocus = activeFocus != null;
    const focusedId = activeFocus?.id ?? null;

    const applyPartOrSensorStyle = (
      objName: string,
      hex: string,
      isFocused: boolean,
      isNeutral: boolean,
      isSensor: boolean,
    ) => {
      const obj = scene.getObjectByName(objName);
      if (!obj) return;
      const dimmed = hasFocus && !isFocused;

      obj.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!(m instanceof MeshStandardMaterial)) continue;
          const origOpacity: number = m.userData.origOpacity ?? 1;
          const origTransparent: boolean = m.userData.origTransparent ?? false;
          const origColor: Color | undefined = m.userData.origColor;

          if (origColor) {
            m.color.copy(origColor);
            if (dimmed) {
              m.color.lerp(new Color(dark ? '#1e293b' : '#cbd5e1'), 0.35);
            }
          }

          m.transparent = dimmed || origTransparent;
          m.opacity = dimmed ? Math.min(origOpacity, 0.42) : origOpacity;

          if (!isNeutral) {
            m.emissive.set(hex);
            m.emissiveIntensity = isFocused ? 0.62 : dimmed ? 0.05 : isSensor ? 0.24 : 0.16;
          } else {
            m.emissive.set(isFocused ? '#2563eb' : '#000000');
            m.emissiveIntensity = isFocused ? 0.38 : 0;
          }
          m.needsUpdate = true;
        }
      });
    };

    for (const part of PARTS_3D) {
      const st = partsState[part.id];
      const hex = STATUS_COLORS[st?.status ?? 'neutral'];
      applyPartOrSensorStyle(part.id, hex, focusedId === part.id, st?.status === 'neutral', false);
    }
    for (const sensor of SENSORS_3D) {
      const st = sensorsState[sensor.id];
      const hex = STATUS_COLORS[st?.status ?? 'unavailable'];
      applyPartOrSensorStyle(sensor.id, hex, focusedId === sensor.id, false, true);
    }

    for (const entry of outlines) {
      const isFocused = focusedId === entry.ownerName;
      const dimmed = hasFocus && !isFocused;
      if (isFocused) {
        const stColor = entry.isSensor
          ? STATUS_COLORS[sensorsState[entry.ownerName]?.status ?? 'normal']
          : STATUS_COLORS[partsState[entry.ownerName]?.status ?? 'normal'];
        entry.mat.color.set(stColor || '#2563eb');
        entry.mat.opacity = 0.95;
      } else {
        entry.mat.color.set(dark ? (entry.isSensor ? '#e2e8f0' : '#94a3b8') : (entry.isSensor ? '#0f172a' : '#1e293b'));
        entry.mat.opacity = dimmed ? 0.08 : entry.isSensor ? (dark ? 0.68 : 0.56) : (dark ? 0.30 : 0.22);
      }
      entry.mat.needsUpdate = true;
    }

    invalidate();
  }, [scene, outlines, partsState, sensorsState, activeFocus, dark, invalidate]);

  // Ref-driven animation loop: zero React setState inside useFrame except throttled callout projection
  useLayoutEffect(() => {
    if (reducedMotion || skipAnimation) {
      const openFactor = phase === 'overview' || phase === 'closing' ? 0 : 1;
      const explodeFactor = phase === 'exploded' ? 1 : 0;
      for (const part of PARTS_3D) {
        const obj = scene.getObjectByName(part.id);
        const base = basePositions.get(part.id);
        if (!obj || !base) continue;
        const f = part.role === 'shell' ? openFactor : explodeFactor;
        obj.position.set(base.x + part.explodeOffset[0] * f, base.y + part.explodeOffset[1] * f, base.z + part.explodeOffset[2] * f);
      }
      for (const sensor of SENSORS_3D) {
        const obj = scene.getObjectByName(sensor.id);
        const base = basePositions.get(sensor.id);
        if (!obj || !base) continue;
        obj.position.set(base.x + sensor.explodeOffset[0] * explodeFactor, base.y + sensor.explodeOffset[1] * explodeFactor, base.z + sensor.explodeOffset[2] * explodeFactor);
      }
    }
    lastProjectionSig.current = '';
    invalidate();
  }, [phase, phaseStartMs, reducedMotion, skipAnimation, scene, basePositions, activeSensorGroup, invalidate]);

  useFrame(() => {
    const nowMs = performance.now();
    const elapsed = Math.max(0, nowMs - phaseStartMs);
    let needsMore = false;

    if (!reducedMotion && !skipAnimation) {
      const shellProgress =
        phase === 'overview' || phase === 'zooming'
          ? 0
          : phase === 'opening'
            ? easeInOutCubic(elapsed / OPEN_MS)
            : phase === 'closing'
              ? easeInOutCubic(1 - elapsed / CLOSE_MS)
              : 1;

      if (phase === 'opening' && elapsed < OPEN_MS) needsMore = true;
      if (phase === 'closing' && elapsed < CLOSE_MS) needsMore = true;

      for (const part of PARTS_3D) {
        const obj = scene.getObjectByName(part.id);
        const base = basePositions.get(part.id);
        if (!obj || !base) continue;
        let f = 0;
        if (part.role === 'shell') {
          f = shellProgress;
        } else if (phase === 'exploded') {
          f = staggerProgress(elapsed, part.staggerIndex, false);
          if (elapsed < part.staggerIndex * STAGGER_MS + PART_OUT_MS) needsMore = true;
        } else if (phase === 'closing') {
          f = staggerProgress(elapsed, part.staggerIndex, true, CLOSE_MS);
        }
        obj.position.set(base.x + part.explodeOffset[0] * f, base.y + part.explodeOffset[1] * f, base.z + part.explodeOffset[2] * f);
      }

      for (const sensor of SENSORS_3D) {
        const obj = scene.getObjectByName(sensor.id);
        const base = basePositions.get(sensor.id);
        if (!obj || !base) continue;
        let f = 0;
        if (phase === 'exploded') {
          f = staggerProgress(elapsed, sensor.staggerIndex, false);
          if (elapsed < sensor.staggerIndex * STAGGER_MS + PART_OUT_MS) needsMore = true;
        } else if (phase === 'closing') {
          f = staggerProgress(elapsed, sensor.staggerIndex, true, CLOSE_MS);
        }
        obj.position.set(base.x + sensor.explodeOffset[0] * f, base.y + sensor.explodeOffset[1] * f, base.z + sensor.explodeOffset[2] * f);
      }
    }

    if (phase === 'exploded' && onProjectCallouts && rootGroupRef.current) {
      scene.updateMatrixWorld(true);
      const anchors: CalloutAnchor[] = [];
      let sig = `${size.width}x${size.height}|${activeSensorGroup}|`;

      const projectObj = (id: string, kind: 'part' | 'sensor') => {
        const obj = scene.getObjectByName(id);
        if (!obj) return;
        obj.getWorldPosition(tmpVec);
        tmpVec.project(camera);
        const ax = (tmpVec.x * 0.5 + 0.5) * size.width;
        const ay = (-tmpVec.y * 0.5 + 0.5) * size.height;
        const rx = Math.round(ax);
        const ry = Math.round(ay);
        anchors.push({ id, kind, anchorX: ax, anchorY: ay });
        sig += `${id}:${rx},${ry};`;
      };

      for (const part of PARTS_3D) {
        if (part.role === 'component') {
          projectObj(part.id, 'part');
        }
      }
      for (const sensor of SENSORS_3D) {
        const visible =
          activeSensorGroup === 'all' ||
          sensor.group === activeSensorGroup ||
          (selectedItem?.kind === 'sensor' && selectedItem.id === sensor.id) ||
          (hoveredItem?.kind === 'sensor' && hoveredItem.id === sensor.id);
        if (visible) {
          projectObj(sensor.id, 'sensor');
        }
      }

      if (sig !== lastProjectionSig.current) {
        lastProjectionSig.current = sig;
        onProjectCallouts({ anchors, width: size.width, height: size.height });
      }
    }

    if (needsMore) invalidate();
  });

  const findLogicalTarget = (objName: string): SelectedSceneItem => {
    if (objName.startsWith('sensor_')) return { kind: 'sensor', id: objName };
    if (PARTS_3D.some((p) => p.id === objName)) return { kind: 'part', id: objName };
    return null;
  };

  const resolveMeshTarget = (object: any): SelectedSceneItem => {
    let cur = object;
    while (cur) {
      if (cur.name) {
        const hit = findLogicalTarget(cur.name);
        if (hit) return hit;
      }
      cur = cur.parent;
    }
    return null;
  };

  return (
    <group
      ref={rootGroupRef}
      position={[0, 0.17, 0]}
      onPointerDown={(e) => {
        pointerStart.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        const hit = resolveMeshTarget(e.object);
        onHoverItem?.(hit);
      }}
      onPointerOut={() => {
        onHoverItem?.(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (pointerStart.current && Math.hypot(e.clientX - pointerStart.current.x, e.clientY - pointerStart.current.y) >= 6) {
          return;
        }
        const hit = resolveMeshTarget(e.object);
        if (hit) onSelectItem(hit);
      }}
    >
      <primitive object={scene} />
    </group>
  );
}
