import { CONFIG } from '../config';
import { COMP_KEYS, FAULT_LABEL, QUESTION } from '../domain';
import type { EvidenceSummary } from './evidence.analyzer';
import { DANGER, HEAT_QUESTION, HEAT_SAFETY, namedArea, reportsHeat, reportsSymptom, urgentSign } from './observation';

/**
 * Kebijakan keputusan bersama untuk mode Gemini dan mode biasa. Tidak ada langkah "jalankan perbaikan":
 * keyakinan model hanya menentukan apakah sistem bertanya, mengeskalasi, atau mengusulkan. Izin diperiksa lagi di ToolsService.
 */
export type NextStep = 'normal' | 'monitor' | 'clarify' | 'escalate' | 'approval';
export interface DecisionInput {
  /** Bobot hipotesis setelah keluhan ditimbang, bukan keyakinan asli model. */
  probs: Record<string, number>;
  risk: string; complaint: string; clarified: boolean; isAnomaly: boolean; multi?: string[]; evidence: EvidenceSummary;
  /** Laporan bahaya pada mesin ini belum diselesaikan lewat inspeksi. */
  danger?: boolean;
}
export const rank = (probs: Record<string, number>) => Object.entries(probs).sort((a, b) => b[1] - a[1]);
export const multipleFaults = (components: Record<string, { p_degraded?: number }>): string[] => {
  const down = COMP_KEYS.filter((k) => (components[k]?.p_degraded ?? 0) >= 0.8);
  return down.length >= 2 ? down : [];
};
/** Bagian yang dikeluhkan panas tetapi tidak dipantau model, misalnya motor listrik. */
export const areaOutsideModel = (complaint: string) => { const area = reportsHeat(complaint) ? namedArea(complaint) : null; return area && !area.model ? area.name : null; };

export function nextStep({ probs, risk, complaint, clarified, isAnomaly, multi = [], evidence, danger }: DecisionInput): NextStep {
  const [[label, weight], ...others] = rank(probs);
  const missing = (code: string) => evidence.gaps.some((gap) => gap.code === code);
  if (danger || urgentSign(complaint) || multi.length >= 2) return 'escalate';
  if (areaOutsideModel(complaint) && (label === 'normal' || risk !== 'tinggi')) return 'escalate';
  if (label === 'normal') {
    if (missing('OUT_OF_TRAINING_RANGE')) return 'escalate';
    if (reportsSymptom(complaint)) return clarified ? 'escalate' : 'clarify';
    // Satu pembacaan normal tidak menutup kasus yang sebelumnya mencurigakan.
    if (clarified) return risk === 'tinggi' ? 'escalate' : 'monitor';
    if (!isAnomaly && (!complaint || weight >= CONFIG.CONF_ACT)) return 'normal';
    return (others[0]?.[1] ?? 0) >= 0.15 ? 'clarify' : 'monitor';
  }
  if (weight < CONFIG.CONF_CONFIRM) return 'escalate';
  if (risk === 'tinggi') return 'approval';
  if (!clarified && (evidence.has_significant_conflict || missing('SYMPTOM_LOCATION_UNKNOWN') || weight < CONFIG.CONF_ACT)) return 'clarify';
  return 'approval';
}

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
export function clarifyingQuestion({ probs, evidence }: Pick<DecisionInput, 'probs' | 'evidence'>): string {
  const [[a, pa], [b, pb] = ['normal', 0]] = rank(probs);
  if (evidence.gaps.some((gap) => gap.code === 'SYMPTOM_LOCATION_UNKNOWN')) return `${HEAT_QUESTION} ${HEAT_SAFETY}`;
  if (evidence.has_significant_conflict) return `${evidence.conflicts.map((c) => c.message).join(' ')} Mohon konfirmasi kondisi di lapangan: ${QUESTION[a]}`;
  if (a === 'normal') return `Pembacaan masih mendekati normal, tetapi ada sinyal awal ${FAULT_LABEL[b]} (${pct(pb)}). Mohon bantu konfirmasi di lapangan: ${QUESTION[b]}`;
  return b === 'normal'
    ? `Gejala awal mengarah ke ${FAULT_LABEL[a]} (${pct(pa)}), tetapi belum cukup kuat dibanding kondisi normal (${pct(pb)}). Mohon bantu konfirmasi di lapangan: ${QUESTION[a]}`
    : `Gejala mengarah ke ${FAULT_LABEL[a]} (${pct(pa)}) dan ${FAULT_LABEL[b]} (${pct(pb)}). Untuk membedakan, pertama ${QUESTION[a]} Kedua, ${QUESTION[b]}`;
}
/** Keluhan yang belum terjawab oleh data: inspeksi dibuka, tetapi teknisi tetap ditugaskan oleh supervisor. */
export const symptomUnexplained = ({ probs, complaint }: Pick<DecisionInput, 'probs' | 'complaint'>) => rank(probs)[0]?.[0] === 'normal' && reportsSymptom(complaint);
export const inspectionOrder = (pumpId: string, complaint: string) => ({
  pump_id: pumpId, title: `Inspeksi visual ${pumpId}`, description: `Keluhan teknisi: ${complaint}. Sensor normal, lakukan inspeksi fisik.`, priority: 'rendah', risk: 'rendah',
});
/** Tiket pemeriksaan sensor; mesinnya sendiri belum dinilai. */
export const sensorOrder = (pumpId: string, bad: string) => ({
  pump_id: pumpId, title: `Periksa sensor ${bad} pada ${pumpId}`,
  description: `Sensor ${bad} mengirim nilai nol, hilang, macet, atau di luar batas fisik. Verifikasi kabel dan sensor, bandingkan dengan pengukuran manual (panduan bagian 1.5).`,
  priority: 'sedang', risk: 'sedang',
});
export function sensorNotice(orderId: string, pumpId: string, bad: string) { return `Tiket ${orderId} untuk memeriksa sensor ${bad} pada ${pumpId} menunggu penugasan teknisi.`; }
/** Dipakai bila work order eskalasi tidak tersimpan, supaya kasus tidak terlihat sudah ditangani. */
export const ESCALATION_FAILED = 'Eskalasi gagal disimpan. Hubungi supervisor atau teknisi senior secara langsung.';
export function escalationReason({ probs, complaint, multi = [], danger }: Pick<DecisionInput, 'probs' | 'complaint' | 'multi' | 'danger'>, pumpId: string): string {
  if (urgentSign(complaint)) return DANGER;
  if (danger) return `Laporan bahaya pada ${pumpId} belum selesai diperiksa. Perbaikan ditahan sampai inspeksinya ditutup supervisor.`;
  if (multi.length >= 2) return `Beberapa komponen menurun bersamaan (${multi.map((k) => FAULT_LABEL[k]).join(' dan ')}). Kasus majemuk dieskalasi ke teknisi senior untuk inspeksi langsung.`;
  const [label, weight] = rank(probs)[0];
  if (label !== 'normal' && weight < CONFIG.CONF_CONFIRM) return `Keyakinan ${pct(weight)} di bawah ambang eskalasi. Kasus dieskalasi ke teknisi senior dengan ringkasan data.`;
  return `Penyebab keluhan pada ${pumpId} belum bisa dipastikan dari data. Kasus diteruskan ke teknisi senior untuk inspeksi langsung.`;
}
