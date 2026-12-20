export type ExplosionPhase = 'overview' | 'zooming' | 'opening' | 'exploded' | 'closing';

export const ZOOM_MS = 800;
export const OPEN_MS = 450;
export const STAGGER_MS = 70;
export const PART_OUT_MS = 560;
/** Highest staggerIndex used by PARTS_3D / SENSORS_3D. */
export const MAX_STAGGER_INDEX = 8;
/** Closing: parts return one by one in reverse order, then the guard shells close. */
export const CLOSE_STAGGER_MS = 40;
export const PART_IN_MS = 420;
export const SHELL_CLOSE_MS = 380;
export const CLOSE_MS = MAX_STAGGER_INDEX * CLOSE_STAGGER_MS + PART_IN_MS + SHELL_CLOSE_MS - 140;
/** The factory floor, walls and other machines fade out while the camera zooms in, and back in on close. */
export const ENV_FADE_MS = 600;
/** Parts rise by this much (model units) at mid-flight, so they lift out instead of sliding. */
export const PART_LIFT = 0.14;

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

/** Ease-out with a small overshoot, for parts settling into their exploded spot. */
export function easeOutBack(t: number, overshoot = 1.25): number {
  const x = Math.max(0, Math.min(1, t)) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

/**
 * Normalized progress for a staggered item. Opening: elapsed ms since 'exploded' start, items leave in
 * staggerIndex order with a soft overshoot. Closing: elapsed ms since 'closing' start, items return in
 * reverse order. `totalReverseMs` is kept for callers of the old signature and no longer used.
 */
export function staggerProgress(elapsedMs: number, staggerIndex: number, reverse = false, totalReverseMs = CLOSE_MS): number {
  void totalReverseMs;
  if (reverse) {
    const start = (MAX_STAGGER_INDEX - Math.min(staggerIndex, MAX_STAGGER_INDEX)) * CLOSE_STAGGER_MS;
    return 1 - easeInOutCubic((elapsedMs - start) / PART_IN_MS);
  }
  const start = staggerIndex * STAGGER_MS;
  const local = (elapsedMs - start) / PART_OUT_MS;
  if (local <= 0) return 0;
  if (local >= 1) return 1;
  return easeOutBack(local);
}

/** Guard shells: slide open during 'opening', close at the end of 'closing' once the parts are back. */
export function shellProgress(phase: ExplosionPhase, elapsedMs: number): number {
  if (phase === 'overview' || phase === 'zooming') return 0;
  if (phase === 'opening') return easeInOutCubic(elapsedMs / OPEN_MS);
  if (phase === 'closing') return 1 - easeInOutCubic((elapsedMs - (CLOSE_MS - SHELL_CLOSE_MS)) / SHELL_CLOSE_MS);
  return 1;
}

/** Upward arc (0 at both ends) added to a part's path so it lifts out of the unit. */
export function liftArc(progress: number): number {
  return Math.sin(Math.PI * Math.max(0, Math.min(1, progress))) * PART_LIFT;
}

/** Opacity of the factory surroundings for the current phase. */
export function environmentOpacity(phase: ExplosionPhase, elapsedMs: number): number {
  if (phase === 'overview') return 1;
  if (phase === 'zooming') return 1 - easeInOutCubic(elapsedMs / ENV_FADE_MS);
  if (phase === 'closing') return easeInOutCubic((elapsedMs - (CLOSE_MS - ENV_FADE_MS)) / ENV_FADE_MS);
  return 0;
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
