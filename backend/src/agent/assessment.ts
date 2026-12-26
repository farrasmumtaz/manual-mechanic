import { CONFIG } from '../config';
import { now, type MaintenancePlan, type Risk } from '../domain';
import type { PredictionProvenance } from '../ml/explanation';
import type { EvidenceSummary } from './evidence.analyzer';

/** Yang akan dikerjakan bila rencana disetujui. Dihitung ulang setiap penilaian supaya perubahannya terlihat. */
export interface WorkScope { component_id: string | null; part_id: string | null; needs_purchase: boolean; action: string }
export type AssessmentStatus = 'complete' | 'sensor_invalid' | 'stale' | 'unavailable';
export type ChangeCode = 'fault' | 'recovered' | 'risk' | 'multiple_faults' | 'out_of_range' | 'low_confidence' | 'component' | 'action' | 'part';
export interface Change { code: ChangeCode; from: string | null; to: string | null }

/** Satu penilaian. Hanya ditambahkan ke riwayat; nomor versinya diberikan CaseStore di dalam kunci baris kasus. */
export interface Assessment {
  id: string;
  version: number;
  kind: 'diagnosis' | 'clarification' | 'approval_check' | 'legacy';
  status: AssessmentStatus;
  /** Identitas pembacaan yang dinilai, beserta isinya: pembacaan mesin contoh dihapus berkala. */
  snapshot_id: string | null;
  features: Record<string, number> | null;
  /** Tiga waktu yang berbeda: sensor dibaca, ML dijalankan, keputusan dinilai. */
  reading_ts: number | null;
  inferred_at: number | null;
  assessed_at: number;
  /** Null bila layanan ML belum mengirim identitas modelnya. */
  model_version: string | null;
  /** Syarat penjelasan SHAP; kosong pada penilaian lama dan bila layanan ML belum mengirimnya. */
  provenance?: PredictionProvenance | null;
  suspect_sensors: string[];
  ml_label: string | null;
  fault: string | null;
  confidence: number | null;
  /** Bobot dugaan teratas setelah keluhan teknisi ditimbang; dipakai kebijakan, bukan ukuran akurasi. */
  weight: number | null;
  current_risk: Risk | null;
  highest_observed_risk: Risk | null;
  multiple_faults: string[];
  out_of_range: string[];
  plan: MaintenancePlan | null;
  scope: WorkScope | null;
  evidence: EvidenceSummary | null;
  /** Asal data bila hasilnya normal. Keduanya bukan bukti mesin sudah diperbaiki. */
  normal_basis: 'simulation' | 'sensor' | null;
  changes: Change[];
  note: string | null;
}

const LEVEL: Record<Risk, number> = { rendah: 0, sedang: 1, tinggi: 2 };
export const isRisk = (value: unknown): value is Risk => typeof value === 'string' && value in LEVEL;
export function highestRisk(...risks: unknown[]): Risk | null {
  return risks.filter(isRisk).reduce<Risk | null>((top, risk) => (!top || LEVEL[risk] > LEVEL[top] ? risk : top), null);
}

export const assessmentsOf = (state: any): Assessment[] => (Array.isArray(state?.assessments) ? state.assessments : []);
export const latestAssessment = (state: any): Assessment | null => assessmentsOf(state).at(-1) ?? null;
const lastComplete = (state: any) => assessmentsOf(state).filter((item) => item.status === 'complete').at(-1) ?? null;

/** Kasus lama belum punya riwayat: penilaian yang tersimpan dijadikan versi pertama, tanpa mengarang waktu pembacaannya. */
export function withLegacyAssessment(state: any): any {
  if (assessmentsOf(state).length || !(state?.plan || state?.probs)) return state;
  const ml = state.evidence_context?.ml ?? null, plan = state.plan ?? null;
  const top = Object.entries((state.probs ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1])[0];
  const fault = plan?.fault ?? top?.[0] ?? null, at = state.evidence_summary?.assessed_at ?? null;
  const entry: Assessment = {
    id: `legacy:${at ?? 0}`, version: 1, kind: 'legacy', status: 'complete', snapshot_id: null, features: null, reading_ts: null, inferred_at: null, assessed_at: at ?? now(),
    model_version: null, suspect_sensors: [], ml_label: ml?.label ?? null, fault, confidence: plan?.confidence ?? (fault ? state.sensor_probs?.[fault] : null) ?? null,
    weight: top?.[1] ?? null, current_risk: isRisk(state.risk) ? state.risk : null, highest_observed_risk: highestRisk(state.risk, plan?.risk), multiple_faults: state.multi ?? [],
    out_of_range: ml?.out_of_range ?? [], plan, scope: null, evidence: state.evidence_summary ?? null, normal_basis: null, changes: [], note: null,
  };
  return { ...state, assessments: [entry] };
}

/** Menambah penilaian; hasil yang sama dari pembacaan yang sama dalam satu putaran tidak dicatat dua kali. */
export function addAssessment(state: any, entry: Assessment): void {
  const list = assessmentsOf(state), last = list.at(-1);
  if (entry.kind !== 'approval_check' && last && last.kind === entry.kind && last.snapshot_id === entry.snapshot_id && last.status === entry.status && last.fault === entry.fault && last.weight === entry.weight) return;
  state.assessments = [...list, { ...entry, version: list.length + 1 }];
}

/** Gabungan riwayat dua penulis: yang tersimpan tidak pernah hilang atau berubah, yang baru mendapat nomor berikutnya. */
export function mergeAssessments(stored: Assessment[], incoming: Assessment[]): Assessment[] {
  const known = new Set(stored.map((item) => item.id));
  return [...stored, ...incoming.filter((item) => !known.has(item.id)).map((item, i) => ({ ...item, version: stored.length + i + 1 }))];
}

/**
 * Perubahan yang membatalkan persetujuan. Hanya perubahan kategori, bukan naik turunnya angka keyakinan.
 * Batas CONF_CONFIRM (50%) adalah aturan MVP, bukan bukti akurasi model.
 */
export function materialChanges(before: Assessment, after: Assessment): Change[] {
  const changes: Change[] = [];
  const add = (code: ChangeCode, from: unknown, to: unknown) => changes.push({ code, from: from == null ? null : String(from), to: to == null ? null : String(to) });
  if (before.fault !== after.fault) add(after.fault === 'normal' ? 'recovered' : 'fault', before.fault, after.fault);
  const approved = highestRisk(before.plan?.risk, before.highest_observed_risk), gate = highestRisk(approved, after.current_risk);
  if (gate !== approved) add('risk', approved, gate);
  if (after.multiple_faults.length && [...after.multiple_faults].sort().join() !== [...before.multiple_faults].sort().join()) add('multiple_faults', before.multiple_faults.join(', '), after.multiple_faults.join(', '));
  if (after.out_of_range.length && !before.out_of_range.length) add('out_of_range', null, after.out_of_range.join(', '));
  if ((before.weight ?? 0) >= CONFIG.CONF_CONFIRM && (after.weight ?? 0) < CONFIG.CONF_CONFIRM) add('low_confidence', before.weight, after.weight);
  // Saat dugaannya sendiri berganti, ruang lingkup pekerjaannya pasti ikut berganti.
  if (before.scope && after.scope && before.fault === after.fault) {
    if (before.scope.component_id !== after.scope.component_id) add('component', before.scope.component_id, after.scope.component_id);
    if (before.scope.action !== after.scope.action) add('action', before.scope.action, after.scope.action);
    if (before.scope.part_id !== after.scope.part_id || before.scope.needs_purchase !== after.scope.needs_purchase) add('part', before.scope.part_id, after.scope.part_id);
  }
  return changes;
}
export const changesSinceApprovedPlan = (state: any, after: Assessment): Change[] => {
  const before = lastComplete(state);
  return before ? materialChanges(before, after) : [];
};

/** Umur pembacaan sensor, bukan umur penilaiannya: menilai ulang data lama tidak membuatnya segar. */
export const readingIsFresh = (entry: Pick<Assessment, 'reading_ts'> | null) => entry?.reading_ts != null && now() - entry.reading_ts <= CONFIG.DATA_STALE_SECONDS;

export type HoldCode = 'danger' | 'sensor_invalid' | 'stale' | 'unavailable' | 'recovered' | 'changed' | 'unversioned' | 'no_plan';
export interface ApprovalView {
  version: number | null; ready: boolean; hold: HoldCode | null; changes: Change[];
  reading_ts: number | null; inferred_at: number | null; assessed_at: number | null; normal_basis: Assessment['normal_basis'];
  current_risk: Risk | null; highest_observed_risk: Risk | null;
}
/** Boleh tidaknya tombol persetujuan aktif. Eksekusi tetap menilai ulang kondisi terbaru. */
export function approvalView(kase: { status: string | null; state: any }, danger: boolean): ApprovalView {
  const { state } = kase, last = latestAssessment(state);
  const hold: HoldCode | null = danger ? 'danger'
    : !last || last.kind === 'legacy' ? 'unversioned'
    : last.status !== 'complete' ? last.status
    : last.fault === 'normal' ? 'recovered'
    : !state.plan ? 'no_plan'
    : !readingIsFresh(last) ? 'stale' : null;
  return {
    version: last?.version ?? null, ready: kase.status === 'menunggu_persetujuan' && !hold, hold, changes: last?.changes ?? [],
    reading_ts: last?.reading_ts ?? null, inferred_at: last?.inferred_at ?? null, assessed_at: last?.assessed_at ?? null, normal_basis: last?.normal_basis ?? null,
    current_risk: last?.current_risk ?? null, highest_observed_risk: state?.highest_observed_risk ?? last?.highest_observed_risk ?? null,
  };
}

/** Kolom bahaya hanya boleh ditulis oleh laporan bahaya dan penyelesaiannya, tidak oleh analisis yang berjalan bersamaan. */
export const DANGER_KEYS = ['danger_active', 'danger_level', 'danger_reported_at', 'danger_reports', 'danger_inspection', 'danger_resolution'] as const;
/** Syarat SQL kasus yang laporan bahayanya masih aktif. */
export const DANGER_SQL = `(state->>'danger_active'='true' OR (state->'danger_active' IS NULL AND status<>'selesai' AND state->'danger_reports'->>0 IS NOT NULL))`;
/** Mesin yang laporan bahayanya masih aktif, beserta kasus tertuanya. */
export async function dangerPumps(db: { q: (sql: string, params?: any[]) => Promise<any[]> }, scope: string | null): Promise<Map<string, string>> {
  const rows = await db.q(`SELECT DISTINCT ON (pump_id) pump_id, id FROM cases WHERE pump_id IS NOT NULL AND demo_session_id IS NOT DISTINCT FROM $1::text AND ${DANGER_SQL} ORDER BY pump_id, created_at`, [scope]);
  return new Map(rows.map((row) => [row.pump_id, row.id]));
}
export const DANGER_HOLD = 'Laporan bahaya pada mesin ini belum selesai diperiksa. Hanya inspeksi yang diizinkan.';
/** Laporan bahaya yang mesinnya belum diketahui. Sistem tidak menebak mesinnya. */
export const UNKNOWN_UNIT_ORDER = 'Eskalasi diagnosis unit belum dikenal';
/** Pekerjaan perbaikan yang harus berhenti selama laporan bahaya di mesinnya aktif. */
export const isHeldRepair = (order: { title: string | null; status: string | null }, danger: boolean) =>
  danger && !isInspectionTitle(order.title) && !['selesai', 'dibatalkan'].includes(order.status ?? '');
/** Tiket inspeksi dan perbaikan tidak pernah saling menggantikan. Judulnya hanya dibuat backend. */
export const isDangerInspection = (title?: string | null) => /^(?:Inspeksi visual|Eskalasi diagnosis)\b/.test(title ?? '');
export const isInspectionTitle = (title?: string | null) => isDangerInspection(title) || /^Periksa sensor\b/.test(title ?? '');
