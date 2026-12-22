import type { WorkOrder } from '../types';

export type TechVisualState = 'idle_sit' | 'walking_to_machine' | 'work_repair' | 'walking_to_bench';
export type Point = [number, number];

export interface RosterEntry {
  id: string;
  name: string;
  /** Pump the technician is working on, or null when they rest on the bench. */
  target: string | null;
  /** Bench seat index (0-2) for a resting technician; null while working. */
  seat: number | null;
}

export const BENCH_SEATS = 3;
const CLOSED = new Set(['selesai', 'dibatalkan']);

/**
 * Who is shown on the map and where they belong. A technician works on the pump of their newest open, assigned work
 * order that is on the map; everyone else rests. Working technicians are always shown; at most three resting ones are,
 * one per bench seat, in name order; a technician's seat stays put when someone else leaves the bench.
 */
export function buildRoster(
  technicians: readonly { id: string; name: string | null }[],
  workOrders: readonly WorkOrder[],
  pumpIds: readonly string[],
): RosterEntry[] {
  const onMap = new Set(pumpIds);
  const newest = new Map<string, WorkOrder>();
  for (const order of workOrders) {
    if (!order.technician_id || CLOSED.has(order.status) || !onMap.has(order.pump_id)) continue;
    const current = newest.get(order.technician_id);
    if (!current || order.created_at > current.created_at) newest.set(order.technician_id, order);
  }
  const byName = [...technicians].sort((a, b) => (a.name ?? a.id).localeCompare(b.name ?? b.id));
  const working = byName.filter((t) => newest.has(t.id))
    .map((t) => ({ id: t.id, name: t.name ?? t.id, target: newest.get(t.id)!.pump_id, seat: null }));
  // Each technician prefers the seat of their place in the name order, so others keep their seat when one leaves.
  const taken = new Set<number>();
  const resting = byName.map((t, order) => ({ t, order })).filter(({ t }) => !newest.has(t.id)).slice(0, BENCH_SEATS)
    .map(({ t, order }) => {
      let seat = order % BENCH_SEATS;
      while (taken.has(seat)) seat = (seat + 1) % BENCH_SEATS;
      taken.add(seat);
      return { id: t.id, name: t.name ?? t.id, target: null, seat };
    });
  return [...resting, ...working];
}

/** The technician's next visual state, from whether they have a machine to go to and whether they reached their goal. */
export function nextVisualState(current: TechVisualState, hasTarget: boolean, arrived: boolean): TechVisualState {
  if (hasTarget) {
    if (current === 'work_repair') return 'work_repair';
    if (current === 'walking_to_machine' && arrived) return 'work_repair';
    return 'walking_to_machine';
  }
  if (current === 'idle_sit') return 'idle_sit';
  if (current === 'walking_to_bench' && arrived) return 'idle_sit';
  return 'walking_to_bench';
}

/** Where a technician stands to work: in front of the plinth, slightly left of centre, inside the bay. */
export function standPoint(machine: Point): Point {
  return [machine[0] - 0.5, machine[1] + 1.45];
}

export interface Lanes {
  /** x of the free lane along the bench wall, outside every bay. */
  aisleX: number;
  /** z of the aisle to use for a point at z (the aisle in front of that row). */
  aisleZ: (z: number) => number;
}

/**
 * Floor route that keeps to the aisles: out to the aisle at the start, along it to the wall-side lane, along the lane to
 * the destination's aisle, then across and in. `machine` names the destination machine so its front aisle is used.
 */
export function routeBetween(from: Point, to: Point, lanes: Lanes, machine?: Point): Point[] {
  const fromAisle = lanes.aisleZ(from[1]);
  const toAisle = lanes.aisleZ(machine ? machine[1] : to[1]);
  const points: Point[] = [from, [from[0], fromAisle], [lanes.aisleX, fromAisle], [lanes.aisleX, toAisle], [to[0], toAisle], to];
  return points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6);
}

/** Total length of a route, in metres. */
export function routeLength(route: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < route.length; i += 1) total += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  return total;
}

/** Position and heading (radians, model faces +Z) at distance `d` along the route. */
export function pointAlong(route: readonly Point[], d: number): { point: Point; heading: number; done: boolean } {
  let left = Math.max(0, d);
  for (let i = 1; i < route.length; i += 1) {
    const [ax, az] = route[i - 1];
    const [bx, bz] = route[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (left <= len) {
      const f = len ? left / len : 1;
      return { point: [ax + (bx - ax) * f, az + (bz - az) * f], heading: Math.atan2(bx - ax, bz - az), done: false };
    }
    left -= len;
  }
  const last = route[route.length - 1];
  const prev = route[route.length - 2] ?? last;
  return { point: last, heading: Math.atan2(last[0] - prev[0], last[1] - prev[1]), done: true };
}
