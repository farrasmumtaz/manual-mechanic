import { MlService } from '../src/ml/ml.service';
import { unavailableExplanationBundle } from '../src/ml/xai.contract';

describe('Phase N — Explainable AI backend contract & graceful failure', () => {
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

  test('MlService.explain returns ML explanation bundle when available', async () => {
    const mockBundle = {
      schema_version: '1.0',
      statistical_deviation: {
        schema_version: '1.0',
        method: 'statistical_deviation',
        availability: 'available',
        reference_population: 'uci_healthy_cycles',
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
        availability: 'unavailable',
        contributions: [],
      },
    };
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ anomaly: {}, components: {}, source: 'uci_real', explanations: mockBundle }), { status: 200 }),
    ) as any;

    const ml = new MlService();
    const res = await ml.explain({ PS1_mean: 160 });
    expect(res.statistical_deviation.availability).toBe('available');
    expect(res.local_shap_attribution.availability).toBe('unavailable');
  });

  test('MlService.explain degrades gracefully to unavailable on upstream error', async () => {
    global.fetch = jest.fn(async () => new Response('boom', { status: 503 })) as any;
    const ml = new MlService();
    const res = await ml.explain({ PS1_mean: 160 });
    expect(res.statistical_deviation.availability).toBe('unavailable');
    expect(res.statistical_deviation.items).toEqual([]);
    expect(res.statistical_deviation.reason).toContain('HTTP 503');
  });
});
