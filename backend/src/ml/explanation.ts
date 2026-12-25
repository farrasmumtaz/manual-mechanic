import { createHash } from 'node:crypto';
import type { Assessment } from '../agent/assessment';
import { COMP_KEYS } from '../domain';
import type { CompResult, MlRaw } from './ml.service';
import type { ExplanationCard, LocalShapExplanation } from './xai.contract';

/** Penjelasan SHAP satu penilaian. Hanya membaca: tidak menulis kasus dan tidak dipakai keputusan apa pun. */

/** Batas |skor awal + seluruh kontribusi - p_degraded|; sama dengan ADDITIVITY_TOLERANCE di ml/explain.py. */
export const ADDITIVITY_TOLERANCE = 1e-3;
/** p_degraded disimpan empat desimal, jadi hitung ulang dari model yang sama tidak meleset lebih dari ini. */
export const SCORE_TOLERANCE = 1e-4;
const TARGET = 'p_degraded';

/** Identitas yang harus cocok supaya sebuah penjelasan memang milik prediksi itu. */
export interface PredictionProvenance {
  model_fingerprint: string;
  background_fingerprint: string;
  explainer_version: string;
  snapshot_hash: string;
  p_degraded: Record<string, number>;
}
export type ExplanationReason =
  | 'observation_only' | 'no_assessment' | 'sensor_invalid' | 'stale' | 'not_assessed'
  | 'unverifiable' | 'snapshot_changed' | 'model_changed' | 'reference_changed' | 'explainer_changed' | 'service_unavailable' | 'check_failed';
export interface SensorPart { observed: number; reference: number; contribution: number }
export interface SensorContribution { sensor_id: string; mean: SensorPart; std: SensorPart; contribution: number }
export interface ComponentExplanation {
  component: string;
  base_value: number;
  p_degraded: number;
  /** Seluruh 17 sensor, dari pengaruh terbesar. */
  sensors: SensorContribution[];
  evaluation: ExplanationCard['components'][string] | null;
}
export interface CaseExplanation {
  availability: 'available' | 'normal' | 'unavailable';
  reason: ExplanationReason | null;
  /** Skor diagnosis; dihitung berbeda dari p_degraded dan tidak dijelaskan SHAP. */
  confidence: number | null;
  /** Keluhan teknisi menggeser dugaan dari yang dipilih model. */
  shifted_by_complaint: boolean;
  components: ComponentExplanation[];
  background: Pick<ExplanationCard['background'], 'cycles' | 'unstable_cycles' | 'cycles_used_in_training'> | null;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Hash isi pembacaan; urutan kuncinya tidak berpengaruh karena jsonb mengubahnya. */
export const snapshotHash = (features: Record<string, number>) =>
  createHash('sha256').update(JSON.stringify(Object.entries(features).sort(([a], [b]) => (a < b ? -1 : 1)))).digest('hex');

/** Null bila layanan ML tidak mengirim identitas lengkap. Diagnosis tetap berjalan tanpa ini. */
export function predictionProvenance(raw: Pick<MlRaw, 'model_fingerprint' | 'background_fingerprint' | 'explainer_version'>, components: Record<string, CompResult>, features: Record<string, number>): PredictionProvenance | null {
  const { model_fingerprint, background_fingerprint, explainer_version } = raw;
  if (!model_fingerprint || !background_fingerprint || !explainer_version) return null;
  return { model_fingerprint, background_fingerprint, explainer_version, snapshot_hash: snapshotHash(features), p_degraded: Object.fromEntries(COMP_KEYS.map((key) => [key, components[key].p_degraded])) };
}

const outcome = (more: Partial<CaseExplanation>): CaseExplanation => ({ availability: 'unavailable', reason: null, confidence: null, shifted_by_complaint: false, components: [], background: null, ...more });
export const unexplained = (reason: ExplanationReason) => outcome({ reason });

/** Jumlah dan target diperiksa ulang di sini: satu kontribusi yang berubah, di sensor mana pun, menggagalkan semuanya. */
function readComponent(component: string, local: LocalShapExplanation, stored: number | undefined, features: Record<string, number>): ComponentExplanation | null {
  const item = local.classifiers?.[component];
  if (item?.availability !== 'available' || item.target !== TARGET || !isNumber(stored) || !isNumber(item.base_value) || !isNumber(item.model_output)) return null;
  const parts = item.contributions ?? [], names = Object.keys(features);
  if (parts.length !== names.length || new Set(parts.map((part) => part.feature_name)).size !== parts.length) return null;
  if (!parts.every((part) => isNumber(part.contribution) && isNumber(part.reference_value) && part.observed_value === features[part.feature_name])) return null;
  const total = parts.reduce((sum, part) => sum + part.contribution, item.base_value);
  // Pembulatan biner tidak boleh menolak selisih yang tepat di batasnya.
  if (Math.abs(total - item.model_output) > ADDITIVITY_TOLERANCE || Math.abs(item.model_output - stored) > SCORE_TOLERANCE + 1e-9) return null;
  const sensors = [...new Set(parts.map((part) => part.sensor_id))].map((sensor_id): SensorContribution | null => {
    const pick = (type: string): SensorPart | null => {
      const part = parts.find((candidate) => candidate.sensor_id === sensor_id && candidate.feature_type === type);
      return part ? { observed: part.observed_value, reference: part.reference_value, contribution: part.contribution } : null;
    };
    const mean = pick('mean'), std = pick('std');
    return mean && std && { sensor_id, mean, std, contribution: mean.contribution + std.contribution };
  });
  if (sensors.length * 2 !== parts.length || sensors.some((sensor) => !sensor)) return null;
  return {
    component, base_value: item.base_value, p_degraded: item.model_output, evaluation: local.card?.components?.[component] ?? null,
    sensors: (sensors as SensorContribution[]).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)),
  };
}

/** Penjelasan dari pembacaan dan model penilaian itu sendiri, atau alasan mengapa tidak ada. Tidak pernah memakai data lain. */
export async function explainAssessment(entry: Assessment | null, explain: (features: Record<string, number>, components: string[]) => Promise<LocalShapExplanation>): Promise<CaseExplanation> {
  if (!entry) return unexplained('no_assessment');
  if (entry.status !== 'complete') return unexplained(entry.status === 'unavailable' ? 'not_assessed' : entry.status);
  const { features, provenance } = entry;
  if (!features || !provenance) return unexplained('unverifiable');
  if (snapshotHash(features) !== provenance.snapshot_hash) return unexplained('snapshot_changed');
  const isComponent = (key: string | null): key is string => !!key && (COMP_KEYS as readonly string[]).includes(key);
  const main = [entry.fault, entry.ml_label].find(isComponent);
  const targets = [...new Set([...(main ? [main] : []), ...entry.multiple_faults.filter(isComponent)])];
  const shared = { confidence: entry.confidence, shifted_by_complaint: entry.fault !== entry.ml_label };
  if (!targets.length) return outcome({ ...shared, availability: 'normal' });

  let local: LocalShapExplanation;
  try { local = await explain(features, targets); } catch { return unexplained('service_unavailable'); }
  if (local?.availability !== 'available') return unexplained('service_unavailable');
  if (local.model_fingerprint !== provenance.model_fingerprint) return unexplained('model_changed');
  if (local.background_fingerprint !== provenance.background_fingerprint) return unexplained('reference_changed');
  if (local.explainer_version !== provenance.explainer_version) return unexplained('explainer_changed');
  const components = targets.map((key) => readComponent(key, local, provenance.p_degraded[key], features));
  if (components.some((item) => !item)) return unexplained('check_failed');
  const { cycles, unstable_cycles, cycles_used_in_training } = local.card?.background ?? {};
  return outcome({
    ...shared, availability: 'available', components: components as ComponentExplanation[],
    background: isNumber(cycles) && isNumber(unstable_cycles) && isNumber(cycles_used_in_training) ? { cycles, unstable_cycles, cycles_used_in_training } : null,
  });
}
