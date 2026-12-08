import type { PumpStatus } from '../types';
import type { PartTelemetryState, SensorTelemetryState } from '../scene/useHydraulicMlData';

const TARGET_LABEL: Record<string, string> = {
  pump: 'Pompa (kebocoran internal)',
  valve: 'Katup proporsional',
  cooler: 'Pendingin oli',
  accumulator: 'Akumulator hidrolik',
  anomaly: 'Detektor Anomali (Isolation Forest)',
};

export default function SensorDetailPanel({
  sensor,
  part,
  pumpId,
  pumpStatus,
  onClose,
}: {
  sensor?: SensorTelemetryState | null;
  part?: PartTelemetryState | null;
  pumpId: string;
  pumpStatus?: PumpStatus | null;
  onClose: () => void;
}) {
  if (sensor) {
    const badgeClass =
      sensor.status === 'kritis'
        ? 'b-bad'
        : sensor.status === 'waspada'
          ? 'b-warn'
          : sensor.status === 'unavailable'
            ? 'b-info'
            : 'b-ok';

    return (
      <section className="component-detail card card-b" aria-label={`Detail sensor ${sensor.config.key}`}>
        <div className="facility-panel-head">
          <div>
            <h3>Detail Sensor ML: {sensor.config.key}</h3>
            <span className="sub">
              Unit: <strong>{pumpId}</strong> · Mesh 3D: <code>{sensor.config.id}</code>
            </span>
          </div>
          <button type="button" className="btn sm" onClick={onClose}>Tutup sensor</button>
        </div>

        <div className="row wrap" style={{ marginTop: 8 }}>
          <strong>{sensor.config.label}</strong>
          <span className={`badge ${badgeClass}`}>{sensor.statusLabel}</span>
          {sensor.config.virtual ? (
            <span className="badge b-info">Sensor Virtual / Terhitung</span>
          ) : (
            <span className="badge b-info">Sensor Fisik Sirkuit</span>
          )}
        </div>

        <dl className="facility-facts" style={{ marginTop: 10 }}>
          <div>
            <dt>Nilai Terbaru ({sensor.config.features[0]})</dt>
            <dd className="num">
              {sensor.mean != null ? `${sensor.mean} ${sensor.config.unit}` : 'Tidak tersedia'}
            </dd>
          </div>
          <div>
            <dt>Simpangan Baku ({sensor.config.features[1]})</dt>
            <dd className="num">
              {sensor.std != null ? `${sensor.std} ${sensor.config.unit}` : 'Tidak tersedia'}
            </dd>
          </div>
          <div>
            <dt>Baseline Nominal Sehat</dt>
            <dd className="num">
              {sensor.nominalMean != null
                ? `${sensor.nominalMean} ± ${sensor.nominalStd ?? 0} ${sensor.config.unit}`
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Satuan</dt>
            <dd>{sensor.config.unit}</dd>
          </div>
          <div>
            <dt>Titik Pemasangan</dt>
            <dd>{sensor.config.mountPoint}</dd>
          </div>
          <div>
            <dt>Waktu Data</dt>
            <dd>{sensor.ts ? new Date(sensor.ts * 1000).toLocaleString('id-ID') : 'Belum ada data'}</dd>
          </div>
        </dl>

        <div className="component-section">
          <h4>Prediksi ML Terkait</h4>
          <ul className="compact-list">
            {sensor.config.targets.map((target) => {
              if (target === 'anomaly') {
                return (
                  <li key={target}>
                    <strong>{TARGET_LABEL.anomaly}:</strong>{' '}
                    {pumpStatus?.is_anomaly != null
                      ? `${pumpStatus.is_anomaly ? 'Anomali terdeteksi' : 'Normal'} (skor ${pumpStatus.anomaly_score}, ambang ${pumpStatus.threshold})`
                      : 'Belum dievaluasi'}
                  </li>
                );
              }
              const comp = pumpStatus?.components?.[target];
              return (
                <li key={target}>
                  <strong>{TARGET_LABEL[target]}:</strong>{' '}
                  {comp
                    ? `level ${comp.level}, severity ${comp.severity}, keyakinan ${(comp.confidence * 100).toFixed(0)}%`
                    : 'Belum tersedia'}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    );
  }

  if (part) {
    return (
      <section className="component-detail card card-b" aria-label={`Detail komponen ${part.config.id}`}>
        <div className="facility-panel-head">
          <div>
            <h3>Detail Sparepart / Bagian Mekanik</h3>
            <span className="sub">Unit: <strong>{pumpId}</strong> · Mesh 3D: <code>{part.config.id}</code></span>
          </div>
          <button type="button" className="btn sm" onClick={onClose}>Tutup</button>
        </div>
        <div className="row wrap" style={{ marginTop: 8 }}>
          <strong>{part.config.label}</strong>
          <span className="badge b-info">{part.statusLabel}</span>
        </div>
        <p className="sub" style={{ marginTop: 6 }}>
          Bagian mekanik pendukung ini tidak memiliki target klasifikasi tersendiri pada model ML UCI sehingga ditampilkan netral.
        </p>
      </section>
    );
  }

  return null;
}
