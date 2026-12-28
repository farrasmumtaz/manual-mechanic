import { FAULT_LABEL, now } from '../domain';
import type { MaintenanceOutcome } from './case-lifecycle.builder';
import type { EvidenceSummary, InvestigationMode, MlExecutionStatus, PreliminaryHypothesis, SensorAvailability } from './evidence.analyzer';
import type { MlExplanationBundle } from '../ml/xai.contract';
import type { CbrResult } from './cbr/cbr.engine';

export const CASE_REPORT_SCHEMA_VERSION = '1.0' as const;

const CASE_STATUS_LABEL: Record<string, string> = {
  diproses: 'Diproses',
  menunggu_klarifikasi: 'Menunggu klarifikasi',
  menunggu_persetujuan: 'Menunggu persetujuan',
  selesai_otomatis: 'Selesai otomatis',
  disetujui_dijalankan: 'Disetujui & dijalankan',
  dieskalasi: 'Dieskalasi ke senior',
  ditolak: 'Ditolak',
  selesai: 'Selesai',
  sensor_bermasalah: 'Sensor bermasalah',
  tidak_ada_gangguan: 'Tidak ada gangguan',
  gagal: 'Gagal',
  selesai_llm: 'Selesai (LLM)',
};

const READINESS_STATUS_LABEL: Record<string, string> = {
  ready_for_draft_po: 'Siap draf PO',
  stock_sufficient: 'Stok mencukupi',
  blocked: 'Tertahan',
};

export interface CaseReportInput {
  kase: {
    id: string;
    pump_id?: string | null;
    component_id?: string | null;
    status: string;
    fault?: string | null;
    confidence?: number | null;
    risk?: string | null;
    summary?: string | null;
    legacy_ai_text?: boolean;
    mode?: string | null;
    created_at?: number | null;
    updated_at?: number | null;
    state?: Record<string, any> | null;
    plan?: { fault?: string; confidence?: number; risk?: string; citation?: string; advice?: string } | null;
    evidence_summary?: EvidenceSummary | null;
    investigation_mode?: InvestigationMode;
    sensor_availability?: SensorAvailability | null;
    ml_execution_status?: MlExecutionStatus | null;
    preliminary_hypotheses?: PreliminaryHypothesis[] | null;
  };
  pump?: { id: string; name?: string | null; is_demo?: boolean | null } | null;
  component?: {
    id: string;
    name?: string | null;
    manufacturer?: string | null;
    model?: string | null;
    series?: string | null;
    identity_status?: string | null;
  } | null;
  procurementReadiness?: {
    status: 'ready_for_draft_po' | 'stock_sufficient' | 'blocked';
    part_id: string | null;
    required_qty: number;
    checks: Array<{ key: string; label: string; ok: boolean; detail: string }>;
    blockers: string[];
  } | null;
  workOrders?: Array<{ id: string; title: string | null; status: string | null; priority?: string | null; part?: string | null }>;
  purchaseRequests?: Array<{ id: string; part_name: string | null; qty: number | null; status: string | null }>;
  purchaseOrders?: Array<{ id: string; po_number?: string | null; status: string; total_amount_idr?: number | null }>;
  verifications?: Array<{ id: string; status: string; confirmed_part_number?: string | null; created_at?: any }>;
  outcomes?: MaintenanceOutcome[];
  cbrSummary?: CbrResult | null;
  isSimulation?: boolean;
  generatedAt?: number;
}

export interface CaseReport {
  schema_version: typeof CASE_REPORT_SCHEMA_VERSION;
  generated_at: number;
  environment: 'simulation' | 'production';
  investigation_mode: InvestigationMode;
  sensor_availability: SensorAvailability;
  ml_execution_status: MlExecutionStatus;
  case_id: string;
  status: string;
  status_label: string;
  asset: {
    pump_id: string | null;
    pump_name: string | null;
    is_demo: boolean;
    component: {
      id: string;
      name: string | null;
      manufacturer: string | null;
      model: string | null;
      series: string | null;
      identity_status: string | null;
    } | null;
  };
  timestamps: {
    case_created_at: number | null;
    case_updated_at: number | null;
    evidence_assessed_at: number | null;
  };
  ml_assessment: {
    fault: string | null;
    fault_label: string;
    confidence: number | null;
    is_anomaly: boolean | null;
    diagnosis_status: string;
    calibration_notice: string;
  };
  ml_explanation?: {
    availability: 'available' | 'unavailable';
    sensor_ts: number | null;
    statistical_top_features: Array<{ feature_name: string; sensor_label: string; z_score: number | null }>;
    local_shap_availability: 'available' | 'unavailable';
    local_shap_provenance: string | null;
    disclaimer: string;
  } | null;
  preliminary_hypotheses: PreliminaryHypothesis[];
  evidence: {
    legacy_without_evidence_summary: boolean;
    available: string[];
    missing_or_unverified: string[];
    conflicts: Array<{ code: string; severity: string; heuristic: boolean; message: string }>;
  };
  citations: string[];
  procurement_readiness: CaseReportInput['procurementReadiness'];
  human_approval: {
    approved_by: string | null;
    approved_evidence_assessed_at: number | null;
    is_stale: boolean;
    verifications_count: number;
  };
  records: {
    work_orders: Array<{ id: string; title: string | null; status: string | null; priority?: string | null; part?: string | null }>;
    purchase_requests: Array<{ id: string; part_name: string | null; qty: number | null; status: string | null }>;
    purchase_orders: Array<{ id: string; po_number?: string | null; status: string; total_amount_idr?: number | null }>;
  };
  outcomes: MaintenanceOutcome[];
  cbr_evidence?: {
    abstained: boolean;
    abstention_reason: string | null;
    matches_count: number;
    top_case_ids: string[];
    disclaimer: string;
  } | null;
  limitations: string[];
  markdown: string;
}

function uniqueCitations(kase: CaseReportInput['kase']): string[] {
  const raw: string[] = [];
  const stateCites = Array.isArray(kase.state?.citations) ? kase.state?.citations : [];
  for (const c of stateCites) if (typeof c === 'string' && c.trim()) raw.push(c.trim());
  const planCite = kase.plan?.citation ?? kase.state?.plan?.citation;
  if (typeof planCite === 'string' && planCite.trim() && planCite !== 'belum ada sitasi') {
    raw.push(planCite.trim());
  }
  return Array.from(new Set(raw));
}

function formatIso(ts: number | null | undefined): string {
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) return 'tidak tersedia';
  return new Date(ts * 1000).toISOString();
}

export function buildCaseReport(input: CaseReportInput): CaseReport {
  const { kase, pump, component } = input;
  const state = kase.state ?? {};
  const ev = kase.evidence_summary ?? state.evidence_summary ?? null;
  const investigationMode: InvestigationMode = kase.investigation_mode ?? state.investigation_mode ?? ev?.investigation_mode ?? 'sensor_based';
  const sensorAvailability: SensorAvailability = kase.sensor_availability ?? state.sensor_availability ?? ev?.sensor_availability ?? 'unknown';
  const mlExecutionStatus: MlExecutionStatus = kase.ml_execution_status ?? state.ml_execution_status ?? ev?.ml_execution_status ?? 'not_run';
  const preliminaryHypotheses: PreliminaryHypothesis[] = kase.preliminary_hypotheses ?? state.preliminary_hypotheses ?? [];
  const generatedAt = input.generatedAt ?? now();
  const isDemo = Boolean(pump?.is_demo) || Boolean(input.isSimulation);
  const environment: 'simulation' | 'production' = isDemo ? 'simulation' : 'production';

  const fault = kase.fault ?? kase.plan?.fault ?? state.plan?.fault ?? null;
  const faultLabel = fault ? (FAULT_LABEL[fault] ?? fault) : 'Belum tersedia';
  const confidence = investigationMode === 'observation_based' ? null : (ev?.ml_confidence ?? (kase.confidence != null ? Number(kase.confidence) : null));
  const mlItem = ev?.items.find((i) => i.id === 'EV-ML');
  const isAnomaly = mlItem ? mlItem.summary.includes('anomali=ya') : null;
  const diagnosisStatus = ev?.diagnosis_status ?? 'tidak_tersedia';

  const available: string[] = [];
  const missingOrUnverified: string[] = [];
  if (ev) {
    for (const item of ev.items) {
      if (item.status === 'available') available.push(`${item.source}: ${item.summary}`);
      else missingOrUnverified.push(`${item.source} (${item.status}): ${item.summary}`);
    }
    for (const gap of ev.gaps) {
      missingOrUnverified.push(`[${gap.affected_decision}] ${gap.message}`);
    }
  } else {
    missingOrUnverified.push('Kasus lama tanpa structured evidence_summary (dibuat sebelum Phase H1.1).');
  }

  const conflicts = (ev?.conflicts ?? []).map((c) => ({
    code: c.code,
    severity: c.severity,
    heuristic: c.heuristic,
    message: c.message,
  }));

  const approvedBy = typeof state.approved_by === 'string' ? state.approved_by : null;
  const approvedAt = typeof state.approved_evidence_assessed_at === 'number' ? state.approved_evidence_assessed_at : null;
  const assessedAt = ev?.assessed_at ?? null;
  const isStale = approvedBy !== null && approvedAt !== null && assessedAt !== null && approvedAt !== assessedAt;
  const verifications = input.verifications ?? [];

  const citations = uniqueCitations(kase);
  const workOrders = input.workOrders ?? [];
  const purchaseRequests = input.purchaseRequests ?? [];
  const purchaseOrders = input.purchaseOrders ?? [];
  const outcomes = input.outcomes ?? [];
  const readiness = input.procurementReadiness ?? null;
  const cbrEvidence = input.cbrSummary
    ? {
        abstained: input.cbrSummary.abstained,
        abstention_reason: input.cbrSummary.abstention_reason,
        matches_count: input.cbrSummary.matches.length,
        top_case_ids: input.cbrSummary.matches.map((m) => m.case_id),
        disclaimer: input.cbrSummary.disclaimer,
      }
    : null;

  // Additive XAI summary: only read pre-bound explanation persisted on the case state;
  // never fetch latest sensor readings to explain a historical prediction.
  const rawExp = state.ml_explanation as
    | { sensor_ts?: number | null; explanations?: MlExplanationBundle | null }
    | null
    | undefined;
  const expBundle = investigationMode !== 'observation_based' && rawExp?.explanations ? rawExp.explanations : null;
  const mlExplanationSummary = expBundle
    ? {
        availability:
          expBundle.statistical_deviation.availability === 'available' ||
          expBundle.local_shap_attribution.availability === 'available'
            ? ('available' as const)
            : ('unavailable' as const),
        sensor_ts: typeof rawExp?.sensor_ts === 'number' ? rawExp.sensor_ts : null,
        statistical_top_features: (expBundle.statistical_deviation.items ?? []).slice(0, 5).map((item) => ({
          feature_name: item.feature_name,
          sensor_label: item.sensor_label,
          z_score: item.z_score,
        })),
        local_shap_availability: expBundle.local_shap_attribution.availability,
        local_shap_provenance:
          Object.values(expBundle.local_shap_attribution.classifiers ?? {}).find((c) => c?.provenance)?.provenance ??
          null,
        disclaimer:
          'Penjelasan model (XAI) bersifat informatif dan tidak mengubah confidence ML, verifikasi teknis, kesiapan pengadaan, maupun persetujuan manusia.',
      }
    : null;

  const limitations: string[] = [
    'Confidence model ML tidak merepresentasikan kepastian diagnosis pada peralatan industri nyata.',
    'Laporan ini merupakan dokumentasi pendukung keputusan, bukan pengganti pemeriksaan teknis atau dokumentasi resmi produsen.',
  ];
  if (isDemo) limitations.push('Data berasal dari lingkungan simulasi/demo, bukan pengukuran pabrik nyata.');
  if (!ev) limitations.push('Kasus ini tidak memiliki structured evidence_summary (kasus historis sebelum H1.1).');

  const statusLabel = CASE_STATUS_LABEL[kase.status] ?? kase.status;
  const assetLabel = pump?.name
    ? `${pump.name} (${pump.id})`
    : kase.pump_id ?? 'Aset tidak tersedia';
  const envLabel = environment === 'simulation' ? 'Simulasi' : 'Produksi';

  const mdLines: string[] = [
    '# MANUALMECHANIC',
    '## Maintenance Investigation Report',
    '',
    `**Case ID:** ${kase.id}  `,
    `**Asset:** ${assetLabel}  `,
    `**Status:** ${statusLabel}  `,
    `**Mode Investigasi:** ${investigationMode === 'observation_based' ? 'Berbasis Observasi' : 'Berbasis Sensor'}  `,
    `**Sensor / ML:** ${sensorAvailability} / ${mlExecutionStatus}  `,
    `**Lingkungan:** ${envLabel}  `,
    `**Schema / Dibuat:** v${CASE_REPORT_SCHEMA_VERSION} · ${formatIso(generatedAt)}`,
    '',
    '### 1. Ringkasan Kasus',
    '',
    kase.legacy_ai_text ? 'Catatan AI lama, bukan petunjuk kerja. Buka kasusnya untuk membacanya.' : kase.summary?.trim() || 'Ringkasan kasus belum tersedia.',
    '',
    '### 2. Hasil Machine Learning',
    '',
    ...(investigationMode === 'observation_based'
      ? [
          '- Status ML: Tidak dijalankan (mode investigasi berbasis observasi).',
          '- Confidence model: Tidak tersedia (mode observasi tidak menghasilkan confidence numerik).',
          `- Status diagnosis: ${diagnosisStatus}.`,
          ...(preliminaryHypotheses.length
            ? ['', 'Hipotesis awal kualitatif (unconfirmed, heuristik):', ...preliminaryHypotheses.map((h) => `- ${h.label}: ${h.rationale}`)]
            : []),
        ]
      : [
          `- Anomali: ${isAnomaly === null ? 'Tidak tersedia' : isAnomaly ? 'Terdeteksi' : 'Tidak terdeteksi'}.`,
          `- Indikasi klasifikasi: ${faultLabel}.`,
          `- Confidence model: ${confidence !== null ? `${(confidence * 100).toFixed(0)}%` : 'Tidak tersedia'}.`,
          `- Status diagnosis: ${diagnosisStatus}.`,
        ]),
    '',
    'Confidence model tidak merepresentasikan kepastian diagnosis pada peralatan industri nyata.',
    ...(mlExplanationSummary
      ? [
          '',
          'Penjelasan Model ML (XAI — terkait prediksi tersimpan):',
          `- Ketersediaan: ${mlExplanationSummary.availability} (SHAP lokal: ${mlExplanationSummary.local_shap_availability}${mlExplanationSummary.local_shap_provenance ? `, provenance: ${mlExplanationSummary.local_shap_provenance}` : ''}).`,
          ...(mlExplanationSummary.statistical_top_features.length
            ? mlExplanationSummary.statistical_top_features.map(
                (f) => `- ${f.feature_name} (${f.sensor_label}): z-score ${f.z_score ?? 'n/a'}`,
              )
            : ['- Tidak ada item deviasi statistik yang tersedia.']),
          `- ${mlExplanationSummary.disclaimer}`,
        ]
      : []),
    '',
    '### 3. Penilaian Bukti',
    '',
    'Bukti tersedia:',
    '',
    ...(available.length ? available.map((x) => `- ${x}`) : ['- Belum ada bukti terstruktur yang tercatat.']),
    '',
    'Informasi belum tersedia / belum terverifikasi:',
    '',
    ...(missingOrUnverified.length ? missingOrUnverified.map((x) => `- ${x}`) : ['- Tidak ada celah bukti yang tercatat.']),
    '',
    '### 4. Konflik Bukti',
    '',
    ...(conflicts.length
      ? conflicts.map((c) => `- [${c.code}] ${c.message}${c.heuristic ? ' (deteksi heuristik, perlu validasi manusia)' : ''}`)
      : ['Tidak ada konflik bukti yang terdeteksi.']),
    '',
    '### 5. Kesiapan Pengadaan (Status Terkini)',
    '',
    readiness
      ? `Status: ${READINESS_STATUS_LABEL[readiness.status] ?? readiness.status}.`
      : 'Status: Data kesiapan pengadaan belum tersedia.',
    ...(readiness?.blockers.length ? ['', 'Penahan aktif:', ...readiness.blockers.map((b) => `- ${b}`)] : []),
    '',
    '### 6. Persetujuan Manusia',
    '',
    approvedBy
      ? isStale
        ? `Persetujuan oleh ${approvedBy} telah KEDALUWARSA karena bukti berubah setelah persetujuan. Diperlukan tinjauan ulang supervisor.`
        : `Disetujui oleh supervisor (${approvedBy}).`
      : 'Persetujuan supervisor belum tersedia.',
    `- Verifikasi teknis komponen tercatat: ${verifications.length}.`,
    '',
    '### 7. Sitasi & Rekam Tindakan',
    '',
    'Sitasi pengetahuan:',
    ...(citations.length ? citations.map((c) => `- ${c}`) : ['- Belum ada sitasi manual yang tercatat.']),
    '',
    `Work order (${workOrders.length}), Purchase request (${purchaseRequests.length}), Purchase order (${purchaseOrders.length}).`,
    ...workOrders.map((w) => `- WO ${w.id}: ${w.title} (${w.status})`),
    ...purchaseRequests.map((pr) => `- PR ${pr.id}: ${pr.part_name} x${pr.qty} (${pr.status})`),
    ...purchaseOrders.map((po) => `- PO ${po.po_number ?? po.id}: ${po.status}`),
    '',
    '### 8. Hasil Perbaikan & Riwayat Terverifikasi',
    '',
    ...(outcomes.length
      ? outcomes.flatMap((o) => [
          `- **${o.id}** (WO: ${o.work_order_id ?? 'tidak ada'}): Akar masalah: ${o.root_cause}. Tindakan: ${o.action}. Part: ${o.part_used ?? 'tidak tercatat'}. Hasil uji pasca-perbaikan: ${o.post_check_result ?? 'belum tercatat'}.`,
          `  Status verifikasi: ${o.verified ? `Terverifikasi oleh ${o.verified_by ?? 'teknisi'}` : 'Belum terverifikasi'} · Kebijakan RAG: ${o.rag_eligibility_note}`,
        ])
      : ['Belum ada riwayat penyelesaian perbaikan (CaseHistory) yang tercatat untuk kasus ini.']),
    '',
    '### 9. Kesimpulan & Keterbatasan',
    '',
    ...limitations.map((l) => `- ${l}`),
  ];

  return {
    schema_version: CASE_REPORT_SCHEMA_VERSION,
    generated_at: generatedAt,
    environment,
    investigation_mode: investigationMode,
    sensor_availability: sensorAvailability,
    ml_execution_status: mlExecutionStatus,
    case_id: kase.id,
    status: kase.status,
    status_label: statusLabel,
    asset: {
      pump_id: kase.pump_id ?? null,
      pump_name: pump?.name ?? null,
      is_demo: Boolean(pump?.is_demo),
      component: component
        ? {
            id: component.id,
            name: component.name ?? null,
            manufacturer: component.manufacturer ?? null,
            model: component.model ?? null,
            series: component.series ?? null,
            identity_status: component.identity_status ?? null,
          }
        : null,
    },
    timestamps: {
      case_created_at: kase.created_at ?? null,
      case_updated_at: kase.updated_at ?? null,
      evidence_assessed_at: assessedAt,
    },
    ml_assessment: {
      fault,
      fault_label: faultLabel,
      confidence,
      is_anomaly: isAnomaly,
      diagnosis_status: diagnosisStatus,
      calibration_notice: 'Confidence model tidak merepresentasikan kepastian diagnosis pada peralatan industri nyata.',
    },
    ...(mlExplanationSummary ? { ml_explanation: mlExplanationSummary } : {}),
    preliminary_hypotheses: preliminaryHypotheses,
    evidence: {
      legacy_without_evidence_summary: !ev,
      available,
      missing_or_unverified: missingOrUnverified,
      conflicts,
    },
    citations,
    procurement_readiness: readiness,
    human_approval: {
      approved_by: approvedBy,
      approved_evidence_assessed_at: approvedAt,
      is_stale: isStale,
      verifications_count: verifications.length,
    },
    records: {
      work_orders: workOrders,
      purchase_requests: purchaseRequests,
      purchase_orders: purchaseOrders,
    },
    outcomes,
    ...(cbrEvidence ? { cbr_evidence: cbrEvidence } : {}),
    limitations,
    markdown: mdLines.join('\n'),
  };
}
