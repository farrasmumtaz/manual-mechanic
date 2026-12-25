export type ExplanationMethod =
  | 'statistical_deviation'
  | 'global_feature_importance'
  | 'local_shap_attribution'
  | 'retrieved_evidence'
  | 'agent_decision_summary'
  | 'policy_reason';

export type ExplanationAvailability = 'available' | 'unavailable';

export interface StatisticalDeviationItem {
  feature_name: string;
  sensor_id: string;
  sensor_label: string;
  feature_type: string;
  unit: string;
  observed_value: number | null;
  reference_mean: number | null;
  reference_std: number | null;
  z_score: number | null;
  availability_status: 'available' | 'zero_variance' | 'missing_feature' | 'missing_reference' | 'invalid_input';
}

export interface StatisticalDeviationExplanation {
  schema_version: '1.0';
  method: 'statistical_deviation';
  availability: ExplanationAvailability;
  reference_population: string;
  items: StatisticalDeviationItem[];
  all_feature_count?: number;
  unavailable_count?: number;
  reason?: string;
  disclaimer: string;
}

export interface GlobalImportanceFeature {
  feature_name: string;
  sensor_id: string;
  sensor_label: string;
  feature_type: string;
  unit: string;
  importance: number;
}

export interface GlobalFeatureImportanceExplanation {
  schema_version: '1.0';
  method: 'global_feature_importance';
  availability: ExplanationAvailability;
  importance_basis: string;
  classifiers: Record<
    string,
    {
      availability: ExplanationAvailability;
      classes: number[];
      top_features: GlobalImportanceFeature[];
    }
  >;
  disclaimer: string;
}

export interface LocalShapClassifierResult {
  /** Yang dijelaskan: 1 - P(kelas sehat), bukan tingkat kerusakan tertentu. */
  target?: 'p_degraded';
  base_value?: number;
  model_output?: number;
  additivity_error?: number;
  /** Seluruh fitur, supaya penerimanya bisa memeriksa jumlahnya sendiri. */
  contributions?: Array<{
    feature_name: string;
    sensor_id: string;
    sensor_label: string;
    feature_type: string;
    unit: string;
    observed_value: number;
    /** Rata-rata fitur ini pada siklus sehat UCI; bukan batas normal mesin. */
    reference_value: number;
    contribution: number;
  }>;
  availability: ExplanationAvailability;
  provenance?: string;
  reason?: string;
}

/** Hasil ukur ml/evaluate_explanations.py; hanya dikirim bila sidik jari model dan acuannya cocok. */
export interface ExplanationCard {
  background: { cycles: number; unstable_cycles: number; cycles_used_in_training: number };
  components: Record<string, {
    random_split_accuracy: number;
    /** Null bila data uji berurutannya hanya punya satu kelas, jadi angkanya tidak berarti. */
    chronological_accuracy: number | null;
    baseline_sensitivity: { same_top1: number; same_top3: number; max_sensor_change: number };
  }>;
}

export interface LocalShapExplanation {
  schema_version: '1.0' | '2.0';
  method: 'local_shap_attribution';
  availability: ExplanationAvailability;
  reason?: string;
  target?: 'p_degraded';
  model_fingerprint?: string | null;
  background_fingerprint?: string | null;
  explainer_version?: string | null;
  card?: ExplanationCard | null;
  classifiers?: Record<string, LocalShapClassifierResult>;
  disclaimer?: string;
}

export interface MlExplanationBundle {
  schema_version: '1.0';
  statistical_deviation: StatisticalDeviationExplanation;
  global_feature_importance: GlobalFeatureImportanceExplanation;
  local_shap_attribution: LocalShapExplanation;
  isolation_forest_note?: {
    method: string;
    availability: ExplanationAvailability;
    is_probability: false;
    note: string;
  };
}

export interface MlExplainResponse {
  anomaly: { score: number; threshold: number; is_anomaly: boolean };
  out_of_range?: string[];
  components: Record<string, { level: number; severity: number; confidence: number; probs: Record<string, number>; p_degraded: number }>;
  source: string;
  explanations: MlExplanationBundle;
}

export function unavailableExplanationBundle(reason: string): MlExplanationBundle {
  return {
    schema_version: '1.0',
    statistical_deviation: {
      schema_version: '1.0',
      method: 'statistical_deviation',
      availability: 'unavailable',
      reference_population: 'uci_healthy_cycles',
      items: [],
      reason,
      disclaimer: 'Deviasi statistik bukan atribusi langsung model maupun bukti penyebab fisik gangguan.',
    },
    global_feature_importance: {
      schema_version: '1.0',
      method: 'global_feature_importance',
      availability: 'unavailable',
      importance_basis: 'random_forest_gini_impurity',
      classifiers: {},
      disclaimer: 'Global feature importance bukan penjelasan prediksi individual.',
    },
    local_shap_attribution: {
      schema_version: '1.0',
      method: 'local_shap_attribution',
      availability: 'unavailable',
      reason,
    },
  };
}
