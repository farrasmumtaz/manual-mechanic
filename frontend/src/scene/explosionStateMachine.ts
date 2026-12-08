export type ExplosionPhase = 'overview' | 'zooming' | 'opening' | 'exploded' | 'closing';

export const ZOOM_MS = 800;
export const OPEN_MS = 450;
export const STAGGER_MS = 80;
export const PART_OUT_MS = 380;
export const CLOSE_MS = 550;

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

/** Compute normalized [0..1] progress for a staggered item given elapsed ms since 'exploded' start. */
export function staggerProgress(elapsedMs: number, staggerIndex: number, reverse = false, totalReverseMs = CLOSE_MS): number {
  if (reverse) {
    const raw = 1 - elapsedMs / Math.max(1, totalReverseMs);
    return easeInOutCubic(raw);
  }
  const start = staggerIndex * STAGGER_MS;
  const local = (elapsedMs - start) / PART_OUT_MS;
  return easeOutCubic(local);
}

export interface ExplosionControllerState {
  phase: ExplosionPhase;
  targetPumpId: string | null;
  phaseStartMs: number;
  maxStaggerIndex: number;
}

export function createInitialExplosionState(): ExplosionControllerState {
  return { phase: 'overview', targetPumpId: null, phaseStartMs: 0, maxStaggerIndex: 8 };
}

export function transitionOpen(
  current: ExplosionControllerState,
  pumpId: string,
  nowMs: number,
  immediate = false,
): ExplosionControllerState {
  if (immediate) {
    return { ...current, phase: 'exploded', targetPumpId: pumpId, phaseStartMs: nowMs - 10_000 };
  }
  if (current.targetPumpId === pumpId && (current.phase === 'zooming' || current.phase === 'opening' || current.phase === 'exploded')) {
    return current;
  }
  return { ...current, phase: 'zooming', targetPumpId: pumpId, phaseStartMs: nowMs };
}

export function transitionClose(
  current: ExplosionControllerState,
  nowMs: number,
  immediate = false,
): ExplosionControllerState {
  if (current.phase === 'overview') return current;
  if (immediate) {
    return { ...current, phase: 'overview', targetPumpId: null, phaseStartMs: nowMs };
  }
  return { ...current, phase: 'closing', phaseStartMs: nowMs };
}

export function advancePhase(current: ExplosionControllerState, nowMs: number): ExplosionControllerState {
  const elapsed = nowMs - current.phaseStartMs;
  if (current.phase === 'zooming' && elapsed >= ZOOM_MS) {
    return { ...current, phase: 'opening', phaseStartMs: nowMs };
  }
  if (current.phase === 'opening' && elapsed >= OPEN_MS) {
    return { ...current, phase: 'exploded', phaseStartMs: nowMs };
  }
  if (current.phase === 'closing' && elapsed >= CLOSE_MS) {
    return { ...current, phase: 'overview', targetPumpId: null, phaseStartMs: nowMs };
  }
  return current;
}
