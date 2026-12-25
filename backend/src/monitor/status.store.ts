import { Injectable } from '@nestjs/common';
import { DEMO_PUMP, demoScope } from '../demo-scope';

export interface PumpStatus {
  state: 'normal' | 'waspada' | 'kritis' | 'sensor' | 'tidak ada data' | 'ml_error';
  label?: string; confidence?: number; anomaly_score?: number; threshold?: number; is_anomaly?: boolean;
  probs?: Record<string, number>; flags?: string[]; suspect?: string[]; out_of_range?: string[]; components?: any; error?: string;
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
  /** Kondisi mesin contoh yang rusak, per skenario demo; tidak pernah tercampur dengan kondisi operasional. */
  private readonly demo = new Map<string, PumpStatus>();
  map: Record<string, PumpStatus> = new Proxy({} as Record<string, PumpStatus>, {
    get: (shared, key) => { const scope = key === DEMO_PUMP && demoScope(); return scope ? this.demo.get(scope.scenario) : Reflect.get(shared, key); },
    set: (shared, key, value) => { const scope = key === DEMO_PUMP && demoScope(); if (scope) { this.demo.set(scope.scenario, value); return true; } return Reflect.set(shared, key, value); },
  });
  auto = { enabled: true };
}
