import { useRef, useState, type FormEvent } from 'react';
import { api } from '../api';
import { loadPhoto, moveAvatar, PHOTO_TYPES, saveAvatar, useAvatar } from '../avatar';
import { roleName } from '../plain';
import type { UserProfile } from '../types';
import { errorMessage, RequestState, usePolling } from '../usePolling';
import { useTheme } from '../useTheme';
import { useUnsavedChanges } from '../useUnsavedChanges';
import Avatar, { displayName } from './Avatar';
import LanguageSelect from './LanguageSelect';
import PasswordInput from './PasswordInput';
import PhotoCrop from './PhotoCrop';
import { EXIT_ICON, Icon, PROFILE_ICONS, type ProfileSection } from './profileSections';

const SECTIONS: [ProfileSection, string][] = [['profil', 'Profil'], ['appearance', 'Tampilan'], ['security', 'Keamanan']];

type Logout = (serverAlreadyClosed?: boolean) => Promise<void>;

/** One request at a time, with its error and success text. */
function useRequest() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const run = async (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (failure: unknown) { setError(errorMessage(failure)); }
    finally { pending.current = false; setBusy(false); }
  };
  const notices = <>
    {error && <div className="notice bad" role="alert">{error}</div>}
    {message && <div className="notice" role="status">{message}</div>}
  </>;
  return { busy, run, setError, setMessage, notices };
}

export default function Profile({ section, onSection, logout, loggingOut }: { section?: string | null; onSection: (section: ProfileSection) => void; logout: Logout; loggingOut: boolean }) {
  const profile = usePolling(api.profile, 300000, true, ['profile'], 300000);
  const user = profile.data;
  const current = SECTIONS.find(([id]) => id === section)?.[0] ?? 'profil';
  return <div className="page profile-page">
    <RequestState {...profile} retry={profile.refresh} showUpdated={false} />
    {user && <div className="profile-layout">
      <aside className="card profile-side">
        <div className="profile-id">
          <Avatar user={user} large />
          <div><h1 translate="no">{displayName(user)}</h1><p translate="no">{user.email}</p><span className="profile-role">{roleName[user.role] ?? user.role}</span></div>
        </div>
        <nav className="profile-nav" aria-label="Bagian profil">
          {SECTIONS.map(([id, label]) => <button key={id} type="button" className="account-item" aria-current={current === id ? 'page' : undefined} onClick={() => onSection(id)}><Icon path={PROFILE_ICONS[id]} /><span>{label}</span></button>)}
          <button type="button" className="account-item is-exit" disabled={loggingOut} aria-busy={loggingOut} onClick={() => void logout()}><Icon path={EXIT_ICON} /><span>{loggingOut ? 'Sedang keluar…' : 'Keluar'}</span></button>
        </nav>
      </aside>
      <div className="profile-main">
        {current === 'profil' && <><PhotoSection user={user} /><AccountSection user={user} disabled={loggingOut} refresh={profile.refresh} /></>}
        {current === 'appearance' && <AppearanceSection />}
        {current === 'security' && <><PasswordSection disabled={loggingOut} logout={logout} /><DeleteSection username={user.username} disabled={loggingOut} logout={logout} /></>}
      </div>
    </div>}
  </div>;
}

function PhotoSection({ user }: { user: UserProfile }) {
  const photo = useAvatar(user.username);
  const file = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const { busy, run, setError, setMessage, notices } = useRequest();
  const store = (next: string | null) => {
    if (!saveAvatar(user.username, next)) { setMessage(''); setError('Foto tidak bisa disimpan di perangkat ini. Kosongkan penyimpanan browser lalu coba lagi.'); return; }
    setError(''); setMessage(next ? 'Foto profil diperbarui.' : 'Foto profil dihapus.');
  };
  return <section className="card card-b"><h2>Foto profil</h2>
    <p className="sub">Foto hanya tersimpan di perangkat ini dan belum terlihat oleh rekan tim.</p>
    {notices}
    <div className="profile-photo">
      <Avatar user={user} large />
      <div>
        <div className="profile-actions">
          <button type="button" className="btn primary" disabled={busy} onClick={() => file.current?.click()}>{photo ? 'Ganti foto' : 'Unggah foto'}</button>
          {photo && <button type="button" className="btn" disabled={busy} onClick={() => store(null)}>Hapus foto</button>}
        </div>
        <p className="sub">JPG, PNG, atau WebP, maksimal 10 MB.</p>
      </div>
      <input ref={file} type="file" hidden aria-label="Pilih foto profil" accept={PHOTO_TYPES.join(',')} onChange={(event) => {
        const chosen = event.target.files?.[0];
        event.target.value = ''; // the same file can be chosen again
        if (chosen) void run(async () => setImage(await loadPhoto(chosen)));
      }} />
    </div>
    {image && <PhotoCrop image={image} onClose={() => setImage(null)} onSave={(next) => { setImage(null); store(next); }} />}
  </section>;
}

function AccountSection({ user, disabled, refresh }: { user: UserProfile; disabled: boolean; refresh: () => Promise<unknown> }) {
  // Filled once: background polling must not overwrite unsaved edits.
  const [saved, setSaved] = useState({ name: user.name ?? '', email: user.email ?? '', username: user.username });
  const [draft, setDraft] = useState(saved);
  const { busy, run, setError, setMessage, notices } = useRequest();
  const dirty = draft.name !== saved.name || draft.email !== saved.email || draft.username !== saved.username;
  useUnsavedChanges(dirty);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      const result = await api.updateProfile({ name: draft.name.trim(), email: draft.email.trim().toLowerCase(), username: draft.username.trim() });
      const fields = { name: result.name ?? '', email: result.email ?? '', username: result.username };
      moveAvatar(saved.username, fields.username);
      setSaved(fields); setDraft(fields);
      setMessage('Profil berhasil disimpan.'); await refresh();
      window.dispatchEvent(new Event('session-updated'));
    });
  };
  return <section className="card card-b"><h2>Informasi akun</h2>
    {dirty && <div className="notice warn" role="status">Ada perubahan yang belum disimpan.</div>}
    {notices}
    <form className="profile-form" onSubmit={save}><fieldset className="is-pair" disabled={busy || disabled}>
      <label className="field">Nama<input className="input" autoComplete="name" required maxLength={100} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
      <label className="field">Email<input className="input" type="email" autoComplete="email" required maxLength={254} value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></label>
      <label className="field">Nama pengguna<input className="input" autoComplete="username" required minLength={3} maxLength={100} pattern="[a-zA-Z0-9_.\-]+" value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} /></label>
      <label className="field">Peran<input className="input" value={roleName[user.role] ?? user.role} readOnly /></label>
      <div className="profile-actions">
        <button className="btn primary" disabled={!draft.name.trim() || !draft.email.trim() || !draft.username.trim()}>Simpan profil</button>
        <button className="btn" type="button" disabled={!dirty} onClick={() => { setDraft(saved); setError(''); setMessage(''); }}>Batalkan perubahan</button>
      </div>
    </fieldset></form>
  </section>;
}

function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  return <section className="card card-b"><h2>Tampilan dan bahasa</h2>
    <p className="sub">Pilihan ini berlaku di perangkat ini.</p>
    <fieldset className="theme-choice"><legend>Tema</legend>
      {([['light', 'Terang'], ['dark', 'Gelap']] as const).map(([id, label]) => <label key={id}>
        <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => setTheme(id)} />
        <span className="theme-sample" data-sample={id} aria-hidden="true"><i /><i /><i /></span><span>{label}</span>
      </label>)}
    </fieldset>
    <div className="profile-language"><LanguageSelect /></div>
  </section>;
}

function PasswordSection({ disabled, logout }: { disabled: boolean; logout: Logout }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const { busy, run, setError, notices } = useRequest();
  useUnsavedChanges(!!current || !!next || !!again);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (next !== again) { setError('Konfirmasi kata sandi tidak cocok.'); return; }
    void run(async () => { await api.changePassword({ currentPassword: current, newPassword: next }); await logout(true); });
  };
  return <section className="card card-b"><h2>Ubah kata sandi</h2>
    <p className="sub">Gunakan minimal 12 karakter. Setelah diubah, Anda keluar dari semua perangkat dan perlu masuk lagi.</p>
    {notices}
    <form className="profile-form" onSubmit={submit}><fieldset disabled={busy || disabled}>
      <div className="field"><label htmlFor="current-password">Kata sandi saat ini</label><PasswordInput id="current-password" autoComplete="current-password" required maxLength={256} value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
      <div className="field"><label htmlFor="new-password">Kata sandi baru</label><PasswordInput id="new-password" autoComplete="new-password" required minLength={12} maxLength={256} value={next} onChange={(e) => setNext(e.target.value)} /></div>
      <div className="field"><label htmlFor="confirm-password">Ulangi kata sandi baru</label><PasswordInput id="confirm-password" autoComplete="new-password" required minLength={12} maxLength={256} value={again} onChange={(e) => setAgain(e.target.value)} /></div>
      <div className="profile-actions"><button className="btn primary">Ubah kata sandi</button></div>
    </fieldset></form>
  </section>;
}

function DeleteSection({ username, disabled, logout }: { username: string; disabled: boolean; logout: Logout }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const { busy, run, setError, notices } = useRequest();
  useUnsavedChanges(!!password || !!confirmation);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirmation !== username) { setError('Ketik nama pengguna untuk mengonfirmasi penghapusan.'); return; }
    void run(async () => { await api.deleteAccount(password); saveAvatar(username, null); await logout(true); });
  };
  return <section className="card card-b danger-zone"><h2>Hapus akun</h2><p className="sub">Akun Anda dihapus selamanya. Riwayat operasional tetap disimpan. Supervisor terakhir tidak dapat dihapus.</p>
    {notices}
    {!open ? <button className="btn danger" type="button" disabled={disabled} onClick={() => setOpen(true)}>Hapus akun</button> :
      <form className="profile-form" onSubmit={submit}><fieldset disabled={busy || disabled}>
        <div className="field"><label htmlFor="delete-password">Kata sandi untuk hapus akun</label><PasswordInput id="delete-password" autoComplete="current-password" required maxLength={256} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <label className="field">Ketik {username} untuk konfirmasi<input className="input" autoComplete="off" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
        <div className="profile-actions"><button className="btn danger" disabled={confirmation !== username}>Hapus akun permanen</button><button className="btn" type="button" onClick={() => { setOpen(false); setPassword(''); setConfirmation(''); setError(''); }}>Batal</button></div>
      </fieldset></form>}
  </section>;
}
