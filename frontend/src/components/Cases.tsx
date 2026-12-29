import { useUrlFilters } from '../useUrlFilters';
import Markdown from 'react-markdown';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type DangerNow } from '../api';
import { DangerNowField } from './DangerNowField';
import { queryClient } from '../queryClient';
import type { AssessmentChange, Case, CaseApproval, CaseAssessment, CaseReport, Overview, Role, WorkOrder } from '../types';
import { COMPONENT_LINE, Route, caseJourney } from './Route';
import { CASE, CaseBadge, Empty, NotCurrent, RiskBadge, StateBadge, WO_LABEL, fmtTime, pct } from './ui';
import Pagination from './Pagination';
import SearchField from './SearchField';
import CaseExplanation from './CaseExplanation';
import SimulationReference from './SimulationReference';
import TechnicianPicker from './TechnicianPicker';
import WorkOrderAssignment from './WorkOrderAssignment';
import EmailPreview from './EmailPreview';
import { COMPONENT_KEYS, dataProblem, FAULT, guess, guessText, nextStep, problemText, problemTitle, roleName, when } from '../plain';
import { MultipleFaults } from './MultipleFaults';
import { jobTitle } from '../tasks';
import { useDebounced } from '../useDebounced';
import { RequestState, usePolling, errorMessage } from '../usePolling';
import { useUnsavedChanges } from '../useUnsavedChanges';
import { locale, translateList } from '../i18n/translate';
import { translateReply } from '../chatReply';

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

type CaseProps = { role: Role; labels: Record<string, string>; flash: (m: string) => void; onChanged: () => void; overview?: Overview | null; updated?: number | null; onOpenUnit?: (id: string) => void; authenticated?: boolean; demo?: boolean; onHome?: () => void; onOpenProcurement?: (pumpId: string, componentId: string, caseId?: string) => void };

/** Why nothing can be approved right now. */
const HOLD: Record<NonNullable<CaseApproval['hold']>, string> = {
  danger: 'Ada laporan bahaya yang belum selesai diperiksa di mesin ini. Hanya inspeksi yang diizinkan.',
  sensor_invalid: 'Sensor mesin ini perlu diperiksa dulu. Hanya inspeksi yang diizinkan.',
  stale: 'Data sensor terlalu lama untuk memastikan kondisi mesin. Hanya inspeksi yang diizinkan.',
  unavailable: 'Kondisi terbaru belum bisa dipastikan. Coba lagi.',
  recovered: 'Pembacaan terbaru normal, tetapi itu bukan bukti mesin sudah diperbaiki. Masalah ini tetap terbuka.',
  changed: 'Kondisi mesin berubah sejak rencana dibuat.',
  unversioned: 'Kondisi mesin perlu diperiksa dulu sebelum rencana ini bisa disetujui.',
  no_plan: 'Belum ada rencana untuk disetujui.',
};
const faultName = (fault: string | null) => fault === 'normal' ? 'Normal' : (fault && FAULT[fault]?.problem) || 'Belum diketahui';
function changeText({ code, from, to }: AssessmentChange): string {
  switch (code) {
    case 'fault': return `Dugaan berganti dari "${faultName(from)}" menjadi "${faultName(to)}".`;
    case 'risk': return `Risiko naik dari ${from ?? 'belum diketahui'} menjadi ${to}.`;
    case 'recovered': return 'Pembacaan terbaru normal.';
    case 'multiple_faults': return 'Beberapa bagian terdeteksi bermasalah bersamaan.';
    case 'out_of_range': return 'Pembacaan baru berada di luar rentang data latih.';
    case 'low_confidence': return 'Skor model turun di bawah 50%.';
    case 'component': return 'Bagian mesin yang dituju berubah.';
    case 'action': return 'Rencana tindakannya berubah.';
    default: return 'Kebutuhan suku cadangnya berubah.';
  }
}
function conditionText({ status, fault, normal_basis }: CaseAssessment): string {
  if (status === 'sensor_invalid') return 'Sensor tidak valid';
  if (status === 'stale') return 'Data sensor terlalu lama';
  if (status === 'unavailable') return 'Belum bisa dinilai';
  return fault === 'normal' && normal_basis === 'simulation' ? 'Normal, dari data simulasi' : faultName(fault);
}
/** What was seen at diagnosis and what the last check saw, each with the time its sensor was read. */
function Conditions({ assessments, highest }: { assessments: CaseAssessment[]; highest?: string | null }) {
  const row = (title: string, item: CaseAssessment) => <div><dt>{title}</dt><dd>{conditionText(item)}<MultipleFaults parts={item.multiple_faults} /><div className="sub">{item.reading_ts ? `Sensor dibaca ${fmtTime(item.reading_ts)}` : 'Waktu baca sensor tidak tersimpan'}</div>{assessments.length > 1 && <div className="sub">{`Dinilai ${fmtTime(item.assessed_at)}`}</div>}{item === assessments[assessments.length - 1] && <NotCurrent reason={item.stale_reason} />}</dd></div>;
  return <dl className="plain-rows conditions" aria-label="Perbandingan kondisi">
    {row('Saat didiagnosis', assessments[0])}
    {assessments.length > 1 && row('Pemeriksaan terakhir', assessments[assessments.length - 1])}
    {highest && <div><dt>Risiko tertinggi yang pernah tercatat</dt><dd><RiskBadge risk={highest} /></dd></div>}
  </dl>;
}

/** Sensor text for reading, not for logs: 157.449 becomes 157,4. */
/** The server puts the status code in this sentence; people read its name. */
const wordStatus = (text: string) => text.replace(/^(Status kasus saat ini )(\w+)\./, (_, start, code) => `${start}${CASE[code]?.[1].toLowerCase() ?? code}.`);
const short = (text: string) => text.replace(/\b(\d+)\.(\d)\d*\b/g, `$1${(0.5).toLocaleString(locale()).charAt(1)}$2`).replace(/ C\b/g, ' °C');

export function CaseDetail({ id, role, labels, flash, onChanged, overview, updated, onOpenUnit, onSelectCase, onHome, onOpenProcurement, authenticated = false, demo = false }: CaseProps & { id: string; onSelectCase?: (id: string) => void }) {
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
  }, enabled: isSup && !demo && c?.status === 'menunggu_persetujuan' && !!c.plan }, queryClient);
  const [text, setText] = useState('');
  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [chosen, setChosen] = useState('');
  const [dangerNow, setDangerNow] = useState<DangerNow | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assigned, setAssigned] = useState<{ who: string | null; problem?: string; unknown?: boolean } | null>(null);
  const [reportData, setReportData] = useState<CaseReport | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');
  const rejectRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { setReportData(null); setReportOpen(false); setReportError(''); setReply(''); }, [id]);
  // The answer is about this moment and this plan, so a new plan asks again.
  useEffect(() => { setDangerNow(null); }, [id, c?.approval?.version]);
  useEffect(() => { if (rejecting) rejectRef.current?.focus(); }, [rejecting]);
  useEffect(() => { if (assigned) doneRef.current?.focus(); }, [assigned]);
  const canClarify = c?.status === 'menunggu_klarifikasi' && !!c.question;
  /** Seen in production (C-0136): the case waits for an answer, but the server holds no question. */
  const questionMissing = c?.status === 'menunggu_klarifikasi' && !c.question;
  const canDecide = c?.status === 'menunggu_persetujuan';
  useEffect(() => {
    if (c && !canClarify) setText('');
    if (c && !canDecide) { setNote(''); setRejecting(false); }
  }, [c?.status, canClarify, canDecide]);
  const hasDraft = (canClarify && !!text) || (canDecide && !!note);
  useUnsavedChanges(hasDraft || saving);

  if (!c) return <div className="card card-b"><RequestState {...detail} retry={detail.refresh} /></div>;

  const plan = c.plan;
  const fault = c.fault ?? plan?.fault ?? null;
  const part = fault && FAULT[fault]?.part;
  const highRisk = [c.risk, plan?.risk, c.state?.highest_observed_risk].includes('tinggi');
  const approval = c.approval, checked = c.assessments ?? [], danger = c.state?.danger_active ? c.state : null;
  /** The server refuses to act on this plan until the machine is checked again. */
  const mustCheck = !!approval && !approval.ready;
  const current = overview?.pumps.find((pump) => pump.id === c.pump_id);
  const probs = c.probs ? Object.entries(c.probs).sort((a, b) => b[1] - a[1]).slice(0, 5) : [];
  const runnerUp = probs.find(([k]) => k !== fault && k !== 'normal');
  const emails = (c.trace ?? []).filter((item) => item.tool === 'send_notification' && item.args);
  const evidence = (c.trace ?? []).filter((item) => item.title === 'Perbandingan dengan kondisi sehat' || item.tool === 'check_sensor_validity' || item.tool === 'get_sensor_data').filter((item) => item.detail || item.result).slice(0, 3);
  const preview = context.data?.preview;
  const people = (team.data ?? []).map((t) => {
    const reason = !t.canSignIn ? 'belum punya akun' : !t.available ? 'sedang bertugas' : preview?.senior && t.level !== 'senior' ? 'perlu teknisi senior' : preview && t.skill !== preview.skill ? `perlu ahli ${preview.skill}` : null;
    return { ...t, current: false, eligible: !reason, reason };
  });
  const pick = people.find((t) => t.id === chosen && t.eligible);
  const orders = (context.data?.orders ?? []).filter((o) => o.case_id === c.id);
  const supply = c.pump_id && fault && COMPONENT_KEYS.includes(fault) && onOpenProcurement ? () => onOpenProcurement(c.pump_id!, `${c.pump_id}:${fault}`, c.id) : null;
  const refresh = async () => { await Promise.all([detail.refresh(), context.refresh()]); onChanged(); };

  // `saved` ends the leave-page warning once the server has stored the decision; `busy` still covers the reload after it.
  const run = async (fn: (saved: () => void) => Promise<void>) => {
    if (busy) return;
    setBusy(true); setSaving(true); setActionError('');
    try { await fn(() => setSaving(false)); } catch (e: unknown) { setActionError(errorMessage(e)); } finally { setBusy(false); setSaving(false); }
  };
  const answer = () => run(async (saved) => {
    setReply('');
    if (c.mode === 'llm') {
      // The server takes answers to a case the AI opened only through chat, where naming another machine would open a case there.
      const other = [...text.matchAll(/\b(?:pump|pompa|unit)[\s-]*0*(\d+)\b/gi)].some((m) => `Pump-${m[1].padStart(2, '0')}` !== c.pump_id);
      if (other) throw new Error('Jawaban ini menyebut mesin lain. Tulis hanya tentang mesin di masalah ini.');
      const result = await api.chat(text.trim(), c.id, true, [{ from: 'agent', text: (c.question ?? '').slice(0, 1500) }]);
      saved();
      // A question back, or a danger report, gets a reply but leaves this case waiting for its answer.
      if (result.case?.id !== c.id || (result.case.status === 'menunggu_klarifikasi' && result.case.question === c.question)) {
        setReply(result.reply);
        await refresh();
        return;
      }
    } else { await api.answer(c.id, text); saved(); }
    setText(''); await refresh(); flash('Jawaban terkirim. Sistem menimbang ulang dugaannya.');
  });
  const reject = () => run(async (saved) => { await api.reject(c.id, note); saved(); setNote(''); setRejecting(false); await refresh(); flash('Dugaan ditolak. Alasan Anda tersimpan.'); });
  const recheck = () => run(async (saved) => {
    const result = await api.recheck(c.id);
    saved(); await refresh();
    if (result.status === 'menunggu_persetujuan') flash(result.approval?.ready ? 'Kondisi terbaru sudah diperiksa. Tinjau rencananya sebelum menyetujui.' : 'Kondisi terbaru sudah diperiksa. Rencana belum bisa disetujui.');
    else setActionError(result.message ?? result.summary ?? '');
  });
  const approve = async () => dangerNow && run(async (saved) => {
    const result = await api.approve(c.id, { version: approval?.version, danger_now: dangerNow });
    setDangerNow(null);
    if (dangerNow !== 'tidak_ada') { saved(); await refresh(); flash('Laporan bahaya tercatat. Perbaikan di mesin ini ditahan.'); return; }
    if (!pick || result.status !== 'disetujui_dijalankan') saved();
    if (result.status !== 'disetujui_dijalankan') {
      await refresh();
      // The panel already explains a held plan; say it here only when it has nothing to show.
      if (result.hold && result.status === 'menunggu_persetujuan' && (!result.approval?.ready || result.approval.changes.length)) return;
      setActionError(result.message ?? result.summary ?? 'Tindakan belum berhasil. Periksa lagi masalah ini.');
      return;
    }
    // The backend picks a technician while approving; a specific choice is applied to that work order right after.
    let order: WorkOrder | undefined, problem: string | undefined, unknown = false;
    try {
      const open = (await api.caseContext(c.id)).orders;
      order = open.find((o) => o.case_id === c.id) ?? open.find((o) => o.title === preview?.title);
      if (pick && order && order.technician_id !== pick.id) order = { ...order, technician: (await api.assignTechnician(order.id, pick.id, order.technician_id ?? null)).technician };
      else if (pick && !order) problem = 'Perintah kerja belum ditemukan, jadi pilihan teknisi belum tersimpan.';
    } catch (e: unknown) { unknown = !order; problem = pick ? `${pick.name} belum bisa ditugaskan: ${errorMessage(e)}` : undefined; }
    saved();
    setAssigned({ who: order?.technician ?? null, problem, unknown });
    await refresh();
  });

  const fetchReport = async () => {
    if (reportData) return reportData;
    setReportBusy(true); setReportError('');
    try {
      const r = await api.caseReport(c.id);
      setReportData(r);
      return r;
    } catch (e: unknown) {
      setReportError(errorMessage(e));
      return null;
    } finally {
      setReportBusy(false);
    }
  };
  const handleToggleReport = async () => {
    if (reportOpen) { setReportOpen(false); return; }
    const r = await fetchReport();
    if (r) setReportOpen(true);
  };
  const handleDownloadReport = async () => {
    const r = await fetchReport();
    if (!r) return;
    const blob = new Blob([r.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.id}-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const orderLine = (o: WorkOrder) => <li key={o.id}><b>{o.technician ?? 'Belum ada teknisi'}</b><span><span className="plate">{o.id}</span> {jobTitle(o)}. {WO_LABEL[o.status] ?? o.status}{o.scheduled_at ? `, ${when(o.scheduled_at)}` : ''}</span></li>;
  const formatted = (value: string) => <Markdown skipHtml components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{translateReply(value)}</Markdown>;
  const problem = problemText(c);
  const summary = c.summary && c.summary !== problem && <div className="markdown sub">{formatted(c.summary)}</div>;
  const section = plan?.citation_section && <p className="sub">Bagian yang dirujuk: <span translate="no">{plan.citation_section}</span></p>;
  const data = <details className="card card-b case-data"><summary>Lihat data sensor dan manual</summary>
    {c.fault && summary && <section><h3>Ringkasan dari sistem</h3>{summary}</section>}
    <section aria-label="Bukti saat diagnosis"><h3>Data sensor saat masalah ditemukan</h3>{evidence.length ? evidence.map((item) => <p key={item.n}>{item.detail || item.result}</p>) : <p>Rincian sensor tidak tersimpan untuk masalah ini.</p>}</section>
    {probs.length > 0 && <section aria-label="Kemungkinan penyebab"><h3>Skor model tiap kemungkinan penyebab (eksperimental)</h3><div className="comp">{probs.map(([k, v]) => <div className="comp-row" key={k}><div className="top"><span>{FAULT[k]?.problem ?? labels[k] ?? k}</span><span className="num">{pct(v)}</span></div><div className="bar"><i className="acc" style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, v))})` }} /></div></div>)}</div><p className="sub">Skor ini bukan ukuran ketepatan diagnosis dan bukan persen kerusakan. Angkanya belum diuji pada mesin nyata.</p></section>}
    {plan && <section><h3>Dasar dari manual</h3><p>{plan.citation}</p>{section}{plan.advice && <p>{plan.advice}</p>}</section>}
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

  // The lookup right after approval can time out; the reloaded case then says who got the work.
  const workOrder = orders.find((o) => o.technician) ?? orders[0];
  const who = assigned?.who ?? workOrder?.technician;
  const changes = approval?.changes.length ? <ul>{approval.changes.map((change) => <li key={change.code}>{changeText(change)}</li>)}</ul> : null;
  let action;
  if (assigned) action = <div className="done-inline" role="status"><span className="done-mark" aria-hidden="true">✓</span><h2 ref={doneRef} tabIndex={-1}>{who ? 'Berhasil ditugaskan' : 'Perintah kerja dibuat'}</h2>
    <p>{who ? `${who} akan memeriksa ${c.pump_id}. Tugasnya sudah muncul di halaman Tugas saya miliknya.` : assigned.unknown && !workOrder ? 'Nama teknisinya belum bisa dimuat. Lihat di halaman Perintah kerja.' : 'Belum ada teknisi yang tersedia. Pekerjaan ini muncul di Tugas saya sampai Anda menunjuk seseorang.'}</p>
    {assigned.problem && <p className="notice warn">{assigned.problem}</p>}
    {onHome && <button className="btn primary big" onClick={onHome}>Kembali ke Tugas saya</button>}{supply && <button className="btn big" onClick={supply}>Siapkan suku cadang</button>}</div>;
  else if (c.mode === 'demo_sandbox') action = <section role="region" aria-label="Langkah berikutnya"><h2>Siapkan suku cadang</h2><p>Masalah latihan ini dipakai untuk mencoba pembelian suku cadang, dari pemeriksaan sampai barang diterima.</p>{supply ? <button className="btn primary big" onClick={supply}>Siapkan suku cadang</button> : <a className="btn primary big" href="/procurement">Buka Beli suku cadang</a>}</section>;
  else if (rejecting) action = rejectForm;
  else if (canDecide && mustCheck) action = <form className="form-stack" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void recheck(); }}>
    <h2>{isSup ? 'Rencana belum bisa disetujui' : 'Menunggu supervisor'}</h2>
    <div className="notice warn" role="status"><p>{HOLD[approval!.hold ?? 'unversioned']}</p>{approval!.hold !== 'recovered' && changes}</div>
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    {isSup && <><button className="btn primary big" disabled={busy}>{busy ? 'Memeriksa…' : 'Periksa kondisi terbaru'}</button>
      <button type="button" className="btn big" disabled={busy} onClick={() => { setActionError(''); setRejecting(true); }}>Saya rasa bukan ini masalahnya</button></>}
  </form>;
  else if (canDecide && !plan) action = <section role="region" aria-label="Masalah perlu dilengkapi"><h2>Rencana belum tersedia</h2><p>Sistem belum punya rencana untuk masalah ini, jadi belum ada yang bisa disetujui.</p>{isSup ? <><p>Tolak dengan alasan rencananya tidak lengkap, lalu minta analisis baru dari halaman mesin.</p><button className="btn danger big" disabled={busy} onClick={() => setRejecting(true)}>Tolak</button></> : <p>Hubungi supervisor untuk meninjaunya.</p>}</section>;
  else if (canDecide && isSup) action = <form className="form-stack" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void approve(); }}>
    <h2>Siapa yang akan memeriksa?</h2>
    {changes && <div className="notice warn" role="status"><p>{HOLD.changed} Belum ada yang dijalankan. Tinjau rencana terbaru, lalu setujui.</p>{changes}</div>}
    {context.error ? <p className="notice bad" role="alert">Rencana tidak dapat dimuat. <button type="button" className="btn sm" onClick={() => void context.refresh()}>Coba lagi</button></p> : !context.data ? <p className="sub">Memuat rencana…</p> : !preview ? <p className="notice warn">Rencana tindakan tidak tersedia untuk masalah ini.</p> : <>
      <TechnicianPicker people={people} value={pick ? chosen : ''} onChange={setChosen} disabled={busy} autoText={team.data && !people.some((t) => t.eligible) ? 'Belum ada yang bisa ditugaskan sekarang. Perintah kerja tetap dibuat dan menunggu teknisi.' : undefined} />
      <div className="sub"><p>{preview.existing_order ? `Pekerjaan ini masuk ke ${preview.existing_order} yang masih berjalan.` : 'Teknisi akan melihat tugas ini di halaman Tugas saya.'}</p>
        {preview.part && <p>Suku cadang yang mungkin dibutuhkan: {preview.part} ({preview.inventory_found ? `stok ${preview.stock}` : 'tidak ada di gudang'}).</p>}
        {preview.purchase_request === 'will_create' && <p>Setelah disetujui, sistem mencatat permintaan pembelian internal. Pesanan ke supplier belum dibuat sampai suku cadangnya diverifikasi dan pembeliannya disetujui.</p>}
        {preview.purchase_request === 'held' && <p>Permintaan pembelian tidak akan dibuat dulu karena ada bukti yang bertentangan. Selesaikan konflik buktinya lebih dulu.</p>}</div></>}
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    <DangerNowField value={dangerNow} onChange={setDangerNow} disabled={busy} />
    <button className={`btn big ${dangerNow && dangerNow !== 'tidak_ada' ? 'danger' : 'primary'}`} disabled={busy || !dangerNow || (dangerNow === 'tidak_ada' && (!preview || !!context.error))}>{dangerNow && dangerNow !== 'tidak_ada' ? busy ? 'Mengirim…' : 'Kirim laporan bahaya' : busy ? 'Menugaskan…' : pick ? `Tugaskan ${pick.name}` : 'Tugaskan teknisi'}</button>
    <button type="button" className="btn big" disabled={busy} onClick={() => { setActionError(''); setRejecting(true); }}>Saya rasa bukan ini masalahnya</button>
  </form>;
  else if (canDecide) action = <section><h2>Menunggu supervisor</h2><p>{authenticated ? 'Supervisor perlu memutuskan siapa yang memeriksa mesin ini.' : 'Ganti peran ke Supervisor untuk memutuskan.'} Anda tidak perlu melakukan apa pun sekarang.</p></section>;
  else {
    const [step, who] = nextStep(c);
    const open = assigning ? null : orders.filter((o) => !['selesai', 'dibatalkan'].includes(o.status));
    action = assigning ? <WorkOrderAssignment orderId={assigning} onBusy={setBusy} onCancel={() => setAssigning(null)} onDone={(r) => { setAssigning(null); setAssigned({ who: r.technician }); void refresh(); }} />
      : <section><h2>Langkah berikutnya</h2>{questionMissing ? <p>Sistem menunggu jawaban, tetapi pertanyaannya tidak tersedia. Periksa mesin langsung untuk memastikan kondisinya.</p>
        : <p>{step}{who !== 'Tidak ada' && who !== 'Sistem' && !step.toLowerCase().includes(who.toLowerCase()) ? `, oleh ${who.toLowerCase()}` : ''}.</p>}
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {open && open.length > 0 && <ul className="plain-list">{open.map(orderLine)}</ul>}
        {open?.some((o) => o.danger_hold) && <p className="notice bad" role="status">Perbaikan di mesin ini ditahan sampai laporan bahayanya ditutup. Teknisinya tidak bisa diganti dulu.</p>}
        {isSup && !demo && open?.filter((o) => !o.danger_hold).map((o) => <button key={o.id} className={`btn big${o.technician ? '' : ' primary'}`} onClick={() => setAssigning(o.id)}>{o.technician ? `Ganti teknisi ${open.length > 1 ? o.id : ''}` : `Tugaskan teknisi ${open.length > 1 ? o.id : ''}`}</button>)}
        {supply && !['selesai', 'ditolak', 'tidak_ada_gangguan'].includes(c.status) && <button className="btn big" onClick={supply}>Siapkan suku cadang</button>}</section>;
  }

  // The question belongs to what happened, so it is answered there and the side panel stays away.
  const asking = canClarify && !assigned && c.mode !== 'demo_sandbox';

  return <div className="case-detail">
    <RequestState {...detail} retry={detail.refresh} showUpdated={false} />
    <header className="detail-head"><div className="row wrap">{c.pump_id && <span className="plate">{c.pump_id}</span>}<span className="plate">{c.id}</span><CaseBadge status={c.status} /><RiskBadge risk={c.risk} />{c.investigation_mode === 'observation_based' ? <span className="plate">Mode Observasi</span> : <span className="sub mono">Mode Sensor</span>}{c.ml_execution_status && c.ml_execution_status !== 'executed' && <span className="sub mono">ML: {c.ml_execution_status}</span>}</div>
      <h1>{problemTitle(c, labels)}</h1><p className="sub">Ditemukan {caseAge(c.created_at)} ({fmtTime(c.created_at)})</p></header>
    <div className="card card-b"><Route journey={caseJourney(c.status)} color={fault ? COMPONENT_LINE[fault] : undefined} label={`Masalah ${c.id}`} /></div>
    <div className="row wrap no-print">
      <button className="btn sm" disabled={reportBusy} onClick={() => void handleToggleReport()}>{reportBusy ? 'Memuat…' : reportOpen ? 'Tutup Laporan' : 'Lihat Laporan'}</button>
      <button className="btn sm" disabled={reportBusy} onClick={() => void handleDownloadReport()}>Unduh Laporan</button>
    </div>
    {reportError && <div className="notice bad no-print" role="alert">{reportError}</div>}
    {reportOpen && reportData && (
      <section className="callout markdown case-report-print" aria-label="Laporan investigasi kasus">
        <div className="row wrap no-print" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <span className="sub mono">Schema v{reportData.schema_version} · {reportData.environment}</span>
          <button className="btn sm" onClick={() => window.print()}>Cetak A4</button>
        </div>
        <Markdown skipHtml>{reportData.markdown}</Markdown>
      </section>
    )}
    <div className={asking ? 'detail-grid is-single' : 'detail-grid'}>
      <div className="detail-main">
        <section className="card card-b"><h2>Apa yang terjadi?</h2>
          {c.legacy_ai_text && <p className="notice warn"><b>Catatan AI lama, bukan petunjuk kerja.</b> <span>Sebagian teks di masalah ini ditulis AI dan belum ditinjau orang.</span></p>}
          {(danger || current?.danger_case) && <div className="notice bad" role="status"><p><b>Mesin ini belum dinyatakan aman.</b> {HOLD.danger}</p>{danger?.danger_inspection ? <><p>{`Hasil inspeksi ${danger.danger_inspection.work_order} sudah dicatat. Supervisor atau owner lain perlu meninjau dan menutup tiketnya.`}</p>
            <ul><li>Penyebab: {danger.danger_inspection.root_cause}</li><li>Tindakan: {danger.danger_inspection.action}</li><li>Pemeriksaan akhir: {danger.danger_inspection.post_check_result}</li></ul></> : null}</div>}
          {c.summary && problem === c.summary ? <div className="markdown">{formatted(problem)}</div> : <p>{problem}</p>}
          {!c.fault && summary}
          {c.pump_id && <p className="row wrap">Pembacaan sensor sekarang: {current ? <StateBadge state={current.status.state} stale={current.status.stale} staleReason={current.status.stale_reason} /> : 'belum tersedia'}{updated != null && <span className="sub">per {new Date(updated).toLocaleTimeString(locale())}</span>}{onOpenUnit && <button type="button" className="link-button" onClick={() => onOpenUnit(c.pump_id!)}>Lihat mesin</button>}</p>}
          {current && dataProblem(current.status) && <p className="sub">{`Kondisi belum bisa dinilai: ${dataProblem(current.status)}.`}</p>}
          {(danger || current?.danger_case) && <p className="sub">Pembacaan sensor yang normal bukan tanda mesin sudah aman.</p>}
          {checked.length > 0 && <Conditions assessments={checked} highest={c.state?.highest_observed_risk} />}
          {reply && <div className="notice markdown" role="status">{formatted(reply)}</div>}
          {asking && <form className="form-stack case-answer" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void answer(); }}>
            {!problem.includes(c.question!) && <div className="markdown">{formatted(c.question!)}</div>}
            <label className="field">Jawaban dari pengamatan di mesin<textarea className="textarea" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} /></label>
            {actionError && <p className="form-error" role="alert">{actionError}</p>}
            <button className="btn primary big" disabled={busy || !text.trim()}>{busy ? 'Mengirim…' : 'Kirim jawaban'}</button>
          </form>}</section>
        {(evidence.length > 0 || plan || checked.length > 0) && <section className="card card-b"><h2>{part ? `Mengapa sistem menduga ${part}?` : 'Dasar dugaan sistem'}</h2>
          {evidence.length > 0 ? <p>Data sensor berbeda dari kondisi sehat: {short(evidence[0].detail || evidence[0].result || '')}</p> : plan && <p>Pola sensornya mirip dengan gangguan ini.</p>}{plan?.citation && <p className="sub">Sumber: {plan.citation}</p>}{section}
          <CaseExplanation key={c.id} caseId={c.id} assessments={checked} /></section>}
        {(c.confidence != null || canDecide) && <section className="card card-b"><h2>Yang belum pasti</h2><p>{guessText(c.confidence)}.{runnerUp && runnerUp[1] >= 0.15 ? ` Kemungkinan lain: ${(FAULT[runnerUp[0]]?.problem ?? labels[runnerUp[0]] ?? runnerUp[0]).toLowerCase()} (${guess(runnerUp[1]).toLowerCase()}).` : ''}</p>{c.confidence != null && <p className="sub">Kuat atau lemahnya dugaan ini dari skor model yang masih eksperimental, bukan ukuran ketepatan diagnosis.</p>}{canDecide && <p className="sub">Kondisi mesin diperiksa lagi saat Anda menyetujui. Kalau berubah, tidak ada yang dijalankan.</p>}</section>}
        {demo && emails.length > 0 && <section className="card card-b"><h2>Email yang akan diterima</h2>{emails.map((step) => <EmailPreview key={step.n} recipient={String(step.args!.recipient)} message={String(step.args!.message)} pumpId={c.pump_id} />)}</section>}
        {!probs.length && c.preliminary_hypotheses && c.preliminary_hypotheses.length > 0 && (
          <section className="callout" aria-label="Hipotesis awal kualitatif">
            <b>Hipotesis awal kualitatif (belum terkonfirmasi)</b>
            <ul>
              {c.preliminary_hypotheses.map((h, idx) => (
                <li key={idx}>
                  <b>{h.label}</b> <span className="plate">{h.status}</span>{' '}
                  <span className="sub">(heuristik · {h.evidence_ids.join(', ')})</span>: {h.rationale}
                </li>
              ))}
            </ul>
            <p className="sub">Mode berbasis observasi tidak menjalankan ML dan tidak menghasilkan confidence numerik.</p>
          </section>
        )}
        {c.evidence_summary && (
          <section className="callout" aria-label="Penilaian bukti terstruktur">
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <b>Penilaian bukti</b>
              <span className="sub mono">
                Status: {DIAGNOSIS_STATUS[c.evidence_summary.diagnosis_status] ?? c.evidence_summary.diagnosis_status}
                {c.evidence_summary.ml_confidence != null ? ` · Skor model ${pct(c.evidence_summary.ml_confidence)} (eksperimental)` : ''}
              </span>
            </div>
            {c.evidence_summary.model_reliability && (
              <ul>
                {c.evidence_summary.model_reliability !== 'not_used' && <li>Ini dugaan awal dari model yang masih eksperimental. Skor model bukan ukuran ketepatan.</li>}
                <li>{SUFFICIENCY[c.evidence_summary.evidence_sufficiency ?? 'insufficient']}</li>
                {c.evidence_summary.out_of_range?.length ? <li>Pembacaan mesin di luar rentang data latih. Jangan andalkan dugaan ini tanpa pemeriksaan langsung.</li> : null}
                <li>{c.evidence_summary.action_authorization === 'blocked' ? 'Perbaikan belum bisa diajukan sampai datanya bisa dinilai.' : 'Perbaikan, jadwal, dan pembelian butuh persetujuan supervisor.'}</li>
              </ul>
            )}
            {c.evidence_summary.conflicts.length > 0 && (
              <div className="callout warn" style={{ marginTop: 8 }}>
                <b>Konflik bukti ({c.evidence_summary.conflicts.length})</b>
                <ul>
                  {c.evidence_summary.conflicts.map((cf, idx) => (
                    <li key={idx}>
                      <span className="plate">{cf.code}</span> · {cf.message}
                      {cf.heuristic ? <span className="sub"> (heuristik)</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {c.evidence_summary.gaps.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <b className="sub">Celah bukti ({c.evidence_summary.gaps.length})</b>
                <ul>
                  {c.evidence_summary.gaps.map((g, idx) => (
                    <li key={idx}>
                      <span className="plate">{AFFECTED[g.affected_decision] ?? g.affected_decision}</span> · {g.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <details style={{ marginTop: 6 }}>
              <summary className="sub">Sumber bukti ({c.evidence_summary.items.length})</summary>
              <ul>
                {c.evidence_summary.items.map((item) => (
                  <li key={item.id}>
                    <span className="mono">{item.id}</span> · {item.source} ({ITEM_STATUS[item.status] ?? item.status}): {item.summary}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}
        {context.data?.simulation_reference && <SimulationReference reference={context.data.simulation_reference} />}
        {context.data?.procurement_readiness && (
          <section className="callout" aria-label="Kesiapan pengadaan">
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <b>Kesiapan pengadaan</b>
              <span className="plate">
                {context.data.procurement_readiness.status === 'ready_for_draft_po'
                  ? 'Siap draf PO'
                  : context.data.procurement_readiness.status === 'stock_sufficient'
                    ? 'Stok mencukupi'
                    : 'Tertahan'}
              </span>
            </div>
            <ul style={{ marginTop: 8 }}>
              {context.data.procurement_readiness.checks.map((chk) => (
                <li key={chk.key}>
                  <span className="mono">{chk.ok ? '✓' : '✗'}</span> <b>{chk.label}:</b> {chk.detail}
                </li>
              ))}
            </ul>
            {context.data.procurement_readiness.blockers.length > 0 && (
              <p className="sub">Penahan aktif: {translateList(context.data.procurement_readiness.blockers, ' · ')}</p>
            )}
          </section>
        )}
        {context.data?.next_action && !(questionMissing && context.data.next_action.code === 'PROVIDE_CLARIFICATION') && (
          <section className="callout" aria-label="Langkah berikutnya">
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <b>Langkah berikutnya: {context.data.next_action.label}</b>
              {context.data.next_action.actor_role !== 'none' && <span className="plate">Peran: {roleName[context.data.next_action.actor_role] ?? context.data.next_action.actor_role}</span>}
            </div>
            <p style={{ margin: '6px 0' }}>{wordStatus(context.data.next_action.reason)}</p>
            <div className="row wrap">
              <span className="sub">Rekomendasi sistem (bukan eksekusi otomatis; izin tetap mengikuti RBAC &amp; approval).</span>
              {context.data.next_action.target_route && (
                <a className="btn sm" href={context.data.next_action.target_route}>Buka halaman terkait</a>
              )}
            </div>
          </section>
        )}
        {context.data?.outcomes && context.data.outcomes.length > 0 && (
          <section className="callout" aria-label="Hasil perbaikan dan riwayat">
            <b>Hasil perbaikan &amp; riwayat ({context.data.outcomes.length})</b>
            <ul style={{ marginTop: 8 }}>
              {context.data.outcomes.map((o) => (
                <li key={o.id}>
                  <span className="plate">{o.id}</span> · Akar masalah: {o.root_cause} · Tindakan: {o.action}
                  {o.part_used ? ` · Part: ${o.part_used}` : ''}
                  {o.post_check_result ? ` · Uji pasca: ${o.post_check_result}` : ''}
                  <div className="sub">{o.rag_eligibility_note}</div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {context.data?.lifecycle_timeline && context.data.lifecycle_timeline.length > 0 && (
          <section className="callout" aria-label="Timeline siklus kasus">
            <details>
              <summary><b>Timeline siklus kasus ({context.data.lifecycle_timeline.length} event)</b></summary>
              <ol style={{ marginTop: 8 }}>
                {context.data.lifecycle_timeline.map((ev) => (
                  <li key={ev.id}>
                    <span className="mono">{fmtTime(ev.ts)}</span> · <span className="plate">{ev.type}</span> · {ev.label}
                    {ev.detail ? <span className="sub"> — {CASE[ev.detail]?.[1] ?? ev.detail}</span> : null}
                  </li>
                ))}
              </ol>
            </details>
          </section>
        )}
        {data}
      </div>
      {!asking && <aside className="card card-b detail-action" aria-label="Yang perlu dilakukan">{action}</aside>}
    </div>
  </div>;
}

const DIAGNOSIS_STATUS: Record<string, string> = {
  blocked_sensor: 'Sensor perlu diperiksa dulu', normal: 'Tidak ada gangguan terdeteksi', needs_clarification: 'Perlu jawaban teknisi',
  needs_human_review: 'Perlu ditinjau orang', ready: 'Siap diputuskan supervisor',
};
const AFFECTED: Record<string, string> = { diagnosis: 'Diagnosis', maintenance_review: 'Tinjauan perbaikan', procurement: 'Pengadaan' };
const ITEM_STATUS: Record<string, string> = { available: 'tersedia', missing: 'belum ada', skipped: 'dilewati', invalid: 'tidak valid', unverified: 'belum terverifikasi' };
const SUFFICIENCY = {
  sufficient: 'Bukti cukup untuk ditinjau supervisor.',
  insufficient: 'Bukti belum lengkap. Lihat celah bukti di bawah.',
  conflicting: 'Bukti saling bertentangan dan perlu dipastikan di mesin.',
};

export default function Cases({ selected, onSelect, onClear, ...rest }: CaseProps & { selected: string | null; onSelect: (id: string) => void; onClear: () => void }) {
  const { role, labels, flash, onChanged, overview } = rest;
  const [filters, updateFilters] = useUrlFilters({ q: '', status: '', page: 1, pageSize: 20 });
  const { q: query, status, page, pageSize } = filters;
  const search = useDebounced(query);
  const load = useCallback((signal: AbortSignal) => api.casesPage(new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search, status }), signal), [page, pageSize, search, status]);
  const result = usePolling(load, 30000, !selected, ['cases', page, pageSize, search, status]);
  const list = result.data?.items ?? [];
  const counts = result.data?.counts;
  const [obsOpen, setObsOpen] = useState(false);
  const [obsPump, setObsPump] = useState('Pump-01');
  const [obsSymptoms, setObsSymptoms] = useState('');
  const [obsSeverity, setObsSeverity] = useState<'rendah' | 'sedang' | 'tinggi'>('sedang');
  const [obsDanger, setObsDanger] = useState<DangerNow | null>(null);
  const [obsBusy, setObsBusy] = useState(false);
  useEffect(() => {
    if (overview?.pumps?.length && !overview.pumps.some((p) => p.id === obsPump)) setObsPump(overview.pumps[0].id);
  }, [overview?.pumps, obsPump]);
  const submitObservation = async () => {
    if (obsSymptoms.trim().length < 3 || !obsDanger) return;
    setObsBusy(true);
    try {
      const created = await api.diagnose(obsPump, obsSymptoms.trim(), false, obsDanger, {
        investigation_mode: 'observation_based',
        observation: { symptoms: obsSymptoms.trim(), severity: obsSeverity },
      });
      setObsSymptoms(''); setObsDanger(null);
      setObsOpen(false);
      flash(obsDanger === 'tidak_ada' ? `Investigasi observasi ${created.id} dibuat.` : 'Laporan bahaya tercatat. Perbaikan di mesin ini ditahan.');
      await result.refresh();
      onChanged();
      if (created.id) onSelect(created.id);
    } catch (e: unknown) {
      flash(errorMessage(e));
    } finally {
      setObsBusy(false);
    }
  };
  useEffect(() => { if (selected) window.scrollTo?.({ top: 0 }); }, [selected]);
  if (selected) return <div className="page cases-page"><button type="button" className="btn crumb" onClick={onClear}>← Semua masalah</button><CaseDetail key={selected} id={selected} onSelectCase={onSelect} {...rest} /></div>;
  const boss = role !== 'teknisi';

  return <div className="page cases-page">
    <div className="page-head"><div><h1>Masalah mesin</h1><p>{!counts ? (result.error ? 'Daftar masalah belum dapat dimuat.' : 'Memuat masalah…') : counts.keputusan ? `${counts.keputusan} masalah perlu keputusan ${boss ? 'Anda' : 'supervisor'}.` : 'Tidak ada masalah yang menunggu keputusan.'}</p></div><button type="button" className="btn sm no-print" onClick={() => setObsOpen((v) => !v)}>{obsOpen ? 'Tutup Form Observasi' : 'Lapor Gangguan (Tanpa Sensor)'}</button></div>
    {obsOpen && (
      <section className="callout no-print" aria-label="Laporan gangguan tanpa sensor">
        <b>Investigasi berbasis observasi operator/teknisi</b>
        <div className="row wrap" style={{ marginTop: 8, gap: 12 }}>
          <label className="field">Unit<select className="sel" value={obsPump} onChange={(e) => setObsPump(e.target.value)}>{(overview?.pumps ?? [{ id: 'Pump-01', name: 'Pump-01' }]).map((p) => <option key={p.id} value={p.id}>{p.id} · {p.name}</option>)}</select></label>
          <label className="field">Keparahan dilaporkan<select className="sel" value={obsSeverity} onChange={(e) => setObsSeverity(e.target.value as any)}><option value="rendah">Rendah</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option></select></label>
        </div>
        <label className="field" style={{ marginTop: 8 }}>Gejala / observasi lapangan<textarea className="textarea" placeholder="Contoh: terdengar suara kavitasi pada pompa utama dan oli tampak berbusa" value={obsSymptoms} onChange={(e) => setObsSymptoms(e.target.value)} /></label>
        <DangerNowField value={obsDanger} onChange={setObsDanger} disabled={obsBusy} />
        <div className="row wrap" style={{ marginTop: 8 }}>
          <button type="button" className="btn primary" disabled={obsBusy || !obsDanger || obsSymptoms.trim().length < 3} onClick={() => void submitObservation()}>{obsBusy ? 'Mengirim…' : 'Buat Investigasi Observasi'}</button>
        </div>
      </section>
    )}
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
