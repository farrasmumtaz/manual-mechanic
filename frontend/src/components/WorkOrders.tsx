import { useUrlFilters } from '../useUrlFilters';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Pagination from './Pagination';
import SearchField from './SearchField';
import { useDebounced } from '../useDebounced';
import { api } from '../api';
import { RequestState, usePolling, errorMessage } from '../usePolling';
import { Empty, PriorityBadge, PRIORITY_LABEL, WO_LABEL, WorkOrderBadge, fmtTime } from './ui';
import { when } from '../plain';
import PartInstalled from './PartInstalled';
import { useUnsavedChanges } from '../useUnsavedChanges';
import ConfirmDialog from './ConfirmDialog';
import WorkOrderAssignment from './WorkOrderAssignment';
import { isInspection } from '../tasks';
import type { Role } from '../types';
import { canSupervise } from '../types';

export default function WorkOrders({ role = 'teknisi', mine = false, demo = false, flash, onChanged, onOpenCase }: { role?: Role; mine?: boolean; demo?: boolean; flash: (m: string) => void; onChanged: () => void; onOpenCase: (id: string) => void }) {
  const [filters, updateFilters] = useUrlFilters({ q: '', status: '', priority: '', unit: '', technician: '', page: 1, pageSize: 20 }, (resume) => discardCompletion(resume));
  const query = filters.q;
  const setQuery = (value: string) => updateFilters({ q: value, page: 1 }, true);
  const status = filters.status;
  const setStatus = (value: string) => updateFilters({ status: value, page: 1 });
  const priority = filters.priority;
  const setPriority = (value: string) => updateFilters({ priority: value, page: 1 });
  const unit = filters.unit;
  const setUnit = (value: string) => updateFilters({ unit: value, page: 1 });
  const technician = filters.technician;
  const setTechnician = (value: string) => updateFilters({ technician: value, page: 1 });
  const page = filters.page;
  const setPage = (value: number) => updateFilters({ page: value });
  const pageSize = filters.pageSize;
  const setPageSize = (value: number) => updateFilters({ pageSize: value, page: 1 });
  const search = useDebounced(query);
  const load = useCallback((signal: AbortSignal) => api.workOrdersPage(new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search, status, priority, unit, ...(mine ? { mine: 'true' } : { technician }) }), signal), [page, pageSize, search, status, priority, unit, technician, mine]);
  const result = usePolling(load, 30000, true, ['work-orders', mine ? 'mine' : 'all', page, pageSize, search, status, priority, unit, technician]);
  const rows = result.data?.items ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [assignment, setAssignment] = useState<string | null>(null);
  const [cause, setCause] = useState('');
  const [action, setAction] = useState('');
  const [partUsed, setPartUsed] = useState('');
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [postCheck, setPostCheck] = useState('');
  const [verifyForRag, setVerifyForRag] = useState(false);

  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState<{ run: () => void } | null>(null);
  const openVisible = !!open && rows.some((w) => w.id === open && !['selesai', 'dibatalkan'].includes(w.status));
  const dirty = openVisible && (!!cause || !!action || !!partUsed || installed !== null || !!postCheck || verifyForRag);
  const resetReport = () => { setOpen(null); setCause(''); setAction(''); setPartUsed(''); setInstalled(null); setPostCheck(''); setVerifyForRag(false); setError(''); };
  useEffect(() => {
    if (result.data && open && !openVisible) resetReport();
    if (result.data && assignment && !rows.some((w) => w.id === assignment && !['selesai', 'dibatalkan'].includes(w.status))) setAssignment(null);
  }, [result.data, open, openVisible, assignment, rows]);
  useUnsavedChanges(dirty || sending);
  const discardCompletion = (resume?: () => void) => {
    if (busy) return false;
    if (dirty) { setDiscard({ run: () => { resetReport(); resume?.(); } }); return false; }
    resetReport();
    return true;
  };

  const complete = async (id: string, listedPart: boolean) => {
    if (saving.current) return;
    if (!cause.trim() || !action.trim()) { setError('Isi dulu penyebab dan tindakannya.'); return; }
    if (listedPart && installed === null) { setError('Pilih dulu apakah suku cadangnya dipasang.'); return; }
    saving.current = true; setBusy(true); setSending(true); setError('');
    try {
      const v2Fields = listedPart || partUsed.trim() || postCheck.trim() || verifyForRag
        ? { ...(listedPart ? { part_installed: installed! } : {}), part_used: partUsed.trim() || undefined, post_check_result: postCheck.trim() || undefined, verified_for_rag: verifyForRag }
        : undefined;
      const done = await api.complete(id, cause.trim(), action.trim(), v2Fields);
      setSending(false);
      flash(done?.pending_review ? done.message! : verifyForRag ? `${id} selesai. Catatannya menjadi acuan Asisten.` : `${id} selesai. Hasilnya tersimpan di riwayat.`);
      resetReport(); await result.refresh(); onChanged();
    } catch (e: unknown) { setError(errorMessage(e)); }
    finally { saving.current = false; setBusy(false); setSending(false); }
  };

  return (
    <div className="page">
      <div className="page-head"><div><h1>Perintah kerja</h1><p>{mine ? 'Semua pekerjaan yang ditugaskan kepada Anda, termasuk yang sudah selesai.' : 'Semua pekerjaan perbaikan, siapa yang mengerjakan, dan hasilnya.'}</p>{!canSupervise(role) && <p className="sub">Penugasan teknisi hanya dapat diubah oleh owner atau supervisor.</p>}</div></div>
      <RequestState {...result} retry={result.refresh} />
      {dirty && <div className="notice warn" role="status">Ada laporan penyelesaian yang belum disimpan.</div>}
      <div className="filters">
        <SearchField label="Cari pekerjaan" value={query} onChange={(value) => { setQuery(value); }} placeholder="Nomor, pekerjaan, mesin, atau teknisi" pending={query !== search} />
        <label>Status<select className="sel" value={status} onChange={(e) => { setStatus(e.target.value); }}><option value="">Semua status</option><option value="group:active">Semua pekerjaan aktif</option>{Object.entries(WO_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Prioritas<select className="sel" value={priority} onChange={(e) => { setPriority(e.target.value); }}><option value="">Semua prioritas</option>{Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Mesin<select className="sel" value={unit} onChange={(e) => { setUnit(e.target.value); }}><option value="">Semua mesin</option>{result.data?.units.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
        {!mine && <label>Teknisi<select className="sel" value={technician} onChange={(e) => { setTechnician(e.target.value); }}><option value="">Semua teknisi</option><option value="unassigned">Belum ditugaskan</option>{result.data?.technicians.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      </div>
      <Pagination page={page} pageSize={pageSize} total={result.data?.total ?? 0} loading={result.loading} onPage={setPage} onPageSize={(size) => { setPageSize(size); }} />
      <div className="card">
        {rows.length === 0 ? result.data && <Empty>Tidak ada pekerjaan pada halaman ini atau sesuai filter.</Empty> : (
          <table className="work-orders-table">
            <thead><tr><th>Nomor</th><th>Mesin</th><th>Pekerjaan</th><th>Prioritas</th><th>Status</th><th>Teknisi</th><th></th></tr></thead>
            <tbody>
              {rows.map((w) => (
                <Fragment key={w.id}>
                  <tr className="work-order-row">
                    <td className="id" data-label="Nomor"><span className="plate">{w.id}</span></td>
                    <td data-label="Mesin"><span className="plate">{w.pump_id}</span></td>
                    <td className="work-order-title" data-label="Pekerjaan">{w.title}<div className="sub"><span className="mono">{fmtTime(w.created_at)}</span>{w.part ? `, suku cadang ${w.part}` : ''}{w.case_id ? <>, <a href={`/cases/${encodeURIComponent(w.case_id)}`} className="mono" onClick={(e) => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); onOpenCase(w.case_id!); }}>{w.case_id}</a></> : null}</div></td>
                    <td data-label="Prioritas"><PriorityBadge priority={w.priority} /></td>
                    <td data-label="Status"><WorkOrderBadge status={w.status} /></td>
                    <td data-label="Teknisi">{w.technician ?? (['selesai', 'dibatalkan'].includes(w.status) ? 'Tanpa penugasan' : 'Belum ditugaskan')}<div className="sub">{w.scheduled_at ? when(w.scheduled_at) : w.assignment_reason ?? ''}</div></td>
                    <td className="work-order-actions"><div className="row wrap"><a className="btn sm" href={api.woPdfUrl(w.id)} target="_blank" rel="noreferrer">PDF</a>{!demo && !['selesai', 'dibatalkan'].includes(w.status) && <>{w.danger_hold && <span className="sub">Ditahan: laporan bahaya belum selesai</span>}{canSupervise(role) && !w.danger_hold && <button className="btn sm" disabled={busy} onClick={() => { const next = assignment === w.id ? null : w.id; if (discardCompletion(() => setAssignment(next))) setAssignment(next); }}>{w.technician ? 'Ubah teknisi' : 'Tugaskan teknisi'}</button>}{(canSupervise(role) || w.can_complete !== false) && <button className="btn sm" disabled={busy} onClick={() => { const next = open === w.id ? null : w.id; if (discardCompletion(() => { setAssignment(null); setOpen(next); })) { setAssignment(null); setOpen(next); } }}>Selesaikan</button>}</>}</div></td>
                  </tr>
                  {assignment === w.id && canSupervise(role) && !w.danger_hold && !['selesai', 'dibatalkan'].includes(w.status) && <tr className="work-order-report"><td colSpan={7} className="work-order-report-cell"><WorkOrderAssignment orderId={w.id} onBusy={setBusy} onCancel={() => setAssignment(null)} onDone={assigned => { setAssignment(null); flash(`${w.id} ditugaskan kepada ${assigned.technician}.`); void result.refresh(); onChanged(); }} /></td></tr>}
                  {open === w.id && !['selesai', 'dibatalkan'].includes(w.status) && (
                    <tr className="work-order-report"><td colSpan={7} className="work-order-report-cell">
                      <form className="row wrap" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void complete(w.id, !!w.part?.trim()); }}>
                        <label className="field">Apa penyebabnya?<textarea className="textarea" rows={3} required maxLength={2000} disabled={busy} value={cause} onChange={(e) => setCause(e.target.value)} /></label>
                        <label className="field">Apa yang dilakukan?<textarea className="textarea" rows={3} required maxLength={2000} disabled={busy} value={action} onChange={(e) => setAction(e.target.value)} /></label>
                        <label className="field">Suku cadang yang dipakai (boleh dikosongkan)<input className="input" maxLength={200} disabled={busy} placeholder="Contoh: SP-002 (COIL-PR24-55)" value={partUsed} onChange={(e) => setPartUsed(e.target.value)} /></label>
                        <label className="field">{isInspection(w.title) ? 'Hasil pemeriksaan akhir (wajib untuk laporan bahaya)' : 'Hasil cek setelah perbaikan (boleh dikosongkan)'}<input className="input" maxLength={1000} disabled={busy} placeholder="Contoh: tekanan stabil 185 bar, respons katup normal" value={postCheck} onChange={(e) => setPostCheck(e.target.value)} /></label>
                        {!canSupervise(role) ? <p className="sub">Catatan ini belum menjadi acuan Asisten sampai disahkan supervisor atau owner.</p> : <label className="row" style={{ gap: 6, width: '100%' }}>
                          <input type="checkbox" disabled={busy} checked={verifyForRag} onChange={(e) => setVerifyForRag(e.target.checked)} />
                          <span>Jadikan catatan ini acuan Asisten untuk masalah serupa</span>
                        </label>}
                        {w.part?.trim() && <PartInstalled partId={w.part.trim()} value={installed} onChange={setInstalled} disabled={busy} />}
                        <button className="btn primary" disabled={busy || !cause.trim() || !action.trim() || (!!w.part?.trim() && installed === null)}>{busy ? 'Menyimpan…' : 'Simpan dan tutup'}</button>
                        {error && <div className="form-error" role="alert">{error}</div>}
                      </form>
                    </td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {discard && <ConfirmDialog title="Buang laporan?" description="Laporan penyelesaian yang belum disimpan akan hilang." confirmLabel="Buang laporan" onCancel={() => setDiscard(null)} onConfirm={() => { const run = discard.run; setDiscard(null); run(); }} />}
    </div>
  );
}
