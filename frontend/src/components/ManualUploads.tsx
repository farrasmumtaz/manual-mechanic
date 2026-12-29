import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api, type ManualPage, type UploadedManual } from '../api';
import { MAX_FILE_MB, readPdf, type PdfText } from '../pdfText';
import type { Pump } from '../types';
import { useAction } from '../useAction';
import { RequestState, usePolling } from '../usePolling';
import ConfirmDialog from './ConfirmDialog';
import Sheet from './Sheet';
import { Badge, Empty } from './ui';

const EMPTY = { title: '', manufacturer: '', model: '', series: '', document_number: '', revision: '', pump_id: '' };

function UploadSheet({ pumps, onClose, onDone }: { pumps: Pick<Pump, 'id' | 'name'>[]; onClose: () => void; onDone: (id: string) => void }) {
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState<{ name: string; text: PdfText } | null>(null);
  const [progress, setProgress] = useState('');
  const { busy, error, run } = useAction();
  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    setFile(null);
    if (!picked) return;
    setProgress('Membaca PDF…');
    void run(async () => {
      const text = await readPdf(picked, (done, total) => setProgress(`Membaca halaman ${done} dari ${total}…`));
      setFile({ name: picked.name, text });
      setForm((now) => ({ ...now, title: now.title || picked.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').slice(0, 160) }));
    }).finally(() => setProgress(''));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    const optional = (value: string) => value.trim() || undefined;
    void run(async () => {
      const { id } = await api.uploadManual({
        title: form.title.trim(), manufacturer: form.manufacturer.trim(), model: form.model.trim(), series: optional(form.series), document_number: optional(form.document_number),
        revision: optional(form.revision), pump_id: optional(form.pump_id), file_name: file.name.slice(0, 200), ...file.text,
      });
      onDone(id);
    });
  };
  const empty = file ? file.text.page_count - file.text.pages.length : 0;
  return <Sheet title="Unggah manual" closeLabel={null} onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit}><fieldset className="form-stack" disabled={busy}>
      <label className="field">File PDF<input className="input" type="file" accept="application/pdf,.pdf" required onChange={choose} /></label>
      <p className="sub">{`Paling besar ${MAX_FILE_MB} MB, dan teksnya harus bisa disalin. PDF hasil scan belum didukung.`}</p>
      {progress && <p className="notice" role="status">{progress}</p>}
      {file && <p className="notice ok" role="status">{empty ? `${file.text.pages.length} halaman terbaca. ${empty} halaman tidak punya teks, jadi dilewati.` : `${file.text.pages.length} halaman terbaca.`}</p>}
      <label className="field">Judul manual<input className="input" required minLength={3} maxLength={160} value={form.title} onChange={set('title')} /></label>
      <label className="field">Merek<input className="input" required minLength={2} maxLength={80} placeholder="Misalnya: Bosch Rexroth" value={form.manufacturer} onChange={set('manufacturer')} /></label>
      <label className="field">Model<input className="input" required minLength={2} maxLength={80} placeholder="Misalnya: A10VSO" value={form.model} onChange={set('model')} /></label>
      <label className="field">Untuk mesin<select className="sel" value={form.pump_id} onChange={set('pump_id')}><option value="">Tidak dikaitkan ke satu mesin</option>{pumps.map((pump) => <option key={pump.id} value={pump.id} translate="no">{pump.name ? `${pump.id}, ${pump.name}` : pump.id}</option>)}</select></label>
      <details><summary>Seri, nomor dokumen, dan revisi (boleh kosong)</summary><div className="form-stack">
        <label className="field">Seri produk<input className="input" maxLength={80} value={form.series} onChange={set('series')} /></label>
        <label className="field">Nomor dokumen<input className="input" maxLength={80} value={form.document_number} onChange={set('document_number')} /></label>
        <label className="field">Revisi<input className="input" maxLength={40} value={form.revision} onChange={set('revision')} /></label>
      </div></details>
      <p className="sub">Unggah hanya dokumen yang boleh Anda pakai. Setelah aktif, semua akun di server ini bisa menemukannya, dan potongan teksnya dibaca layanan AI saat Asisten menjawab.</p>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="row wrap"><button type="submit" className="btn primary" disabled={!file}>{busy && !progress ? 'Menyimpan…' : 'Simpan dan periksa isinya'}</button><button type="button" className="btn" onClick={onClose}>Batal</button></div>
    </fieldset></form>
  </Sheet>;
}

function ReviewSheet({ manual, onClose, onChanged }: { manual: Pick<UploadedManual, 'id' | 'title' | 'activated_at'>; onClose: () => void; onChanged: () => void }) {
  const [pages, setPages] = useState<ManualPage[]>([]);
  const [more, setMore] = useState(true);
  const { busy, error, run } = useAction();
  const load = () => run(async () => {
    const next = await api.manualPages(manual.id, pages[pages.length - 1]?.page ?? 0);
    setPages((now) => [...now, ...next.pages.filter(({ page }) => !now.some((item) => item.page === page))]);
    setMore(next.more);
  });
  useEffect(() => { void load(); }, [manual.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const mark = (page: number, show: boolean) => run(async () => {
    await api.reviewManualPage(manual.id, page, show);
    setPages((now) => now.map((item) => item.page === page ? { ...item, shown: show } : item));
    onChanged();
  });
  return <Sheet title="Periksa isi manual" wide closeLabel="Tutup" onClose={onClose}>
    <p><b translate="no">{manual.title}</b></p>
    <p>Tandai halaman yang isinya sudah Anda baca dan boleh ditampilkan. Halaman lain tetap bisa ditemukan, tetapi hanya nomor halamannya yang tampil.</p>
    {!manual.activated_at && <div className="row wrap"><button type="button" className="btn primary" disabled={busy} onClick={() => void run(async () => { await api.activateManual(manual.id); onChanged(); onClose(); })}>Aktifkan manual</button><span className="sub">Halaman masih bisa ditandai setelah manual aktif.</span></div>}
    {error && <p className="notice bad" role="alert">{error}</p>}
    <ol className="manual-pages">{pages.map(({ page, text, shown }) => <li key={page}>
      <div className="row wrap"><h3>{`Halaman ${page}`}</h3><label className="manual-show"><input type="checkbox" checked={shown} disabled={busy} aria-label={`Boleh ditampilkan, halaman ${page}`} onChange={(event) => void mark(page, event.target.checked)} /><span>Boleh ditampilkan</span></label></div>
      <pre tabIndex={0} translate="no">{text}</pre>
    </li>)}</ol>
    {more && <button type="button" className="btn" disabled={busy} onClick={() => void load()}>{busy ? 'Memuat…' : 'Muat halaman berikutnya'}</button>}
  </Sheet>;
}

/** Manuals the customer added. Only for owner and supervisor, see backend/src/manuals/. */
export default function ManualUploads({ pumps, onChanged }: { pumps: Pick<Pump, 'id' | 'name'>[]; onChanged: () => void }) {
  const list = usePolling(api.uploadedManuals, 300000, true, ['uploaded-manuals'], 300000);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<UploadedManual | null>(null);
  const { busy, error, run } = useAction();
  const data = list.data;
  const refresh = () => { void list.refresh(); onChanged(); };
  const reviewed = data?.manuals.find(({ id }) => id === open);
  const full = !!data && data.manuals.length >= data.limit;
  return <section className="card card-b manual-uploads" aria-labelledby="manual-uploads-title">
    <div className="row wrap manual-uploads-head"><div><h2 id="manual-uploads-title">Manual milik Anda</h2><p className="sub">Tambahkan manual mesin Anda dalam bentuk PDF, supaya Asisten bisa menunjuk halaman yang tepat.</p></div>
      <button type="button" className="btn primary" disabled={!data?.ready || full} onClick={() => setAdding(true)}>Unggah manual</button></div>
    {(list.error || !data) && <RequestState {...list} retry={list.refresh} showUpdated={false} />}
    {data && !data.ready && <p className="notice warn" role="status">Unggah manual belum siap di server ini. Database perlu diperbarui dulu oleh pengelola.</p>}
    {full && <p className="notice warn" role="status">{`Jatah ${data.limit} manual sudah penuh. Hapus manual lain atau naikkan paket.`}</p>}
    {error && <p className="notice bad" role="alert">{error}</p>}
    {data?.ready && (data.manuals.length ? <ul className="task-list">{data.manuals.map((manual) => <li key={manual.id} className="person-row">
      <div><div className="row wrap"><strong translate="no">{manual.title}</strong>{manual.activated_at ? <Badge tone="ok">Aktif</Badge> : <Badge tone="warn">Belum aktif</Badge>}</div>
        <p className="sub"><span translate="no">{[manual.manufacturer, manual.model, manual.pump_id].filter(Boolean).join(', ')}</span>. {`${manual.shown_pages} dari ${manual.text_pages} halaman boleh ditampilkan.`}</p></div>
      <div className="row wrap"><button type="button" className="btn" disabled={busy} aria-label={`Periksa isi ${manual.title}`} onClick={() => setOpen(manual.id)}>Periksa isi</button><button type="button" className="btn" disabled={busy} aria-label={`Hapus manual ${manual.title}`} onClick={() => setRemoving(manual)}>Hapus manual</button></div>
    </li>)}</ul> : <Empty>Belum ada manual yang diunggah.</Empty>)}
    {adding && <UploadSheet pumps={pumps} onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); void list.refresh().then(() => setOpen(id)); }} />}
    {reviewed && <ReviewSheet key={reviewed.id} manual={reviewed} onClose={() => setOpen(null)} onChanged={refresh} />}
    {removing && <ConfirmDialog title="Hapus manual ini?" description={`${removing.title} tidak bisa dicari lagi. Untuk memakainya kembali, PDF-nya perlu diunggah ulang.`} confirmLabel="Hapus manual" onCancel={() => setRemoving(null)}
      onConfirm={() => { const { id } = removing; setRemoving(null); void run(async () => { await api.deleteManual(id); refresh(); }); }} />}
  </section>;
}
