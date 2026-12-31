import type { Overview } from '../types';
import { FreshnessTag, SourceTag, StateBadge, freshnessOf } from './ui';
import { dataProblem } from '../plain';
import { faultName, fmtNum, useUnitReadings } from './ControlDeck';

const Arrow = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>;

/** The unit card that floats over the 3D scene: state, suspected fault, main reading, model confidence, freshness, next step. */
export default function UnitInspector({ ov, id, onOpenUnit, onOpenCase, onClose }: { ov: Overview; id: string; onOpenUnit: (id: string) => void; onOpenCase: (id: string) => void; onClose?: () => void }) {
  const pump = ov.pumps.find((p) => p.id === id);
  const readings = useUnitReadings(pump ? id : null);
  if (!pump) return null;
  const s = pump.status;
  const freshness = freshnessOf(s);
  const reliable = freshness === 'fresh';
  const fault = faultName(pump, ov.fault_labels);
  const source = s.state === 'sensor' ? 'rule' : s.confidence != null ? 'model' : null;
  const main = readings.data?.sensors[0];
  const mainValue = main && readings.data ? [...readings.data.readings].reverse().map((r) => r[main.key]).find((v) => typeof v === 'number' && Number.isFinite(v)) : undefined;
  const showConfidence = reliable && s.confidence != null && s.state !== 'normal';
  const target = pump.danger_case ?? pump.open_case;
  const open = () => (target ? onOpenCase(target) : onOpenUnit(pump.id));

  return (
    <section className="inspector" aria-labelledby="inspector-title">
      <header className="inspector-head">
        <StateBadge state={s.state} stale={s.stale} staleReason={s.stale_reason} danger={!!pump.danger_case} simulated={pump.is_demo} />
        <div className="inspector-head-actions">
          <button type="button" className="round-btn" aria-label={target ? `Buka masalah ${target}` : `Buka halaman ${pump.id}`} onClick={open}><Arrow /></button>
          {onClose && <button type="button" className="round-btn" aria-label="Tutup inspektur unit" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>}
        </div>
      </header>
      <h2 id="inspector-title">{pump.danger_case ? 'Mesin belum dinyatakan aman' : reliable ? fault ?? (s.state === 'normal' ? 'Sensor mesin normal' : 'Tidak ada gangguan') : 'Tidak dinilai'}</h2>

      <div className="inspector-main">
        <div className="inspector-unit"><span className="plate">{pump.id}</span><span>{pump.name}</span><small>{pump.location}</small></div>
        <div className={`inspector-reading${reliable ? "" : " is-stale"}`}>
          <span>{main?.name ?? 'Bacaan utama'}</span>
          <b>{fmtNum(mainValue)}<small>{main?.unit ?? ''}</small></b>
        </div>
      </div>

      {!reliable && <p className="inspector-note" role="status">{`Kondisi belum bisa dinilai: ${dataProblem(s)}.`} Status ini tidak ditampilkan sebagai normal.</p>}

      <div className="inspector-tiles">
        {showConfidence
          ? <div className="inspector-tile"><span>Skor model</span><b>{Math.round((s.confidence ?? 0) * 100)}<small>%</small></b></div>
          : <div className="inspector-tile"><span>Sumber</span><b className="is-text">{source ? <SourceTag source={source} /> : '—'}</b></div>}
        <div className="inspector-tile"><span>Data</span><b className="is-text"><FreshnessTag freshness={freshness} at={readings.data?.latest_ts} /></b></div>
      </div>
      {showConfidence && <p className="inspector-caption">Eksperimental: bukan ukuran ketepatan diagnosis. Sumber: <SourceTag source="model" /></p>}
      {showConfidence && !!s.out_of_range?.length && <p className="inspector-note" role="status">Pembacaan mesin di luar rentang data latih. Jangan andalkan dugaan ini tanpa pemeriksaan langsung.</p>}

      <button type="button" className={`btn ${s.state === 'normal' && !target ? 'ghost' : 'cta'} inspector-cta`} onClick={open}>
        {target ? `Lanjutkan masalah ${target}` : 'Buka halaman mesin'}
      </button>
    </section>
  );
}
