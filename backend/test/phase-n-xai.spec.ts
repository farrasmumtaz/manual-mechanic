import { MlService } from '../src/ml/ml.service';
import { unavailableExplanationBundle } from '../src/ml/xai.contract';
import { ApiController } from '../src/api/api.controller';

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
});
