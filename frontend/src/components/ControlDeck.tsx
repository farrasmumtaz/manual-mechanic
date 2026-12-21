import type { CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Case, Overview, Pump, ReadingsResp } from '../types';
import { FAULT, guess, nextStep, problemTitle } from '../plain';
import { caseJourney } from './Route';

const URGENCY: Record<string, number> = { kritis: 0, sensor: 1, ml_error: 1, waspada: 2, 'tidak ada data': 3, normal: 4 };
const CLOSED = new Set(['selesai', 'tidak_ada_gangguan', 'ditolak']);
const CASE_URGENCY: Record<string, number> = { menunggu_persetujuan: 0, menunggu_klarifikasi: 1, dieskalasi: 2, sensor_bermasalah: 3, gagal: 4 };
const UNRELIABLE = new Set(['sensor', 'ml_error', 'tidak ada data']);

export const isUnreliable = (p: Pump) => !!p.status.stale || UNRELIABLE.has(p.status.state);
/** The unit that needs someone most: critical first, then bad data, then watch. */
export const worstUnit = (pumps: Pump[]) => [...pumps].sort((a, b) => (URGENCY[a.status.state] ?? 5) - (URGENCY[b.status.state] ?? 5) || (b.status.confidence ?? 0) - (a.status.confidence ?? 0))[0];
export const faultName = (p: Pump, labels: Record<string, string>) => {
  const l = p.status.label;
  return l && p.status.state !== 'normal' && l !== 'sensor' ? FAULT[l]?.problem ?? labels[l] ?? l : null;
};
/** Shared with the inspector so the unit's readings are fetched once. */
export const useUnitReadings = (id: string | null) => useQuery({ queryKey: ['readings', id, 'inspector'], queryFn: ({ signal }) => api.readings(id!, 30, signal), enabled: !!id, staleTime: 10000, refetchInterval: 20000 }, queryClient);
export const fmtNum = (v: number | undefined | null, digits = 1) => v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('id-ID', { maximumFractionDigits: digits });

function lastValue(data: ReadingsResp, key: string) {
  for (let i = data.readings.length - 1; i >= 0; i -= 1) { const v = data.readings[i][key]; if (typeof v === 'number' && Number.isFinite(v)) return v; }
  return undefined;
}

const Arrow = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>;
function CardHead({ id, title, sub, action, actionLabel }: { id: string; title: string; sub?: string; action?: () => void; actionLabel?: string }) {
  return (
    <header className="deck-head">
      <div><h2 id={id}>{title}</h2>{sub && <span className="sub">{sub}</span>}</div>
      {action && <button type="button" className="round-btn" aria-label={actionLabel} onClick={action}><Arrow /></button>}
    </header>
  );
}

/** Two large readings that float over the 3D scene, as on a machine's spec sheet. */
export function HeroReadouts({ ov, id }: { ov: Overview; id: string | null }) {
  const pump = ov.pumps.find((p) => p.id === id);
  const readings = useUnitReadings(pump ? pump.id : null);
  if (!pump || !readings.data) return null;
  const stale = isUnreliable(pump);
  const shown = readings.data.sensors.slice(0, 2);
  return (
    <div className={`hero-readouts${stale ? ' is-stale' : ''}`} aria-label={`Bacaan terakhir ${pump.id}`}>
      {shown.map((s) => (
        <div key={s.key} className="hero-readout">
          <span>{s.name} <strong>{pump.id}</strong></span>
          <b>{fmtNum(lastValue(readings.data!, s.key))}<small>{s.unit}</small></b>
        </div>
      ))}
      {stale && <p className="hero-readout-note">Data tidak baru, angka ini tidak dipakai untuk menilai.</p>}
    </div>
  );
}

/** Dot columns for two sensors, each scaled to its own range: blue for the first, sky blue for the second. */
function DotChart({ data }: { data: ReadingsResp }) {
  const [a, b] = data.sensors;
  const rows = data.readings.slice(-24);
  if (!a || rows.length < 2) return <p className="sub">Belum ada bacaan untuk digambar.</p>;
  const LEVELS = 9;
  const scale = (key: string) => {
    const vals = rows.map((r) => r[key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    return (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.round(((v - min) / span) * (LEVELS - 3)) : null;
  };
  const sa = scale(a.key), sb = b ? scale(b.key) : null;
  const ticks = [0, Math.floor(rows.length / 3), Math.floor((2 * rows.length) / 3), rows.length - 1];
  const time = (ts: number) => new Date(ts * (ts < 1e12 ? 1000 : 1)).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return (
    <figure className="dot-chart">
      <div className="dot-grid" style={{ '--cols': rows.length } as CSSProperties} aria-hidden="true">
        {rows.map((r) => {
          const la = sa(r[a.key]);
          const lb = sb && b ? sb(r[b.key]) : null;
          // Level 0 is the bottom row. Sensor A paints three dots from its level up, sensor B two dots, A wins a shared cell.
          const cells = Array.from({ length: LEVELS }, (_, row) => {
            const level = LEVELS - 1 - row;
            if (la != null && level >= la && level < la + 3) return 'a';
            if (lb != null && level >= lb && level < lb + 2) return 'b';
            return '';
          });
          return <span key={r.ts} className="dot-col">{cells.map((c, i) => <i key={i} className={c ? `dot-${c}` : ''} />)}</span>;
        })}
      </div>
      <div className="dot-axis" aria-hidden="true">{ticks.map((t) => <span key={t}>{time(rows[t].ts)}</span>)}</div>
      <figcaption className="dot-legend">
        <span><i className="dot-a" aria-hidden="true" />{a.name} <b>{fmtNum(lastValue(data, a.key))} {a.unit}</b></span>
        {b && <span><i className="dot-b" aria-hidden="true" />{b.name} <b>{fmtNum(lastValue(data, b.key))} {b.unit}</b></span>}
      </figcaption>
    </figure>
  );
}

const SHORT_STAGE = ['Deteksi', 'Diagnosis', 'Keputusan', 'Tindakan', 'Selesai'];

/** The right-hand deck: fleet summary, where the most urgent case stands, what is open, what the model suspects. */
export default function ControlDeck({ ov, focusId, onOpenCase, onOpenCases, onSelect, onOpenBoard }: {
  ov: Overview; focusId: string | null; onOpenCase: (id: string) => void; onOpenCases: () => void; onSelect: (id: string) => void; onOpenBoard: () => void;
}) {
  const cases = useQuery({ queryKey: ['cases', 'all'], queryFn: ({ signal }) => api.cases(signal), staleTime: 15000, refetchInterval: 30000 }, queryClient);
  const total = ov.pumps.length;
  const critical = ov.pumps.filter((p) => p.status.state === 'kritis').length;
  const watch = ov.pumps.filter((p) => p.status.state === 'waspada').length;
  const unreliable = ov.pumps.filter(isUnreliable).length;
  const normal = ov.pumps.filter((p) => p.status.state === 'normal' && !isUnreliable(p)).length;
  const top = worstUnit(ov.pumps);
  const focus = ov.pumps.find((p) => p.id === focusId) ?? top;
  const readings = useUnitReadings(focus ? focus.id : null);
  const topStale = !!top && isUnreliable(top);
  const topFault = top ? faultName(top, ov.fault_labels) : null;

  const open = (cases.data ?? []).filter((c) => !CLOSED.has(c.status)).sort((a, b) => (CASE_URGENCY[a.status] ?? 9) - (CASE_URGENCY[b.status] ?? 9) || b.created_at - a.created_at);
  const nextCase = open[0];
  const [step, who] = nextCase ? nextStep(nextCase) : [null, null];
  const journey = nextCase ? caseJourney(nextCase.status) : null;
  const caseTone = (c: Case) => {
    const p = ov.pumps.find((x) => x.id === c.pump_id);
    if (c.status === 'sensor_bermasalah' || (p && isUnreliable(p))) return ['stale', 'Data'] as const;
    if (p?.status.state === 'kritis') return ['bad', 'Kritis'] as const;
    if (c.status === 'menunggu_persetujuan') return ['warn', 'Perlu keputusan'] as const;
    return ['info', 'Berjalan'] as const;
  };
  const conf = top && !topStale && top.status.state !== 'normal' ? top.status.confidence ?? null : null;
  const DOTS = 40;
  const filled = conf == null ? 0 : Math.round(conf * DOTS);

  return (
    <div className="cr-deck">
      <section className="deck-card deck-summary" aria-labelledby="deck-summary-title">
        <CardHead id="deck-summary-title" title="Ringkasan mesin" action={onOpenBoard} actionLabel="Lihat daftar mesin" />
        <div className="deck-tiles">
          <div className="deck-tile"><span>Kritis</span><b>{critical}</b><em className={`chip-${critical ? 'bad' : 'ok'}`}>{critical ? 'perlu tindakan' : 'aman'}</em></div>
          <div className="deck-tile"><span>Waspada</span><b>{watch}</b><em className={`chip-${watch ? 'warn' : 'ok'}`}>{watch ? 'dipantau' : 'aman'}</em></div>
          <div className="deck-tile"><span>Data bermasalah</span><b>{unreliable}</b><em className={`chip-${unreliable ? 'stale' : 'ok'}`}>{unreliable ? 'tidak dinilai' : 'semua baru'}</em></div>
        </div>
        <div className="deck-summary-body">
          <div className="deck-big">
            <span>Mesin normal</span>
            <b>{total ? Math.round((normal / total) * 100) : 0}<small>%</small></b>
            <p className="sub">{normal} dari {total} mesin</p>
          </div>
          <div className="deck-chart">
            {focus && <p className="deck-chart-title"><span className="plate">{focus.id}</span> bacaan terakhir</p>}
            {readings.isLoading && <p className="sub">Memuat bacaan…</p>}
            {readings.data && (focus && isUnreliable(focus)
              ? <p className="deck-stale-note">Data {focus.id} tidak baru atau tidak valid, jadi grafiknya tidak ditampilkan sebagai normal.</p>
              : <DotChart data={readings.data} />)}
          </div>
        </div>
      </section>

      <section className="deck-card deck-flow" aria-labelledby="deck-flow-title">
        <header className="deck-head">
          <div><h2 id="deck-flow-title">Alur masalah</h2>{nextCase && <span className="sub"><span className="plate">{nextCase.id}</span> {nextCase.pump_id} · {problemTitle(nextCase, ov.fault_labels)}</span>}</div>
          {journey && <span className="deck-flow-note">{journey.note}</span>}
        </header>
        {cases.isLoading && <p className="sub">Memuat masalah…</p>}
        {cases.error && <p className="sub" role="alert">Masalah belum dapat dimuat.</p>}
        {cases.data && !nextCase && <p className="sub">Tidak ada masalah yang berjalan.</p>}
        {nextCase && journey && (
          <>
            <ol className="flow" aria-label={`Masalah ${nextCase.id}: ${journey.stations[journey.index]}`}>
              {journey.stations.map((name, i) => {
                const state = journey.complete || i < journey.index ? 'done' : i === journey.index ? 'now' : 'todo';
                return (
                  <li key={name} className={`flow-stop is-${state}`} style={{ gridColumn: i + 1 }} aria-current={state === 'now' ? 'step' : undefined}>
                    <span className="flow-pill">{name}{state === 'now' && <em>{nextCase.id}</em>}</span>
                    <span className="flow-axis">{SHORT_STAGE[i]}</span>
                  </li>
                );
              })}
            </ol>
            <div className="deck-flow-foot">
              <p><span className="sub">Giliran</span> <b>{who}</b> <span className="sub">·</span> {step}</p>
              <button type="button" className="btn sm cta" onClick={() => onOpenCase(nextCase.id)}>Buka {nextCase.id}</button>
            </div>
          </>
        )}
      </section>

      <section className="deck-card deck-monitor" aria-labelledby="deck-monitor-title">
        <CardHead id="deck-monitor-title" title="Pemantauan" sub={cases.data ? `${open.length} masalah terdeteksi` : undefined} action={onOpenCases} actionLabel="Lihat semua masalah" />
        <ul className="monitor-list">
          {open.slice(0, 3).map((c) => {
            const [tone, label] = caseTone(c);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onOpenCase(c.id)}>
                  <span><b>{problemTitle(c, ov.fault_labels)}</b><small>{c.pump_id} · {nextStep(c)[0]}</small></span>
                  <em className={`chip-${tone}`}>{label}</em>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="deck-card deck-insight" aria-labelledby="deck-insight-title">
        <CardHead id="deck-insight-title" title="Dugaan model" action={top ? () => onSelect(top.id) : undefined} actionLabel={top ? `Sorot ${top.id} di peta` : undefined} />
        {top && (
          <div className="insight-body">
            <div className="insight-id">
              <b>{top.id}</b>
              <span className="insight-guess">{top.status.state === 'normal' ? 'Tidak ada dugaan' : topStale ? 'Belum bisa dinilai' : guess(top.status.confidence)}</span>
            </div>
            <i className="insight-dots" aria-hidden="true">{Array.from({ length: DOTS }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}</i>
          </div>
        )}
        <p className="insight-text">
          {!top || top.status.state === 'normal'
            ? 'Semua mesin terbaca normal.'
            : topStale
              ? `${top.status.stale_reason ?? 'Data sensor tidak baru'}. Data lama atau tidak valid tidak dipakai sebagai dasar keputusan.`
              : `${topFault ?? 'Perlu dicek'}. Keyakinan model ${Math.round((top.status.confidence ?? 0) * 100)}%, bukan persentase kerusakan. Belum divalidasi di mesin nyata.`}
        </p>
      </section>
    </div>
  );
}
