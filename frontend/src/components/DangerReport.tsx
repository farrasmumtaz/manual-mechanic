import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { api, ApiError, type HazardKind } from '../api';
import { translateReply } from '../chatReply';
import { errorMessage } from '../usePolling';
import { useConnectivity } from '../useConnectivity';
import Sheet from './Sheet';

/** Same kinds as DANGER_KINDS in backend/src/agent/danger.ts; danger-report.test.tsx compares the two. */
export const HAZARDS: Record<HazardKind, string> = {
  api_asap: 'Api atau asap', cedera: 'Orang terluka', semburan: 'Semburan oli', injeksi: 'Orang terkena semburan bertekanan', selang: 'Selang atau pipa rusak', tekanan: 'Tekanan tidak terkendali',
  akumulator: 'Akumulator bermasalah', gerak_liar: 'Mesin bergerak sendiri', berputar: 'Bagian berputar terbuka', jepit: 'Orang di area jepit', pengaman: 'Pengaman tidak berfungsi', listrik: 'Bahaya listrik', panas: 'Panas berlebihan',
  tidak_yakin: 'Belum yakin, tetapi tampak berbahaya',
};
const EMPTY = { kind: '' as HazardKind | '', pumpId: '', location: '', note: '' };
type Outcome = { state: 'recorded' | 'failed' | 'unsure'; text: string; caseId: string | null };

/** The form lives here, not in the sheet, so closing the sheet or a failed send never loses what was typed. */
export default function DangerReport({ units, onOpenCase, onSent, opened = 0 }: { units: string[]; onOpenCase: (id: string) => void; onSent: () => void; /** Counts presses of the same button elsewhere, such as under an answer of the assistant. */ opened?: number }) {
  const online = useConnectivity();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const set = (change: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...change }));

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.kind || busy) return;
    setBusy(true); setOutcome(null);
    try {
      const { reply, danger_report: reports } = await api.dangerReport({ kind: form.kind, pump_id: form.pumpId || null, location: form.location, note: form.note });
      // Only an explicit "recorded" from the server counts as success.
      const state = reports.length && reports.every((report) => report.recorded === true) ? 'recorded' : reports.some((report) => report.recorded === null) ? 'unsure' : 'failed';
      setOutcome({ state, text: reply, caseId: state === 'recorded' ? reports[0].case_id : null });
      if (state === 'recorded') { setForm(EMPTY); onSent(); }
    } catch (error: unknown) {
      // Offline and refused requests never reached storage. A lost answer may have.
      setOutcome({ state: !navigator.onLine || error instanceof ApiError ? 'failed' : 'unsure', text: errorMessage(error), caseId: null });
    } finally { setBusy(false); }
  };
  useEffect(() => { if (opened) setOpen(true); }, [opened]);
  const close = () => { setOpen(false); if (outcome?.state === 'recorded') setOutcome(null); };

  return <>
    <button type="button" className="btn danger danger-report-btn" aria-label="Laporkan bahaya" onClick={() => setOpen(true)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4 3 20h18L12 4ZM12 10v4M12 17h.01" /></svg>
      <span className="label-long">Laporkan bahaya</span><span className="label-short">Bahaya</span>
    </button>
    {/* The topbar's backdrop-filter would trap a fixed sheet inside the bar, so it is drawn on the body. */}
    {open && createPortal(<Sheet title="Laporkan bahaya" closeLabel="Tutup" onClose={close}>
      <p className="notice bad"><b>Jangan menunggu laporan ini terkirim.</b> <span>Bila aman, hentikan mesin lewat tombol darurat dan jauhkan orang.</span></p>
      {!online && <p className="notice warn" role="status">Sedang offline, jadi laporan ini belum bisa dikirim. Hubungi supervisor langsung lewat telepon, radio, atau temui orangnya. Isian Anda tetap ada di sini.</p>}
      {outcome && <div className={`notice ${outcome.state === 'recorded' ? 'ok' : 'bad'}`} role={outcome.state === 'recorded' ? 'status' : 'alert'}>
        <b>{outcome.state === 'recorded' ? 'Laporan sudah tercatat.' : outcome.state === 'unsure' ? 'Belum pasti apakah laporan tercatat.' : 'Laporan BELUM tercatat.'}</b>
        {translateReply(outcome.text).split('\n').filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
        {outcome.state !== 'recorded' && <p>Hubungi supervisor langsung sekarang, lalu kirim ulang. Isian Anda tetap ada di sini.</p>}
        {outcome.caseId && <button type="button" className="btn sm" onClick={() => { const id = outcome.caseId!; close(); onOpenCase(id); }}>Buka masalah {outcome.caseId}</button>}
      </div>}
      {outcome?.state !== 'recorded' && <form className="form-stack" onSubmit={(event) => void send(event)}>
        <label className="field">Apa yang terjadi?
          <select className="sel" required value={form.kind} disabled={busy} onChange={(e) => set({ kind: e.target.value as HazardKind })}>
            <option value="" disabled>Pilih yang paling dekat</option>
            {Object.entries(HAZARDS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </select>
        </label>
        <label className="field">Mesin
          <select className="sel" value={form.pumpId} disabled={busy} onChange={(e) => set({ pumpId: e.target.value })}>
            <option value="">Tidak tahu atau tidak ada di daftar</option>
            {units.map((id) => <option key={id} value={id}>{id}</option>)}
          </select>
        </label>
        <label className="field">Lokasi, bila tahu<input className="input" maxLength={200} value={form.location} disabled={busy} onChange={(e) => set({ location: e.target.value })} /></label>
        <label className="field">Catatan, boleh kosong<input className="input" maxLength={1000} value={form.note} disabled={busy} onChange={(e) => set({ note: e.target.value })} /></label>
        <button className="btn danger big" disabled={busy || !form.kind}>{busy ? 'Mengirim…' : 'Kirim laporan bahaya'}</button>
      </form>}
    </Sheet>, document.body)}
  </>;
}
