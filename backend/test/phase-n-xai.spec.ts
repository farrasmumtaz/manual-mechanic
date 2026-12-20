import { MlService } from '../src/ml/ml.service';
import { unavailableExplanationBundle } from '../src/ml/xai.contract';
import { ApiController } from '../src/api/api.controller';
import { buildCaseReport } from '../src/agent/case-report.builder';

describe('Phase N.1 — SHAP Local Attribution & Authorized Backend XAI API', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('unavailableExplanationBundle never fabricates feature contributions', () => {
    const bundle = unavailableExplanationBundle('ML offline');
    expect(bundle.statistical_deviation.availability).toBe('unavailable');
    expect(bundle.statistical_deviation.items).toEqual([]);
    expect(bundle.global_feature_importance.availability).toBe('unavailable');
    expect(bundle.local_shap_attribution.availability).toBe('unavailable');
    expect(bundle.local_shap_attribution.contributions).toEqual([]);
  });

  test('MlService.explain returns SHAP local attribution bundle when available', async () => {
    const mockBundle = {
      schema_version: '1.0',
      statistical_deviation: {
        schema_version: '1.0',
        method: 'statistical_deviation',
        availability: 'available',
        reference_population: 'uci_healthy_simulator_profiles',
        items: [],
        disclaimer: 'Konteks statistik saja.',
      },
      global_feature_importance: {
        schema_version: '1.0',
        method: 'global_feature_importance',
        availability: 'available',
        importance_basis: 'random_forest_gini_impurity',
        classifiers: {},
        disclaimer: 'Global importance saja.',
      },
      local_shap_attribution: {
        schema_version: '1.0',
        method: 'local_shap_attribution',
        availability: 'available',
        classifiers: {
          cooler: {
            schema_version: '1.0',
            model_id: 'rf_cooler',
            predicted_class: 100,
            explained_class: 100,
            explanation_method: 'shap_tree_explainer',
            output_units: 'probability',
            baseline_value: 0.33,
            model_output: 0.99,
            additivity_error: 0.00001,
            top_contributing_features: [],
            remaining_contribution: 0,
            availability: 'available',
            provenance: 'uci_real',
          },
        },
        contributions: [],
      },
    };
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ anomaly: {}, components: {}, source: 'uci_real', explanations: mockBundle }), { status: 200 }),
    ) as any;

    const ml = new MlService();
    const res = await ml.explain({ PS1_mean: 160 });
    expect(res.local_shap_attribution.availability).toBe('available');
    expect(res.local_shap_attribution.classifiers?.cooler?.additivity_error).toBeLessThan(1e-3);
  });

  test('MlService.explain degrades gracefully to unavailable on upstream error', async () => {
    global.fetch = jest.fn(async () => new Response('boom', { status: 503 })) as any;
    const ml = new MlService();
    const res = await ml.explain({ PS1_mean: 160 });
    expect(res.statistical_deviation.availability).toBe('unavailable');
    expect(res.statistical_deviation.items).toEqual([]);
    expect(res.statistical_deviation.reason).toContain('HTTP 503');
  });

  test('GET /cases/:id/explanation returns unavailable with null confidence for observation_based cases', async () => {
    const cases = {
      get: jest.fn(async () => ({
        id: 'C-OBS',
        pump_id: 'Pump-01',
        state: { investigation_mode: 'observation_based' },
      })),
    } as any;
    const sim = { recent: jest.fn() } as any;
    const ml = { explain: jest.fn() } as any;
    const ctrl = new ApiController(
      {} as any,
      {} as any,
      cases,
      {} as any,
      sim,
      ml,
      {} as any,
      {} as any,
      {} as any,
    );
    const out = await ctrl.caseExplanation('C-OBS');
    expect(out.availability).toBe('unavailable');
    expect(out.confidence).toBeNull();
    expect(ml.explain).not.toHaveBeenCalled();
    expect(sim.recent).not.toHaveBeenCalled();
  });

  test('GET /cases/:id/explanation throws 404 when case is missing (cross-case / unknown ID)', async () => {
    const cases = { get: jest.fn(async () => null) } as any;
    const sim = { recent: jest.fn() } as any;
    const ml = { explain: jest.fn() } as any;
    const ctrl = new ApiController({} as any, {} as any, cases, {} as any, sim, ml, {} as any, {} as any, {} as any);
    await expect(ctrl.caseExplanation('C-MISSING')).rejects.toMatchObject({ status: 404 });
    expect(ml.explain).not.toHaveBeenCalled();
  });

  test('CaseReportBuilder includes additive XAI summary only when persisted on a sensor_based case', () => {
    const persisted = {
      sensor_ts: 1700000000,
      explanations: {
        schema_version: '1.0' as const,
        statistical_deviation: {
          schema_version: '1.0' as const,
          method: 'statistical_deviation' as const,
          availability: 'available' as const,
          reference_population: 'uci_healthy_simulator_profiles',
          items: [
            {
              feature_name: 'PS1_mean',
              sensor_id: 'PS1',
              sensor_label: 'Tekanan PS1',
              feature_type: 'mean',
              unit: 'bar',
              observed_value: 170,
              reference_mean: 150,
              reference_std: 5,
              z_score: 4.0,
              availability_status: 'available' as const,
            },
          ],
          disclaimer: 'Konteks statistik saja.',
        },
        global_feature_importance: {
          schema_version: '1.0' as const,
          method: 'global_feature_importance' as const,
          availability: 'available' as const,
          importance_basis: 'random_forest_gini_impurity',
          classifiers: {},
          disclaimer: 'Global importance saja.',
        },
        local_shap_attribution: {
          schema_version: '1.0' as const,
          method: 'local_shap_attribution' as const,
          availability: 'available' as const,
          classifiers: {
            cooler: { availability: 'available' as const, provenance: 'uci_healthy_simulator_profiles' },
          },
          contributions: [],
        },
      },
    };

    const withXai = buildCaseReport({
      kase: {
        id: 'C-XAI-1',
        pump_id: 'Pump-01',
        status: 'menunggu_persetujuan',
        fault: 'cooler',
        confidence: 0.91,
        state: { investigation_mode: 'sensor_based', ml_explanation: persisted },
      },
      generatedAt: 1700000100,
    });
    expect(withXai.ml_explanation?.availability).toBe('available');
    expect(withXai.ml_explanation?.sensor_ts).toBe(1700000000);
    expect(withXai.ml_explanation?.local_shap_provenance).toBe('uci_healthy_simulator_profiles');
    expect(withXai.ml_assessment.confidence).toBe(0.91);
    expect(withXai.markdown).toContain('Penjelasan Model ML (XAI');

    const obsReport = buildCaseReport({
      kase: {
        id: 'C-OBS-1',
        pump_id: 'Pump-01',
        status: 'menunggu_klarifikasi',
        state: { investigation_mode: 'observation_based', ml_explanation: persisted },
      },
      generatedAt: 1700000100,
    });
    expect(obsReport.ml_explanation).toBeUndefined();
    expect(obsReport.ml_assessment.confidence).toBeNull();
    expect(obsReport.markdown).not.toContain('Penjelasan Model ML (XAI');

    const noXai = buildCaseReport({
      kase: { id: 'C-LEGACY', pump_id: 'Pump-01', status: 'menunggu_persetujuan', confidence: 0.85 },
      generatedAt: 1700000100,
    });
    expect(noXai.ml_explanation).toBeUndefined();
    expect(noXai.ml_assessment.confidence).toBe(0.85);
  });
});
