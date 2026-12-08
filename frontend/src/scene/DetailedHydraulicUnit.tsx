import { Html, Line } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Mesh, MeshStandardMaterial, Vector3 } from 'three';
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

const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`;
const MODEL_URL = `${import.meta.env.BASE_URL}models/hydraulic-unit-detailed.glb`;

export type SelectedSceneItem =
  | { kind: 'part'; id: string }
  | { kind: 'sensor'; id: string }
  | null;

export default function DetailedHydraulicUnit({
  phase,
  phaseStartMs,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  onSelectItem,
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
  reducedMotion: boolean;
  skipAnimation: boolean;
}) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    loader.setDRACOLoader(draco);
  });

  const { invalidate } = useThree();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  // Clone scene + materials once so status tinting never leaks across units
  const { scene, basePositions } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const bases = new Map<string, Vector3>();
    clone.traverse((obj) => {
      if (obj.name) bases.set(obj.name, obj.position.clone());
      if (obj instanceof Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((m) => m.clone())
          : obj.material.clone();
      }
    });
    return { scene: clone, basePositions: bases };
  }, [gltf.scene]);

  // Apply ML status emissive/color highlights only when status or selection changes (never per frame)
  useEffect(() => {
    const applyTint = (objName: string, hex: string, isSelected: boolean, isHovered: boolean, neutral: boolean) => {
      const obj = scene.getObjectByName(objName);
      if (!obj) return;
      obj.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!(m instanceof MeshStandardMaterial)) continue;
          if (!neutral) {
            m.emissive.set(hex);
            m.emissiveIntensity = isSelected ? 0.55 : isHovered ? 0.38 : 0.16;
          } else {
            m.emissive.set(isSelected ? '#2563eb' : isHovered ? '#3b82f6' : '#000000');
            m.emissiveIntensity = isSelected ? 0.35 : isHovered ? 0.2 : 0;
          }
        }
      });
    };

    for (const part of PARTS_3D) {
      const st = partsState[part.id];
      const hex = STATUS_COLORS[st?.status ?? 'neutral'];
      const isSel = selectedItem?.kind === 'part' && selectedItem.id === part.id;
      applyTint(part.id, hex, isSel, hoveredId === part.id, st?.status === 'neutral');
    }
    for (const sensor of SENSORS_3D) {
      const st = sensorsState[sensor.id];
      const hex = STATUS_COLORS[st?.status ?? 'unavailable'];
      const isSel = selectedItem?.kind === 'sensor' && selectedItem.id === sensor.id;
      applyTint(sensor.id, hex, isSel, hoveredId === sensor.id, false);
    }
    invalidate();
  }, [scene, partsState, sensorsState, selectedItem, hoveredId, invalidate]);

  // Ref-driven animation loop: zero React setState inside useFrame!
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
    invalidate();
  }, [phase, phaseStartMs, reducedMotion, skipAnimation, scene, basePositions, invalidate]);

  useFrame(() => {
    if (reducedMotion || skipAnimation) return;
    const nowMs = performance.now();
    const elapsed = Math.max(0, nowMs - phaseStartMs);
    let needsMore = false;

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

    if (needsMore) invalidate();
  });

  const showLabels = phase === 'exploded';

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
      position={[0, 0.17, 0]}
      onPointerDown={(e) => {
        pointerStart.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        const hit = resolveMeshTarget(e.object);
        if (hit) setHoveredId(hit.id);
      }}
      onPointerOut={() => setHoveredId(null)}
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

      {/* Leader lines & uncluttered grouped labels in exploded phase */}
      {showLabels && PARTS_3D.filter((p) => p.role === 'component').map((part) => {
        const base = basePositions.get(part.id);
        if (!base) return null;
        const pos: [number, number, number] = [
          base.x + part.explodeOffset[0],
          base.y + part.explodeOffset[1],
          base.z + part.explodeOffset[2],
        ];
        const st = partsState[part.id];
        const color = STATUS_COLORS[st?.status ?? 'normal'];
        const isSel = selectedItem?.kind === 'part' && selectedItem.id === part.id;
        return (
          <group key={part.id}>
            <Line points={[[base.x, base.y, base.z], pos]} color={color} lineWidth={1.5} dashed dashScale={8} />
            <Html position={[pos[0], pos[1] + 0.34, pos[2]]} center zIndexRange={[12, 0]}>
              <button
                type="button"
                className={`component-chip ${isSel ? 'is-selected' : ''}`}
                data-state={st?.status ?? 'normal'}
                aria-pressed={isSel}
                onClick={(ev) => { ev.stopPropagation(); onSelectItem({ kind: 'part', id: part.id }); }}
              >
                <span aria-hidden="true">{st?.status === 'kritis' ? '✖' : st?.status === 'waspada' ? '▲' : st?.status === 'unavailable' ? '◆' : '●'}</span>{' '}
                {part.label.split(' (')[0]}
              </button>
            </Html>
          </group>
        );
      })}

      {showLabels && SENSORS_3D.map((sensor) => {
        const isGroupVisible = activeSensorGroup === 'all' || sensor.group === activeSensorGroup;
        const isSel = selectedItem?.kind === 'sensor' && selectedItem.id === sensor.id;
        const isHov = hoveredId === sensor.id;
        if (!isGroupVisible && !isSel && !isHov) return null;

        const base = basePositions.get(sensor.id);
        if (!base) return null;
        const pos: [number, number, number] = [
          base.x + sensor.explodeOffset[0],
          base.y + sensor.explodeOffset[1],
          base.z + sensor.explodeOffset[2],
        ];
        const st = sensorsState[sensor.id];
        const color = STATUS_COLORS[st?.status ?? 'normal'];
        return (
          <group key={sensor.id}>
            <Line points={[[base.x, base.y, base.z], pos]} color={color} lineWidth={1} />
            <Html position={[pos[0], pos[1] + 0.16, pos[2]]} center zIndexRange={[10, 0]}>
              <button
                type="button"
                className={`sensor-chip ${isSel ? 'is-selected' : ''}`}
                data-state={st?.status ?? 'normal'}
                aria-pressed={isSel}
                onClick={(ev) => { ev.stopPropagation(); onSelectItem({ kind: 'sensor', id: sensor.id }); }}
              >
                <strong>{sensor.key}</strong>
                {st?.mean != null ? ` ${st.mean} ${sensor.unit}` : ''}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
