import { useMemo } from 'react';
import { dataProblem, notCurrent } from '../plain';
import type { PumpStatus, ReadingsResp } from '../types';
import { PARTS_3D, SENSORS_3D, type MlComponentTarget, type Part3DConfig, type Sensor3DConfig } from './hydraulicConfig';

export type VisualStatusLevel = 'normal' | 'waspada' | 'kritis' | 'unavailable' | 'neutral';

export interface PartTelemetryState {
  config: Part3DConfig;
  status: VisualStatusLevel;
  statusLabel: string;
  confidence: number | null;
  severity: number | null;
}

export interface SensorTelemetryState {
  config: Sensor3DConfig;
  mean: number | null;
  std: number | null;
  nominalMean: number | null;
  nominalStd: number | null;
  ts: number | null;
  suspect: boolean;
  /** Why the value is not the condition now, or null. */
  old: string | null;
  status: VisualStatusLevel;
  statusLabel: string;
}

const STATUS_LABELS: Record<VisualStatusLevel, string> = {
  normal: 'Normal',
  waspada: 'Waspada',
  kritis: 'Kritis',
  unavailable: 'Data bermasalah',
  neutral: 'Netral (tanpa prediksi komponen)',
};

export const STATUS_COLORS: Record<VisualStatusLevel, string> = {
  normal: '#16845a',
  waspada: '#df9b22',
  kritis: '#d74438',
  unavailable: '#778899',
  neutral: '#64748b',
};

export function componentStatusFromMl(mlTarget: MlComponentTarget | null, status?: PumpStatus | null): {
  level: VisualStatusLevel;
  confidence: number | null;
  severity: number | null;
} {
  if (!mlTarget) return { level: 'neutral', confidence: null, severity: null };
  if (dataProblem(status)) {
    return { level: 'unavailable', confidence: null, severity: null };
  }
  const comp = status?.components?.[mlTarget];
  if (!comp) return { level: 'unavailable', confidence: null, severity: null };
  if (comp.severity >= 1 && comp.confidence >= 0.6) {
    return { level: 'kritis', confidence: comp.confidence, severity: comp.severity };
  }
  if (comp.severity > 0 && comp.p_degraded >= 0.5) {
    return { level: 'waspada', confidence: comp.confidence, severity: comp.severity };
  }
  return { level: 'normal', confidence: comp.confidence, severity: comp.severity };
}

export function useHydraulicMlData(pumpStatus?: PumpStatus | null, readings?: ReadingsResp | null) {
  return useMemo(() => {
    const parts: Record<string, PartTelemetryState> = {};
    for (const part of PARTS_3D) {
      const { level, confidence, severity } = componentStatusFromMl(part.mlTarget, pumpStatus);
      parts[part.id] = {
        config: part,
        status: level,
        statusLabel: STATUS_LABELS[level],
        confidence,
        severity,
      };
    }

    const latestFeatures = readings?.latest_features ?? null;
    const nominalFeatures = readings?.nominal_features ?? null;
    const latestTs = readings?.latest_ts ?? (readings?.readings.length ? readings.readings[readings.readings.length - 1].ts : null);
    const suspectSet = new Set(pumpStatus?.suspect ?? []);

    const sensors: Record<string, SensorTelemetryState> = {};
    for (const sensor of SENSORS_3D) {
      const [meanKey, stdKey] = sensor.features;
      const meanVal = latestFeatures?.[meanKey] ?? readings?.readings?.[readings.readings.length - 1]?.[sensor.key] ?? null;
      const stdVal = latestFeatures?.[stdKey] ?? null;
      const nomMean = nominalFeatures?.[meanKey] ?? readings?.nominal?.[sensor.key] ?? null;
      const nomStd = nominalFeatures?.[stdKey] ?? null;
      const isSuspect = suspectSet.has(sensor.key);

      let status: VisualStatusLevel = 'normal';
      if (isSuspect || dataProblem(pumpStatus) || meanVal == null) {
        status = 'unavailable';
      } else {
        // Inherit worst ML status among related component targets (only from model output)
        for (const t of sensor.targets) {
          if (t === 'anomaly') continue;
          const compLevel = componentStatusFromMl(t, pumpStatus).level;
          if (compLevel === 'kritis') { status = 'kritis'; break; }
          if (compLevel === 'waspada') status = 'waspada';
        }
      }

      sensors[sensor.id] = {
        config: sensor,
        mean: meanVal != null ? Math.round(meanVal * 1000) / 1000 : null,
        std: stdVal != null ? Math.round(stdVal * 1000) / 1000 : null,
        nominalMean: nomMean != null ? Math.round(nomMean * 1000) / 1000 : null,
        nominalStd: nomStd != null ? Math.round(nomStd * 1000) / 1000 : null,
        ts: latestTs ?? null,
        suspect: isSuspect,
        old: notCurrent(pumpStatus),
        status,
        statusLabel: STATUS_LABELS[status],
      };
    }

    return { parts, sensors };
  }, [pumpStatus, readings]);
}
