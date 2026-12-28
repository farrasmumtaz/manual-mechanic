import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { Overview } from '../types';
import { jobTitle, poName, type Task, type TaskTarget, type UiRole, type useTasks } from '../tasks';
import { alertState } from '../plain';
import { useUnsavedChanges } from '../useUnsavedChanges';
import LoadingSkeleton from './LoadingSkeleton';
import WorkOrderAssignment from './WorkOrderAssignment';
import { Badge } from './ui';
import { translate } from '../i18n/translate';

/** Closes a case whose machine reads normal again; asks once before closing, because a closed case cannot be reopened here. */
function CloseCase({ id, big, disabled, onClose }: { id: string; big?: boolean; disabled?: boolean; onClose: (id: string) => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const size = big ? ' big' : '';
  if (!asking) return <button type="button" className={`btn${size}`} disabled={disabled} aria-label={`Tutup kasus ${id}`} onClick={() => setAsking(true)}>Tutup kasus</button>;
  return <span className="row wrap" role="group" aria-label={`Tutup kasus ${id}?`}>
    <span className="sub">Kasus ditutup tanpa tindakan.</span>
    <button type="button" className={`btn danger${size}`} disabled={disabled} onClick={() => void onClose(id)}>Ya, tutup</button>
    <button type="button" className={`btn${size}`} disabled={disabled} onClick={() => setAsking(false)}>Batal</button>
  </span>;
}

type CloseProps = { onClose?: (id: string) => Promise<void> };
export function TaskRow({ task, disabled, onOpen, onClose }: { task: Task; disabled?: boolean; onOpen: (target: TaskTarget) => void } & CloseProps) {
  return <li className="task-row">
    <div><div className="row wrap">{task.plates.map(p => <span key={p} className="plate">{p}</span>)}<Badge tone={task.badge[0]}>{task.badge[1]}</Badge></div>
      <b>{task.title}</b><p className="sub">{task.rows[0][0]}: {task.rows[0][1]}</p></div>
    <div className="row wrap">
      {task.closeCase && onClose && <CloseCase id={task.closeCase} disabled={disabled} onClose={onClose} />}
      <button type="button" className="btn" disabled={disabled} aria-label={`${translate(task.action)}: ${translate(task.title)} ${task.plates[1] ?? ''}`} onClick={() => onOpen(task.target)}>{task.short}</button>
    </div>
  </li>;
}
export function TopTask({ task, disabled, onOpen, onClose }: { task: Task; disabled?: boolean; onOpen: (target: TaskTarget) => void } & CloseProps) {
  return <section className="card task-top" aria-label="Tugas paling mendesak">
    <div className="row wrap">{task.plates.map(p => <span key={p} className="plate">{p}</span>)}<Badge tone={task.badge[0]}>{task.badge[1]}</Badge></div>
    <h2>{task.title}</h2><p>{task.text}</p>
    <dl className="plain-rows">{task.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <div className="row wrap">
      <button type="button" className="btn primary big" disabled={disabled} onClick={() => onOpen(task.target)}>{task.action}</button>
      {task.closeCase && onClose && <CloseCase id={task.closeCase} big disabled={disabled} onClose={onClose} />}
    </div>
  </section>;
}

/** Start page for supervisor, owner and procurement: one thing to do now, then the rest. */
export default function MyTasks({ role, tasks, ov, flash, onChanged, onOpen, onNavigate }: {
  role: UiRole; tasks: ReturnType<typeof useTasks>; ov: Overview | null; flash: (text: string) => void; onChanged: () => void;
  onOpen: (target: TaskTarget) => void; onNavigate: (tab: 'ringkasan' | 'kasus' | 'wo' | 'pengadaan') => void;
}) {
  const [assignment, setAssignment] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useUnsavedChanges(busy);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const open = (target: TaskTarget) => target.to === 'assign' ? setAssignment(target.id) : onOpen(target);
  const close = async (id: string) => {
    setBusy(true);
    try { await api.reject(id, 'Mesin sudah normal kembali saat ditinjau. Kasus ditutup tanpa tindakan.'); flash(`Kasus ${id} ditutup.`); tasks.refresh(); onChanged(); }
    catch (e) { flash(e instanceof Error ? e.message : 'Kasus belum dapat ditutup.'); }
    finally { setBusy(false); }
  };
  const [first, ...rest] = tasks.items;
  const buying = role === 'procurement';
  const count = (state: string) => ov?.pumps.filter(p => alertState(p) === state).length ?? 0;
  const noun = buying ? 'pesanan' : 'hal';
  const critical = buying ? 0 : count('kritis');
  const unknown = !buying && !ov;

  return <div className="page tasks-page">
    <div className="page-head"><div><h1 ref={title} tabIndex={-1} className="task-heading">Tugas saya</h1>
      <p role="status">{!tasks.ready ? 'Memeriksa pekerjaan Anda…' : tasks.total > 1 ? `${tasks.total} ${noun} menunggu Anda. Mulai dari yang paling atas.` : tasks.total ? `${tasks.total} ${noun} menunggu Anda.` : tasks.failed.length ? 'Sebagian tugas belum dapat dimuat.' : 'Tidak ada yang menunggu Anda saat ini.'}</p></div></div>
    {tasks.failed.length > 0 && <div className="notice bad" role="alert">Sebagian tugas gagal dimuat: {tasks.failed[0].error} <button type="button" className="btn sm" onClick={tasks.refresh}>Coba lagi</button></div>}
    <div className="tasks-grid">
      <div className="tasks-main">
        {assignment && <div className="card card-b"><WorkOrderAssignment key={assignment} orderId={assignment} onBusy={setBusy} onCancel={() => setAssignment(null)} onDone={result => { const id = assignment; setAssignment(null); flash(`${id} ditugaskan kepada ${result.technician}.`); onChanged(); }} /></div>}
        {first ? !assignment && <TopTask task={first} disabled={busy} onOpen={open} onClose={close} /> : !tasks.ready ? <LoadingSkeleton /> : !tasks.failed.length && <section className="card empty-state">
          <h2>{critical ? `${critical} mesin masih kritis` : 'Tidak ada tugas untuk Anda'}</h2>
          <p>{buying ? 'Pesanan baru akan muncul di sini setelah disetujui.' : critical ? 'Belum ada keputusan yang menunggu Anda, tetapi mesinnya belum pulih. Pantau dari ruang kendali.' : unknown ? 'Kondisi mesin belum berhasil dimuat, jadi belum tentu semuanya normal.' : 'Masalah baru akan muncul di sini begitu sistem menemukannya.'}</p></section>}
        {rest.length > 0 && <section aria-labelledby="next-title"><h2 id="next-title" className="section-title">Berikutnya</h2><ul className="card task-rows">{rest.map(task => <TaskRow key={task.key} task={task} disabled={busy} onOpen={open} onClose={close} />)}</ul></section>}
        {tasks.moreCases > 0 && <p><button type="button" className="link-button" onClick={() => onNavigate('kasus')}>{`Lihat ${tasks.moreCases} lainnya di Masalah mesin`}</button></p>}
        {tasks.moreOrders > 0 && <p><button type="button" className="link-button" onClick={() => onNavigate('wo')}>{`Lihat ${tasks.moreOrders} lainnya di Perintah kerja`}</button></p>}
      </div>
      <aside className="tasks-side" aria-label="Yang sedang berjalan">
        {!buying && ov && <section className="card card-b"><h2>Kondisi {ov.pumps.length} mesin</h2>
          <div className="state-counts"><div className={count('kritis') ? 'is-bad' : ''}><b>{count('kritis')}</b><span>Kritis</span></div><div className={count('waspada') ? 'is-warn' : ''}><b>{count('waspada')}</b><span>Waspada</span></div><div><b>{count('normal')}</b><span>Normal</span></div></div>
          {ov.pumps.length > count('kritis') + count('waspada') + count('normal') && <p className="sub">{ov.pumps.length - count('kritis') - count('waspada') - count('normal')} mesin datanya belum bisa dinilai.</p>}
          <button type="button" className="btn" onClick={() => onNavigate('ringkasan')}>Buka ruang kendali</button></section>}
        {!buying && tasks.running.length > 0 && <section className="card card-b"><h2>Sedang dikerjakan teknisi</h2><ul className="plain-list">{tasks.running.map(w => <li key={w.id}><b>{jobTitle(w)}</b><span><span className="plate">{w.pump_id}</span> {w.technician ?? 'Teknisi'}</span></li>)}</ul><p className="sub">Anda tidak perlu melakukan apa pun sampai laporan masuk.</p></section>}
        {tasks.waiting.length > 0 && <section className="card card-b"><h2>Menunggu orang lain</h2><ul className="plain-list">{tasks.waiting.map(po => <li key={po.id}><button type="button" className="link-button" onClick={() => onOpen({ to: 'po', id: po.id })}>Pembelian {poName(po)}</button><span>{po.status === 'PENDING_APPROVAL' ? 'Menunggu persetujuan' : po.status === 'APPROVED' ? 'Menunggu dikirim ke supplier' : 'Barang dalam perjalanan'}</span></li>)}</ul><p className="sub">Anda tidak perlu melakukan apa pun sekarang.</p></section>}
      </aside>
    </div>
  </div>;
}
