import { useAnimations } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useQuery } from '@tanstack/react-query';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { api } from '../api';
import { queryClient } from '../queryClient';
import {
  buildRoster, nextVisualState, pointAlong, routeBetween, routeLength, standPoint,
  type Lanes, type Point, type RosterEntry, type TechVisualState,
} from '../scene/technicianRoster';

const BASE = import.meta.env.BASE_URL;
const TECH_URL = `${BASE}models/technician.glb`;
const BENCH_URL = `${BASE}models/rest_bench.glb`;
const WALK_SPEED = 1.15; // m/s
const FADE_S = 0.35;
/** Used when the bench GLB has no seat_slot anchors (bench-local x/z). */
const FALLBACK_SEATS: Point[] = [[-0.7, -0.03], [0, -0.03], [0.7, -0.03]];

export interface CrewLayout {
  machines: { id: string; position: Point }[];
  bench: { position: Point; rotationY: number };
  lanes: Lanes;
}

/** Nothing the crew renders may catch a click: HPU units underneath stay clickable. */
function ignoreRaycast(root: Object3D) {
  root.traverse((object) => { object.raycast = () => undefined; });
}

/** Renders nothing when a crew model is missing or broken, instead of taking the map down. */
class CrewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

function useSeats(layout: CrewLayout) {
  const bench = useLoader(GLTFLoader, BENCH_URL);
  return useMemo(() => {
    const local = [1, 2, 3].map((i, index) => {
      const node = bench.scene.getObjectByName(`seat_slot_${i}`);
      if (!node) return FALLBACK_SEATS[index];
      const p = node.getWorldPosition(new Vector3());
      return [p.x, p.z] as Point;
    });
    const { position: [bx, bz], rotationY: r } = layout.bench;
    const toWorld = ([x, z]: Point): Point => [bx + x * Math.cos(r) + z * Math.sin(r), bz - x * Math.sin(r) + z * Math.cos(r)];
    const forward: Point = [Math.sin(r), Math.cos(r)];
    return local.map((p) => {
      const seat = toWorld(p);
      return { seat, front: [seat[0] + forward[0] * 0.65, seat[1] + forward[1] * 0.65] as Point, heading: r };
    });
  }, [bench.scene, layout.bench]);
}

function Bench({ layout }: { layout: CrewLayout }) {
  const bench = useLoader(GLTFLoader, BENCH_URL);
  const scene = useMemo(() => {
    const copy = bench.scene.clone(true);
    copy.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    ignoreRaycast(copy);
    return copy;
  }, [bench.scene]);
  return <primitive object={scene} position={[layout.bench.position[0], 0.04, layout.bench.position[1]]} rotation={[0, layout.bench.rotationY, 0]} />;
}

const blobGeometry = new CircleGeometry(0.26, 20);
const blobMaterial = new MeshBasicMaterial({ color: '#0b0e10', transparent: true, opacity: 0.28, depthWrite: false });

function Technician({ entry, layout, seats, reducedMotion }: {
  entry: RosterEntry; layout: CrewLayout; seats: ReturnType<typeof useSeats>; reducedMotion: boolean;
}) {
  const gltf = useLoader(GLTFLoader, TECH_URL);
  const body = useMemo(() => {
    const copy = cloneSkinned(gltf.scene);
    ignoreRaycast(copy);
    return copy;
  }, [gltf.scene]);
  const group = useRef<Group>(null);
  const { actions } = useAnimations(gltf.animations, group);
  const { invalidate } = useThree();

  const machine = entry.target ? layout.machines.find((m) => m.id === entry.target)?.position ?? null : null;
  const seat = seats[entry.seat ?? 0];
  const goal: Point = machine ? standPoint(machine) : seat.seat;
  // The seat's coordinates are part of the key, so a moved bench moves the technicians sitting on it.
  const goalKey = machine ? `m:${entry.target}` : `s:${entry.seat}:${seat.seat[0].toFixed(2)},${seat.seat[1].toFixed(2)}`;

  const sim = useRef<{ state: TechVisualState; pos: Point; heading: number; route: Point[] | null; dist: number; key: string; clip: string | null; front: Point } | null>(null);
  if (!sim.current) {
    sim.current = machine
      ? { state: 'work_repair', pos: goal, heading: Math.PI, route: null, dist: 0, key: goalKey, clip: null, front: seat.front }
      : { state: 'idle_sit', pos: seat.seat, heading: seat.heading, route: null, dist: 0, key: goalKey, clip: null, front: seat.front };
  }

  const play = (clip: string) => {
    const s = sim.current!;
    if (s.clip === clip) return;
    const next = actions[clip];
    const prev = s.clip ? actions[s.clip] : null;
    if (!next) return;
    next.reset().setEffectiveTimeScale(reducedMotion ? 0 : 1).fadeIn(prev ? FADE_S : 0).play();
    prev?.fadeOut(FADE_S);
    s.clip = clip;
  };

  useEffect(() => { invalidate(); }, [goalKey, invalidate]);

  useFrame((_, delta) => {
    const s = sim.current!;
    const g = group.current;
    if (!g) return;
    if (s.key !== goalKey) {
      s.key = goalKey;
      const seated = s.route === null && s.state === 'idle_sit';
      if (seated && !machine) {
        // Still resting, only the seat moved: sit straight down on the new seat.
        s.pos = seat.seat; s.heading = seat.heading; s.front = seat.front;
      } else {
        s.state = nextVisualState(s.state, !!machine, false);
        const from: Point = seated ? s.front : s.pos;
        s.route = machine ? routeBetween(from, goal, layout.lanes, machine) : routeBetween(from, seat.front, layout.lanes);
        s.dist = 0;
      }
    }
    if (s.route && (reducedMotion || routeLength(s.route) < 1e-3)) s.dist = Infinity;
    if (s.route) {
      s.dist += WALK_SPEED * Math.min(delta, 0.1);
      const at = pointAlong(s.route, s.dist);
      s.pos = at.point;
      s.heading = at.heading;
      if (at.done) {
        s.route = null;
        s.state = nextVisualState(s.state, !!machine, true);
        if (s.state === 'idle_sit') { s.pos = seat.seat; s.heading = seat.heading; s.front = seat.front; }
        if (s.state === 'work_repair') s.heading = Math.PI;
      }
    }
    play(s.state === 'idle_sit' ? 'idle_sit' : s.state === 'work_repair' ? 'work_repair' : 'walk');
    g.position.set(s.pos[0], 0.04, s.pos[1]);
    g.rotation.y = s.heading;
    if (!reducedMotion) invalidate();
  });

  return (
    <group ref={group}>
      <primitive object={body} />
      <mesh geometry={blobGeometry} material={blobMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} raycast={() => undefined} />
    </group>
  );
}

function CrewMembers({ layout, reducedMotion }: { layout: CrewLayout; reducedMotion: boolean }) {
  const seats = useSeats(layout);
  const technicians = useQuery({ queryKey: ['crew', 'technicians'], queryFn: ({ signal }) => api.technicians(signal), refetchInterval: 60_000, retry: false }, queryClient);
  const orders = useQuery({ queryKey: ['crew', 'work-orders'], queryFn: ({ signal }) => api.workOrders(signal), refetchInterval: 20_000, retry: false }, queryClient);
  const pumpIds = useMemo(() => layout.machines.map((m) => m.id), [layout.machines]);
  const roster = useMemo(
    () => buildRoster(technicians.data ?? [], orders.data ?? [], pumpIds),
    [technicians.data, orders.data, pumpIds],
  );
  return <>{roster.map((entry) => <Technician key={entry.id} entry={entry} layout={layout} seats={seats} reducedMotion={reducedMotion} />)}</>;
}

/** The rest bench plus one animated technician per roster entry, driven by real work-order assignments. */
export function TechnicianCrew({ layout, reducedMotion }: { layout: CrewLayout; reducedMotion: boolean }) {
  return (
    <CrewBoundary>
      <Suspense fallback={null}>
        <Bench layout={layout} />
        <CrewMembers layout={layout} reducedMotion={reducedMotion} />
      </Suspense>
    </CrewBoundary>
  );
}
