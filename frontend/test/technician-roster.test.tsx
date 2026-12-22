import { describe, expect, it } from 'vitest';
import { buildRoster, nextVisualState, routeBetween, standPoint } from '../src/scene/technicianRoster';
import type { WorkOrder } from '../src/types';

const wo = (id: string, pump: string, techId: string | null, status = 'terbuka', created = 1): WorkOrder => ({
  id, pump_id: pump, case_id: '', title: '', description: '', priority: 'sedang', status, technician: null,
  technician_id: techId, scheduled_at: null, part: '', created_at: created,
});
const techs = [{ id: 't1', name: 'Andi' }, { id: 't2', name: 'Budi' }, { id: 't3', name: 'Citra' }, { id: 't4', name: 'Dewi' }, { id: 't5', name: 'Eko' }];

describe('buildRoster', () => {
  it('sends a technician with an open, assigned work order to that machine', () => {
    const roster = buildRoster(techs, [wo('WO1', 'Pump-02', 't2')], ['Pump-01', 'Pump-02']);
    expect(roster.find((t) => t.id === 't2')?.target).toBe('Pump-02');
    expect(roster.filter((t) => t.target === null).every((t) => t.seat !== null)).toBe(true);
  });
  it('ignores finished, cancelled, unassigned and off-map work orders', () => {
    const roster = buildRoster(techs, [
      wo('a', 'Pump-01', 't1', 'selesai'), wo('b', 'Pump-01', 't2', 'dibatalkan'),
      wo('c', 'Pump-01', null), wo('d', 'Pump-99', 't3'),
    ], ['Pump-01']);
    expect(roster.every((t) => t.target === null)).toBe(true);
  });
  it('uses the newest open order when one technician has several', () => {
    const roster = buildRoster(techs, [wo('old', 'Pump-01', 't1', 'terbuka', 1), wo('new', 'Pump-02', 't1', 'terbuka', 5)], ['Pump-01', 'Pump-02']);
    expect(roster.find((t) => t.id === 't1')?.target).toBe('Pump-02');
  });
  it('seats at most three idle technicians, each on a different seat, and always shows working ones', () => {
    const roster = buildRoster(techs, [wo('x', 'Pump-01', 't5')], ['Pump-01']);
    const idle = roster.filter((t) => t.target === null);
    expect(idle).toHaveLength(3);
    expect(new Set(idle.map((t) => t.seat)).size).toBe(3);
    expect(roster.find((t) => t.id === 't5')?.seat).toBeNull();
  });
  it('keeps resting technicians on their seat when another one leaves the bench', () => {
    const before = buildRoster(techs.slice(0, 4), [wo('x', 'Pump-01', 't4')], ['Pump-01']);
    const after = buildRoster(techs.slice(0, 4), [wo('x', 'Pump-01', 't1')], ['Pump-01']);
    for (const id of ['t2', 't3']) expect(after.find((t) => t.id === id)?.seat).toBe(before.find((t) => t.id === id)?.seat);
  });
  it('is empty without technicians', () => {
    expect(buildRoster([], [wo('x', 'Pump-01', 't1')], ['Pump-01'])).toEqual([]);
  });
});

describe('nextVisualState', () => {
  it('walks out when a target appears and works on arrival', () => {
    expect(nextVisualState('idle_sit', true, false)).toBe('walking_to_machine');
    expect(nextVisualState('walking_to_machine', true, true)).toBe('work_repair');
  });
  it('walks back when released and sits on arrival', () => {
    expect(nextVisualState('work_repair', false, false)).toBe('walking_to_bench');
    expect(nextVisualState('walking_to_machine', false, false)).toBe('walking_to_bench');
    expect(nextVisualState('walking_to_bench', false, true)).toBe('idle_sit');
    expect(nextVisualState('walking_to_bench', true, false)).toBe('walking_to_machine');
  });
});

describe('routeBetween', () => {
  it('walks via the aisle in front of the machine row, never through a bay', () => {
    const machine: [number, number] = [0, 0];
    const stand = standPoint(machine);
    const route = routeBetween([-6, 1], stand, { aisleX: -5.5, aisleZ: (z) => z + 2.15 }, machine);
    expect(route[0]).toEqual([-6, 1]);
    expect(route[route.length - 1]).toEqual(stand);
    for (const [x, z] of route.slice(1, -1)) {
      const insideBay = Math.abs(x - machine[0]) < 1.6 && Math.abs(z - machine[1]) < 1.7;
      expect(insideBay).toBe(false);
    }
  });
});
