import { useUrlFilters } from '../useUrlFilters';
import Markdown from 'react-markdown';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Case, Overview, Role, WorkOrder } from '../types';
import { COMPONENT_LINE, Route, caseJourney } from './Route';
import { CASE, CaseBadge, Empty, RiskBadge, StateBadge, WO_LABEL, fmtTime, pct } from './ui';
import Pagination from './Pagination';
import SearchField from './SearchField';
import TechnicianPicker from './TechnicianPicker';
import WorkOrderAssignment from './WorkOrderAssignment';
import { COMPONENT_KEYS, FAULT, guess, guessText, nextStep, problemText, problemTitle, when } from '../plain';
import { jobTitle } from '../tasks';
import { useDebounced } from '../useDebounced';
import { RequestState, usePolling, errorMessage } from '../usePolling';
import { useUnsavedChanges } from '../useUnsavedChanges';

const KIND: Record<string, string> = { reasoning: 'Pertimbangan', tool: 'Pengecekan', decision: 'Keputusan', action: 'Tindakan' };
const QUICK_FILTERS = [['keputusan', 'Perlu keputusan'], ['dijalankan', 'Sedang dikerjakan'], ['eskalasi', 'Butuh teknisi senior'], ['selesai', 'Selesai']] as const;
function caseAge(ts: number | null | undefined) {
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) return 'waktu tidak tersedia';
  const minutes = Math.max(0, Math.floor((Date.now() / 1000 - ts) / 60));
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} jam lalu`;
  return `${Math.floor(minutes / 1440)} hari lalu`;
}

type CaseProps = { role: Role; labels: Record<string, string>; flash: (m: string) => void; onChanged: () => void; overview?: Overview | null; updated?: number | null; onOpenUnit?: (id: string) => void; authenticated?: boolean; onHome?: () => void; onOpenProcurement?: (pumpId: string, componentId: string) => void };

/** Sensor text for reading, not for logs: 157.449 becomes 157,4. */
const short = (text: string) => text.replace(/\b(\d+)\.(\d)\d*\b/g, '$1,$2').replace(/ C\b/g, ' °C');

export function CaseDetail({ id, role, labels, flash, onChanged, overview, updated, onOpenUnit, onSelectCase, onHome, onOpenProcurement, authenticated = false }: CaseProps & { id: string; onSelectCase?: (id: string) => void }) {
  const load = useCallback((signal: AbortSignal) => api.getCase(id, signal), [id]);
  const detail = usePolling(load, 30000, true, ['case', id]);
  const c = detail.data;
  const loadContext = useCallback((signal: AbortSignal) => api.caseContext(id, signal), [id]);
  const context = usePolling(loadContext, 30000, !!c?.pump_id, ['case-context', id], 0);
  const isSup = role === 'supervisor' || role === 'owner';
  const team = useQuery({ queryKey: ['technicians', authenticated], queryFn: async ({ signal }) => {
    // With real accounts, the server refuses a technician who cannot sign in, so the list must know that too.
    if (!authenticated) return (await api.technicians(signal)).map((t) => ({ ...t, canSignIn: true }));
    return (await api.team(signal)).technicians.map((t) => ({ ...t, canSignIn: t.user?.active === true }));
  }, enabled: isSup && c?.status === 'menunggu_persetujuan' && !!c.plan }, queryClient);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [chosen, setChosen] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assigned, setAssigned] = useState<{ who: string | null; problem?: string } | null>(null);
  const rejectRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (rejecting) rejectRef.current?.focus(); }, [rejecting]);
  useEffect(() => { if (assigned) doneRef.current?.focus(); }, [assigned]);
  const canClarify = c?.status === 'menunggu_klarifikasi' && !!c.question;
  const canDecide = c?.status === 'menunggu_persetujuan';
  useEffect(() => {
    if (c && !canClarify) setText('');
    if (c && !canDecide) { setNote(''); setRejecting(false); }
  }, [c?.status, canClarify, canDecide]);
  const hasDraft = (canClarify && !!text) || (canDecide && !!note);
  useUnsavedChanges(hasDraft || busy);

  if (!c) return <div className="card card-b"><RequestState {...detail} retry={detail.refresh} /></div>;

  const plan = c.plan;
  const fault = c.fault ?? plan?.fault ?? null;
  const part = fault && FAULT[fault]?.part;
  const highRisk = c.risk === 'tinggi' || plan?.risk === 'tinggi';
  const current = overview?.pumps.find((pump) => pump.id === c.pump_id);
  const probs = c.probs ? Object.entries(c.probs).sort((a, b) => b[1] - a[1]).slice(0, 5) : [];
  const runnerUp = probs.find(([k]) => k !== fault && k !== 'normal');
  const evidence = (c.trace ?? []).filter((item) => item.title === 'Perbandingan dengan kondisi sehat' || item.tool === 'check_sensor_validity' || item.tool === 'get_sensor_data').filter((item) => item.detail || item.result).slice(0, 3);
  const preview = context.data?.preview;
  const people = (team.data ?? []).map((t) => {
    const reason = !t.canSignIn ? 'belum punya akun' : !t.available ? 'sedang bertugas' : preview?.senior && t.level !== 'senior' ? 'perlu teknisi senior' : preview && t.skill !== preview.skill ? `perlu ahli ${preview.skill}` : null;
    return { ...t, current: false, eligible: !reason, reason };
  });
  const pick = people.find((t) => t.id === chosen && t.eligible);
  const orders = (context.data?.orders ?? []).filter((o) => o.case_id === c.id);
  const supply = c.pump_id && fault && COMPONENT_KEYS.includes(fault) && onOpenProcurement ? () => onOpenProcurement(c.pump_id!, `${c.pump_id}:${fault}`) : null;
  const refresh = async () => { await Promise.all([detail.refresh(), context.refresh()]); onChanged(); };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setActionError('');
    try { await fn(); } catch (e: unknown) { setActionError(errorMessage(e)); } finally { setBusy(false); }
  };
  const answer = () => run(async () => { await api.answer(c.id, text); setText(''); await refresh(); flash('Jawaban terkirim. Sistem menimbang ulang dugaannya.'); });
  const reject = () => run(async () => { await api.reject(c.id, note); setNote(''); setRejecting(false); await refresh(); flash('Dugaan ditolak. Alasan Anda tersimpan.'); });
  const approve = () => run(async () => {
    const result = await api.approve(c.id);
    if (result.status !== 'disetujui_dijalankan') { await detail.refresh(); onChanged(); setActionError(result.summary ?? 'Tindakan belum berhasil. Periksa lagi masalah ini.'); return; }
    // The backend picks a technician while approving; a specific choice is applied to that work order right after.
    let order: WorkOrder | undefined, problem: string | undefined;
    try {
      const open = (await api.caseContext(c.id)).orders;
      order = open.find((o) => o.case_id === c.id) ?? open.find((o) => o.title === preview?.title);
      if (pick && order && order.technician_id !== pick.id) order = { ...order, technician: (await api.assignTechnician(order.id, pick.id, order.technician_id ?? null)).technician };
      else if (pick && !order) problem = 'Perintah kerja belum ditemukan, jadi pilihan teknisi belum tersimpan.';
    } catch (e: unknown) { problem = pick ? `${pick.name} belum bisa ditugaskan: ${errorMessage(e)}` : undefined; }
    setAssigned({ who: order?.technician ?? null, problem });
    await refresh();
  });

  const orderLine = (o: WorkOrder) => <li key={o.id}><b>{o.technician ?? 'Belum ada teknisi'}</b><span><span className="plate">{o.id}</span> {jobTitle(o)}. {WO_LABEL[o.status] ?? o.status}{o.scheduled_at ? `, ${when(o.scheduled_at)}` : ''}</span></li>;
  const summary = c.summary && c.summary !== problemText(c) && <div className="markdown sub"><Markdown skipHtml components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{c.summary}</Markdown></div>;
  const data = <details className="card card-b case-data"><summary>Lihat data sensor dan manual</summary>
    {c.fault && summary && <section><h3>Ringkasan dari sistem</h3>{summary}</section>}
    <section aria-label="Bukti saat diagnosis"><h3>Data sensor saat masalah ditemukan</h3>{evidence.length ? evidence.map((item) => <p key={item.n}>{item.detail || item.result}</p>) : <p>Rincian sensor tidak tersimpan untuk masalah ini.</p>}</section>
    {probs.length > 0 && <section aria-label="Kemungkinan penyebab"><h3>Kemungkinan penyebab menurut sistem</h3><div className="comp">{probs.map(([k, v]) => <div className="comp-row" key={k}><div className="top"><span>{FAULT[k]?.problem ?? labels[k] ?? k}</span><span className="num">{pct(v)}</span></div><div className="bar"><i className="acc" style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, v))})` }} /></div></div>)}</div><p className="sub">Ini tingkat keyakinan sistem, bukan persen kerusakan. Angkanya belum diuji pada mesin nyata.</p></section>}
    {plan && <section><h3>Dasar dari manual</h3><p>{plan.citation}</p>{plan.advice && <p>{plan.advice}</p>}</section>}
    {c.pump_id && <section><h3>Riwayat {c.pump_id}</h3>{context.error ? <p role="alert">Riwayat tidak dapat dimuat. <button className="btn sm" onClick={() => void context.refresh()}>Coba lagi</button></p> : !context.data ? <p>Memuat riwayat…</p> : <>
      {context.data.orders.length ? <ul className="plain-list">{context.data.orders.map(orderLine)}</ul> : <p>Tidak ada pekerjaan yang sedang berjalan.</p>}
      {context.data.related.length > 0 && <ul className="plain-list">{context.data.related.map((r) => <li key={r.id}>{onSelectCase ? <button className="link-button" onClick={() => onSelectCase(r.id)}>{r.id}</button> : <b>{r.id}</b>}<span>{problemTitle({ ...r, pump_id: c.pump_id }, labels)}. {CASE[r.status]?.[1] ?? r.status}, {caseAge(r.created_at)}</span></li>)}</ul>}
      {context.data.recent_closed.length > 0 && <details><summary>Pekerjaan yang sudah ditutup ({context.data.recent_closed.length})</summary><ul className="plain-list">{context.data.recent_closed.map(orderLine)}</ul></details>}</>}</section>}
    <section><h3>Catatan langkah sistem ({c.trace?.length ?? 0})</h3>{!c.trace?.length && <p className="sub">Belum ada langkah yang tercatat.</p>}
      <ol className="timeline">{(c.trace ?? []).map((t) => <li key={t.n}><span className={`dot ${t.kind}`}>{String(t.n).padStart(2, '0')}</span><div><div className="step-t"><span className="tag">{KIND[t.kind] ?? t.kind}</span>{t.title}</div>{t.detail && <div className="step-d">{t.detail}</div>}</div></li>)}</ol></section>
  </details>;

  const rejectForm = <div ref={rejectRef} tabIndex={-1} className="form-stack" role="region" aria-label="Alasan penolakan">
    <h2>Mengapa bukan ini masalahnya?</h2>
    <label className="field">Alasan Anda {highRisk ? '(wajib)' : '(boleh dikosongkan)'}<textarea className="textarea" rows={4} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></label>
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    <button className="btn danger big" disabled={busy || (highRisk && !note.trim())} onClick={reject}>{busy ? 'Menyimpan…' : 'Tolak dugaan ini'}</button>
    <button className="btn big" disabled={busy} onClick={() => { setActionError(''); setRejecting(false); setNote(''); }}>Batal</button>
  </div>;

  let action;
  if (assigned) action = <div className="done-inline" role="status"><span className="done-mark" aria-hidden="true">✓</span><h2 ref={doneRef} tabIndex={-1}>{assigned.who ? 'Berhasil ditugaskan' : 'Perintah kerja dibuat'}</h2>
    <p>{assigned.who ? `${assigned.who} akan memeriksa ${c.pump_id}. Tugasnya sudah muncul di halaman Tugas saya miliknya.` : 'Belum ada teknisi yang tersedia. Pekerjaan ini muncul di Tugas saya sampai Anda menunjuk seseorang.'}</p>
    {assigned.problem && <p className="notice warn">{assigned.problem}</p>}
    {onHome && <button className="btn primary big" onClick={onHome}>Kembali ke Tugas saya</button>}{supply && <button className="btn big" onClick={supply}>Siapkan suku cadang</button>}</div>;
  else if (c.mode === 'demo_sandbox') action = <section role="region" aria-label="Langkah berikutnya"><h2>Siapkan suku cadang</h2><p>Masalah latihan ini dipakai untuk mencoba pembelian suku cadang, dari pemeriksaan sampai barang diterima.</p>{supply ? <button className="btn primary big" onClick={supply}>Siapkan suku cadang</button> : <a className="btn primary big" href="/procurement">Buka Beli suku cadang</a>}</section>;
  else if (rejecting) action = rejectForm;
  else if (canDecide && !plan) action = <section role="region" aria-label="Masalah perlu dilengkapi"><h2>Rencana belum tersedia</h2><p>Sistem belum punya rencana untuk masalah ini, jadi belum ada yang bisa disetujui.</p>{isSup ? <><p>Tolak dengan alasan rencananya tidak lengkap, lalu minta analisis baru dari halaman mesin.</p><button className="btn danger big" disabled={busy} onClick={() => setRejecting(true)}>Tolak</button></> : <p>Hubungi supervisor untuk meninjaunya.</p>}</section>;
  else if (canDecide && isSup) action = <form className="form-stack" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void approve(); }}>
    <h2>Siapa yang akan memeriksa?</h2>
    {context.error ? <p className="notice bad" role="alert">Rencana tidak dapat dimuat. <button type="button" className="btn sm" onClick={() => void context.refresh()}>Coba lagi</button></p> : !context.data ? <p className="sub">Memuat rencana…</p> : !preview ? <p className="notice warn">Rencana tindakan tidak tersedia untuk masalah ini.</p> : <>
      <TechnicianPicker people={people} value={pick ? chosen : ''} onChange={setChosen} disabled={busy} autoText={team.data && !people.some((t) => t.eligible) ? 'Belum ada yang bisa ditugaskan sekarang. Perintah kerja tetap dibuat dan menunggu teknisi.' : undefined} />
      <div className="sub"><p>{preview.existing_order ? `Pekerjaan ini masuk ke ${preview.existing_order} yang masih berjalan.` : 'Teknisi akan melihat tugas ini di halaman Tugas saya.'}</p>
        {preview.part && <p>Suku cadang yang mungkin dibutuhkan: {preview.part} ({preview.inventory_found ? `stok ${preview.stock}` : 'tidak ada di gudang'}).{(preview.stock ?? 0) <= 0 && ' Sistem akan ikut mengajukan pembelian.'}</p>}</div></>}
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    <button className="btn primary big" disabled={busy || !preview || !!context.error}>{busy ? 'Menugaskan…' : pick ? `Tugaskan ${pick.name}` : 'Tugaskan teknisi'}</button>
    <button type="button" className="btn big" disabled={busy} onClick={() => { setActionError(''); setRejecting(true); }}>Saya rasa bukan ini masalahnya</button>
  </form>;
  else if (canDecide) action = <section><h2>Menunggu supervisor</h2><p>{authenticated ? 'Supervisor perlu memutuskan siapa yang memeriksa mesin ini.' : 'Ganti peran ke Supervisor untuk memutuskan.'} Anda tidak perlu melakukan apa pun sekarang.</p></section>;
  else if (canClarify) action = <form className="form-stack" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void answer(); }}><h2>Sistem perlu bantuan Anda</h2><p>{c.question}</p>
    <label className="field">Jawaban dari pengamatan di mesin<textarea className="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {actionError && <p className="form-error" role="alert">{actionError}</p>}<button className="btn primary big" disabled={busy || !text.trim()}>{busy ? 'Mengirim…' : 'Kirim jawaban'}</button></form>;
  else {
    const [step, who] = nextStep(c);
    const open = assigning ? null : orders.filter((o) => !['selesai', 'dibatalkan'].includes(o.status));
    action = assigning ? <WorkOrderAssignment orderId={assigning} onBusy={setBusy} onCancel={() => setAssigning(null)} onDone={(r) => { setAssigning(null); setAssigned({ who: r.technician }); void refresh(); }} />
      : <section><h2>Langkah berikutnya</h2><p>{step}{who !== 'Tidak ada' && who !== 'Sistem' ? `, oleh ${who.toLowerCase()}` : ''}.</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {open && open.length > 0 && <ul className="plain-list">{open.map(orderLine)}</ul>}
        {isSup && open?.map((o) => <button key={o.id} className={`btn big${o.technician ? '' : ' primary'}`} onClick={() => setAssigning(o.id)}>{o.technician ? `Ganti teknisi ${open.length > 1 ? o.id : ''}` : `Tugaskan teknisi ${open.length > 1 ? o.id : ''}`}</button>)}
        {supply && !['selesai', 'ditolak', 'tidak_ada_gangguan'].includes(c.status) && <button className="btn big" onClick={supply}>Siapkan suku cadang</button>}</section>;
  }

  return <div className="case-detail">
    <RequestState {...detail} retry={detail.refresh} showUpdated={false} />
    <header className="detail-head"><div className="row wrap">{c.pump_id && <span className="plate">{c.pump_id}</span>}<span className="plate">{c.id}</span><CaseBadge status={c.status} /><RiskBadge risk={c.risk} /></div>
      <h1>{problemTitle(c, labels)}</h1><p className="sub">Ditemukan {caseAge(c.created_at)} ({fmtTime(c.created_at)})</p></header>
    <div className="card card-b"><Route journey={caseJourney(c.status)} color={fault ? COMPONENT_LINE[fault] : undefined} label={`Masalah ${c.id}`} /></div>
    <div className="detail-grid">
      <div className="detail-main">
        <section className="card card-b"><h2>Apa yang terjadi?</h2><p>{problemText(c)}</p>
          {!c.fault && summary}
          {c.pump_id && <p className="row wrap">Kondisi mesin sekarang: {current ? <StateBadge state={current.status.state} stale={current.status.stale} /> : 'belum tersedia'}{updated != null && <span className="sub">per {new Date(updated).toLocaleTimeString('id-ID')}</span>}{onOpenUnit && <button type="button" className="link-button" onClick={() => onOpenUnit(c.pump_id!)}>Lihat mesin</button>}</p>}</section>
        {(evidence.length > 0 || plan) && <section className="card card-b"><h2>{part ? `Mengapa sistem menduga ${part}?` : 'Dasar dugaan sistem'}</h2>
          {evidence.length > 0 ? <p>Data sensor berbeda dari kondisi sehat: {short(evidence[0].detail || evidence[0].result || '')}</p> : <p>Pola sensornya mirip dengan gangguan ini.</p>}{plan?.citation && <p className="sub">Sumber: {plan.citation}</p>}</section>}
        {(c.confidence != null || canDecide) && <section className="card card-b"><h2>Yang belum pasti</h2><p>{guessText(c.confidence)}.{runnerUp && runnerUp[1] >= 0.15 ? ` Kemungkinan lain: ${(FAULT[runnerUp[0]]?.problem ?? labels[runnerUp[0]] ?? runnerUp[0]).toLowerCase()} (${guess(runnerUp[1]).toLowerCase()}).` : ''}</p>{canDecide && <p className="sub">Kondisi mesin bisa berubah sejak masalah ini ditemukan.</p>}</section>}
        {data}
      </div>
      <aside className="card card-b detail-action" aria-label="Yang perlu dilakukan">{action}</aside>
    </div>
  </div>;
}

export default function Cases({ selected, onSelect, onClear, ...rest }: CaseProps & { selected: string | null; onSelect: (id: string) => void; onClear: () => void }) {
  const { role, labels } = rest;
  const [filters, updateFilters] = useUrlFilters({ q: '', status: '', page: 1, pageSize: 20 });
  const { q: query, status, page, pageSize } = filters;
  const search = useDebounced(query);
  const load = useCallback((signal: AbortSignal) => api.casesPage(new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search, status }), signal), [page, pageSize, search, status]);
  const result = usePolling(load, 30000, !selected, ['cases', page, pageSize, search, status]);
  const list = result.data?.items ?? [];
  const counts = result.data?.counts;
  useEffect(() => { if (selected) window.scrollTo?.({ top: 0 }); }, [selected]);
  if (selected) return <div className="page cases-page"><button type="button" className="btn crumb" onClick={onClear}>← Semua masalah</button><CaseDetail key={selected} id={selected} onSelectCase={onSelect} {...rest} /></div>;
  const boss = role !== 'teknisi';

  return <div className="page cases-page">
    <div className="page-head"><div><h1>Masalah mesin</h1><p>{!counts ? (result.error ? 'Daftar masalah belum dapat dimuat.' : 'Memuat masalah…') : counts.keputusan ? `${counts.keputusan} masalah perlu keputusan ${boss ? 'Anda' : 'supervisor'}.` : 'Tidak ada masalah yang menunggu keputusan.'}</p></div></div>
    <div className="tabs" role="group" aria-label="Saring masalah"><button aria-pressed={!status} onClick={() => updateFilters({ status: '', page: 1 })}>Semua</button>{QUICK_FILTERS.map(([key, title]) => <button key={key} aria-pressed={status === `group:${key}`} onClick={() => updateFilters({ status: status === `group:${key}` ? '' : `group:${key}`, page: 1 })}>{title}{counts ? ` (${counts[key] ?? 0})` : ''}</button>)}</div>
    <div className="filters"><SearchField label="Cari masalah" value={query} onChange={(value) => updateFilters({ q: value, page: 1 }, true)} placeholder="Mesin atau nomor masalah" pending={query !== search} /><label>Status<select className="sel" value={status} onChange={(e) => updateFilters({ status: e.target.value, page: 1 })}><option value="">Semua status</option>{QUICK_FILTERS.map(([key, title]) => <option key={key} value={`group:${key}`}>{title}</option>)}{Object.entries(CASE).filter(([key, [, label]]) => key === status || !QUICK_FILTERS.some(([, title]) => title === label)).map(([key, [, label]]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    <RequestState {...result} retry={result.refresh} showUpdated={false} />
    {result.data && list.length === 0 && <div className="card"><Empty>{query || status ? 'Tidak ada masalah yang cocok dengan pilihan ini.' : 'Belum ada masalah yang ditemukan.'}</Empty></div>}
    <ul className="problem-list">{list.map((c) => {
      const [step, who] = nextStep(c);
      return <li key={c.id} className="card card-b"><div><div className="row wrap">{c.pump_id && <span className="plate">{c.pump_id}</span>}<span className="plate">{c.id}</span><CaseBadge status={c.status} />{c.mode === 'demo_sandbox' && <span className="demo-tag">LATIHAN</span>}</div>
        <h2>{c.pump_id ? problemTitle(c, labels) : 'Percakapan dengan asisten'}</h2>
        <dl className="plain-rows"><div><dt>Langkah berikutnya</dt><dd>{step}</dd></div><div><dt>Yang bertindak</dt><dd>{who}</dd></div><div><dt>Ditemukan</dt><dd>{caseAge(c.created_at)}</dd></div></dl></div>
        <button className={`btn${c.status === 'menunggu_persetujuan' && boss && c.mode !== 'demo_sandbox' ? ' primary' : ''}`} aria-label={`Buka masalah ${c.id}`} onClick={() => onSelect(c.id)}>{c.status === 'menunggu_persetujuan' && boss && c.mode !== 'demo_sandbox' ? 'Baca dan putuskan' : 'Lihat detail'}</button></li>;
    })}</ul>
    {(page > 1 || (result.data?.total ?? 0) > pageSize) && <Pagination page={page} pageSize={pageSize} total={result.data?.total ?? 0} loading={result.loading} onPage={(value) => updateFilters({ page: value })} onPageSize={(size) => updateFilters({ pageSize: size, page: 1 })} />}
  </div>;
}
