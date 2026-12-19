import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { AssetComponentDetail, CompatiblePart } from '../types';
import { errorMessage } from '../usePolling';
import { Badge } from './ui';

type Tone = 'ok' | 'warn' | 'bad';

const state = (p: CompatiblePart): [Tone, string] =>
  p.eligible ? ['ok', 'Boleh dipakai'] : p.verification_status === 'rejected' ? ['bad', 'Ditolak'] : ['warn', 'Belum disetujui'];

/** Lets a supervisor or the owner decide which spare parts fit one part of a real machine. */
export default function PartApprovalForm({ component, onSaved }: { component: AssetComponentDetail; onSaved: () => Promise<unknown> }) {
  const live = !component.is_demo;
  const stock = useQuery({ queryKey: ['inventory'], queryFn: ({ signal }) => api.inventory(signal), enabled: live }, queryClient);
  const [partId, setPartId] = useState(''), [source, setSource] = useState(''), [note, setNote] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const ready = !!component.installed_part_number?.trim() && component.identity_status === 'verified';
  const ask = component.latest_verification?.status === 'needs_investigation' && component.latest_verification.uncertainty_reason?.startsWith('Perlu ganti suku cadang')
    ? component.latest_verification : null;
  const missing = !partId ? 'Pilih dulu suku cadangnya.' : !source.trim() ? 'Tulis dulu bukti kecocokannya.' : !note.trim() ? 'Tulis dulu alasan keputusan Anda.' : '';

  const decide = async (event: FormEvent<HTMLFormElement>, decision: 'verified' | 'rejected') => {
    event.preventDefault();
    if (busy || missing) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api.reviewCompatibility(component.id, { spare_part_id: partId, source: source.trim(), decision, review_note: note.trim() });
      await onSaved();
      setMessage(decision === 'verified' ? 'Disetujui. Teknisi sekarang bisa memilih suku cadang ini.' : 'Ditolak. Suku cadang ini tidak bisa dipilih untuk bagian ini.');
      setPartId(''); setSource(''); setNote('');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };

  return <details className="card card-b" open={!!ask && live}>
    <summary>Suku cadang yang boleh dipakai</summary>
    <div className="form-stack">
      {ask && <p className="notice warn">Teknisi melaporkan: {ask.uncertainty_reason} Temuannya: {ask.findings}</p>}
      {component.compatible_parts.length ? <ul className="plain-list">{component.compatible_parts.map(p => {
        const [tone, label] = state(p);
        return <li key={p.id}><b>{p.part_name ?? p.part_number}</b> <span className="sub">({p.part_number})</span> <Badge tone={tone}>{label}</Badge>{p.review_note && <span className="sub"> {p.review_note}</span>}</li>;
      })}</ul> : <p className="sub">Belum ada suku cadang yang dicatat untuk {component.name}.</p>}
      {!live ? <p className="sub">Mesin ini simulasi. Daftar suku cadangnya data latihan dan tidak perlu disetujui.</p> : <>
        {!ready && <p className="notice warn">Sebelum menyetujui, isi Nomor barang terpasang dan centang "Saya sudah mencocokkan data ini dengan barang yang terpasang" di bagian Data mesin dan komponen. Menolak tetap bisa.</p>}
        <form className="form-stack" aria-busy={busy} onSubmit={e => void decide(e, 'verified')}>
          {stock.error ? <p className="form-error" role="alert">{errorMessage(stock.error)} <button type="button" className="btn sm" onClick={() => void stock.refetch()}>Coba lagi</button></p>
            : <label className="field">Suku cadang dari gudang<select className="sel" value={partId} disabled={busy || !stock.data} onChange={e => setPartId(e.target.value)}>
              <option value="">{stock.data ? 'Pilih suku cadang' : 'Memuat…'}</option>
              {stock.data?.map(p => <option key={p.part_id} value={p.part_id} disabled={!p.part_number?.trim()}>{p.name}{p.part_number ? ` (${p.part_number})` : ', belum punya nomor barang'}</option>)}
            </select></label>}
          <label className="field">Bukti kecocokan<input className="input" maxLength={1000} value={source} disabled={busy} placeholder="Contoh: katalog pabrikan hal. 12, cocok dengan nomor barang terpasang" onChange={e => setSource(e.target.value)} /></label>
          <label className="field">Alasan keputusan<textarea className="textarea" rows={2} maxLength={1000} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label>
          {missing && <p className="sub" id="approval-missing">{missing}</p>}
          <div className="row wrap">
            <button className="btn primary" disabled={busy || !!missing || !ready} aria-describedby={missing ? 'approval-missing' : undefined}>{busy ? 'Menyimpan…' : 'Setujui'}</button>
            <button type="button" className="btn" disabled={busy || !!missing} onClick={e => void decide(e as unknown as FormEvent<HTMLFormElement>, 'rejected')}>Tolak</button>
          </div>
        </form>
        {error && <p role="alert" className="notice bad">{error}</p>}
        {message && <p role="status">{message}</p>}
      </>}
    </div>
  </details>;
}
