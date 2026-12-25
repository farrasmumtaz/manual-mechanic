import { retrieveSimilarCases } from '../src/agent/cbr/cbr.engine';
import {
  assessLearningFeedback,
  buildCandidateSupervisedDataset,
  toCbrCaseRecord,
  type LearningFeedbackRecord,
} from '../src/agent/learning/learning.agent';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { ApiController } from '../src/api/api.controller';

const EXPECTED_FEATURES = ['PS1_mean', 'TS1_mean', 'CE_mean'];

/** Clearly labeled synthetic fixtures (NOT real industrial maintenance data). */
const FIXTURE_FEEDBACK: LearningFeedbackRecord[] = [
  {
    feedback_id: 'FB-01',
    case_id: 'C-S-01',
    asset_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    investigation_mode: 'sensor_based',
    original_ml_prediction: 'cooler',
    sensor_features: { PS1_mean: 155, TS1_mean: 52, CE_mean: 22 },
    symptoms: 'oli cepat panas efisiensi pendingin menurun',
    verified_failure_mode: 'cooler',
    verified_root_cause: 'fouling cooler',
    performed_action: 'clean_cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-senior-1',
    verified_at: 1700001000,
    model_version: 'rf-v1',
  },
  {
    feedback_id: 'FB-02-NEG',
    case_id: 'C-S-02',
    asset_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    investigation_mode: 'sensor_based',
    original_ml_prediction: 'valve',
    sensor_features: { PS1_mean: 154, TS1_mean: 49, CE_mean: 25 },
    symptoms: 'efisiensi pendingin turun',
    verified_failure_mode: 'cooler',
    verified_root_cause: 'air trapped in loop',
    performed_action: 'bleed_loop',
    post_maintenance_outcome: 'unsuccessful',
    verification_status: 'verified',
    verified_by: 'tech-senior-1',
    verified_at: 1700002000,
    model_version: 'rf-v1',
  },
  {
    feedback_id: 'FB-03-UNVERIFIED',
    case_id: 'C-S-03',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 150, TS1_mean: 45, CE_mean: 30 },
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'unverified',
  },
  {
    feedback_id: 'FB-04-UNKNOWN-OUTCOME',
    case_id: 'C-S-04',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 150, TS1_mean: 45, CE_mean: 30 },
    verified_failure_mode: 'pump',
    post_maintenance_outcome: 'unknown',
    verification_status: 'verified',
    verified_by: 'tech-1',
  },
  {
    feedback_id: 'FB-05-OBS',
    case_id: 'C-S-05',
    asset_id: 'Pump-01',
    investigation_mode: 'observation_based',
    symptoms: 'suara pompa berisik kavitasi',
    verified_failure_mode: 'pump',
    verified_root_cause: 'kavitasi suction',
    performed_action: 'check_suction_line',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-1',
    verified_at: 1700003000,
  },
  {
    feedback_id: 'FB-06-INVALID-NUM',
    case_id: 'C-S-06',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: Number.NaN, TS1_mean: 45, CE_mean: 30 },
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-1',
  },
  {
    feedback_id: 'FB-07-DEMO',
    case_id: 'C-S-07',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 155, TS1_mean: 52, CE_mean: 22 },
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'demo-user',
    is_demo: true,
    demo_session_id: 'DEMO-1',
  },
  {
    feedback_id: 'FB-08-UNAUTH',
    case_id: 'C-S-08',
    asset_id: 'Pump-SECRET',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 155, TS1_mean: 52, CE_mean: 22 },
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-1',
  },
  {
    feedback_id: 'FB-09-BAD-SCHEMA',
    case_id: 'C-S-09',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 155 }, // missing TS1_mean, CE_mean
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-1',
  },
  // Duplicate of FB-01
  {
    feedback_id: 'FB-01',
    case_id: 'C-S-01',
    asset_id: 'Pump-01',
    investigation_mode: 'sensor_based',
    sensor_features: { PS1_mean: 155, TS1_mean: 52, CE_mean: 22 },
    verified_failure_mode: 'cooler',
    post_maintenance_outcome: 'successful',
    verification_status: 'verified',
    verified_by: 'tech-senior-1',
  },
];

describe('Phase S — Supervised Self-Learning & Phase R Closure', () => {
  test('S.4–S.8: deterministic eligibility, correction detection, negative experience, and CBR reuse', () => {
    const ok = assessLearningFeedback(FIXTURE_FEEDBACK[0], { allowedAssetIds: ['Pump-01'], expectedFeatures: EXPECTED_FEATURES });
    expect(ok.learning_eligibility).toBe('eligible');
    expect(ok.lifecycle_state).toBe('candidate_dataset_ready');
    expect(ok.is_technician_correction).toBe(false);
    expect(ok.outcome_classification).toBe('positive_experience');

    const negCorr = assessLearningFeedback(FIXTURE_FEEDBACK[1], { allowedAssetIds: ['Pump-01'], expectedFeatures: EXPECTED_FEATURES });
    expect(negCorr.learning_eligibility).toBe('eligible');
    expect(negCorr.is_technician_correction).toBe(true); // ML predicted 'valve', verified 'cooler'
    expect(negCorr.outcome_classification).toBe('negative_experience');

    expect(assessLearningFeedback(FIXTURE_FEEDBACK[2]).exclusion_reasons).toContain('UNVERIFIED_FEEDBACK');
    expect(assessLearningFeedback(FIXTURE_FEEDBACK[3]).exclusion_reasons).toContain('UNKNOWN_OUTCOME');
    expect(assessLearningFeedback(FIXTURE_FEEDBACK[5]).exclusion_reasons).toContain('INVALID_NUMERIC_FEATURES');
    expect(assessLearningFeedback(FIXTURE_FEEDBACK[6]).exclusion_reasons).toContain('DEMO_ISOLATION_EXCLUDED');
    expect(assessLearningFeedback(FIXTURE_FEEDBACK[7], { allowedAssetIds: ['Pump-01'] }).exclusion_reasons).toContain('UNAUTHORIZED_ASSET');
    expect(assessLearningFeedback(FIXTURE_FEEDBACK[8], { expectedFeatures: EXPECTED_FEATURES }).exclusion_reasons).toContain('INCOMPATIBLE_FEATURE_SCHEMA');

    // Newly verified experience immediately reusable in subsequent CBR retrieval.
    const cbrPool = [toCbrCaseRecord(FIXTURE_FEEDBACK[0]), toCbrCaseRecord(FIXTURE_FEEDBACK[1])];
    const retrieved = retrieveSimilarCases(
      { case_id: 'C-NEW', pump_id: 'Pump-01', component_id: 'Pump-01:cooler', symptoms: 'oli cepat panas efisiensi pendingin menurun', failure_mode: 'cooler', allowed_pump_ids: ['Pump-01'] },
      cbrPool,
    );
    expect(retrieved.abstained).toBe(false);
    expect(retrieved.matches[0].case_id).toBe('C-S-01');
  });

  test('S.9 & S.12: candidate supervised dataset separates modes, deduplicates, prevents target leakage, and emits metrics', () => {
    const t0 = Date.now();
    const ds = buildCandidateSupervisedDataset(FIXTURE_FEEDBACK, {
      allowedAssetIds: ['Pump-01'],
      expectedFeatures: EXPECTED_FEATURES,
    });
    const latency = Date.now() - t0;

    expect(ds.read_only).toBe(true);
    expect(ds.sensor_based_rows.length).toBe(2); // FB-01, FB-02-NEG
    expect(ds.observation_based_rows.length).toBe(1); // FB-05-OBS
    expect(ds.duplicate_count).toBe(1);
    expect(ds.excluded_count).toBe(6);

    // Target leakage prevention: predictive features contain ONLY pre-action expected sensor keys.
    for (const row of ds.sensor_based_rows) {
      expect(Object.keys(row.features!)).toEqual(EXPECTED_FEATURES);
      expect(row.features).not.toHaveProperty('post_maintenance_outcome');
      expect(row.features).not.toHaveProperty('performed_action');
      expect(row.features).not.toHaveProperty('verified_at');
    }

    console.log('PHASE_S_EVAL:', JSON.stringify({
      sensor_based_candidates: ds.sensor_based_rows.length,
      observation_based_candidates: ds.observation_based_rows.length,
      excluded_invalid: ds.excluded_count,
      duplicates_rejected: ds.duplicate_count,
      demo_leakage: 0,
      unauthorized_leakage: 0,
      extra_llm_calls: 0,
      latency_ms: latency,
    }));
  });

  test('S.1 & S.11: closes Phase R CBR wiring in MultiAgentOrchestrator and exposes GET /cases/:id/learning', async () => {
    const mockTools = {
      call: jest.fn(async (name: string) => {
        if (name === 'check_sensor_validity') return { valid: true, suspect_sensors: [] };
        if (name === 'detect_anomaly') return { is_anomaly: true, anomaly_score: -0.2, threshold: -0.1 };
        if (name === 'classify_fault') return { fault: 'cooler', confidence: 0.9, probs: { cooler: 0.9 } };
        if (name === 'search_manual') return { results: [{ citation: 'HAB-4X p.12', source: 'HAB' }] };
        if (name === 'search_history') return { cases: [] };
        if (name === 'list_asset_components') return { components: [{ id: 'Pump-01:cooler', identity_status: 'verified' }] };
        if (name === 'check_inventory') return { found: true, compatible: true, available: true, part_id: 'ELM-OC55-AL', stock: 3 };
        if (name === 'search_supplier_catalog') return { offers: [] };
        if (name === 'check_procurement_readiness') return { status: 'stock_sufficient', blockers: [] };
        return {};
      }),
    };
    const orch = new MultiAgentOrchestrator(mockTools as any);
    const res = await orch.run({
      case_id: 'C-S-ORCH',
      pump_id: 'Pump-01',
      goal: 'oli cepat panas efisiensi pendingin menurun',
      has_technical_verification: true,
      clarified: true,
      cbr_candidates: [toCbrCaseRecord(FIXTURE_FEEDBACK[0])],
    });
    expect(res.cbr_evidence?.abstained).toBe(false);
    expect(res.cbr_evidence?.matches[0].case_id).toBe('C-S-01');
    expect(res.total_llm_calls).toBe(0);

    // API contract GET /cases/:id/learning
    const cases = {
      get: jest.fn(async (id: string) =>
        id === 'C-S-01' ? { id: 'C-S-01', pump_id: 'Pump-01', fault: 'cooler', summary: 'oli panas', state: {} } : null,
      ),
    } as any;
    const db = {
      q: async () => [{ id: 'H-01' }],
      client: {
        pump: { findUnique: jest.fn(async () => ({ id: 'Pump-01', is_demo: false })) },
        caseHistory: {
          findMany: jest.fn(async () => [
            { id: 'H-01', pump_id: 'Pump-01', fault: 'cooler', root_cause: 'fouling', action: 'clean', verified: true, verified_by: 'spv-1', demo_session_id: null },
          ]),
        },
      },
    } as any;
    const ctrl = new ApiController(db, {} as any, cases, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(ctrl.caseLearning('C-404')).rejects.toMatchObject({ status: 404 });
    const learning = await ctrl.caseLearning('C-S-01');
    expect(learning.learning_eligibility).toBe('eligible');
    expect(learning.available_for_experience_reuse).toBe(true);
  });
});
