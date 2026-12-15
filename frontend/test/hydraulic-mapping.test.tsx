import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_ML_FEATURES_EXPECTED, PARTS_3D, SENSORS_3D } from '../src/scene/hydraulicConfig';
import {
  CLOSE_MS,
  OPEN_MS,
  ZOOM_MS,
  advancePhase,
  createInitialExplosionState,
  transitionClose,
  transitionOpen,
} from '../src/scene/explosionStateMachine';
import { componentStatusFromMl } from '../src/scene/useHydraulicMlData';

const EXPECTED_UCI_SENSORS = [
  'PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6',
  'EPS1', 'FS1', 'FS2', 'TS1', 'TS2', 'TS3', 'TS4',
  'VS1', 'CE', 'CP', 'SE',
];

describe('ML 34-feature / 17-sensor mapping, GLB nodes, and explosion state machine', () => {
  it('maps all 17 UCI sensors and 34 ML features (mean + std) with zero unmapped features', () => {
    expect(SENSORS_3D).toHaveLength(17);
    expect(SENSORS_3D.map((s) => s.key)).toEqual(expect.arrayContaining(EXPECTED_UCI_SENSORS));

    const expectedFeatures = EXPECTED_UCI_SENSORS.flatMap((s) => [`${s}_mean`, `${s}_std`]);
    expect(ALL_ML_FEATURES_EXPECTED).toHaveLength(34);
    expect(ALL_ML_FEATURES_EXPECTED).toEqual(expect.arrayContaining(expectedFeatures));
  });

  it('verifies hydraulic-unit-detailed.glb is CSP-safe (no Draco worker) with all 29 named nodes and 0 images', () => {
    const asset = readFileSync('public/models/hydraulic-unit-detailed.glb');
    expect(asset.toString('ascii', 0, 4)).toBe('glTF');
    const jsonLength = asset.readUInt32LE(12);
    const gltf = JSON.parse(asset.subarray(20, 20 + jsonLength).toString('utf8')) as {
      extensionsRequired?: string[];
      images?: unknown[];
      nodes: { name: string }[];
    };
    expect(gltf.extensionsRequired ?? []).not.toContain('KHR_draco_mesh_compression');
    expect(gltf.images ?? []).toHaveLength(0);

    const nodeNames = new Set(gltf.nodes.map((n) => n.name));
    for (const part of PARTS_3D) expect(nodeNames.has(part.id)).toBe(true);
    for (const sensor of SENSORS_3D) expect(nodeNames.has(sensor.id)).toBe(true);
  });

  it('transitions cleanly through overview -> zooming -> opening -> exploded -> closing -> overview and guards rapid clicks', () => {
    let state = createInitialExplosionState();
    expect(state.phase).toBe('overview');

    state = transitionOpen(state, 'Pump-03', 1000, false);
    expect(state.phase).toBe('zooming');
    expect(state.targetPumpId).toBe('Pump-03');

    // Rapid repeated click on same unit must not reset state
    const repeated = transitionOpen(state, 'Pump-03', 1100, false);
    expect(repeated).toBe(state);

    state = advancePhase(state, 1000 + ZOOM_MS);
    expect(state.phase).toBe('opening');

    state = advancePhase(state, 1000 + ZOOM_MS + OPEN_MS);
    expect(state.phase).toBe('exploded');

    state = transitionClose(state, 5000, false);
    expect(state.phase).toBe('closing');

    state = advancePhase(state, 5000 + CLOSE_MS);
    expect(state.phase).toBe('overview');
    expect(state.targetPumpId).toBeNull();

    // Immediate mode (skipAnimation / reducedMotion) jumps directly
    const jumped = transitionOpen(state, 'Pump-01', 6000, true);
    expect(jumped.phase).toBe('exploded');
    const closedImmediately = transitionClose(jumped, 6100, true);
    expect(closedImmediately.phase).toBe('overview');
  });

  it('keeps unpredicted mechanical parts strictly neutral', () => {
    const mockStatus = {
      state: 'kritis' as const,
      components: {
        pump: { level: 2, severity: 1, confidence: 0.95, p_degraded: 0.98, probs: {} },
      },
    };
    expect(componentStatusFromMl('pump', mockStatus).level).toBe('kritis');
    expect(componentStatusFromMl(null, mockStatus).level).toBe('neutral');
  });
});
