import { Injectable } from '@nestjs/common';

export interface PumpStatus {
  state: 'normal' | 'waspada' | 'kritis' | 'sensor' | 'tidak ada data' | 'ml_error';
  label?: string; confidence?: number; anomaly_score?: number; threshold?: number; is_anomaly?: boolean;
  probs?: Record<string, number>; flags?: string[]; suspect?: string[]; components?: any; error?: string;
  latest?: Record<string, number>;
  /** Ada pembacaan, tetapi terlalu lama untuk menyatakan kondisi terkini. */
  stale?: boolean; stale_reason?: string;
}

export function classifyStatusState(an: { flags: string[]; label: string; confidence: number; is_anomaly: boolean; anomaly_score: number; threshold: number }): PumpStatus['state'] {
  if (an.flags.length) return 'kritis';
  if ((an.label !== 'normal' && an.confidence >= 0.6) || (an.is_anomaly && an.anomaly_score <= an.threshold)) return 'waspada';
  return 'normal';
}

@Injectable()
export class StatusStore {
  map: Record<string, PumpStatus> = {};
  auto = { enabled: true };
}
