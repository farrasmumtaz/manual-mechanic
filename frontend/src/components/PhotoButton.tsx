import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadPhoto, PHOTO_TYPES, saveAvatar, useAvatar } from '../avatar';
import type { AuthUser } from '../types';
import { errorMessage } from '../usePolling';
import Avatar from './Avatar';
import PhotoCrop from './PhotoCrop';
import Sheet from './Sheet';

/** The account photo as a button; it opens a popup to choose, position or remove the photo. */
export default function PhotoButton({ user, large = false }: { user: AuthUser; large?: boolean }) {
  const photo = useAvatar(user.username);
  const [open, setOpen] = useState(false);
  const label = photo ? 'Ganti foto profil' : 'Tambah foto profil';
  return <>
    <button type="button" className="photo-button" aria-label={label} title={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Avatar user={user} large={large} />
      <span className="photo-badge" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" /><circle cx="12" cy="13" r="3.5" /></svg></span>
    </button>
    {/* On the page body, because the blurred top bar would otherwise trap a full-screen popup inside it. */}
    {open && createPortal(<PhotoDialog user={user} onClose={() => setOpen(false)} />, document.body)}
  </>;
}

function PhotoDialog({ user, onClose }: { user: AuthUser; onClose: () => void }) {
  const photo = useAvatar(user.username);
  const file = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const store = (next: string | null) => {
    if (saveAvatar(user.username, next)) { setError(''); return true; }
    setError('Foto tidak bisa disimpan di perangkat ini. Kosongkan penyimpanan browser lalu coba lagi.');
    return false;
  };
  const choose = async (chosen: File) => {
    setBusy(true); setError('');
    try { setImage(await loadPhoto(chosen)); } catch (failure: unknown) { setError(errorMessage(failure)); } finally { setBusy(false); }
  };
  return <Sheet title={image ? 'Atur foto' : 'Foto profil'} closeLabel={null} onClose={onClose}>
    {error && <div className="notice bad" role="alert">{error}</div>}
    {image ? <PhotoCrop image={image} onBack={() => setImage(null)} onSave={(next) => { if (store(next)) onClose(); else setImage(null); }} /> : <>
      <div className="photo-now"><Avatar user={user} large /></div>
      <p className="sub">JPG, PNG, atau WebP, maksimal 10 MB. Foto hanya tersimpan di perangkat ini dan belum terlihat oleh rekan tim.</p>
      <div className="profile-actions">
        <button type="button" className="btn primary" disabled={busy} onClick={() => file.current?.click()}>Pilih dari file</button>
        <input ref={file} type="file" hidden aria-label="Pilih foto profil" accept={PHOTO_TYPES.join(',')} onChange={(event) => {
          const chosen = event.target.files?.[0];
          event.target.value = ''; // the same file can be chosen again
          if (chosen) void choose(chosen);
        }} />
        {photo && <button type="button" className="btn" disabled={busy} onClick={() => store(null)}>Hapus foto</button>}
        <button type="button" className="btn" onClick={onClose}>Batal</button>
      </div>
    </>}
  </Sheet>;
}
