import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Box3,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  CLOSE_MS,
  OPEN_MS,
  PART_OUT_MS,
  STAGGER_MS,
  liftArc,
  shellProgress,
  staggerProgress,
  type ExplosionPhase,
} from './explosionStateMachine';
import { PARTS_3D, SENSORS_3D, type SensorGroup } from './hydraulicConfig';
import { STATUS_COLORS, type PartTelemetryState, type SensorTelemetryState } from './useHydraulicMlData';
import type { CalloutAnchor } from './calloutLayout';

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

/** Where the only visible item sits in the scene once it has fully moved out, so the camera can frame it. */
export interface IsolatedBounds {
  center: [number, number, number];
  size: [number, number, number];
}

export default function DetailedHydraulicUnit({
  phase,
  phaseStartMs,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  onSelectItem,
  onIsolate,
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
  onSelectItem: (item: SelectedSceneItem) => void;
  onIsolate?: (bounds: IsolatedBounds | null) => void;
  onProjectCallouts?: (result: ProjectedCalloutResult) => void;
  dark?: boolean;
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });

  const { camera, gl, size, invalidate } = useThree();
  const rootGroupRef = useRef<any>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const lastProjectionSig = useRef<string>('');
  const tmpVec = useMemo(() => new Vector3(), []);

  // Clone scene + materials + attach thin edge outlines once
  const { scene, basePositions, outlines } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const bases = new Map<string, Vector3>();
    const edgeList: { isSensor: boolean; line: LineSegments; mat: LineBasicMaterial }[] = [];

    clone.traverse((obj) => {
      if (obj.name) bases.set(obj.name, obj.position.clone());
      if (obj instanceof Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((m) => m.clone())
          : obj.material.clone();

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
        edgeList.push({ isSensor, line, mat: lineMat });
      }
    });
    return { scene: clone, basePositions: bases, outlines: edgeList };
  }, [gltf.scene]);

  // A selected part or sensor is shown on its own once the unit is fully open.
  const isolatedId = phase === 'exploded' ? selectedItem?.id ?? null : null;

  useLayoutEffect(() => {
    for (const item of [...PARTS_3D, ...SENSORS_3D]) {
      const obj = scene.getObjectByName(item.id);
      if (obj) obj.visible = !isolatedId || item.id === isolatedId;
    }
    gl.shadowMap.needsUpdate = true;
    lastProjectionSig.current = '';
    invalidate();

    const item = isolatedId ? [...PARTS_3D, ...SENSORS_3D].find((p) => p.id === isolatedId) : undefined;
    const obj = item && scene.getObjectByName(item.id);
    const base = item && basePositions.get(item.id);
    if (!item || !obj || !base) { onIsolate?.(null); return; }
    // Measure at the final spot, not wherever the part is mid-flight.
    const current = obj.position.clone();
    obj.position.set(base.x + item.explodeOffset[0], base.y + item.explodeOffset[1], base.z + item.explodeOffset[2]);
    obj.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(obj);
    obj.position.copy(current);
    obj.updateWorldMatrix(false, true);
    onIsolate?.({ center: box.getCenter(new Vector3()).toArray(), size: box.getSize(new Vector3()).toArray() });
  }, [scene, basePositions, isolatedId, gl, invalidate, onIsolate]);

  useEffect(() => () => onIsolate?.(null), [onIsolate]);

  // Tint parts and sensors by their status
  useEffect(() => {
    const tint = (objName: string, hex: string, intensity: number) => {
      scene.getObjectByName(objName)?.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        for (const m of Array.isArray(child.material) ? child.material : [child.material]) {
          if (!(m instanceof MeshStandardMaterial)) continue;
          m.emissive.set(hex);
          m.emissiveIntensity = intensity;
        }
      });
    };
    for (const part of PARTS_3D) {
      const st = partsState[part.id];
      if (st?.status === 'neutral') tint(part.id, '#000000', 0);
      else tint(part.id, STATUS_COLORS[st?.status ?? 'neutral'], 0.16);
    }
    for (const sensor of SENSORS_3D) tint(sensor.id, STATUS_COLORS[sensorsState[sensor.id]?.status ?? 'unavailable'], 0.24);
    for (const entry of outlines) {
      entry.mat.color.set(dark ? (entry.isSensor ? '#e2e8f0' : '#94a3b8') : (entry.isSensor ? '#0f172a' : '#1e293b'));
      entry.mat.opacity = entry.isSensor ? (dark ? 0.68 : 0.56) : (dark ? 0.30 : 0.22);
    }
    invalidate();
  }, [scene, outlines, partsState, sensorsState, dark, invalidate]);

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
      const shells = shellProgress(phase, elapsed);
      if ((phase === 'opening' && elapsed < OPEN_MS) || (phase === 'closing' && elapsed < CLOSE_MS)) needsMore = true;

      // Components and sensors lift out on a small arc and settle with a slight overshoot;
      // on close they return one by one in reverse order before the guard shells shut.
      const place = (id: string, offset: readonly [number, number, number], f: number, lift: boolean) => {
        const obj = scene.getObjectByName(id);
        const base = basePositions.get(id);
        if (!obj || !base) return;
        const up = lift ? liftArc(f) : 0;
        obj.position.set(base.x + offset[0] * f, base.y + offset[1] * f + up, base.z + offset[2] * f);
      };
      const itemProgress = (staggerIndex: number) => {
        if (phase === 'exploded') {
          if (elapsed < staggerIndex * STAGGER_MS + PART_OUT_MS) needsMore = true;
          return staggerProgress(elapsed, staggerIndex, false);
        }
        if (phase === 'closing') return staggerProgress(elapsed, staggerIndex, true);
        return 0;
      };

      for (const part of PARTS_3D) {
        if (part.role === 'shell') place(part.id, part.explodeOffset, shells, false);
        else place(part.id, part.explodeOffset, itemProgress(part.staggerIndex), true);
      }
      for (const sensor of SENSORS_3D) {
        place(sensor.id, sensor.explodeOffset, itemProgress(sensor.staggerIndex), true);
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
        if (isolatedId ? part.id === isolatedId : part.role === 'component') {
          projectObj(part.id, 'part');
        }
      }
      for (const sensor of SENSORS_3D) {
        const visible = isolatedId
          ? sensor.id === isolatedId
          : activeSensorGroup === 'all' || sensor.group === activeSensorGroup;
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
      onClick={(e) => {
        e.stopPropagation();
        if (pointerStart.current && Math.hypot(e.clientX - pointerStart.current.x, e.clientY - pointerStart.current.y) >= 6) {
          return;
        }
        // Hidden parts still catch the ray, so a click that misses the one visible item counts as empty space.
        if (isolatedId) {
          if (!e.intersections.some((i) => resolveMeshTarget(i.object)?.id === isolatedId)) onSelectItem(null);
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
