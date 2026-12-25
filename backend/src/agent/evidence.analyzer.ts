import { CONFIG } from '../config';
import { FAULT_LABEL, now, verifiedManual } from '../domain';
import { namedArea, readObservations, reportsHeat, reportsSymptom, unclearHeat } from './observation';

export const EVIDENCE_SCHEMA_VERSION = '1.0' as const;

export type InvestigationMode = 'sensor_based' | 'observation_based';
export type SensorAvailability = 'available' | 'invalid' | 'unavailable' | 'unknown';
export type MlExecutionStatus =
  | 'executed'
  | 'skipped_observation_mode'
  | 'failed_service_unavailable'
  | 'not_run';

export interface PreliminaryHypothesis {
  fault: string;
  label: string;
  status: 'unconfirmed';
  heuristic: true;
  evidence_ids: string[];
  rationale: string;
  limitation: string;
}

export type EvidenceKind =
  | 'sensor'
  | 'ml'
  | 'manual'
  | 'history'
  | 'component_identity'
  | 'technician_observation';

export type EvidenceStatus = 'available' | 'missing' | 'invalid' | 'unverified';
export type GapSeverity = 'info' | 'warning' | 'blocking';
export type AffectedDecision = 'diagnosis' | 'maintenance_review' | 'procurement';

export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  source: string;
  status: EvidenceStatus;
  summary: string;
  reference?: string | null;
  heuristic?: boolean;
}

export interface EvidenceGap {
  code:
    | 'SENSOR_INVALID'
    | 'SENSOR_UNAVAILABLE'
    | 'ML_NOT_EXECUTED'
    | 'COMPONENT_IDENTITY_UNVERIFIED'
    | 'NO_SPECIFIC_MANUAL_APPLICABLE'
    | 'TECHNICAL_VERIFICATION_MISSING'
    | 'VERIFIED_HISTORY_EMPTY'
    | 'OUT_OF_TRAINING_RANGE'
    | 'SYMPTOM_LOCATION_UNKNOWN';
  severity: GapSeverity;
  affected_decision: AffectedDecision;
  message: string;
}

export interface EvidenceConflict {
  code: 'ANOMALY_VS_CLASSIFIER' | 'ML_VS_TECHNICIAN_OBSERVATION';
  severity: 'warning' | 'significant';
  heuristic: boolean;
  evidence_ids: string[];
  message: string;
}

export interface EvidenceSummary {
  schema_version: typeof EVIDENCE_SCHEMA_VERSION;
  assessed_at: number;
  investigation_mode: InvestigationMode;
  sensor_availability: SensorAvailability;
  ml_execution_status: MlExecutionStatus;
  diagnosis_status:
    | 'blocked_sensor'
    | 'normal'
    | 'needs_clarification'
    | 'needs_human_review'
    | 'ready';
  needs_clarification: boolean;
  has_significant_conflict: boolean;
  /** Peluang dari model apa adanya. Bukan akurasi, dan tidak diubah oleh keluhan teknisi. */
  ml_confidence: number | null;
  evidence_sufficiency: 'sufficient' | 'insufficient' | 'conflicting';
  model_reliability: 'experimental' | 'out_of_training_range' | 'not_used';
  /** Bukti sekuat apa pun tidak memberi izin; perbaikan selalu perlu persetujuan. */
  action_authorization: 'approval_required' | 'blocked';
  out_of_range: string[];
  items: EvidenceItem[];
  gaps: EvidenceGap[];
  conflicts: EvidenceConflict[];
}

export interface EvidenceAnalysisInput {
  pumpId: string;
  investigationMode?: InvestigationMode;
  sensorAvailability?: SensorAvailability;
  mlExecutionStatus?: MlExecutionStatus;
  sensorValid: boolean;
  suspectSensors?: string[];
  sensorWindow?: number;
  ml?: {
    label: string;
    confidence: number;
    is_anomaly: boolean;
    out_of_range?: string[];
    probs?: Record<string, number>;
  } | null;
  /** Komponen yang menurun bersamaan menurut multipleFaults; label di atas hanya menyebut salah satunya. */
  multipleFaults?: string[];
  component?: {
    id: string;
    name?: string | null;
    identity_status?: string | null;
    manufacturer?: string | null;
    model?: string | null;
    series?: string | null;
  } | null;
  manualHits?: Array<{
    source: string;
    locator: string;
    citation: string;
    scope?: string;
    provenance?: string;
  }>;
  historyCases?: Array<{
    id: string;
    fault?: string | null;
    root_cause?: string | null;
  }>;
  hasTechnicalVerification?: boolean;
  technicianText?: string | null;
  clarified?: boolean;
  risk?: string | null;
  assessedAt?: number;
}

function detectTechnicianConflict(
  mlLabel: string,
  mlConfidence: number,
  text: string,
): EvidenceConflict | null {
  if (!text.trim()) return null;
  const conflict = (message: string): EvidenceConflict => ({ code: 'ML_VS_TECHNICIAN_OBSERVATION', severity: 'significant', heuristic: true, evidence_ids: ['EV-ML', 'EV-TECH'], message });
  if (mlLabel === 'normal') return reportsSymptom(text) ? conflict('Teknisi melaporkan gejala, sedangkan model ML menilai normal. Keluhan perlu diperiksa langsung di mesin.') : null;
  const area = reportsHeat(text) ? namedArea(text) : null;
  if (area && !area.model) return conflict(`Keluhan mengarah ke ${area.name}, bagian yang tidak dipantau model ML.`);

  const seen = readObservations(text);
  const negatedTarget = seen[mlLabel]?.polarity === 'normal', supportsTarget = seen[mlLabel]?.polarity === 'abnormal';
  const supportedOther = Object.keys(seen).filter((fault) => fault !== mlLabel && seen[fault].polarity === 'abnormal');

  const mlName = FAULT_LABEL[mlLabel] ?? mlLabel;
  if (negatedTarget) {
    return conflict(`Observasi teknisi (deteksi heuristik kata kunci) menegasikan indikasi ML (${mlName}). Diperlukan klarifikasi atau inspeksi manusia sebelum tindakan otomatis.`);
  }

  if (supportedOther.length > 0 && !supportsTarget && mlConfidence >= 0.5) {
    const otherNames = supportedOther.map((f) => FAULT_LABEL[f] ?? f).join(', ');
    return conflict(`Observasi teknisi (deteksi heuristik kata kunci) mengarah ke ${otherNames}, berbeda dari indikasi ML (${mlName}). Diperlukan klarifikasi sebelum tindakan otomatis.`);
  }

  return null;
}

/** Evaluasi terstruktur dan deterministik atas bukti diagnosis, celah, dan konflik. */
export function analyzeEvidence(input: EvidenceAnalysisInput): EvidenceSummary {
  const items: EvidenceItem[] = [];
  const gaps: EvidenceGap[] = [];
  const conflicts: EvidenceConflict[] = [];

  const investigationMode: InvestigationMode = input.investigationMode ?? 'sensor_based';
  const sensorAvailability: SensorAvailability =
    input.sensorAvailability ?? (input.sensorValid ? 'available' : 'invalid');
  const mlExecutionStatus: MlExecutionStatus =
    input.mlExecutionStatus ??
    (input.ml ? 'executed' : investigationMode === 'observation_based' ? 'skipped_observation_mode' : 'not_run');

  const suspect = input.suspectSensors ?? [];
  const sensorItemStatus: EvidenceStatus =
    sensorAvailability === 'invalid'
      ? 'invalid'
      : sensorAvailability === 'available'
        ? 'available'
        : 'missing';
  items.push({
    id: 'EV-SENSOR',
    kind: 'sensor',
    source: `Sensor ${input.pumpId}`,
    status: sensorItemStatus,
    summary:
      sensorAvailability === 'invalid'
        ? `Sensor mencurigakan (nilai nol/hilang): ${suspect.join(', ') || 'tidak diketahui'}.`
        : sensorAvailability === 'available'
          ? investigationMode === 'observation_based'
            ? 'Data sensor tersedia, namun pengguna memilih mode investigasi berbasis observasi.'
            : `Pembacaan sensor valid (${input.sensorWindow ?? CONFIG.WINDOW} sampel).`
          : sensorAvailability === 'unavailable'
            ? 'Data sensor belum tersedia untuk unit ini; investigasi menggunakan jalur observasi.'
            : 'Status konfigurasi atau ketersediaan sensor belum diketahui (unknown).',
    reference: input.pumpId,
  });

  if (sensorAvailability === 'invalid') {
    gaps.push({
      code: 'SENSOR_INVALID',
      severity: 'blocking',
      affected_decision: 'diagnosis',
      message: `Sensor ${suspect.join(', ') || 'terkait'} tidak valid; diagnosis gangguan mekanis ditunda.`,
    });
  } else if (sensorAvailability === 'unavailable') {
    gaps.push({
      code: 'SENSOR_UNAVAILABLE',
      severity: 'warning',
      affected_decision: 'diagnosis',
      message: 'Data sensor belum tersedia; analisis dilanjutkan secara kualitatif melalui observasi operator.',
    });
  }

  const mlLabel = input.ml?.label ?? 'normal';
  const mlConfidence = input.ml ? input.ml.confidence : null;
  items.push({
    id: 'EV-ML',
    kind: 'ml',
    source: 'Model ML (Isolation Forest + Random Forest)',
    status: input.ml ? 'available' : 'missing',
    summary: input.ml
      ? `Prediksi ${FAULT_LABEL[mlLabel] ?? mlLabel} (${(input.ml.confidence * 100).toFixed(0)}%), anomali=${input.ml.is_anomaly ? 'ya' : 'tidak'}.`
      : mlExecutionStatus === 'failed_service_unavailable'
        ? 'Layanan ML (FastAPI) tidak tersedia saat sensor valid.'
        : 'Model ML tidak dijalankan pada mode investigasi berbasis observasi.',
    reference: input.ml ? mlLabel : null,
  });

  if (!input.ml) {
    gaps.push({
      code: 'ML_NOT_EXECUTED',
      severity: 'info',
      affected_decision: 'diagnosis',
      message:
        mlExecutionStatus === 'failed_service_unavailable'
          ? 'Layanan ML offline sehingga klasifikasi otomatis tidak tersedia.'
          : 'ML tidak dijalankan pada mode berbasis observasi; tidak ada confidence numerik yang dihasilkan.',
    });
  }

  const outOfRange = input.ml?.out_of_range ?? [];
  if (outOfRange.length) {
    gaps.push({
      code: 'OUT_OF_TRAINING_RANGE',
      severity: 'blocking',
      affected_decision: 'diagnosis',
      message: `Pembacaan ${[...new Set(outOfRange.map((name) => name.replace(/_(?:mean|std)$/, '')))].join(', ')} jauh di luar rentang data latih, jadi prediksi ML tidak bisa diandalkan.`,
    });
  }

  const comp = input.component;
  const compVerified = !!comp && comp.identity_status === 'verified';
  items.push({
    id: 'EV-COMP',
    kind: 'component_identity',
    source: 'Registri Komponen Aset',
    status: !comp ? 'missing' : compVerified ? 'available' : 'unverified',
    summary: !comp
      ? 'Komponen target belum terpetakan pada unit ini.'
      : compVerified
        ? `${comp.name ?? comp.id} terverifikasi (${[comp.manufacturer, comp.model, comp.series].filter(Boolean).join(' ') || comp.id}).`
        : `${comp.name ?? comp.id} berstatus identitas ${comp.identity_status ?? 'unverified'}.`,
    reference: comp?.id ?? null,
  });

  if (!compVerified) {
    gaps.push({
      code: 'COMPONENT_IDENTITY_UNVERIFIED',
      severity: 'warning',
      affected_decision: 'procurement',
      message: 'Identitas model/seri komponen belum terverifikasi; manual spesifik dan pesanan ke supplier ditahan hingga verifikasi.',
    });
  }

  const manualHits = (input.manualHits ?? []).filter((h) => h.provenance !== 'SIMULATION_REFERENCE');
  const specificHit = verifiedManual(manualHits);
  items.push({
    id: 'EV-MANUAL',
    kind: 'manual',
    source: 'Basis Pengetahuan Manual (RAG)',
    status: manualHits.length ? 'available' : 'missing',
    summary: specificHit
      ? `Manual spesifik berlaku ditemukan: ${specificHit.citation}.`
      : manualHits.length
        ? `Tersedia ${manualHits.length} referensi umum; belum ada manual spesifik yang terverifikasi berlaku.`
        : 'Belum ada referensi manual yang cocok.',
    reference: (specificHit ?? manualHits[0])?.citation ?? null,
  });

  if (!specificHit) {
    gaps.push({
      code: 'NO_SPECIFIC_MANUAL_APPLICABLE',
      severity: 'info',
      affected_decision: 'maintenance_review',
      message: 'Manual spesifik pabrikan belum berlaku untuk aset ini; gunakan referensi umum dan verifikasi manual resmi bersama teknisi.',
    });
  }

  const history = input.historyCases ?? [];
  items.push({
    id: 'EV-HISTORY',
    kind: 'history',
    source: 'Riwayat Kasus Terverifikasi',
    status: history.length ? 'available' : 'missing',
    summary: history.length
      ? `${history.length} riwayat terverifikasi ditemukan (terbaru ${history[0].id}).`
      : 'Belum ada riwayat kasus terverifikasi untuk konteks komponen ini.',
    reference: history[0]?.id ?? null,
  });

  if (!history.length) {
    gaps.push({
      code: 'VERIFIED_HISTORY_EMPTY',
      severity: 'info',
      affected_decision: 'maintenance_review',
      message: 'Riwayat perbaikan terverifikasi masih kosong; tidak menghalangi diagnosis atau inspeksi.',
    });
  }

  if (!input.hasTechnicalVerification) {
    gaps.push({
      code: 'TECHNICAL_VERIFICATION_MISSING',
      severity: 'warning',
      affected_decision: 'procurement',
      message: 'Verifikasi teknis komponen/part oleh teknisi belum tercatat; pesanan ke supplier memerlukan verifikasi teknis.',
    });
  }

  const techText = (input.technicianText ?? '').trim();
  items.push({
    id: 'EV-TECH',
    kind: 'technician_observation',
    source: 'Keluhan & Klarifikasi Teknisi',
    status: techText ? 'available' : 'missing',
    summary: techText ? techText.slice(0, 180) : 'Belum ada catatan pengamatan teknisi.',
    heuristic: techText ? true : undefined,
  });

  if (unclearHeat(techText)) {
    gaps.push({
      code: 'SYMPTOM_LOCATION_UNKNOWN',
      severity: 'warning',
      affected_decision: 'diagnosis',
      message: 'Bagian yang panas belum disebutkan, jadi lokasi gejala perlu dipastikan dulu.',
    });
  }

  if (input.ml?.is_anomaly && input.ml.label === 'normal') {
    conflicts.push({
      code: 'ANOMALY_VS_CLASSIFIER',
      severity: 'warning',
      heuristic: false,
      evidence_ids: ['EV-ML'],
      message: 'Detektor anomali menandai kondisi abnormal sementara classifier memilih normal (indikasi dini).',
    });
  }

  if (input.ml && techText) {
    const techConflict = detectTechnicianConflict(input.ml.label, input.ml.confidence, techText);
    if (techConflict) conflicts.push(techConflict);
  }

  const hasSignificantConflict = conflicts.some((c) => c.severity === 'significant');
  let diagnosisStatus: EvidenceSummary['diagnosis_status'] = 'ready';
  if (sensorAvailability === 'invalid' || (!input.sensorValid && investigationMode === 'sensor_based')) {
    diagnosisStatus = 'blocked_sensor';
  } else if (investigationMode === 'observation_based') {
    diagnosisStatus = input.clarified ? 'needs_human_review' : 'needs_clarification';
  } else if (mlExecutionStatus === 'failed_service_unavailable') {
    diagnosisStatus = 'needs_human_review';
  } else if (input.multipleFaults?.length) {
    diagnosisStatus = 'needs_human_review';
  } else if (hasSignificantConflict) {
    diagnosisStatus = input.clarified ? 'needs_human_review' : 'needs_clarification';
  } else if (outOfRange.length) {
    diagnosisStatus = 'needs_human_review';
  } else if (unclearHeat(techText)) {
    diagnosisStatus = input.clarified ? 'needs_human_review' : 'needs_clarification';
  } else if (input.ml && input.ml.label === 'normal' && !input.ml.is_anomaly) {
    diagnosisStatus = 'normal';
  } else if (input.risk === 'tinggi' || (mlConfidence !== null && mlConfidence < CONFIG.CONF_ACT)) {
    diagnosisStatus = input.clarified && input.risk !== 'tinggi' && (mlConfidence ?? 0) >= CONFIG.CONF_ACT
      ? 'ready'
      : mlConfidence !== null && mlConfidence < CONFIG.CONF_ACT && !input.clarified
        ? 'needs_clarification'
        : 'needs_human_review';
  }

  const needsClarification = (hasSignificantConflict && !input.clarified) || diagnosisStatus === 'needs_clarification';

  return {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    assessed_at: input.assessedAt ?? now(),
    investigation_mode: investigationMode,
    sensor_availability: sensorAvailability,
    ml_execution_status: mlExecutionStatus,
    diagnosis_status: diagnosisStatus,
    needs_clarification: needsClarification,
    has_significant_conflict: hasSignificantConflict,
    ml_confidence: mlConfidence,
    evidence_sufficiency: hasSignificantConflict ? 'conflicting' : gaps.some((gap) => gap.severity !== 'info') ? 'insufficient' : 'sufficient',
    model_reliability: !input.ml ? 'not_used' : outOfRange.length ? 'out_of_training_range' : 'experimental',
    action_authorization: diagnosisStatus === 'blocked_sensor' || mlExecutionStatus === 'failed_service_unavailable' ? 'blocked' : 'approval_required',
    out_of_range: outOfRange,
    items,
    gaps,
    conflicts,
  };
}
