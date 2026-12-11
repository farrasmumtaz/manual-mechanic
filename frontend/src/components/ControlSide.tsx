import { useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview, Pump } from '../types';
import { errorMessage } from '../usePolling';
import { StateBadge, pct } from './ui';
import { COMPONENT_LINE, Route, caseJourney, poJourney } from './Route';

const URGENCY: Record<string, number> = { kritis: 0, sensor: 1, ml_error: 1, waspada: 2, 'tidak ada data': 3, normal: 4 };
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

export default function ControlSide({ ov, demo = false, selected, onSelect, onOpenUnit, onOpenCase, onOpenProcurement, flash, refresh }: {
  ov: Overview;
  demo?: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onOpenUnit: (id: string) => void;
  onOpenCase: (id: string) => void;
  onOpenProcurement: () => void;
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
  const openCases = (cases.data ?? []).filter((c) => !CLOSED.has(c.status)).slice(0, 8);
  const livePos = (pos.data ?? []).filter((p) => !['CANCELLED', 'REJECTED'].includes(p.status) && !poJourney(p).complete).slice(0, 4);

  const count = (s: string) => ov.pumps.filter((p) => p.status.state === s).length;
  const triage = async () => {
    setBusy(true);
    try { const r = await api.triage(); flash(`Analisis prioritas selesai: ${r.cases.length} unit diproses.`); refresh(); void cases.refetch(); }
    catch (e: unknown) { flash(errorMessage(e)); }
    finally { setBusy(false); }
  };

  return (
    <aside className="control-side" aria-label="Papan unit dan jalur kasus">
      <section className="side-section" aria-labelledby="board-title">
        <div className="side-head">
          <div><h2 id="board-title">Papan Unit</h2><span className="sub">Diurutkan dari yang paling mendesak</span></div>
          <button type="button" className="btn sm primary" disabled={busy || demo} title={demo ? 'Analisis prioritas menulis ke data operasional, jadi tidak tersedia di sesi demo.' : undefined} onClick={triage}>{busy ? 'Menganalisis…' : 'Analisis prioritas'}</button>
        </div>
        {demo && <p className="sub" style={{ padding: '0 18px', margin: '0 0 10px' }}>Analisis prioritas menulis ke data operasional, jadi tidak tersedia di sesi demo.</p>}
        <div className="board-summary">
          <div className={count('kritis') ? 'is-bad' : ''}><b>{count('kritis')}</b><span>Kritis</span></div>
          <div className={count('waspada') ? 'is-warn' : ''}><b>{count('waspada')}</b><span>Waspada</span></div>
          <div><b>{count('normal')}</b><span>Normal</span></div>
          <div><b>{ov.pumps.filter((p) => p.open_case).length}</b><span>Kasus</span></div>
        </div>
        <ul className="board">
          {ranked.map((p) => {
            const label = p.status.label && p.status.label !== 'sensor' ? ov.fault_labels[p.status.label] ?? p.status.label : null;
            return (
              <li
                key={p.id}
                ref={ref(p.id)}
                data-state={p.status.state}
                className={`board-row${changed.has(p.id) ? ' changed' : ''}${selected === p.id ? ' selected' : ''}`}
                tabIndex={0}
                aria-label={`${p.id} ${p.name}, status ${p.status.state}${changed.has(p.id) ? ', baru berubah' : ''}`}
                onMouseEnter={() => acknowledge(p.id)}
                onFocus={() => acknowledge(p.id)}
                onClick={() => onSelect(p.id)}
                onDoubleClick={() => onOpenUnit(p.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') onOpenUnit(p.id); else if (e.key === ' ') { e.preventDefault(); onSelect(p.id); } }}
              >
                <span className="lane" aria-hidden="true" />
                <span className="plate">{p.id}</span>
                <span className="who"><b>{p.name}</b><span>{label ? `Dugaan: ${label}` : p.location}{p.open_work_orders ? ` · ${p.open_work_orders} WO` : ''}</span></span>
                <span className="meta"><StateBadge state={p.status.state} />{p.status.confidence != null && <span className="conf">yakin {pct(p.status.confidence)}</span>}</span>
              </li>
            );
          })}
        </ul>
        <p className="sub" style={{ padding: '0 18px 14px', margin: 0 }}>Klik untuk menyorot di peta, klik dua kali atau Enter untuk membuka detail unit. Keyakinan model bukan persentase kerusakan.</p>
      </section>

      <section className="side-section" aria-labelledby="lines-title">
        <div className="side-head"><div><h2 id="lines-title">Jalur Kasus</h2><span className="sub">Posisi setiap kasus terbuka di alurnya</span></div></div>
        <div className="legend" aria-hidden="true">
          <span><i style={{ background: 'var(--line-pump)' }} />Pompa</span>
          <span><i style={{ background: 'var(--line-valve)' }} />Katup</span>
          <span><i style={{ background: 'var(--line-cooler)' }} />Pendingin</span>
          <span><i style={{ background: 'var(--line-accumulator)' }} />Akumulator</span>
        </div>
        <div className="case-lines">
          {cases.isLoading && <p className="sub">Memuat kasus…</p>}
          {cases.error && <p className="sub" role="alert">Kasus belum dapat dimuat. <button type="button" className="link-button" onClick={() => void cases.refetch()}>Coba lagi</button></p>}
          {cases.data && openCases.length === 0 && <p className="sub">Tidak ada kasus terbuka. Semua jalur kosong.</p>}
          {openCases.map((c) => {
            const journey = caseJourney(c.status);
            return (
              <button type="button" key={c.id} className="case-line" onClick={() => onOpenCase(c.id)}>
                <div className="case-line-head">
                  <span className="plate">{c.id}</span>
                  {c.pump_id && <b>{c.pump_id}</b>}
                  <span className="grow">{c.summary ?? (c.fault ? ov.fault_labels[c.fault] ?? c.fault : 'Kasus baru')}</span>
                </div>
                <Route journey={journey} color={c.fault ? COMPONENT_LINE[c.fault] : undefined} label={`Kasus ${c.id}`} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="side-section" aria-labelledby="po-title">
        <div className="side-head"><div><h2 id="po-title">Jalur Pengadaan</h2><span className="sub">PO yang masih berjalan</span></div><button type="button" className="btn sm" onClick={onOpenProcurement}>Buka</button></div>
        <div className="case-lines">
          {pos.data && livePos.length === 0 && <p className="sub">Tidak ada PO yang sedang berjalan.</p>}
          {livePos.map((po) => (
            <button type="button" key={po.id} className="case-line" onClick={onOpenProcurement}>
              <div className="case-line-head"><span className="plate">{po.po_number}</span><span className="grow">{po.supplier_name} · {po.pump_id}</span><span className="num">Rp{po.total_idr.toLocaleString('id-ID')}</span></div>
              <Route journey={poJourney(po)} label={`PO ${po.po_number}`} />
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
