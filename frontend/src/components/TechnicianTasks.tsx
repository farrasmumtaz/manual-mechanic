import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { WorkOrder } from '../types';
import { FAULT, GENERIC_STEPS } from '../plain';
import { isInspection, jobFault, jobTitle, type JobStage, type TaskTarget, type useTasks } from '../tasks';
import { errorMessage } from '../usePolling';
import PartInstalled from './PartInstalled';
import { useUnsavedChanges } from '../useUnsavedChanges';
import GroupedNumberInput from './GroupedNumberInput';
import LoadingSkeleton from './LoadingSkeleton';
import { TaskRow, TopTask } from './MyTasks';
import Sheet from './Sheet';

const saved = {
  key: (id: string) => `mm_steps:${id}`,
  get(id: string) { try { return Number(localStorage.getItem(this.key(id))) || 0; } catch { return 0; } },
  set(id: string, n: number) { try { if (n) localStorage.setItem(this.key(id), String(n)); else localStorage.removeItem(this.key(id)); } catch { /* progress only lives in this view */ } },
};

export default function TechnicianTasks({ name, tasks, workId, onWork, onOpen, onAsk, onChanged }: {
  name: string; tasks: ReturnType<typeof useTasks>; workId: string | null; onWork: (id: string | null) => void;
  onOpen: (target: TaskTarget) => void; onAsk: () => void; onChanged: () => void;
}) {
  const [sent, setSent] = useState<{ title: string; text: string; next?: TaskTarget } | null>(null);
  const open = (target: TaskTarget) => { setSent(null); if (target.to === 'work') onWork(target.order.id); else onOpen(target); };
  // Leave the job URL only once the sent report has unmounted, or its draft guard would ask to discard it.
  useEffect(() => { if (sent && workId) onWork(null); }, [sent]);
  const job = workId ? tasks.mine?.find(w => w.id === workId) : undefined;
  const [first, ...rest] = tasks.items;

  if (sent) return <div className="page tech-page"><section className="card done-card" role="status"><span className="done-mark" aria-hidden="true">✓</span><h1>{sent.title}</h1><p>{sent.text}</p>
    {sent.next && <button type="button" className="btn primary big" onClick={() => open(sent.next!)}>Siapkan suku cadang</button>}
    <button type="button" className={`btn big${sent.next ? '' : ' primary'}`} onClick={() => setSent(null)}>Kembali ke Tugas saya</button></section></div>;
  if (workId && job) return <Job key={job.id} order={job} stage={tasks.stage(job.id)} onNeed={open} onBack={() => onWork(null)} onAsk={onAsk} onSent={result => { setSent(result); onChanged(); }} />;
  if (workId && tasks.mine) return <div className="page tech-page"><div className="page-head"><h1>Pekerjaan tidak ditemukan</h1></div><p>{workId} sudah selesai atau tidak ditugaskan kepada Anda.</p><button type="button" className="btn" onClick={() => onWork(null)}>Kembali ke Tugas saya</button></div>;

  return <div className="page tech-page">
    <div className="page-head"><div><h1>Halo, {name}</h1><p role="status">{!tasks.ready ? 'Memeriksa pekerjaan Anda…' : tasks.total ? `${tasks.total} pekerjaan menunggu Anda.` : tasks.failed.length ? 'Pekerjaan belum dapat dimuat.' : 'Tidak ada pekerjaan yang menunggu Anda.'}</p></div></div>
    {tasks.failed.length > 0 && <div className="notice bad" role="alert">Sebagian tugas gagal dimuat: {tasks.failed[0].error} <button type="button" className="btn sm" onClick={tasks.refresh}>Coba lagi</button></div>}
    {first ? <TopTask task={first} onOpen={open} /> : !tasks.ready ? <LoadingSkeleton /> : !tasks.failed.length && <section className="card empty-state"><h2>Semua beres</h2><p>Tugas baru dari supervisor akan muncul di sini.</p></section>}
    {rest.length > 0 && <section aria-labelledby="next-title"><h2 id="next-title" className="section-title">Berikutnya</h2><ul className="card task-rows">{rest.map(task => <TaskRow key={task.key} task={task} onOpen={open} />)}</ul></section>}
    {tasks.blocked.length > 0 && <section aria-labelledby="held-title"><h2 id="held-title" className="section-title">Menunggu pihak lain</h2><ul className="card task-rows">{tasks.blocked.map(task => <TaskRow key={task.key} task={task} onOpen={open} />)}</ul></section>}
    {tasks.waiting.length > 0 && <p className="sub">{tasks.waiting.length} pembelian suku cadang sedang diproses. Anda tidak perlu melakukan apa pun.</p>}
    {tasks.finished.length > 0 && <section className="card card-b"><h2 className="section-title">Terakhir selesai</h2><ul className="plain-list">{tasks.finished.slice(0, 3).map(w => <li key={w.id}><b>{jobTitle(w)}</b><span className="plate">{w.pump_id}</span></li>)}</ul></section>}
  </div>;
}

function Job({ order, stage, onNeed, onBack, onAsk, onSent }: { order: WorkOrder; stage: JobStage | null; onNeed: (target: TaskTarget) => void; onBack: () => void; onAsk: () => void; onSent: (result: { title: string; text: string; next?: TaskTarget }) => void }) {
  const fault = jobFault(order);
  const steps = fault ? FAULT[fault].steps : GENERIC_STEPS;
  const [done, setDone] = useState(() => Math.min(saved.get(order.id), steps.length));
  const [sheet, setSheet] = useState<'loto' | 'help' | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [done >= steps.length]);
  const move = (next: number) => { setDone(next); saved.set(order.id, next); };
  const step = steps[done];

  return <div className="page tech-page">
    <div className="job-head"><button type="button" className="btn" onClick={onBack}>← Tugas saya</button><h1 ref={title} tabIndex={-1}>{jobTitle(order)}</h1></div>
    <div className="job-meta"><span><span className="plate">{order.pump_id}</span> <span className="plate">{order.id}</span></span><b>{order.danger_hold ? 'Ditahan' : step ? `Langkah ${done + 1} dari ${steps.length}` : 'Laporan hasil'}</b></div>
    {order.danger_hold ? <p className="notice bad" role="alert"><b>Hentikan perbaikan ini dulu.</b> Laporan bahaya di mesin ini belum selesai diperiksa. Lanjutkan setelah laporannya ditutup supervisor atau owner.</p> : <>
    {stage && <StageNotice order={order} stage={stage} onNeed={onNeed} />}
    {step ? <>
      <ol className="card job-steps">{steps.map((s, i) => <li key={s.title} className={i < done ? 'is-done' : i === done ? 'is-now' : ''} aria-current={i === done ? 'step' : undefined}>
        <span className="job-num" aria-hidden="true">{i < done ? '✓' : i + 1}</span>
        <div><b>{s.title}</b>{i < done && <span className="sr-only"> (selesai)</span>}{s.loto && <button type="button" className="term" onClick={() => setSheet('loto')}>Apa itu LOTO?</button>}{i === done && s.help && <p>{s.help}</p>}</div>
      </li>)}</ol>
      {step.caution && <p className="notice warn job-caution"><b>Hati-hati.</b> {step.caution}</p>}
      <div className="job-actions"><button type="button" className="btn primary big" onClick={() => move(done + 1)}>{step.done}</button>
        {done > 0 && <button type="button" className="btn big" onClick={() => move(done - 1)}>Kembali satu langkah</button>}
        <button type="button" className="link-button" onClick={() => setSheet('help')}>Saya butuh bantuan</button></div>
      <p className="sub">Langkah ini ringkasan. Ikuti juga manual pabrikan dan aturan keselamatan di tempat kerja Anda.</p>
      {order.description && <details className="card card-b"><summary>Catatan dari sistem</summary><p>{order.description}</p></details>}
    </> : <Report order={order} fault={fault} onBack={() => move(steps.length - 1)} onSent={result => { saved.set(order.id, 0); onSent(result); }} />}</>}
    {sheet === 'loto' && <Sheet title="Apa itu LOTO?" onClose={() => setSheet(null)}><p>LOTO singkatan dari Lockout-Tagout. Artinya mengunci sumber energi mesin dan memasang tanda peringatan, supaya mesin tidak bisa dinyalakan selama Anda bekerja.</p><p className="sub">Hanya orang yang memasang kunci yang boleh melepasnya. Bila ragu, tanya supervisor sebelum lanjut.</p></Sheet>}
    {sheet === 'help' && <Sheet title="Butuh bantuan?" closeLabel="Kembali ke langkah kerja" onClose={() => setSheet(null)}><p>Kalau ada risiko keselamatan, berhenti dulu dan hubungi supervisor Anda langsung.</p><p>Untuk pertanyaan teknis, Asisten bisa mencarikan jawabannya di manual mesin.</p><button type="button" className="btn big" onClick={onAsk}>Tanya asisten</button></Sheet>}
  </div>;
}

/** Tells a technician who reopens a job what their last report started and what is left for them. */
function StageNotice({ order, stage, onNeed }: { order: WorkOrder; stage: JobStage; onNeed: (target: TaskTarget) => void }) {
  if (stage.kind === 'need') return <div className="notice warn" role="status"><p><b>Suku cadang dibutuhkan: {stage.part}.</b> Ambil dari gudang atau ajukan pembelian dulu. Setelah terpasang, pilih "Sudah diperbaiki" di laporan dan tandai suku cadangnya dipasang.</p>
    <button type="button" className="btn" onClick={() => onNeed({ to: 'need', pumpId: order.pump_id, componentId: stage.componentId, caseId: order.case_id || undefined })}>Siapkan suku cadang</button></div>;
  if (stage.kind === 'arrived') return <p className="notice ok" role="status"><b>{stage.part} sudah tiba.</b> Pasang suku cadangnya, lalu di laporan pilih "Sudah diperbaiki" dan tandai suku cadangnya dipasang. Pekerjaan tertutup setelah laporan terkirim.</p>;
  if (stage.kind === 'ordered') return <p className="notice" role="status"><b>Menunggu {stage.part}.</b> {stage.step}. Kembali ke pekerjaan ini setelah barangnya tiba; tugas Anda akan berubah menjadi "Suku cadang tiba".</p>;
  return <p className="notice" role="status"><b>Menunggu supervisor.</b> Laporan Anda sudah masuk. Lanjutkan setelah supervisor menentukan langkah berikutnya.</p>;
}

type Outcome = 'fixed' | 'part' | 'other';
function Report({ order, fault, onBack, onSent }: { order: WorkOrder; fault: string | null; onBack: () => void; onSent: (result: { title: string; text: string; next?: TaskTarget }) => void }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // A job made without a machine part still belongs to a case that may already name one; the backend refuses any other part.
  const kase = useQuery({ queryKey: ['case', order.case_id], queryFn: ({ signal }) => api.getCase(order.case_id, signal), enabled: !!order.case_id && !order.component_id }, queryClient);
  const caseLoading = !!order.case_id && !order.component_id && kase.isLoading;
  const fromCase = order.component_id ? null : kase.data?.component_id ?? null;
  const known = order.component_id ?? fromCase ?? (fault ? `${order.pump_id}:${fault}` : null);
  const [picked, setPicked] = useState(''), [needName, setNeedName] = useState('');
  const componentId = known ?? (picked || null);
  const [found, setFound] = useState(''), [did, setDid] = useState(''), [check, setCheck] = useState('');
  const [partId, setPartId] = useState(''), [qty, setQty] = useState(1), [usedPart, setUsedPart] = useState('');
  const listedPart = order.part?.trim() ?? '';
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  // A job opened by hand may not say which part of the machine failed; the technician picks it here.
  const comps = useQuery({ queryKey: ['components', order.pump_id], queryFn: ({ signal }) => api.components(order.pump_id, signal), enabled: (!known || !!fromCase) && (outcome === 'part' || outcome === 'other') }, queryClient);
  const caseName = fromCase ? comps.data?.find(c => c.id === fromCase)?.name ?? null : null;
  const detail = useQuery({ queryKey: ['component-detail', componentId], queryFn: ({ signal }) => api.componentDetail(componentId!, signal), enabled: !!componentId && outcome === 'part' }, queryClient);
  const parts = detail.data?.compatible_parts.filter(p => p.eligible) ?? [];
  const part = parts.find(p => p.spare_part_id === partId) ?? parts[0];
  // No approved part yet: the report still goes out, and the supervisor picks the part.
  const noPart = outcome === 'part' && detail.isSuccess && !part;
  useUnsavedChanges(!!found || !!did || !!check || busy);

  const missing = !outcome ? 'Pilih dulu hasil pekerjaannya.' : outcome !== 'fixed' && caseLoading ? 'Tunggu sebentar, data kasus sedang dimuat.' : outcome === 'fixed' && order.can_complete === false ? 'Akun Anda tidak dapat menutup pekerjaan ini. Hubungi supervisor.'
    : outcome !== 'fixed' && !componentId ? 'Pilih dulu bagian mesin yang rusak.' : found.trim().length < 3 ? 'Isi dulu apa yang Anda temukan.' : outcome === 'fixed' && !did.trim() ? 'Isi dulu apa yang Anda lakukan.' : outcome === 'fixed' && listedPart && installed === null ? 'Pilih dulu apakah suku cadangnya dipasang.'
      : outcome === 'part' && detail.isLoading ? 'Tunggu sebentar, daftar suku cadang sedang dimuat.'
        : outcome === 'part' && detail.error ? 'Daftar suku cadang gagal dimuat. Coba lagi.' : noPart && needName.trim().length < 2 ? 'Tulis dulu suku cadang yang dibutuhkan.' : '';
  const send = async () => {
    if (lock.current || missing) return;
    lock.current = true; setBusy(true); setError('');
    const name = fault ? FAULT[fault].part : 'bagian ini';
    try {
      if (outcome === 'fixed') {
        const extra = listedPart || usedPart.trim() || check.trim() ? { ...(listedPart ? { part_installed: installed! } : {}), part_used: usedPart.trim() || undefined, post_check_result: check.trim() || undefined } : undefined;
        const done = await api.complete(order.id, found.trim(), did.trim(), extra);
        if (done?.pending_review) onSent({ title: 'Laporan terkirim', text: done.message! });
        else onSent({ title: 'Laporan terkirim', text: `${order.id} sudah ditutup. Hasilnya masuk ke riwayat ${order.pump_id}.` });
      } else if (noPart) {
        await api.createVerification({ ...(order.case_id ? { case_id: order.case_id } : {}), pump_id: order.pump_id, component_id: componentId!, status: 'needs_investigation', findings: found.trim(), uncertainty_reason: `Perlu ganti suku cadang: ${needName.trim()}, ${qty} buah. Belum ada suku cadang yang disetujui untuk bagian ini.` });
        onSent({ title: 'Laporan terkirim', text: `${order.id} tetap terbuka. Supervisor perlu memilihkan suku cadang yang cocok dulu. Beri tahu supervisor Anda bahwa laporan sudah masuk.` });
      } else if (outcome === 'part') {
        await api.createVerification({ ...(order.case_id ? { case_id: order.case_id } : {}), pump_id: order.pump_id, component_id: componentId!, status: 'confirmed_part', findings: found.trim(), confirmed_spare_part_id: part!.spare_part_id, required_qty: qty });
        onSent({ title: 'Kebutuhan suku cadang tercatat', text: `${order.id} tetap terbuka sampai suku cadang terpasang. Berikutnya, cek stok gudang atau ajukan pembelian.`, next: { to: 'need', pumpId: order.pump_id, componentId: componentId!, caseId: order.case_id || undefined } });
      } else {
        await api.createVerification({ ...(order.case_id ? { case_id: order.case_id } : {}), pump_id: order.pump_id, component_id: componentId!, status: 'needs_investigation', findings: found.trim(), uncertainty_reason: `Teknisi menilai masalahnya bukan di ${name}.` });
        onSent({ title: 'Temuan tersimpan', text: `${order.id} tetap terbuka. Beri tahu supervisor Anda supaya pemeriksaan diarahkan ke bagian lain.` });
      }
    } catch (e: unknown) {
      const text = errorMessage(e);
      setError(/instance komponen lain/i.test(text) ? 'Kasus ini tercatat untuk bagian mesin yang lain. Laporkan bagian yang tercatat di kasus, atau minta supervisor membuat kasus baru untuk bagian ini.' : text);
    } finally { lock.current = false; setBusy(false); }
  };
  const pick = (value: Outcome, label: string, text: string) => <label className={`choice${outcome === value ? ' is-on' : ''}`}><input type="radio" name="outcome" checked={outcome === value} disabled={busy} onChange={() => setOutcome(value)} /><span><b>{label}</b><small>{text}</small></span></label>;

  return <form className="card card-b form-stack" aria-busy={busy} onSubmit={e => { e.preventDefault(); void send(); }}>
    <fieldset className="choices"><legend>Bagaimana hasilnya?</legend>
      {pick('fixed', 'Sudah diperbaiki', 'Mesin sudah dicek dan pekerjaan bisa ditutup.')}
      {pick('part', 'Perlu ganti suku cadang', 'Pekerjaan tetap terbuka sampai barangnya terpasang.')}
      {pick('other', `Masalahnya bukan di ${fault ? FAULT[fault].part : 'bagian ini'}`, 'Pekerjaan tetap terbuka untuk diperiksa lagi.')}
    </fieldset>
    {outcome && outcome !== 'fixed' && fromCase && <p className="sub" role="status">Bagian mesin yang tercatat di kasus: <b>{caseName ?? 'memuat…'}</b>. Kalau yang rusak bagian lain, pilih "{`Masalahnya bukan di ${fault ? FAULT[fault].part : 'bagian ini'}`}" dan tulis temuannya.</p>}
    {outcome && outcome !== 'fixed' && !known && !caseLoading && (comps.error ? <p className="form-error" role="alert">{errorMessage(comps.error)} <button type="button" className="btn sm" onClick={() => void comps.refetch()}>Coba lagi</button></p>
      : <label className="field">Bagian mesin yang rusak<select className="sel" value={picked} disabled={busy || !comps.data} onChange={e => { setPicked(e.target.value); setPartId(''); }}><option value="">{comps.data ? 'Pilih bagian mesin' : 'Memuat…'}</option>{comps.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>)}
    {outcome === 'part' && componentId && (detail.isLoading ? <p className="sub">Memuat suku cadang yang cocok…</p> : detail.error ? <p className="form-error" role="alert">{errorMessage(detail.error)} <button type="button" className="btn sm" onClick={() => void detail.refetch()}>Coba lagi</button></p> : noPart ? <>
      <p className="notice warn">Belum ada suku cadang yang disetujui untuk bagian ini. Anda tetap bisa mengirim laporan. Tulis barang yang dibutuhkan, lalu supervisor yang memilihkan suku cadang yang cocok.</p>
      <label className="field">Suku cadang yang dibutuhkan<input className="input" maxLength={200} value={needName} disabled={busy} placeholder="Contoh: seal kit pompa" onChange={e => setNeedName(e.target.value)} /></label>
      <label className="field">Jumlah<GroupedNumberInput className="input" min={1} max={50} value={qty} onValueChange={raw => setQty(Math.max(1, Number(raw) || 1))} /></label></> : <>
      <label className="field">Suku cadang yang dibutuhkan<select className="sel" value={part?.spare_part_id} disabled={busy} onChange={e => setPartId(e.target.value)}>{parts.map(p => <option key={p.id} value={p.spare_part_id}>{p.part_name ?? p.part_number} ({p.part_number})</option>)}</select></label>
      <label className="field">Jumlah<GroupedNumberInput className="input" min={1} max={50} value={qty} onValueChange={raw => setQty(Math.max(1, Number(raw) || 1))} /></label></>)}
    {outcome && <label className="field">Apa yang Anda temukan?<textarea className="textarea" rows={3} maxLength={2000} value={found} disabled={busy} placeholder="Contoh: saringan air penuh kerak" onChange={e => setFound(e.target.value)} /></label>}
    {outcome === 'fixed' && <>
      <label className="field">Apa yang Anda lakukan?<textarea className="textarea" rows={3} maxLength={2000} value={did} disabled={busy} placeholder="Contoh: saringan dibersihkan, aliran air kembali normal" onChange={e => setDid(e.target.value)} /></label>
      {listedPart && <PartInstalled partId={listedPart} value={installed} onChange={setInstalled} disabled={busy} />}
      <details open={isInspection(order.title)}><summary>{isInspection(order.title) ? 'Hasil inspeksi' : 'Keterangan tambahan (boleh dilewati)'}</summary><div className="form-stack">
        <label className="field">Suku cadang yang dipakai<input className="input" maxLength={200} value={usedPart} disabled={busy} onChange={e => setUsedPart(e.target.value)} /></label>
        <label className="field">{isInspection(order.title) ? 'Hasil pemeriksaan akhir (wajib untuk laporan bahaya)' : 'Hasil cek setelah perbaikan'}<input className="input" maxLength={1000} value={check} disabled={busy} placeholder="Contoh: suhu oli kembali 45 °C" onChange={e => setCheck(e.target.value)} /></label>
        <p className="sub">Catatan ini belum menjadi acuan Asisten sampai disahkan supervisor atau owner.</p></div></details>
</>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {missing && <p className="sub" id="report-missing">{missing}</p>}
    <button className="btn primary big" disabled={busy || !!missing} aria-describedby={missing ? 'report-missing' : undefined}>{busy ? 'Mengirim…' : 'Kirim laporan'}</button>
    <button type="button" className="btn big" disabled={busy} onClick={onBack}>Kembali ke langkah kerja</button>
  </form>;
}
