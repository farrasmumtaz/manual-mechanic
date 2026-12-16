import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { AssignmentResult } from '../types';
import { errorMessage, RequestState, usePolling } from '../usePolling';
import { useUnsavedChanges } from '../useUnsavedChanges';
import TechnicianPicker from './TechnicianPicker';

export default function WorkOrderAssignment({ orderId, onDone, onCancel, onBusy }: { orderId: string; onDone: (result: AssignmentResult) => void; onCancel?: () => void; onBusy: (busy: boolean) => void }) {
  const load = useCallback((signal: AbortSignal) => api.assignmentOptions(orderId, signal), [orderId]);
  const options = usePolling(load, 0, true, ['assignment-options', orderId], 0);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const section = useRef<HTMLElement>(null);
  useEffect(() => { section.current?.focus(); }, []);
  useUnsavedChanges(busy);
  const data = options.data;
  const value = selected ?? data?.current_technician_id ?? '';
  const chosen = data?.technicians.find(t => t.id === value);
  const eligible = !value || !!chosen?.eligible;
  const closed = !!data && ['selesai', 'dibatalkan'].includes(data.status);
  const submit = async () => {
    if (!data || !eligible || saving.current || closed) return;
    saving.current = true; setBusy(true); onBusy(true); setError('');
    try { onDone(await api.assignTechnician(orderId, value || null, data.current_technician_id)); }
    catch (error: unknown) { setError(errorMessage(error)); }
    finally { saving.current = false; setBusy(false); onBusy(false); }
  };
  return <section ref={section} tabIndex={-1} className="assign" aria-label={`Penugasan ${orderId}`}>
    <h2>Siapa yang mengerjakan?</h2>
    <RequestState {...options} retry={options.refresh} showUpdated={false} />
    {data && <form className="form-stack" aria-busy={busy} onSubmit={e => { e.preventDefault(); void submit(); }}>
      <p className="sub">Pekerjaan ini butuh keahlian {data.requirements.skill}{data.requirements.senior ? ' dan teknisi senior' : ''}.</p>
      {data.reason && <p className="notice warn" role="status">{data.reason}</p>}
      {closed && <p className="notice warn">Pekerjaan sudah ditutup dan tidak dapat ditugaskan.</p>}
      <TechnicianPicker people={data.technicians} value={value} onChange={setSelected} disabled={busy || options.loading || closed} autoText={data.current_technician_id ? 'Teknisi yang sekarang tetap dipertahankan.' : undefined} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row wrap"><button className="btn primary" disabled={busy || options.loading || !eligible || closed}>{busy ? 'Menyimpan…' : chosen ? `Tugaskan ${chosen.name ?? chosen.id}` : 'Tugaskan teknisi'}</button>{onCancel && <button type="button" className="btn" disabled={busy} onClick={onCancel}>Batal</button>}</div>
    </form>}
    {!data && onCancel && <button className="btn" onClick={onCancel}>Batal</button>}
  </section>;
}
