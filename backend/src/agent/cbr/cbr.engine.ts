import type { InvestigationMode } from '../evidence.analyzer';

export type CbrOutcomeStatus = 'successful' | 'unsuccessful' | 'partial' | 'unknown';

export type CbrDimension = 'sensor' | 'symptom' | 'failure_mode' | 'component' | 'operating_condition';

/** Provisional weights (not domain-expert validated). */
export const CBR_PROVISIONAL_WEIGHTS: Record<CbrDimension, number> = {
  sensor: 0.3,
  symptom: 0.25,
  failure_mode: 0.2,
  component: 0.15,
  operating_condition: 0.1,
};

export interface CbrCaseRecord {
  case_id: string;
  pump_id: string;
  component_id?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  series?: string | null;
  investigation_mode?: InvestigationMode;
  sensor_snapshot?: Record<string, number> | null;
  symptoms?: string | null;
  ml_prediction?: string | null;
  failure_mode?: string | null;
  root_cause?: string | null;
  maintenance_action?: string | null;
  spare_parts_used?: string[];
  operating_condition?: string | null;
  verified: boolean;
  verified_at?: number | null;
  outcome_status: CbrOutcomeStatus;
  evidence_refs?: string[];
  is_demo?: boolean;
  demo_session_id?: string | null;
  provenance?: string;
}

export interface CbrQueryContext {
  case_id?: string;
  pump_id?: string | null;
  component_id?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  series?: string | null;
  investigation_mode?: InvestigationMode;
  sensor_snapshot?: Record<string, number> | null;
  symptoms?: string | null;
  failure_mode?: string | null;
  operating_condition?: string | null;
  is_demo?: boolean;
  demo_session_id?: string | null;
  allowed_pump_ids?: string[];
}

export interface CbrSimilarityBreakdown {
  sensor: number | null;
  symptom: number | null;
  failure_mode: number | null;
  component: number | null;
  operating_condition: number | null;
}

export interface CbrMatch {
  case_id: string;
  pump_id: string;
  overall_similarity: number;
  feature_coverage: number;
  breakdown: CbrSimilarityBreakdown;
  matched_features: string[];
  important_differences: string[];
  verified_outcome: CbrOutcomeStatus;
  experience_type: 'positive_experience' | 'negative_experience' | 'partial_experience';
  failure_mode: string | null;
  root_cause: string | null;
  maintenance_action: string | null;
  spare_parts_used: string[];
  evidence_refs: string[];
  applicability_limitations: string[];
  provenance: string | null;
}

export interface CbrLifecycleSummary {
  retrieve: string;
  reuse: string;
  revise: string;
  retain: string;
}

export interface CbrResult {
  schema_version: '1.0';
  abstained: boolean;
  abstention_reason: string | null;
  eligible_count: number;
  excluded_count: number;
  matches: CbrMatch[];
  weights_used: Record<CbrDimension, number>;
  weights_provisional: true;
  lifecycle: CbrLifecycleSummary;
  disclaimer: string;
}

export interface CbrOptions {
  topK?: number;
  minSimilarity?: number;
  minCoverage?: number;
  weights?: Partial<Record<CbrDimension, number>>;
  /** Enables mode A (text-only) or B (structured-only) for comparative evaluation. */
  mode?: 'hybrid' | 'text_only' | 'structured_only';
}

const DEFAULT_TOP_K = 3;
const DEFAULT_MIN_SIMILARITY = 0.35;
const DEFAULT_MIN_COVERAGE = 0.2;
const STOP_WORDS = new Set(['yang', 'dan', 'di', 'ke', 'dari', 'pada', 'atau', 'untuk', 'dengan', 'ini', 'itu', 'ada', 'the', 'and', 'for', 'with']);

function tokenize(text?: string | null): Set<string> {
  if (!text || typeof text !== 'string') return new Set();
  const toks = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(toks);
}

function jaccard(a: Set<string>, b: Set<string>): number | null {
  if (a.size === 0 || b.size === 0) return null;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  return inter / (a.size + b.size - inter);
}

function validFiniteRecord(rec?: Record<string, number> | null): Record<string, number> | null {
  if (!rec || typeof rec !== 'object') return null;
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

/** Normalized bounded L1 similarity on shared finite sensor features. */
function sensorSimilarity(
  q?: Record<string, number> | null,
  c?: Record<string, number> | null,
): number | null {
  const qClean = validFiniteRecord(q);
  const cClean = validFiniteRecord(c);
  if (!qClean || !cClean) return null;
  const shared = Object.keys(qClean).filter((k) => k in cClean);
  if (shared.length === 0) return null;
  let sumSim = 0;
  for (const k of shared) {
    const a = qClean[k];
    const b = cClean[k];
    const scale = Math.max(Math.abs(a), Math.abs(b), 1);
    sumSim += Math.max(0, 1 - Math.abs(a - b) / scale);
  }
  return sumSim / shared.length;
}

function normalizeText(s?: string | null): string {
  return (s ?? '').trim().toLowerCase();
}

/** Deterministic eligibility gate executed strictly before similarity ranking. */
export function filterEligibleCbrCases(
  candidates: CbrCaseRecord[],
  query: CbrQueryContext,
): { eligible: CbrCaseRecord[]; excludedCount: number } {
  const eligible: CbrCaseRecord[] = [];
  for (const c of candidates) {
    if (!c.verified) continue;
    if (c.outcome_status === 'unknown') continue;
    if (query.case_id && c.case_id === query.case_id) continue;
    // Demo isolation: non-demo queries never reuse demo history.
    const qDemo = Boolean(query.is_demo || query.demo_session_id);
    const cDemo = Boolean(c.is_demo || c.demo_session_id);
    if (qDemo !== cDemo) continue;
    if (qDemo && query.demo_session_id && c.demo_session_id && query.demo_session_id !== c.demo_session_id) continue;
    if (Array.isArray(query.allowed_pump_ids) && !query.allowed_pump_ids.includes(c.pump_id)) continue;
    eligible.push(c);
  }
  return { eligible, excludedCount: candidates.length - eligible.length };
}

export function scoreCbrCase(
  query: CbrQueryContext,
  candidate: CbrCaseRecord,
  weights: Record<CbrDimension, number>,
  mode: CbrOptions['mode'] = 'hybrid',
): CbrMatch {
  const isObs = query.investigation_mode === 'observation_based';
  const breakdown: CbrSimilarityBreakdown = {
    sensor: mode === 'text_only' || isObs ? null : sensorSimilarity(query.sensor_snapshot, candidate.sensor_snapshot),
    symptom: mode === 'structured_only' ? null : jaccard(tokenize(query.symptoms), tokenize(candidate.symptoms)),
    failure_mode:
      mode === 'text_only'
        ? null
        : normalizeText(query.failure_mode) && normalizeText(candidate.failure_mode)
          ? normalizeText(query.failure_mode) === normalizeText(candidate.failure_mode)
            ? 1
            : 0
          : null,
    component:
      mode === 'text_only'
        ? null
        : query.model && candidate.model
          ? normalizeText(query.model) === normalizeText(candidate.model) &&
            normalizeText(query.manufacturer) === normalizeText(candidate.manufacturer)
            ? 1
            : 0.25
          : query.component_id && candidate.component_id
            ? normalizeText(query.component_id) === normalizeText(candidate.component_id)
              ? 1
              : 0
            : null,
    operating_condition:
      mode === 'text_only'
        ? null
        : normalizeText(query.operating_condition) && normalizeText(candidate.operating_condition)
          ? normalizeText(query.operating_condition) === normalizeText(candidate.operating_condition)
            ? 1
            : 0.2
          : null,
  };

  let weightedSum = 0;
  let availableWeight = 0;
  let totalWeight = 0;
  const matched: string[] = [];
  const diffs: string[] = [];
  const limits: string[] = [];

  for (const dim of Object.keys(weights) as CbrDimension[]) {
    const w = Math.max(0, weights[dim] ?? 0);
    if (mode === 'text_only' && dim !== 'symptom') continue;
    if (mode === 'structured_only' && dim === 'symptom') continue;
    totalWeight += w;
    const score = breakdown[dim];
    if (score === null) {
      if (dim === 'sensor' && isObs) limits.push('Mode observasi: fitur sensor tidak digunakan (tidak difabrikasi).');
      else diffs.push(`Dimensi ${dim} tidak tersedia untuk perbandingan.`);
      continue;
    }
    availableWeight += w;
    weightedSum += w * score;
    if (score >= 0.7) matched.push(`${dim}=${score.toFixed(2)}`);
    else diffs.push(`${dim} berbeda (${score.toFixed(2)})`);
  }

  const coverage = totalWeight > 0 ? availableWeight / totalWeight : 0;
  const rawSim = availableWeight > 0 ? weightedSum / availableWeight : 0;
  if (coverage < 0.5) {
    limits.push(`Cakupan fitur rendah (${(coverage * 100).toFixed(0)}%); jangan jadikan kesamaan ini sebagai dasar tunggal.`);
  }
  if (candidate.outcome_status === 'unsuccessful') {
    limits.push('Pengalaman negatif terverifikasi: tindakan historis ini dilaporkan tidak berhasil.');
  }

  return {
    case_id: candidate.case_id,
    pump_id: candidate.pump_id,
    overall_similarity: Math.round(rawSim * 10000) / 10000,
    feature_coverage: Math.round(coverage * 10000) / 10000,
    breakdown,
    matched_features: matched,
    important_differences: diffs,
    verified_outcome: candidate.outcome_status,
    experience_type:
      candidate.outcome_status === 'unsuccessful'
        ? 'negative_experience'
        : candidate.outcome_status === 'partial'
          ? 'partial_experience'
          : 'positive_experience',
    failure_mode: candidate.failure_mode ?? null,
    root_cause: candidate.root_cause ?? null,
    maintenance_action: candidate.maintenance_action ?? null,
    spare_parts_used: candidate.spare_parts_used ?? [],
    evidence_refs: candidate.evidence_refs ?? [`HIST:${candidate.case_id}`],
    applicability_limitations: limits,
    provenance: candidate.provenance ?? null,
  };
}

export function retrieveSimilarCases(
  query: CbrQueryContext,
  candidates: CbrCaseRecord[],
  opts: CbrOptions = {},
): CbrResult {
  const topK = Math.max(1, opts.topK ?? DEFAULT_TOP_K);
  const minSimilarity = opts.minSimilarity ?? DEFAULT_MIN_SIMILARITY;
  const minCoverage = opts.minCoverage ?? DEFAULT_MIN_COVERAGE;
  const mode = opts.mode ?? 'hybrid';
  const weights: Record<CbrDimension, number> = {
    ...CBR_PROVISIONAL_WEIGHTS,
    ...(opts.weights ?? {}),
  };

  const { eligible, excludedCount } = filterEligibleCbrCases(candidates, query);
  const scored = eligible
    .map((c) => scoreCbrCase(query, c, weights, mode))
    .sort((a, b) => {
      if (b.overall_similarity !== a.overall_similarity) return b.overall_similarity - a.overall_similarity;
      if (b.feature_coverage !== a.feature_coverage) return b.feature_coverage - a.feature_coverage;
      return a.case_id.localeCompare(b.case_id);
    });

  const qualified = scored.filter(
    (m) => m.overall_similarity >= minSimilarity && m.feature_coverage >= minCoverage,
  );
  const top = qualified.slice(0, topK);

  const abstained = top.length === 0;
  const abstentionReason = abstained
    ? eligible.length === 0
      ? 'Tidak ada kasus historis terverifikasi yang memenuhi syarat kelayakan dan isolasi.'
      : `Tidak ada kasus historis mencapai ambang kesamaan (${minSimilarity}) dan cakupan fitur (${minCoverage}).`
    : null;

  return {
    schema_version: '1.0',
    abstained,
    abstention_reason: abstentionReason,
    eligible_count: eligible.length,
    excluded_count: excludedCount,
    matches: top,
    weights_used: weights,
    weights_provisional: true,
    lifecycle: {
      retrieve: `${top.length} kasus terverifikasi dipilih dari ${eligible.length} kandidat layak.`,
      reuse: 'Tindakan historis disajikan sebagai bukti pendukung (advisory), bukan instruksi yang otomatis diotorisasi.',
      revise: 'Periksa important_differences dan applicability_limitations terhadap kondisi aset saat ini.',
      retain: 'Gunakan alur verified CaseHistory existing; keluaran LLM/klaim belum terverifikasi tidak disimpan otomatis.',
    },
    disclaimer:
      'Skor kesamaan CBR bukan probabilitas atau confidence diagnosis dan tidak menggantikan verifikasi teknis maupun persetujuan manusia.',
  };
}
