import { Html } from '@react-three/drei';
import { useLoader, useThree } from '@react-three/fiber';
import { Component, Suspense, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { Euler, Group, Mesh, Quaternion, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Tab } from '../navigation';
import { ZONES, zoneLayout, zonePads, type ZoneConfig, type ZoneId, type ZonePlacement } from '../scene/facilityZones';
import './facility-overview.css';

const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`;

/** Renders nothing when a model is missing or broken, instead of taking the map down. */
class ZoneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

const optimized = new WeakMap<Object3D, Group>();

/**
 * One mesh per material instead of one per part (the warehouse alone has 191 parts), so the rooms stay cheap to
 * draw. Nothing in the copy catches a click: machines behind or beside a room stay clickable.
 */
export function optimizeModel(source: Object3D): Group {
  const cached = optimized.get(source);
  if (cached) return cached;
  source.updateMatrixWorld(true);
  const byMaterial = new Map<Material, BufferGeometry[]>();
  source.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    // The models are flat coloured, and parts can only be merged when they carry the same attributes.
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    geometry.applyMatrix4(mesh.matrixWorld);
    byMaterial.set(mesh.material, [...(byMaterial.get(mesh.material) ?? []), geometry]);
  });
  const group = new Group();
  for (const [material, parts] of byMaterial) {
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!geometry) continue;
    const mesh = new Mesh(geometry, material);
    const glass = material.transparent;
    // Glass keeps its own opacity, but must not hide the desk behind it or throw a solid shadow.
    if (glass) material.depthWrite = false;
    mesh.castShadow = !glass;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    group.add(mesh);
  }
  optimized.set(source, group);
  return group;
}

/** Where the person goes, in room coordinates: the GLB's anchor, or the fallback when it has none. */
export function anchorPose(room: Object3D, zone: ZoneConfig): { position: Vector3; quaternion: Quaternion } {
  const node = room.getObjectByName(zone.anchor);
  if (!node) return { position: new Vector3(...zone.fallback.position), quaternion: new Quaternion().setFromEuler(new Euler(0, zone.fallback.rotationY, 0)) };
  node.updateWorldMatrix(true, false);
  return { position: node.getWorldPosition(new Vector3()), quaternion: node.getWorldQuaternion(new Quaternion()) };
}

/** How much of their own colour the rooms keep in dark mode, so pale floors do not outshine the machines. */
const DARK_TINT = 0.4;

export function tintModel(model: Object3D, dark: boolean) {
  model.traverse((object) => {
    const material = (object as Mesh).material as MeshStandardMaterial | undefined;
    if (!material?.color) return;
    material.userData.dayColor ??= material.color.getHex();
    material.color.setHex(material.userData.dayColor as number);
    if (dark) material.color.multiplyScalar(DARK_TINT);
  });
}

function Model({ name, dark }: { name: string; dark: boolean }) {
  const { scene } = useLoader(GLTFLoader, modelUrl(name));
  const { gl, invalidate } = useThree();
  const model = useMemo(() => optimizeModel(scene), [scene]);
  useLayoutEffect(() => { tintModel(model, dark); invalidate(); }, [model, dark, invalidate]);
  // Shadows are drawn on request only, so ask for them once the model is in.
  useLayoutEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, model]);
  return <primitive object={model} />;
}

function Person({ zone, dark }: { zone: ZoneConfig; dark: boolean }) {
  const room = useLoader(GLTFLoader, modelUrl(zone.room));
  const pose = useMemo(() => anchorPose(room.scene, zone), [room.scene, zone]);
  return <group position={pose.position} quaternion={pose.quaternion}><Model name={zone.person} dark={dark} /></group>;
}

function Zone({ zone, placement, dark }: { zone: ZoneConfig; placement: ZonePlacement; dark: boolean }) {
  return (
    <group position={[placement.x, 0, placement.z]} rotation={[0, placement.rotationY, 0]}>
      <ZoneBoundary><Suspense fallback={null}><Model name={zone.room} dark={dark} /></Suspense></ZoneBoundary>
      <ZoneBoundary><Suspense fallback={null}><Person zone={zone} dark={dark} /></Suspense></ZoneBoundary>
    </group>
  );
}

/** The warehouse and the two offices beside the machine floor. Render inside a FadeGroup so they leave with the rest of the plant. */
export function FacilityZones({ slabW, slabD, dark }: { slabW: number; slabD: number; dark: boolean }) {
  const layout = zoneLayout(slabW, slabD);
  return (
    <>
      {zonePads(slabW, slabD).map(({ x, z, w, d }, i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, -0.18, 0]} receiveShadow raycast={() => undefined}><boxGeometry args={[w, 0.3, d]} /><meshStandardMaterial color={dark ? '#232b31' : '#aabec2'} /></mesh>
          <mesh position={[0, -0.01, 0]} receiveShadow raycast={() => undefined}><boxGeometry args={[w - 0.2, 0.08, d - 0.2]} /><meshStandardMaterial color={dark ? '#262c31' : '#b6bab4'} /></mesh>
        </group>
      ))}
      {ZONES.map((zone) => <Zone key={zone.id} zone={zone} placement={layout[zone.id]} dark={dark} />)}
    </>
  );
}

export interface ZonePage { id: Tab; label: string }

type LabelProps = { zone: ZoneConfig; active: boolean; pages: ZonePage[]; onSelect: (id: ZoneId) => void; onOpenPage?: (page: Tab) => void };

export function ZoneLabelContent({ zone, active, pages, onSelect, onOpenPage }: LabelProps) {
  const links = onOpenPage ? zone.pages.flatMap((id) => pages.filter((page) => page.id === id)) : [];
  return (
    <div className="zone-label">
      <button type="button" className="unit-chip zone-chip" aria-pressed={active} onClick={(event) => { event.stopPropagation(); onSelect(zone.id); }}>{zone.label}</button>
      {active && links.map((page) => <button key={page.id} type="button" className="unit-chip zone-link" onClick={(event) => { event.stopPropagation(); onOpenPage?.(page.id); }}>{page.label}</button>)}
    </div>
  );
}

/** Room names floating above the rooms, at the same size however far the map is zoomed in. */
export function ZoneLabels({ slabW, slabD, active, phone, ...props }: Omit<LabelProps, 'zone' | 'active'> & { slabW: number; slabD: number; active: ZoneId | null; phone: boolean }) {
  const layout = zoneLayout(slabW, slabD);
  return <>{ZONES.map((zone) => {
    const { x, z, w, height, rotationY } = layout[zone.id];
    // A phone cuts the offices off at the left edge, so their names move to the side next to the machines.
    const labelX = phone && rotationY && active !== zone.id ? x + w / 2 : x;
    return (
      <Html key={zone.id} position={[labelX, height + 0.5, z]} center zIndexRange={[active === zone.id ? 19 : 4, 0]}>
        <ZoneLabelContent zone={zone} active={active === zone.id} {...props} />
      </Html>
    );
  })}</>;
}
