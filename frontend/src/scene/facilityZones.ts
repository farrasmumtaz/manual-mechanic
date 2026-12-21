import type { Tab } from '../navigation';

export type ZoneId = 'warehouse' | 'supervisor' | 'owner';

type Vec3 = [number, number, number];

export interface ZoneConfig {
  id: ZoneId;
  label: string;
  room: string;
  person: string;
  /** Empty in the room GLB that marks where the person stands or sits. */
  anchor: string;
  /** Room-local spot and turn used when the anchor is missing from the GLB. */
  fallback: { position: Vec3; rotationY: number };
  /** Room size in metres before it is turned: width (x), depth (z), height (y). */
  size: Vec3;
  /** Pages this room leads to; the map drops the ones the user may not open. */
  pages: Tab[];
}

export const ZONES: ZoneConfig[] = [
  {
    id: 'warehouse', label: 'Gudang', room: 'warehouse', person: 'warehouse_staff', anchor: 'warehouse_staff_slot',
    fallback: { position: [2.68, 0.06, 1.52], rotationY: 0 }, size: [9.2, 6.4, 3.66], pages: ['inventaris', 'pengadaan'],
  },
  {
    id: 'supervisor', label: 'R. Supervisor', room: 'supervisor_office', person: 'supervisor', anchor: 'supervisor_seat_slot',
    fallback: { position: [0.02, 0.06, -0.88], rotationY: Math.PI }, size: [5.2, 4.42, 2.81], pages: ['kasus', 'tugas'],
  },
  {
    id: 'owner', label: 'R. Owner', room: 'owner_office', person: 'owner', anchor: 'owner_seat_slot',
    fallback: { position: [0, 0.06, -1.04], rotationY: Math.PI }, size: [5.8, 4.8, 3.01], pages: ['tim'],
  },
];

export interface Rect { x: number; z: number; w: number; d: number }
export interface ZonePlacement extends Rect { rotationY: number; height: number }
export interface SiteBounds { minX: number; maxX: number; minZ: number; maxZ: number }

/** Clear strip between the machine floor and a room, and between two rooms. */
const GAP = 0.3;
/** Floor showing around a room. */
export const PAD_MARGIN = 0.25;

/**
 * Rooms stand outside the machine floor: the warehouse along the back edge, the two offices along the left
 * edge with their open side facing the machines. They grow outward, so more machines never run into them.
 */
export function zoneLayout(slabW: number, slabD: number): Record<ZoneId, ZonePlacement> {
  const [warehouse, supervisor, owner] = ZONES.map((zone) => zone.size);
  const left = -slabW / 2 - GAP;
  const back = -slabD / 2;
  return {
    warehouse: { x: slabW / 2 - warehouse[0] / 2 - PAD_MARGIN, z: back - GAP - warehouse[1] / 2, w: warehouse[0], d: warehouse[1], height: warehouse[2], rotationY: 0 },
    // Turned a quarter: the room's depth runs along x and its width along z.
    supervisor: { x: left - supervisor[1] / 2, z: back + PAD_MARGIN + supervisor[0] / 2, w: supervisor[1], d: supervisor[0], height: supervisor[2], rotationY: Math.PI / 2 },
    owner: { x: left - owner[1] / 2, z: back + PAD_MARGIN + supervisor[0] + GAP + owner[0] / 2, w: owner[1], d: owner[0], height: owner[2], rotationY: Math.PI / 2 },
  };
}

/** Extra floor under the rooms, flush with the edge of the machine floor. */
export function zonePads(slabW: number, slabD: number): Rect[] {
  const { warehouse, supervisor, owner } = zoneLayout(slabW, slabD);
  const span = (minX: number, maxX: number, minZ: number, maxZ: number): Rect => ({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ });
  return [
    span(warehouse.x - warehouse.w / 2 - PAD_MARGIN, warehouse.x + warehouse.w / 2 + PAD_MARGIN, warehouse.z - warehouse.d / 2 - PAD_MARGIN, -slabD / 2),
    span(owner.x - owner.w / 2 - PAD_MARGIN, -slabW / 2, supervisor.z - supervisor.d / 2 - PAD_MARGIN, owner.z + owner.d / 2 + PAD_MARGIN),
  ];
}

export function siteBounds(slabW: number, slabD: number): SiteBounds {
  const rects = [{ x: 0, z: 0, w: slabW, d: slabD }, ...zonePads(slabW, slabD)];
  return {
    minX: Math.min(...rects.map((r) => r.x - r.w / 2)), maxX: Math.max(...rects.map((r) => r.x + r.w / 2)),
    minZ: Math.min(...rects.map((r) => r.z - r.d / 2)), maxZ: Math.max(...rects.map((r) => r.z + r.d / 2)),
  };
}

const corners = ({ x, z, w, d }: Rect, height: number): Vec3[] => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [0, height].map((y): Vec3 => [x + sx * w / 2, y, z + sz * d / 2])));

/** Corners [x, y, z] of the machine floor alone, which is what a phone-sized map frames. */
export const floorCorners = (slabW: number, slabD: number): Vec3[] => corners({ x: 0, z: 0, w: slabW, d: slabD }, 2.5);

/** Corners [x, y, z] of everything a full-sized overview keeps in view. */
export function siteCorners(slabW: number, slabD: number): Vec3[] {
  return [
    ...floorCorners(slabW, slabD),
    ...zonePads(slabW, slabD).flatMap((pad) => corners(pad, 0)),
    ...Object.values(zoneLayout(slabW, slabD)).flatMap((zone) => corners(zone, zone.height)),
  ];
}

/** Screen position (right, up) in metres of a point seen from `heading`; `rise` and `run` are the sine and cosine of the camera height. */
export function project([x, y, z]: Vec3, heading: number, rise: number, run: number): [number, number] {
  return [x * Math.cos(heading) - z * Math.sin(heading), -(x * Math.sin(heading) + z * Math.cos(heading)) * rise + y * run];
}

/** Ground point that sits in the middle of the whole site when seen from `heading`. */
export function siteCenter(corners: Vec3[], heading: number, rise: number, run: number): [number, number] {
  const points = corners.map((corner) => project(corner, heading, rise, run));
  const middle = (axis: 0 | 1) => (Math.min(...points.map((p) => p[axis])) + Math.max(...points.map((p) => p[axis]))) / 2;
  const right = middle(0), away = middle(1) / rise;
  return [right * Math.cos(heading) - away * Math.sin(heading), -right * Math.sin(heading) - away * Math.cos(heading)];
}

/** Half the width and height, in metres, needed to see every corner with `center` in the middle of the view. */
export function siteHalfExtent(corners: Vec3[], center: [number, number], heading: number, rise: number, run: number): [number, number] {
  const [cx, cy] = project([center[0], 0, center[1]], heading, rise, run);
  const points = corners.map((corner) => project(corner, heading, rise, run));
  return [Math.max(...points.map((p) => Math.abs(p[0] - cx))), Math.max(...points.map((p) => Math.abs(p[1] - cy)))];
}
