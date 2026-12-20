import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview, ReadingsResp } from '../types';
import { FAULT } from '../plain';
import { ConfidenceMeter, FreshnessTag, SourceTag, StateBadge, freshnessOf } from './ui';

const SHOWN_SENSORS = 4;

function Spark({ values, nominal }: { values: number[]; nominal?: number }) {
  if (values.length < 2) return <svg className="spark" viewBox="0 0 100 28" aria-hidden="true" />;
  const all = nominal != null ? [...values, nominal] : values;
  const min = Math.min(...all), max = Math.max(...all), span = max - min || 1;
  const y = (v: number) => 26 - ((v - min) / span) * 24;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      {nominal != null && <line className="spark-nominal" x1="0" x2="100" y1={y(nominal)} y2={y(nominal)} />}
      <polyline points={pts} />
    </svg>
  );
}

function Sensors({ data }: { data: ReadingsResp }) {
  const rows = data.readings;
  return (
    <ul className="spark-list">
      {data.sensors.slice(0, SHOWN_SENSORS).map((s) => {
        const values = rows.map((r) => r[s.key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        const last = values.length ? values[values.length - 1] : undefined;
        return (
          <li key={s.key}>
            <span className="spark-name">{s.name}</span>
            <Spark values={values} nominal={data.nominal[s.key]} />
            <span className="num">{last == null ? '—' : last.toLocaleString('id-ID', { maximumFractionDigits: 1 })}<small> {s.unit}</small></span>
          </li>
        );
      })}
    </ul>
  );
}

/** The selected unit, answered in one column: freshness, fault, model confidence, sensors, next step. */
export default function UnitInspector({ ov, id, onOpenUnit, onOpenCase, onClose }: { ov: Overview; id: string; onOpenUnit: (id: string) => void; onOpenCase: (id: string) => void; onClose: () => void }) {
  const pump = ov.pumps.find((p) => p.id === id);
  const readings = useQuery({ queryKey: ['readings', id, 'inspector'], queryFn: ({ signal }) => api.readings(id, 30, signal), enabled: !!pump, staleTime: 10000, refetchInterval: 20000 }, queryClient);
  if (!pump) return null;
  const s = pump.status;
  const freshness = freshnessOf(s);
  const reliable = freshness === 'fresh';
  const fault = s.label && s.state !== 'normal' && s.label !== 'sensor' ? FAULT[s.label]?.problem ?? ov.fault_labels[s.label] ?? s.label : null;
  const source = s.state === 'sensor' ? 'rule' : s.confidence != null ? 'model' : null;

  return (
    <section className="side-section inspector" aria-labelledby="inspector-title">
      <div className="side-head">
        <div>
          <span className="eyebrow">Inspektur unit</span>
          <h2 id="inspector-title"><span className="plate">{pump.id}</span> {pump.name}</h2>
          <span className="sub">{pump.location} · {pump.model}</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Tutup inspektur unit" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="inspector-body">
        <dl className="inspector-facts">
          <div><dt>Keadaan</dt><dd><StateBadge state={s.state} stale={s.stale} /></dd></div>
          <div><dt>Data</dt><dd><FreshnessTag freshness={freshness} at={readings.data?.latest_ts} /></dd></div>
          <div><dt>Dugaan gangguan</dt><dd>{reliable ? fault ?? 'Tidak ada' : 'Tidak dinilai'}</dd></div>
          <div><dt>Sumber</dt><dd>{source ? <SourceTag source={source} /> : '—'}</dd></div>
        </dl>
        {!reliable && <p className="notice warn inspector-note">{s.stale_reason ?? 'Data sensor tidak baru atau tidak valid.'} Status ini tidak ditampilkan sebagai normal.</p>}
        {reliable && s.confidence != null && s.state !== 'normal' && <ConfidenceMeter value={s.confidence} />}

        <div className="inspector-block">
          <span className="eyebrow">Sensor, {SHOWN_SENSORS} teratas</span>
          {readings.isLoading && <p className="sub">Memuat bacaan…</p>}
          {readings.error && <p className="sub" role="alert">Bacaan belum dapat dimuat. <button type="button" className="link-button" onClick={() => void readings.refetch()}>Coba lagi</button></p>}
          {readings.data && <Sensors data={readings.data} />}
          <small className="sub">Garis tipis: nilai nominal.</small>
        </div>

        <div className="inspector-block">
          <span className="eyebrow">Suku cadang</span>
          <p className="sub">Stok yang cocok dengan komponen tampil saat komponen dipilih di tampilan terurai, atau di halaman detail.</p>
        </div>

        <div className="inspector-cta">
          {pump.open_case
            ? <button type="button" className="btn cta" onClick={() => onOpenCase(pump.open_case!)}>Lanjutkan masalah {pump.open_case}</button>
            : <button type="button" className={`btn ${s.state === 'normal' ? '' : 'cta'}`} onClick={() => onOpenUnit(pump.id)}>{s.state === 'normal' ? 'Lihat detail mesin' : 'Periksa mesin ini'}</button>}
          {pump.open_case && <button type="button" className="btn" onClick={() => onOpenUnit(pump.id)}>Detail mesin</button>}
        </div>
      </div>
    </section>
  );
}
