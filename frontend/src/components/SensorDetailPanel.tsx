import type { PumpStatus } from '../types';
import { componentStatusFromMl, type PartTelemetryState, type SensorTelemetryState, type VisualStatusLevel } from '../scene/useHydraulicMlData';
import { FAULT, notCurrent, num } from '../plain';
import { NotCurrent, StateBadge } from './ui';
import { locale } from '../i18n/translate';

const value = (v: number | null, unit: string) => v == null ? 'Belum ada data' : `${num(v, 1)} ${unit}`;

/** Compares the latest value with the healthy one; 8% is the same limit the sensor charts use. */
function meaning(sensor: SensorTelemetryState): string {
  if (sensor.suspect) return 'Nilainya tidak masuk akal. Periksa kabel dan sensornya dulu sebelum memakai angka ini.';
  if (sensor.mean == null) return 'Belum ada data dari sensor ini.';
  if (!sensor.nominalMean) return 'Belum ada nilai pembanding saat mesin sehat.';
  const delta = ((sensor.mean - sensor.nominalMean) / Math.abs(sensor.nominalMean)) * 100;
  return Math.abs(delta) < 8 ? 'Nilainya dekat dengan saat mesin sehat.' : delta > 0 ? `Nilainya ${num(Math.abs(delta), 0)}% lebih tinggi daripada saat mesin sehat.` : `Nilainya ${num(Math.abs(delta), 0)}% lebih rendah daripada saat mesin sehat.`;
}
const stateOf = (level: VisualStatusLevel) => level === 'unavailable' || level === 'neutral' ? 'tidak ada data' : level;

export default function SensorDetailPanel({ sensor, part, pumpId, pumpStatus, onClose }: {
  sensor?: SensorTelemetryState | null;
  part?: PartTelemetryState | null;
  pumpId: string;
  pumpStatus?: PumpStatus | null;
  onClose: () => void;
}) {
  if (sensor) {
    const { config } = sensor, old = notCurrent(pumpStatus);
    return (
      <section className="component-detail card card-b" aria-label={`Detail sensor ${config.key}`}>
        <div className="facility-panel-head">
          <div><h3>{config.label}</h3><span className="sub"><span className="plate">{pumpId}</span> {config.mountPoint}</span></div>
          <button type="button" className="btn sm" onClick={onClose}>Tutup sensor</button>
        </div>
        {old ? <NotCurrent reason={old} /> : <p><b>{meaning(sensor)}</b></p>}
        <dl className="facility-facts">
          <div><dt>{old ? 'Pembacaan terakhir' : 'Sekarang'}</dt><dd className="num">{value(sensor.mean, config.unit)}</dd></div>
          <div><dt>Saat mesin sehat</dt><dd className="num">{value(sensor.nominalMean, config.unit)}</dd></div>
          <div><dt>Dibaca pada</dt><dd>{sensor.ts ? new Date(sensor.ts * 1000).toLocaleString(locale()) : 'Belum ada data'}</dd></div>
        </dl>
        <div className="component-section">
          <h4>Dipakai untuk menilai</h4>
          <ul className="compact-list">
            {config.targets.map((target) => target !== 'anomaly' && <li key={target}><span className="row wrap">{FAULT[target].part.replace(/^./, (c) => c.toUpperCase())} <StateBadge state={stateOf(componentStatusFromMl(target, pumpStatus).level)} /></span></li>)}
          </ul>
        </div>
        <details className="component-section">
          <summary>Data teknis</summary>
          <dl className="facility-facts">
            <div><dt>Kode sensor</dt><dd><code>{config.key}</code>{config.virtual ? ', dihitung dari sensor lain' : ''}</dd></div>
            <div><dt>Simpangan baku pembacaan ini</dt><dd className="num">{value(sensor.std, config.unit)}</dd></div>
            <div><dt>Simpangan baku saat sehat</dt><dd className="num">{value(sensor.nominalStd, config.unit)}</dd></div>
            <div><dt>Skor pola tidak wajar</dt><dd className="num">{pumpStatus?.is_anomaly != null ? `${pumpStatus.anomaly_score} (batas ${pumpStatus.threshold})` : 'Belum dihitung'}</dd></div>
          </dl>
        </details>
      </section>
    );
  }

  if (part) {
    return (
      <section className="component-detail card card-b" aria-label={`Detail bagian ${part.config.label}`}>
        <div className="facility-panel-head">
          <div><h3>{part.config.label}</h3><span className="plate">{pumpId}</span></div>
          <button type="button" className="btn sm" onClick={onClose}>Tutup</button>
        </div>
        <p className="sub">Sistem tidak menilai bagian ini, jadi warnanya abu-abu. Kondisinya perlu dilihat langsung di mesin.</p>
      </section>
    );
  }

  return null;
}
