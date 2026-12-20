import { useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview, Pump } from '../types';
import { errorMessage } from '../usePolling';
import { FAULT, problemTitle, rupiah } from '../plain';
import { poName } from '../tasks';
import { StateBadge } from './ui';
import { COMPONENT_LINE, Route, caseJourney, poJourney } from './Route';

const URGENCY: Record<string, number> = { kritis: 0, sensor: 1, ml_error: 1, waspada: 2, 'tidak ada data': 3, normal: 4 };
const SHOWN_CASES = 8, SHOWN_POS = 4;
const CLOSED = new Set(['selesai', 'tidak_ada_gangguan', 'ditolak']);

function rank(pumps: Pump[]): Pump[] {
  return [...pumps].sort((a, b) =>
    (URGENCY[a.status.state] ?? 5) - (URGENCY[b.status.state] ?? 5)
    || (b.status.confidence ?? 0) - (a.status.confidence ?? 0)
    || a.id.localeCompare(b.id));
}

/** Rows keep their identity and slide to their new rank (FLIP). */
function useFlip(keys: string[]) {
  const nodes = useRef(new Map<string, HTMLElement>());
  const last = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    nodes.current.forEach((el, key) => {
      const top = el.getBoundingClientRect().top;
      const prev = last.current.get(key);
      last.current.set(key, top);
      if (reduce || prev === undefined || Math.abs(prev - top) < 1 || typeof el.animate !== 'function') return;
      el.animate([{ transform: `translateY(${prev - top}px)` }, { transform: 'translateY(0)' }], { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    });
  }, [keys.join('|')]);
  return (key: string) => (el: HTMLElement | null) => { if (el) nodes.current.set(key, el); else nodes.current.delete(key); };
}

export default function ControlSide({ ov, demo = false, selected, onSelect, onOpenUnit, onOpenCase, onOpenCases, onOpenProcurement, flash, refresh }: {
  ov: Overview;
  demo?: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onOpenUnit: (id: string) => void;
  onOpenCase: (id: string) => void;
  onOpenCases?: () => void;
  onOpenProcurement: (id?: string) => void;
  flash: (m: string) => void;
  refresh: () => void;
}) {
  const ranked = rank(ov.pumps);
  const ref = useFlip(ranked.map((p) => p.id));
  const seen = useRef(new Map<string, string>());
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // A unit whose state moved since the last poll holds its highlight until someone looks at it.
  useLayoutEffect(() => {
    const next = new Set(changed);
    let dirty = false;
    ov.pumps.forEach((p) => {
      const before = seen.current.get(p.id);
      if (before !== undefined && before !== p.status.state && !next.has(p.id)) { next.add(p.id); dirty = true; }
      seen.current.set(p.id, p.status.state);
    });
    if (dirty) setChanged(next);
  }, [ov.pumps.map((p) => `${p.id}:${p.status.state}`).join('|')]);
  const acknowledge = (id: string) => { if (changed.has(id)) setChanged((s) => { const n = new Set(s); n.delete(id); return n; }); };

  const cases = useQuery({ queryKey: ['cases', 'all'], queryFn: ({ signal }) => api.cases(signal), staleTime: 15000, refetchInterval: 30000 }, queryClient);
  const pos = useQuery({ queryKey: ['purchase-orders'], queryFn: ({ signal }) => api.purchaseOrders(signal), staleTime: 15000, refetchInterval: 30000 }, queryClient);
  const openCases = (cases.data ?? []).filter((c) => !CLOSED.has(c.status));
  const livePos = (pos.data ?? []).filter((p) => !['CANCELLED', 'REJECTED'].includes(p.status) && !poJourney(p).complete);

  const count = (s: string) => ov.pumps.filter((p) => p.status.state === s).length;
  const triage = async () => {
    setBusy(true);
    try { const r = await api.triage(); flash(`Pemeriksaan selesai: ${r.cases.length} mesin diperiksa.`); refresh(); void cases.refetch(); }
    catch (e: unknown) { flash(errorMessage(e)); }
    finally { setBusy(false); }
  };

  const pct = (v?: number | null) => v == null ? null : Math.round(v * 100);
  return (
    <div className="control-board" aria-label="Daftar mesin dan pekerjaan">
      <section className="panel fleet" aria-labelledby="board-title">
        <header className="panel-head">
          <div><h2 id="board-title">Daftar mesin</h2><span className="sub">Yang paling mendesak di atas</span></div>
          <div className="board-summary" aria-label="Ringkasan keadaan">
            <span className={count('kritis') ? 'is-bad' : ''}><b>{count('kritis')}</b> Kritis</span>
            <span className={count('waspada') ? 'is-warn' : ''}><b>{count('waspada')}</b> Waspada</span>
            <span><b>{count('normal')}</b> Normal</span>
            <span><b>{cases.data ? openCases.length : '—'}</b> Masalah</span>
          </div>
          <button type="button" className="btn sm primary" disabled={busy || demo} onClick={triage}>{busy ? 'Memeriksa…' : 'Periksa mesin bermasalah'}</button>
        </header>
        {demo && <p className="sub side-note">Pemeriksaan baru tidak tersedia di mode demo.</p>}
        <div className="fleet-cols" aria-hidden="true"><span>Mesin</span><span>Keadaan</span><span>Dugaan</span><span>Keyakinan model</span><span /></div>
        <ul className="machine-list">
          {ranked.map((p) => {
            const label = p.status.label;
            const normal = p.status.state === 'normal';
            const unreliable = !!p.status.stale || ['sensor', 'ml_error', 'tidak ada data'].includes(p.status.state);
            const name = label && FAULT[label] ? FAULT[label].problem : label && label !== 'sensor' ? ov.fault_labels[label] ?? label : null;
            const conf = unreliable || normal ? null : pct(p.status.confidence);
            return (
              <li key={p.id} ref={ref(p.id)} data-state={p.status.state} className={`${changed.has(p.id) ? 'changed' : ''}${selected === p.id ? ' selected' : ''}`.trim() || undefined} onMouseEnter={() => acknowledge(p.id)} onFocus={() => acknowledge(p.id)}>
                <button type="button" className="machine-pick" aria-pressed={selected === p.id} aria-label={`Sorot ${p.id} ${p.name} di peta${changed.has(p.id) ? ', baru berubah' : ''}`} onClick={() => onSelect(p.id)}>
                  <span className="machine-id"><span className="plate">{p.id}</span><b>{p.name}</b><small>{p.location}</small></span>
                  <span className="machine-state"><StateBadge state={p.status.state} stale={p.status.stale} /></span>
                  <span className="machine-fault">{unreliable ? <span className="sub">Tidak dinilai</span> : !normal && name ? name : <span className="sub">Tidak ada</span>}</span>
                  <span className="machine-conf">{conf == null ? <span className="sub">—</span> : <><i className="conf-track" aria-hidden="true"><i style={{ width: `${conf}%` }} /></i><span className="num">{conf}%</span></>}</span>
                </button>
                <button type="button" className="btn sm" aria-label={`Lihat detail ${p.id}`} onClick={() => onOpenUnit(p.id)}>Lihat detail</button>
              </li>
            );
          })}
        </ul>
        <p className="sub fleet-note">Keyakinan model menunjukkan seberapa yakin model, bukan persentase kerusakan.</p>
      </section>

      <section className="panel" aria-labelledby="lines-title">
        <header className="panel-head"><div><h2 id="lines-title">Masalah yang berjalan</h2><span className="sub">{openCases.length > SHOWN_CASES ? `${SHOWN_CASES} terbaru dari ${openCases.length}` : 'Sudah sampai langkah mana'}</span></div>{onOpenCases && openCases.length > SHOWN_CASES && <button type="button" className="btn sm" aria-label="Lihat semua masalah" onClick={onOpenCases}>Lihat semua</button>}</header>
        <div className="case-lines">
          {cases.isLoading && <p className="sub">Memuat masalah…</p>}
          {cases.error && <p className="sub" role="alert">Masalah belum dapat dimuat. <button type="button" className="link-button" onClick={() => void cases.refetch()}>Coba lagi</button></p>}
          {cases.data && openCases.length === 0 && <p className="sub">Tidak ada masalah yang berjalan.</p>}
          {openCases.slice(0, SHOWN_CASES).map((c) => {
            const journey = caseJourney(c.status);
            return (
              <button type="button" key={c.id} className="case-line" onClick={() => onOpenCase(c.id)}>
                <div className="case-line-head">
                  <span className="plate">{c.id}</span>
                  {c.pump_id && <b>{c.pump_id}</b>}
                  <span className="grow">{problemTitle(c, ov.fault_labels)}</span>
                </div>
                <Route journey={journey} color={c.fault ? COMPONENT_LINE[c.fault] : undefined} label={`Masalah ${c.id}`} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel" aria-labelledby="po-title">
        <header className="panel-head"><div><h2 id="po-title">Pembelian yang berjalan</h2><span className="sub">{livePos.length > SHOWN_POS ? `${SHOWN_POS} terbaru dari ${livePos.length}` : 'Dari pengajuan sampai barang tiba'}</span></div><button type="button" className="btn sm" aria-label="Lihat semua pembelian" onClick={() => onOpenProcurement()}>Lihat semua</button></header>
        <div className="case-lines">
          {pos.isLoading && <p className="sub">Memuat pembelian…</p>}
          {pos.error && <p className="sub" role="alert">Pembelian belum dapat dimuat. <button type="button" className="link-button" onClick={() => void pos.refetch()}>Coba lagi</button></p>}
          {pos.data && livePos.length === 0 && <p className="sub">Tidak ada pembelian yang sedang berjalan.</p>}
          {livePos.slice(0, SHOWN_POS).map((po) => (
            <button type="button" key={po.id} className="case-line" onClick={() => onOpenProcurement(po.id)}>
              <div className="case-line-head"><span className="plate">{po.po_number}</span><span className="grow">{poName(po)} untuk {po.pump_id}</span>{po.is_demo && <span className="demo-tag">DEMO</span>}<span className="num">{rupiah(po.total_idr)}</span></div>
              <Route journey={poJourney(po)} label={`Pembelian ${po.po_number}`} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
