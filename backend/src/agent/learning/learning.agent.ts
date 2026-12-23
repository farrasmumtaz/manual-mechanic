import type { CbrCaseRecord, CbrOutcomeStatus } from '../cbr/cbr.engine';
import type { InvestigationMode } from '../evidence.analyzer';

export type LearningLifecycleState =
  | 'observed'
  | 'pending_verification'
  | 'verified'
  | 'eligible'
  | 'excluded'
  | 'available_for_reuse'
  | 'candidate_dataset_ready';

export interface LearningFeedbackRecord {
  feedback_id: string;
  case_id: string;
  asset_id: string;
  component_id?: string | null;
  investigation_mode: InvestigationMode;
  original_ml_prediction?: string | null;
  original_agent_hypothesis?: string | null;
  technician_correction?: string | null;
  symptoms?: string | null;
  sensor_features?: Record<string, number> | null;
  verified_failure_mode?: string | null;
  verified_root_cause?: string | null;
  performed_action?: string | null;
  spare_parts_used?: string[];
  post_maintenance_outcome: CbrOutcomeStatus;
  evidence_refs?: string[];
  verification_status: 'unverified' | 'pending' | 'verified';
  verified_by?: string | null;
  verified_at?: number | null;
  model_version?: string | null;
  policy_version?: string | null;
  is_demo?: boolean;
  demo_session_id?: string | null;
}

export interface LearningAssessment {
  schema_version: '1.0';
  feedback_id: string;
  case_id: string;
  lifecycle_state: LearningLifecycleState;
  learning_eligibility: 'eligible' | 'excluded';
  exclusion_reasons: string[];
  is_technician_correction: boolean;
  outcome_classification: 'positive_experience' | 'negative_experience' | 'partial_experience' | 'unknown';
  /** Provisional completeness indicator (0..1), separate from ML confidence and CBR similarity. */
  data_completeness: number;
  completeness_provisional: true;
  available_for_experience_reuse: boolean;
  candidate_dataset_ready: boolean;
  evidence_refs: string[];
  governance_notice: string;
}

export interface CandidateDatasetRow {
  feedback_id: string;
  case_id: string;
  asset_id: string;
  investigation_mode: InvestigationMode;
  /** Strictly pre-action predictive input features (no post-maintenance outcome or verification metadata). */
  features: Record<string, number> | null;
  symptoms: string | null;
  label_failure_mode: string;
  outcome_status: CbrOutcomeStatus;
  model_version: string | null;
  policy_version: string | null;
}

export interface CandidateDatasetExport {
  schema_version: '1.0';
  read_only: true;
  sensor_based_rows: CandidateDatasetRow[];
  observation_based_rows: CandidateDatasetRow[];
  excluded_count: number;
  duplicate_count: number;
  exclusion_summary: Record<string, number>;
  leakage_guards_applied: string[];
  split_guidance: string;
  note: string;
}

export interface LearningOptions {
  allowedAssetIds?: string[];
  expectedFeatures?: string[];
  includeDemo?: boolean;
}

const POST_ACTION_KEYS: ReadonlySet<string> = new Set([
  'post_maintenance_outcome',
  'performed_action',
  'verified_at',
  'verified_by',
  'verified_root_cause',
  'verified_failure_mode',
]);

function hasInvalidNumeric(rec?: Record<string, number> | null): boolean {
  if (!rec || typeof rec !== 'object') return false;
  return Object.values(rec).some((v) => typeof v !== 'number' || !Number.isFinite(v));
}

function computeCompleteness(r: LearningFeedbackRecord): number {
  const checks = [
    Boolean(r.component_id),
    Boolean(r.verified_failure_mode),
    Boolean(r.verified_root_cause),
    Boolean(r.performed_action),
    r.post_maintenance_outcome !== 'unknown',
    Boolean(r.verified_by && r.verified_at),
    r.investigation_mode === 'observation_based' ? Boolean(r.symptoms) : Boolean(r.sensor_features && Object.keys(r.sensor_features).length > 0),
    Boolean(r.model_version || r.policy_version),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 1000) / 1000;
}

/**
 * Deterministic human-governed Learning Agent assessment.
 * Never modifies model weights, diagnostic thresholds, CBR weights, safety policies, or authorizations.
 */
export function assessLearningFeedback(
  record: LearningFeedbackRecord,
  opts: LearningOptions = {},
): LearningAssessment {
  const exclusions: string[] = [];
  const isDemo = Boolean(record.is_demo || record.demo_session_id);

  if (record.verification_status !== 'verified' || !record.verified_by) {
    exclusions.push('UNVERIFIED_FEEDBACK');
  }
  if (isDemo && !opts.includeDemo) {
    exclusions.push('DEMO_ISOLATION_EXCLUDED');
  }
  if (Array.isArray(opts.allowedAssetIds) && !opts.allowedAssetIds.includes(record.asset_id)) {
    exclusions.push('UNAUTHORIZED_ASSET');
  }
  if (record.post_maintenance_outcome === 'unknown') {
    exclusions.push('UNKNOWN_OUTCOME');
  }
  if (!record.verified_failure_mode) {
    exclusions.push('MISSING_VERIFIED_LABEL');
  }
  if (record.investigation_mode === 'sensor_based' && hasInvalidNumeric(record.sensor_features)) {
    exclusions.push('INVALID_NUMERIC_FEATURES');
  }
  if (
    record.investigation_mode === 'sensor_based' &&
    opts.expectedFeatures &&
    opts.expectedFeatures.length > 0 &&
    record.sensor_features
  ) {
    const missing = opts.expectedFeatures.filter((f) => !(f in record.sensor_features!));
    if (missing.length > 0) exclusions.push('INCOMPATIBLE_FEATURE_SCHEMA');
  }

  const eligible = exclusions.length === 0;
  const isCorrection =
    Boolean(record.original_ml_prediction && record.verified_failure_mode) &&
    record.original_ml_prediction!.trim().toLowerCase() !== record.verified_failure_mode!.trim().toLowerCase();

  const outcomeClass: LearningAssessment['outcome_classification'] =
    record.post_maintenance_outcome === 'successful'
      ? 'positive_experience'
      : record.post_maintenance_outcome === 'unsuccessful'
        ? 'negative_experience'
        : record.post_maintenance_outcome === 'partial'
          ? 'partial_experience'
          : 'unknown';

  const hasValidSensorSet =
    record.investigation_mode === 'sensor_based' &&
    Boolean(record.sensor_features && Object.keys(record.sensor_features).length > 0) &&
    !hasInvalidNumeric(record.sensor_features);

  const candidateReady = eligible && (record.investigation_mode === 'observation_based' || hasValidSensorSet);

  const lifecycle: LearningLifecycleState =
    record.verification_status === 'unverified'
      ? 'observed'
      : record.verification_status === 'pending'
        ? 'pending_verification'
        : !eligible
          ? 'excluded'
          : candidateReady
            ? 'candidate_dataset_ready'
            : 'available_for_reuse';

  return {
    schema_version: '1.0',
    feedback_id: record.feedback_id,
    case_id: record.case_id,
    lifecycle_state: lifecycle,
    learning_eligibility: eligible ? 'eligible' : 'excluded',
    exclusion_reasons: exclusions,
    is_technician_correction: isCorrection,
    outcome_classification: outcomeClass,
    data_completeness: computeCompleteness(record),
    completeness_provisional: true,
    available_for_experience_reuse: eligible,
    candidate_dataset_ready: candidateReady,
    evidence_refs: record.evidence_refs ?? [`CASE:${record.case_id}`],
    governance_notice:
      'Retensi pengalaman terverifikasi bersifat advisory; tidak melatih ulang model, mengubah ambang diagnosis, atau melewati otorisasi manusia.',
  };
}

/** Converts an eligible verified feedback record into a CBR experience record for reuse. */
export function toCbrCaseRecord(record: LearningFeedbackRecord): CbrCaseRecord {
  return {
    case_id: record.case_id,
    pump_id: record.asset_id,
    component_id: record.component_id ?? null,
    investigation_mode: record.investigation_mode,
    sensor_snapshot: record.investigation_mode === 'observation_based' ? null : record.sensor_features ?? null,
    symptoms: record.symptoms ?? record.technician_correction ?? null,
    ml_prediction: record.original_ml_prediction ?? null,
    failure_mode: record.verified_failure_mode ?? null,
    root_cause: record.verified_root_cause ?? null,
    maintenance_action: record.performed_action ?? null,
    spare_parts_used: record.spare_parts_used ?? [],
    verified: record.verification_status === 'verified' && Boolean(record.verified_by),
    verified_at: record.verified_at ?? null,
    outcome_status: record.post_maintenance_outcome,
    evidence_refs: record.evidence_refs ?? [`FB:${record.feedback_id}`],
    is_demo: Boolean(record.is_demo || record.demo_session_id),
    demo_session_id: record.demo_session_id ?? null,
    provenance: 'verified_learning_feedback',
  };
}

/**
 * Read-only candidate supervised dataset builder.
 * Separates sensor_based and observation_based records, deduplicates,
 * and strips all post-action/outcome keys from predictive input features to prevent target leakage.
 */
export function buildCandidateSupervisedDataset(
  records: LearningFeedbackRecord[],
  opts: LearningOptions = {},
): CandidateDatasetExport {
  const seenFeedback = new Set<string>();
  const seenCase = new Set<string>();
  const sensorRows: CandidateDatasetRow[] = [];
  const obsRows: CandidateDatasetRow[] = [];
  const exclusionSummary: Record<string, number> = {};
  let excludedCount = 0;
  let duplicateCount = 0;

  for (const r of records) {
    if (seenFeedback.has(r.feedback_id) || seenCase.has(r.case_id)) {
      duplicateCount += 1;
      exclusionSummary.DUPLICATE_FEEDBACK = (exclusionSummary.DUPLICATE_FEEDBACK ?? 0) + 1;
      continue;
    }
    const assessment = assessLearningFeedback(r, opts);
    if (!assessment.candidate_dataset_ready) {
      excludedCount += 1;
      for (const reason of assessment.exclusion_reasons) {
        exclusionSummary[reason] = (exclusionSummary[reason] ?? 0) + 1;
      }
      if (assessment.exclusion_reasons.length === 0) {
        exclusionSummary.INCOMPLETE_FEATURES = (exclusionSummary.INCOMPLETE_FEATURES ?? 0) + 1;
      }
      continue;
    }

    seenFeedback.add(r.feedback_id);
    seenCase.add(r.case_id);

    let orderedFeatures: Record<string, number> | null = null;
    if (r.investigation_mode === 'sensor_based' && r.sensor_features) {
      orderedFeatures = {};
      const keys = opts.expectedFeatures?.length ? opts.expectedFeatures : Object.keys(r.sensor_features).sort();
      for (const k of keys) {
        if (POST_ACTION_KEYS.has(k)) continue;
        if (k in r.sensor_features && Number.isFinite(r.sensor_features[k])) {
          orderedFeatures[k] = r.sensor_features[k];
        }
      }
    }

    const row: CandidateDatasetRow = {
      feedback_id: r.feedback_id,
      case_id: r.case_id,
      asset_id: r.asset_id,
      investigation_mode: r.investigation_mode,
      features: orderedFeatures,
      symptoms: r.symptoms ?? null,
      label_failure_mode: r.verified_failure_mode!,
      outcome_status: r.post_maintenance_outcome,
      model_version: r.model_version ?? null,
      policy_version: r.policy_version ?? null,
    };

    if (r.investigation_mode === 'observation_based') obsRows.push(row);
    else sensorRows.push(row);
  }

  return {
    schema_version: '1.0',
    read_only: true,
    sensor_based_rows: sensorRows,
    observation_based_rows: obsRows,
    excluded_count: excludedCount,
    duplicate_count: duplicateCount,
    exclusion_summary: exclusionSummary,
    leakage_guards_applied: [
      'post_maintenance_outcome_excluded_from_features',
      'performed_action_excluded_from_features',
      'verified_at_and_verified_by_excluded_from_features',
      'sensor_and_observation_records_separated',
    ],
    split_guidance:
      'Gunakan pembagian temporal dan grouping per asset_id agar data dari aset/masa depan yang sama tidak bocor ke set pelatihan.',
    note:
      sensorRows.length === 0 && obsRows.length === 0
        ? 'Dataset kandidat kosong; belum ada rekaman terverifikasi yang memenuhi syarat.'
        : 'Dataset kandidat hanya untuk tinjauan offline; tidak ada retraining atau deployment model otomatis.',
  };
}
