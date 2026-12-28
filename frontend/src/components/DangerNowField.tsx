import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DangerNow } from '../api';
import Sheet from './Sheet';

const OPTIONS: [DangerNow, string][] = [['ada', 'Ada bahaya'], ['belum_yakin', 'Belum yakin'], ['tidak_ada', 'Tidak ada bahaya']];

/** Starts empty on purpose: the person must choose, and the server refuses a request without an answer. */
export function DangerNowField({ value, onChange, disabled }: { value: DangerNow | null; onChange: (value: DangerNow) => void; disabled?: boolean }) {
  const name = useId();
  return <fieldset className="danger-now" disabled={disabled}>
    <legend>Ada bahaya sekarang?</legend>
    <p className="sub">Misalnya api, asap, semburan oli, orang terluka, atau mesin bergerak sendiri.</p>
    {OPTIONS.map(([key, label]) => <label key={key}><input type="radio" name={name} required checked={value === key} onChange={() => onChange(key)} /> {label}</label>)}
    {value && value !== 'tidak_ada' && <p className="notice bad" role="status">Ini akan dicatat sebagai laporan bahaya, dan perbaikan di mesin ini ditahan. Jangan menunggu: bila aman, hentikan mesin dan jauhkan orang.</p>}
  </fieldset>;
}

/** Asked before a machine check, because the check creates a case. */
export function DangerNowSheet({ pumpId, onConfirm, onClose }: { pumpId: string; onConfirm: (value: DangerNow) => void; onClose: () => void }) {
  const [value, setValue] = useState<DangerNow | null>(null);
  // Drawn on the body, so a parent with its own stacking or filter cannot trap it.
  return createPortal(<Sheet title={`Periksa ${pumpId}`} closeLabel={null} onClose={onClose}>
    <form className="form-stack" onSubmit={(event) => { event.preventDefault(); if (value) onConfirm(value); }}>
      <DangerNowField value={value} onChange={setValue} />
      <button className={`btn big ${value && value !== 'tidak_ada' ? 'danger' : 'primary'}`} disabled={!value}>{value && value !== 'tidak_ada' ? 'Kirim laporan bahaya' : 'Mulai pemeriksaan'}</button>
      <button type="button" className="btn big" onClick={onClose}>Batal</button>
    </form>
  </Sheet>, document.body);
}
