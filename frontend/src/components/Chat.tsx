import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../api';
import type { ChatImage, ChatMsg } from '../types';
import { CaseBadge, RiskBadge } from './ui';
import { errorMessage } from '../usePolling';
import { useAction } from '../useAction';
import Markdown from 'react-markdown';
import { readChat, retainChatMessages, writeChat } from '../chatSession';
import { useUnsavedChanges } from '../useUnsavedChanges';
import ConfirmDialog from './ConfirmDialog';
import ChatActionSummary from './ChatActionSummary';
import { translateReply } from '../chatReply';

/** A report opens a real case, so its example only fills the box. Questions are safe to send at once. */
const EXAMPLES = ['Pump-03 oli cepat panas dan tekanan sulit naik', 'Pump-02 gerakan mesin tersendat'];
const QUESTIONS = ['Bagaimana kondisi semua mesin?', 'Berapa stok seal kit pompa?'];

/** Shown whenever an answer fails or is late, because the message may have been about danger. */
const SAFETY = 'Bila ada api, asap, semburan, orang terluka, atau mesin bergerak sendiri, jangan menunggu jawaban di sini. Hentikan mesin bila aman, jauhkan orang, dan hubungi supervisor langsung.';
const SLOW_MS = 8000;

/** An answer never holds permission or work steps, so the person who may decide is one press away. */
function ReviewButton({ pumpId, units, question }: { pumpId?: string | null; units: string[]; question: string }) {
  const { busy, error, run } = useAction();
  const [order, setOrder] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState('');
  const unit = pumpId || chosen;
  if (order) return <p className="sub" role="status">{`Permintaan tinjauan tercatat di ${order}. Kalau mendesak, hubungi supervisor langsung.`}</p>;
  return <>
    {/* A review opens an inspection, and an inspection needs a machine. */}
    {!pumpId && choosing && <label className="field">Tinjauan ini untuk mesin mana?
      <select className="sel" autoFocus value={chosen} disabled={busy} onChange={(e) => setChosen(e.target.value)}>
        <option value="" disabled>Pilih mesin</option>
        {units.map((id) => <option key={id} value={id}>{id}</option>)}
      </select>
    </label>}
    <button type="button" className="btn sm" disabled={busy || (choosing && !unit)} onClick={() => unit ? void run(async () => setOrder((await api.requestReview(unit, question)).work_order_id)) : setChoosing(true)}>{busy ? 'Mengirim…' : 'Minta tinjauan supervisor'}</button>
    {error && <p className="form-error" role="alert">{error}</p>}</>;
}

export default function Chat({ username, useLlm, units = [], onOpenCase, onChanged, onReportDanger }: { username: string; useLlm: boolean; units?: string[]; onOpenCase: (id: string) => void; onChanged: () => void; onReportDanger?: () => void }) {
  const [saved] = useState(() => readChat(username));
  const [msgs, setMsgs] = useState<ChatMsg[]>(saved.messages.length ? saved.messages : [
    { from: 'agent', text: 'Laporkan keluhan dari lapangan, misalnya "Pump-03 oli cepat panas". Saya akan memeriksa sensornya dan mencari bagian manual yang terkait. Perbaikan tetap menunggu keputusan supervisor.' },
  ]);
  const [text, setText] = useState(saved.draft);
  const [busy, setBusy] = useState(false);
  const [openCase, setOpenCase] = useState<string | null>(saved.openCase);
  const [storageFailed, setStorageFailed] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [attachment, setAttachment] = useState<{ image: ChatImage; name: string } | null>(null);
  const [imageError, setImageError] = useState('');
  const [readingImage, setReadingImage] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Chat stays mounted across tabs; warn on refresh only when its draft cannot be saved.
  useUnsavedChanges(busy || readingImage || !!attachment || (storageFailed && !!text), false);
  const sending = useRef(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) { setSlow(false); return; }
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, [busy]);
  const appendMessage = (message: ChatMsg) => setMsgs((current) => retainChatMessages([...current, message]));
  useEffect(() => { setStorageFailed(!writeChat(username, { messages: msgs, draft: text, openCase })); }, [username, msgs, text, openCase]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const chooseImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImageError(''); setAttachment(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Pilih gambar JPG, PNG, atau WebP.'); return;
    }
    if (!file.size || file.size > 2 * 1024 * 1024) {
      setImageError('Gambar harus berisi data dan berukuran maksimal 2 MB.'); return;
    }
    setReadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachment({ name: file.name, image: { mimeType: file.type, data: reader.result.slice(reader.result.indexOf(',') + 1) } });
      else setImageError('Gambar tidak dapat dibaca. Pilih ulang file.');
      setReadingImage(false);
    };
    reader.onerror = () => { setImageError('Gambar tidak dapat dibaca. Pilih ulang file.'); setReadingImage(false); };
    reader.readAsDataURL(file);
  };

  const send = async (t: string) => {
    const m = t.trim() || (attachment ? 'Jelaskan kondisi yang terlihat pada gambar ini.' : '');
    if (!m || sending.current || readingImage || (attachment && !useLlm)) return;
    const sentAttachment = attachment;
    sending.current = true;
    setText(''); setBusy(true);
    appendMessage({ from: 'user', text: m, image: sentAttachment?.image, imageName: sentAttachment?.name });
    try {
      const r = await api.chat(m, openCase, useLlm, msgs.slice(-8).map((item) => ({ from: item.from, text: item.text.slice(0, 1500) })), sentAttachment?.image);
      setAttachment(null); setImageError('');
      const warn = r.llm_error ? `\n\nJawaban AI lengkap sedang gagal (${r.llm_error}). Ini jawaban dari mode biasa.` : '';
      appendMessage({ from: 'agent', text: r.reply + warn, case: r.case, actionSummary: r.action_summary, actionSummaryError: r.action_summary_error });
      setOpenCase(r.case?.id ?? openCase);
      onChanged();
    } catch (e: unknown) {
      setText(m);
      appendMessage({ from: 'agent', text: [`Terjadi kesalahan: ${errorMessage(e)}`, SAFETY].join('\n\n') });
    } finally { sending.current = false; setBusy(false); }
  };

  return (
    <div className="page" style={{ maxWidth: 860 }}>
      <div className="page-head"><div><h1>Tanya asisten</h1><p>Ceritakan gejala mesin atau tanyakan isi manual. Laporan Anda tercatat bersama data sensornya.</p></div></div>
      <div className="row wrap"><button type="button" className="btn sm" disabled={busy || readingImage} onClick={() => setConfirmClear(true)}>Percakapan baru</button></div>
      {storageFailed && <div className="notice warn" role="status">Browser tidak mengizinkan penyimpanan riwayat. Percakapan hanya bertahan selama halaman terbuka.</div>}
      <div className="card chat">
        <div className="msgs" role="log" aria-label="Percakapan asisten" aria-live="polite" aria-relevant="additions text">
          {msgs.map((m, i) => (
            <div key={i} className={`msg ${m.from}`}>
              {m.image && <img className="chat-image" src={`data:${m.image.mimeType};base64,${m.image.data}`} alt={`Lampiran ${m.imageName ?? 'gambar'}`} />}
              {m.imageName && <span className="chat-image-name">{m.imageName}{!m.image && ' (gambarnya tidak lagi disimpan)'}</span>}
              {m.from === 'agent' ? <div className="markdown"><Markdown skipHtml components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{translateReply(m.text)}</Markdown></div> : m.text}
              {m.actionSummary && <ChatActionSummary summary={m.actionSummary} onOpenCase={onOpenCase} />}
              {m.actionSummaryError && <p className="notice warn" role="status">{m.actionSummaryError}</p>}
              {m.case?.plan?.citation && (
                <div className="citations" aria-label="Sumber jawaban">
                  <span className="citations-label">Sumber</span>
                  <button type="button" className="citation-chip" title={m.case.plan.citation} onClick={() => onOpenCase(m.case!.id)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" /></svg>
                    <span>{m.case.plan.citation}</span>
                  </button>
                </div>
              )}
              {(m.case || m.caseId) && (
                <div style={{ marginTop: 8 }} className="row wrap">
                  {m.case && <>{!m.actionSummary && <CaseBadge status={m.case.status} />}<RiskBadge risk={m.case.risk} /></>}
                  {!m.actionSummary && <button className="btn sm" onClick={() => onOpenCase((m.case?.id ?? m.caseId)!)}>Buka masalah {m.case?.id ?? m.caseId}</button>}
                </div>
              )}
              {m.from === 'agent' && (m.case?.pump_id || onReportDanger) && <div className="row wrap msg-actions">
                {onReportDanger && <button type="button" className="btn sm danger" onClick={onReportDanger}>Laporkan bahaya</button>}
                {(m.case?.pump_id || (units.length > 0 && msgs.slice(0, i).some((item) => item.from === 'user'))) && <ReviewButton pumpId={m.case?.pump_id} units={units} question={msgs.slice(0, i).reverse().find((item) => item.from === 'user')?.text.slice(0, 500) ?? ''} />}
              </div>}
            </div>
          ))}
          {busy && <div className="msg agent sub">Asisten sedang mencari jawaban…</div>}
          {slow && <div className="msg agent" role="alert">{SAFETY}</div>}
          <div ref={end} />
        </div>
        <div className="chips">{QUESTIONS.map((s) => <button key={s} type="button" className="chip" disabled={busy || readingImage || !!attachment} onClick={() => send(s)}>{s}</button>)}
          {EXAMPLES.map((s) => <button key={s} type="button" className="chip" disabled={busy || readingImage} aria-label={`Isi contoh laporan: ${s}`} onClick={() => { setText(s); input.current?.focus(); }}>Contoh laporan: {s}</button>)}</div>
        <div className="chat-attachment-area">
          {attachment && <div className="chat-attachment"><img src={`data:${attachment.image.mimeType};base64,${attachment.image.data}`} alt="Pratinjau lampiran" /><span>{attachment.name}</span><button type="button" className="btn sm" disabled={busy} onClick={() => { setAttachment(null); setImageError(''); }}>Hapus gambar</button></div>}
          {imageError && <p className="notice bad" role="alert">{imageError}</p>}
          {(readingImage || !useLlm) && <p className="sub" id="chat-image-help">{readingImage ? 'Membaca gambar…' : 'Nyalakan Jawaban AI lengkap di pengaturan untuk mengirim gambar.'}</p>}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Unggah gambar" aria-describedby={readingImage || !useLlm ? 'chat-image-help' : undefined} hidden disabled={busy || readingImage || !useLlm} onChange={chooseImage} />
          <button type="button" className="btn" disabled={busy || readingImage || !useLlm} onClick={() => fileInput.current?.click()}>Tambah gambar</button>
          <input ref={input} className="input" aria-label="Pesan untuk asisten" maxLength={8000} disabled={busy} placeholder="Tulis keluhan atau pertanyaan lanjutan…" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn primary" disabled={busy || readingImage || (!text.trim() && !attachment) || (!!attachment && !useLlm)}>Kirim</button>
        </form>
      </div>
      {confirmClear && <ConfirmDialog title="Mulai percakapan baru?" description="Riwayat percakapan sesi ini dihapus. Masalah dan perintah kerja tetap tersimpan." confirmLabel="Hapus percakapan" onCancel={() => setConfirmClear(false)} onConfirm={() => { setMsgs([]); setText(''); setAttachment(null); setImageError(''); setOpenCase(null); setConfirmClear(false); }} />}
    </div>
  );
}
