import { useUrlFilters } from '../useUrlFilters';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Pagination from './Pagination';
import SearchField from './SearchField';
import { useDebounced } from '../useDebounced';
import { api } from '../api';
import { RequestState, usePolling, errorMessage } from '../usePolling';
import { Empty, PriorityBadge, PRIORITY_LABEL, WO_LABEL, WorkOrderBadge, fmtTime } from './ui';
import { useUnsavedChanges } from '../useUnsavedChanges';
import ConfirmDialog from './ConfirmDialog';
import WorkOrderAssignment from './WorkOrderAssignment';
import type { Role } from '../types';
import { canSupervise } from '../types';

export default function WorkOrders({ role = 'teknisi', mine = false, flash, onChanged, onOpenCase }: { role?: Role; mine?: boolean; flash: (m: string) => void; onChanged: () => void; onOpenCase: (id: string) => void }) {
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
  const [postCheck, setPostCheck] = useState('');
  const [verifyForRag, setVerifyForRag] = useState(false);

  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState<{ run: () => void } | null>(null);
  const openVisible = !!open && rows.some((w) => w.id === open && !['selesai', 'dibatalkan'].includes(w.status));
  const dirty = openVisible && (!!cause || !!action);
  useEffect(() => {
    if (result.data && open && !openVisible) { setOpen(null); setCause(''); setAction(''); setError(''); }
    if (result.data && assignment && !rows.some((w) => w.id === assignment && !['selesai', 'dibatalkan'].includes(w.status))) setAssignment(null);
  }, [result.data, open, openVisible, assignment, rows]);
  useUnsavedChanges(dirty || busy);
  const discardCompletion = (resume?: () => void) => {
    if (busy) return false;
    if (dirty) { setDiscard({ run: () => { setCause(''); setAction(''); setError(''); setOpen(null); resume?.(); } }); return false; }
    setCause(''); setAction(''); setError(''); setOpen(null);
    return true;
  };

  const complete = async (id: string) => {
    if (saving.current) return;
    if (!cause.trim() || !action.trim()) { setError('Akar masalah dan tindakan wajib diisi.'); return; }
    saving.current = true; setBusy(true); setError('');
    try {
      const v2Fields = partUsed.trim() || postCheck.trim() || verifyForRag
        ? { part_used: partUsed.trim() || undefined, post_check_result: postCheck.trim() || undefined, verified_for_rag: verifyForRag }
        : undefined;
      await api.complete(id, cause.trim(), action.trim(), v2Fields);
      flash(verifyForRag ? `${id} selesai. Catatan terverifikasi dimasukkan ke pencarian RAG (bukan melatih ulang model ML).` : `${id} selesai. Riwayat disimpan dan menunggu verifikasi sebelum masuk ke RAG.`);
      setOpen(null); setCause(''); setAction(''); setPartUsed(''); setPostCheck(''); setVerifyForRag(false); await result.refresh(); onChanged();
    } catch (e: unknown) { setError(errorMessage(e)); }
    finally { saving.current = false; setBusy(false); }
  };

  return (
    <div className="page">
      <div className="page-head"><div><h1>{mine ? 'Tugas saya' : 'Work order'}</h1><p>{mine ? 'Pekerjaan yang ditugaskan kepada akun Anda. Catat hasil pemeriksaan setelah pekerjaan selesai.' : 'Tinjau pekerjaan, penanggung jawab, dan hasil perawatan.'}</p>{!canSupervise(role) && <p className="sub">Penugasan teknisi hanya dapat diubah oleh owner atau supervisor.</p>}</div></div>
      <RequestState {...result} retry={result.refresh} />
      {dirty && <div className="notice warn" role="status">Ada laporan penyelesaian yang belum disimpan.</div>}
      <div className="filters">
        <SearchField label="Cari pekerjaan" value={query} onChange={(value) => { setQuery(value); }} placeholder="ID, judul, unit, teknisi" pending={query !== search} />
        <label>Status<select className="sel" value={status} onChange={(e) => { setStatus(e.target.value); }}><option value="">Semua status</option><option value="group:active">Semua pekerjaan aktif</option>{Object.entries(WO_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Prioritas<select className="sel" value={priority} onChange={(e) => { setPriority(e.target.value); }}><option value="">Semua prioritas</option>{Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Unit<select className="sel" value={unit} onChange={(e) => { setUnit(e.target.value); }}><option value="">Semua unit</option>{result.data?.units.map((s) => <option key={s}>{s}</option>)}</select></label>
        {!mine && <label>Teknisi<select className="sel" value={technician} onChange={(e) => { setTechnician(e.target.value); }}><option value="">Semua teknisi</option><option value="unassigned">Belum ditugaskan</option>{result.data?.technicians.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      </div>
      <Pagination page={page} pageSize={pageSize} total={result.data?.total ?? 0} loading={result.loading} onPage={setPage} onPageSize={(size) => { setPageSize(size); }} />
      <div className="card">
        {rows.length === 0 ? result.data && <Empty>Tidak ada pekerjaan pada halaman ini atau sesuai filter.</Empty> : (
          <table className="work-orders-table">
            <thead><tr><th>ID</th><th>Unit</th><th>Pekerjaan</th><th>Prioritas</th><th>Status</th><th>Teknisi</th><th></th></tr></thead>
            <tbody>
              {rows.map((w) => (
                <Fragment key={w.id}>
                  <tr className="work-order-row">
                    <td className="id" data-label="Work order"><span className="plate">{w.id}</span></td>
                    <td data-label="Unit"><span className="plate">{w.pump_id}</span></td>
                    <td className="work-order-title" data-label="Pekerjaan">{w.title}<div className="sub"><span className="mono">{fmtTime(w.created_at)}</span>{w.part ? ` · Part: ${w.part}` : ''}{w.case_id ? <> · <a href="#kasus" className="mono" onClick={(e) => { e.preventDefault(); onOpenCase(w.case_id!); }}>{w.case_id}</a></> : null}</div></td>
                    <td data-label="Prioritas"><PriorityBadge priority={w.priority} /></td>
                    <td data-label="Status"><WorkOrderBadge status={w.status} /></td>
                    <td data-label="Teknisi">{w.technician ?? (['selesai', 'dibatalkan'].includes(w.status) ? 'Tanpa penugasan' : 'Belum ditugaskan')}<div className="sub">{w.scheduled_at ?? w.assignment_reason ?? ''}</div></td>
                    <td className="work-order-actions"><div className="row wrap"><a className="btn sm" href={api.woPdfUrl(w.id)} target="_blank" rel="noreferrer">PDF</a>{!['selesai', 'dibatalkan'].includes(w.status) && <>{canSupervise(role) && <button className="btn sm" disabled={busy} onClick={() => { const next = assignment === w.id ? null : w.id; if (discardCompletion(() => setAssignment(next))) setAssignment(next); }}>{w.technician ? 'Ubah teknisi' : 'Tugaskan teknisi'}</button>}{(canSupervise(role) || w.can_complete !== false) && <button className="btn sm" disabled={busy} onClick={() => { const next = open === w.id ? null : w.id; if (discardCompletion(() => { setAssignment(null); setOpen(next); })) { setAssignment(null); setOpen(next); } }}>Selesaikan</button>}</>}</div></td>
                  </tr>
                  {assignment === w.id && canSupervise(role) && !['selesai', 'dibatalkan'].includes(w.status) && <tr className="work-order-report"><td colSpan={7} className="work-order-report-cell"><WorkOrderAssignment orderId={w.id} onBusy={setBusy} onCancel={() => setAssignment(null)} onDone={assigned => { setAssignment(null); flash(`${w.id} ditugaskan kepada ${assigned.technician}.`); void result.refresh(); onChanged(); }} /></td></tr>}
                  {open === w.id && !['selesai', 'dibatalkan'].includes(w.status) && (
                    <tr className="work-order-report"><td colSpan={7} className="work-order-report-cell">
                      <form className="row wrap" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void complete(w.id); }}>
                        <label className="field">Akar masalah<textarea className="textarea" rows={3} required maxLength={2000} disabled={busy} placeholder="Akar masalah yang ditemukan" value={cause} onChange={(e) => setCause(e.target.value)} /></label>
                        <label className="field">Tindakan<textarea className="textarea" rows={3} required maxLength={2000} disabled={busy} placeholder="Tindakan yang dilakukan" value={action} onChange={(e) => setAction(e.target.value)} /></label>
                        <label className="field">Part yang benar-benar digunakan (opsional)<input className="input" maxLength={200} disabled={busy} placeholder="Contoh: SP-002 (COIL-PR24-55)" value={partUsed} onChange={(e) => setPartUsed(e.target.value)} /></label>
                        <label className="field">Hasil pemeriksaan pasca-perbaikan (opsional)<input className="input" maxLength={1000} disabled={busy} placeholder="Contoh: tekanan stabil 185 bar, respons katup normal" value={postCheck} onChange={(e) => setPostCheck(e.target.value)} /></label>
                        <label className="row" style={{ gap: 6, width: '100%' }}>
                          <input type="checkbox" disabled={busy} checked={verifyForRag} onChange={(e) => setVerifyForRag(e.target.checked)} />
                          <span>Konfirmasi teknisi: masukkan catatan terverifikasi ini ke basis pengetahuan RAG <em>(menambah referensi pencarian, bukan melatih ulang model ML)</em></span>
                        </label>
                        {w.part?.trim() && <p className="sub">Menyelesaikan pekerjaan akan mengurangi stok {w.part} sebanyak 1 unit.</p>}
                        <button className="btn primary" disabled={busy || !cause.trim() || !action.trim()}>{busy ? 'Menyimpan…' : 'Simpan dan tutup'}</button>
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
