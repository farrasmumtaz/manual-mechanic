import { CONFIG } from '../config';
import { FAULT_LABEL, KEYWORDS, NEGATORS, now } from '../domain';

export const EVIDENCE_SCHEMA_VERSION = '1.0' as const;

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
    | 'COMPONENT_IDENTITY_UNVERIFIED'
    | 'NO_SPECIFIC_MANUAL_APPLICABLE'
    | 'TECHNICAL_VERIFICATION_MISSING'
    | 'VERIFIED_HISTORY_EMPTY';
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
  diagnosis_status:
    | 'blocked_sensor'
    | 'normal'
    | 'needs_clarification'
    | 'needs_human_review'
    | 'ready';
  needs_clarification: boolean;
  has_significant_conflict: boolean;
  ml_confidence: number | null;
  items: EvidenceItem[];
  gaps: EvidenceGap[];
  conflicts: EvidenceConflict[];
}

export interface EvidenceAnalysisInput {
  pumpId: string;
  sensorValid: boolean;
  suspectSensors?: string[];
  sensorWindow?: number;
  ml?: {
    label: string;
    confidence: number;
    is_anomaly: boolean;
    probs?: Record<string, number>;
  } | null;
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
  const clean = text.trim().toLowerCase();
  if (!clean || mlLabel === 'normal') return null;

  let negatedTarget = false;
  let supportsTarget = false;
  const supportedOther: string[] = [];

  for (const [fault, words] of Object.entries(KEYWORDS)) {
    for (const w of words) {
      const idx = clean.indexOf(w);
      if (idx < 0) continue;
      const before = (clean.slice(Math.max(0, idx - 28), idx).match(/[a-z0-9]+/g) || []).slice(-3);
      const isNegated = before.some((b) => NEGATORS.includes(b));
      if (fault === mlLabel) {
        if (isNegated) negatedTarget = true;
        else supportsTarget = true;
      } else if (!isNegated) {
        supportedOther.push(fault);
      }
      break;
    }
  }

  const mlName = FAULT_LABEL[mlLabel] ?? mlLabel;
  if (negatedTarget) {
    return {
      code: 'ML_VS_TECHNICIAN_OBSERVATION',
      severity: 'significant',
      heuristic: true,
      evidence_ids: ['EV-ML', 'EV-TECH'],
      message: `Observasi teknisi (deteksi heuristik kata kunci) menegasikan indikasi ML (${mlName}). Diperlukan klarifikasi atau inspeksi manusia sebelum tindakan otomatis.`,
    };
  }

  if (supportedOther.length > 0 && !supportsTarget && mlConfidence >= 0.5) {
    const otherNames = supportedOther.map((f) => FAULT_LABEL[f] ?? f).join(', ');
    return {
      code: 'ML_VS_TECHNICIAN_OBSERVATION',
      severity: 'significant',
      heuristic: true,
      evidence_ids: ['EV-ML', 'EV-TECH'],
      message: `Observasi teknisi (deteksi heuristik kata kunci) mengarah ke ${otherNames}, berbeda dari indikasi ML (${mlName}). Diperlukan klarifikasi sebelum tindakan otomatis.`,
    };
  }

  return null;
}

/** Evaluasi terstruktur dan deterministik atas bukti diagnosis, celah, dan konflik. */
export function analyzeEvidence(input: EvidenceAnalysisInput): EvidenceSummary {
  const items: EvidenceItem[] = [];
  const gaps: EvidenceGap[] = [];
  const conflicts: EvidenceConflict[] = [];

  const suspect = input.suspectSensors ?? [];
  items.push({
    id: 'EV-SENSOR',
    kind: 'sensor',
    source: `Sensor ${input.pumpId}`,
    status: input.sensorValid ? 'available' : 'invalid',
    summary: input.sensorValid
      ? `Pembacaan sensor valid (${input.sensorWindow ?? CONFIG.WINDOW} sampel).`
      : `Sensor mencurigakan (nilai nol/hilang): ${suspect.join(', ') || 'tidak diketahui'}.`,
    reference: input.pumpId,
  });

  if (!input.sensorValid) {
    gaps.push({
      code: 'SENSOR_INVALID',
      severity: 'blocking',
      affected_decision: 'diagnosis',
      message: `Sensor ${suspect.join(', ') || 'terkait'} tidak valid; diagnosis gangguan mekanis ditunda.`,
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
      : 'Output ML tidak tersedia.',
    reference: input.ml ? mlLabel : null,
  });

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
      message: 'Identitas model/seri komponen belum terverifikasi; manual spesifik dan pengadaan part ditahan hingga verifikasi.',
    });
  }

  const manualHits = input.manualHits ?? [];
  const specificHit = manualHits.find((h) => h.scope === 'specific');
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
      message: 'Verifikasi teknis komponen/part oleh teknisi belum tercatat; draf PO memerlukan verifikasi teknis.',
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
  if (!input.sensorValid) {
    diagnosisStatus = 'blocked_sensor';
  } else if (hasSignificantConflict) {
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

  const needsClarification = hasSignificantConflict && !input.clarified || diagnosisStatus === 'needs_clarification';

  return {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    assessed_at: input.assessedAt ?? now(),
    diagnosis_status: diagnosisStatus,
    needs_clarification: needsClarification,
    has_significant_conflict: hasSignificantConflict,
    ml_confidence: mlConfidence,
    items,
    gaps,
    conflicts,
  };
}
