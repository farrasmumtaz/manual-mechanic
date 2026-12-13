import { useState, type FormEvent } from 'react';
import { api } from '../api';
import type { AssetComponentSummary } from '../types';
import { errorMessage } from '../usePolling';

export default function AssetIdentityForm({ pumpId, simulator, component, onSaved }: {
  pumpId: string;
  simulator: boolean;
  component?: AssetComponentSummary;
  onSaved: (componentId?: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'hpu' | 'new' | 'edit'>('hpu');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [kind, setKind] = useState('');
  const evidence = kind === 'public_product'
    ? mode === 'hpu' ? component?.pump_public_evidence : mode === 'edit' ? component?.public_evidence : null
    : mode === 'hpu' ? component?.pump_identity_evidence : mode === 'edit' ? component?.identity_evidence : null;
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const body: Record<string, string | boolean> = {};
    for (const [key, value] of form) {
      if (typeof value === 'string' && value.trim()) body[key] = value.trim();
    }
    if (kind) body.evidence_kind = kind;
    if (body.identity_verified) body.identity_verified = true;
    setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'hpu') {
        await api.saveHpuIdentity(pumpId, body);
        await onSaved();
      } else {
        if (mode === 'new') body.pump_id = pumpId;
        const saved = await api.saveComponentIdentity(mode === 'edit' ? component!.id : null, body);
        setMode('edit');
        await onSaved(saved.id);
      }
      setMessage('Identitas dan bukti tersimpan.');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  };
  return <details className="card card-b">
    <summary>Kelola identitas HPU dan komponen</summary>
    {simulator && <p className="sub">Unit simulator. Dokumentasi publik dicatat sebagai referensi produk.</p>}
    <label className="field">Data yang dikelola
      <select className="sel" value={mode} disabled={busy} onChange={(event) => {
        setMode(event.target.value as typeof mode); setKind(''); setError(''); setMessage('');
      }}>
        <option value="hpu">Identitas dan bukti HPU</option>
        <option value="new">Tambah komponen terpasang</option>
        <option value="edit" disabled={!component}>Identitas dan bukti komponen terpilih</option>
      </select>
    </label>
    <form key={`${pumpId}:${mode}:${component?.id ?? ''}`} onSubmit={(event) => void save(event)}>
      <fieldset className="form-stack" disabled={busy}>
        {mode === 'new' && <>
          <label className="field">Nama komponen<input className="input" name="name" maxLength={160} required /></label>
          <label className="field">Kode posisi<input className="input" name="position_code" maxLength={64} required /></label>
          <label className="field">Jenis<input className="input" name="component_key" maxLength={64} required /></label>
          <label className="field">Peran<input className="input" name="component_role" maxLength={64} required /></label>
        </>}
        {mode === 'edit' && component && <p>ID instance <code>{component.id}</code> · {component.position_code} · {component.component_role}</p>}
        {!simulator && kind !== 'public_product' && <>
          <label className="field">Produsen<input className="input" name="manufacturer" maxLength={160} placeholder="Belum diketahui" defaultValue={(mode === 'hpu' ? component?.pump_manufacturer : mode === 'edit' ? component?.manufacturer : null) ?? ''} /></label>
          <label className="field">Model<input className="input" name="model" maxLength={160} placeholder="Belum diketahui" defaultValue={(mode === 'hpu' ? component?.pump_model : mode === 'edit' ? component?.model : null) ?? ''} /></label>
          {mode === 'hpu' ? <label className="field">Kode konfigurasi<input className="input" name="configuration_code" maxLength={160} placeholder="Belum diketahui" defaultValue={component?.pump_configuration_code ?? ''} /></label> : <>
            <label className="field">Seri<input className="input" name="series" maxLength={160} placeholder="Belum diketahui" defaultValue={mode === 'edit' ? component?.series ?? '' : ''} /></label>
            <label className="field">Nomor part terpasang<input className="input" name="installed_part_number" maxLength={160} placeholder="Belum diketahui" defaultValue={mode === 'edit' ? component?.installed_part_number ?? '' : ''} /></label>
            <label><input type="checkbox" name="identity_verified" defaultChecked={mode === 'edit' && component?.identity_status === 'verified'} /> Konfirmasi bukti identitas terpasang</label>
          </>}
        </>}
        {simulator && mode !== 'hpu' && <p className="sub">Identitas produsen, model, seri, dan nomor part nyata belum diketahui.</p>}
        <label className="field">Jenis bukti<select name="evidence_kind" className="sel" value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="">Belum ada bukti</option>
          <option value="public_product">Dokumentasi konfigurasi produk (publik)</option>
          {!simulator && <option value="installed_unit">Bukti konfigurasi atau pemasangan unit ini</option>}
        </select></label>
        {kind && <div className="form-stack" key={kind}>
        <label className="field">Dokumen<input className="input" name="evidence_document" maxLength={200} defaultValue={evidence?.document ?? ''} /></label>
        <label className="field">Revisi<input className="input" name="evidence_revision" maxLength={100} defaultValue={evidence?.revision ?? ''} /></label>
        <label className="field">URL<input className="input" name="evidence_url" type="url" maxLength={500} defaultValue={evidence?.url ?? ''} /></label>
        <label className="field">Halaman atau bagian<input className="input" name="evidence_location" maxLength={200} defaultValue={evidence?.location ?? ''} /></label>
        <label className="field">Catatan peninjauan<textarea className="input" name="evidence_review" maxLength={1000} defaultValue={evidence?.review ?? ''} /></label>
        </div>}
        {mode === 'hpu' && <input type="hidden" name="identity_source" value={component?.pump_identity_source ?? 'Pencatatan identitas HPU'} />}
        <button className="btn primary">Simpan identitas</button>
      </fieldset>
    </form>
    {error && <p role="alert" className="notice bad">{error}</p>}
    {message && <p role="status">{message}</p>}
  </details>;
}
