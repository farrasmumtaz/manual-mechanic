import { useRef, useState } from 'react';
import { api } from '../api';
import { canSupervise, type Role } from '../types';
import { errorMessage, RequestState, usePolling } from '../usePolling';
import { useUnsavedChanges } from '../useUnsavedChanges';
import PasswordInput from './PasswordInput';
import ConfirmDialog from './ConfirmDialog';
import { Badge, Empty } from './ui';
import { translateList } from '../i18n/translate';

export default function TeamManagement({ role }: { role: Role }) {
  const enabled = canSupervise(role);
  const result = usePolling(api.team, 60000, enabled, ['team']);
  const [kind, setKind] = useState<'teknisi' | 'supervisor'>('teknisi');
  const [name, setName] = useState(''), [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [skill, setSkill] = useState('mekanik'), [level, setLevel] = useState('junior');
  const [profileId, setProfileId] = useState(''), [account, setAccount] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [deactivate, setDeactivate] = useState<string | null>(null);
  const pending = useRef(false);
  useUnsavedChanges(!!name || !!username || !!password || !!profileId || !!account || busy);
  const run = async (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try { await action(); await result.refresh(); }
    catch (failure: unknown) { setError(errorMessage(failure)); }
    finally { pending.current = false; setBusy(false); }
  };
  const unlinked = result.data?.technicians.filter(t => !t.user) ?? [];
  if (!enabled) return <div className="page"><p className="notice warn" role="alert">Halaman ini hanya tersedia untuk owner atau supervisor.</p></div>;
  const team = result.data?.technicians ?? [], bosses = result.data?.supervisors.filter(a => a.active) ?? [];
  const missing = !name.trim() || username.trim().length < 3 || !password ? 'Isi nama, nama pengguna, dan kata sandi dulu.' : password.length < 12 ? `Kata sandi kurang ${12 - password.length} karakter.` : '';
  const roleCard = (value: 'teknisi' | 'supervisor', label: string, text: string) => <label className={`choice${kind === value ? ' is-on' : ''}`}><input type="radio" name="kind" checked={kind === value} onChange={() => setKind(value)} /><span><b>{label}</b><small>{text}</small></span></label>;
  return <div className="page">
    <div className="page-head"><div><h1>Kelola tim</h1><p>{!result.data ? 'Memuat anggota tim…' : `${team.length} teknisi${role === 'owner' ? ` dan ${bosses.length} supervisor` : ''}.${unlinked.length ? ` ${unlinked.length} teknisi belum punya akun untuk masuk.` : ''}`}</p></div></div>
    <RequestState {...result} retry={result.refresh} />
    {error && <div className="notice bad" role="alert">{error}</div>}
    {message && <div className="notice ok" role="status">{message}</div>}
    <div className="team-grid"><div className="tasks-main">
      <section className="card card-b"><h2>Teknisi</h2>{result.data && !team.length && <Empty>Belum ada teknisi. Tambahkan anggota pertama lewat formulir.</Empty>}
        <ul className="task-list">{team.map(t => <li key={t.id}><div className="person-row"><div><div className="row wrap"><strong>{t.name}</strong>{!t.user ? <Badge tone="warn">Belum punya akun</Badge> : !t.user.active ? <Badge tone="info">Akun nonaktif</Badge> : <Badge tone={t.available ? 'ok' : 'run'}>{t.available ? 'Tersedia' : 'Sedang bertugas'}</Badge>}</div><p className="sub">{translateList([t.skill === 'listrik' ? 'Ahli listrik' : t.skill === 'mekanik' ? 'Ahli mekanik' : t.skill, t.level, t.user && `@${t.user.username}`])}</p></div>
          {!t.user && profileId !== t.id && !!result.data?.accounts.length && <button type="button" className="btn" disabled={busy} aria-label={`Hubungkan akun ${t.name}`} onClick={() => { setProfileId(t.id); setAccount(''); }}>Hubungkan akun</button>}</div>
          {!t.user && profileId === t.id && <form className="row wrap" onSubmit={event => { event.preventDefault(); void run(async () => { await api.linkTechnician(profileId, account); setProfileId(''); setAccount(''); setMessage(`${t.name} sekarang bisa masuk dan menerima tugas.`); }); }}>
            <label className="field">Akun milik {t.name}<select className="sel" required value={account} onChange={e => setAccount(e.target.value)}><option value="">Pilih akun</option>{result.data?.accounts.map(a => <option value={a.username} key={a.username}>{a.name ?? a.username} (@{a.username})</option>)}</select></label>
            <button className="btn primary" disabled={busy || !account}>Simpan</button><button type="button" className="btn" onClick={() => setProfileId('')}>Batal</button></form>}</li>)}</ul></section>
      {role === 'owner' && <section className="card card-b"><h2>Supervisor</h2>{result.data && !result.data.supervisors.length && <Empty>Belum ada akun supervisor.</Empty>}<ul className="task-list">{result.data?.supervisors.map(a => <li key={a.username} className="person-row"><div><div className="row wrap"><strong>{a.name ?? a.username}</strong><Badge tone={a.active ? 'ok' : 'info'}>{a.active ? 'Aktif' : 'Nonaktif'}</Badge></div><p className="sub">@{a.username}</p></div>{a.active && <button type="button" className="btn" disabled={busy} aria-label={`Nonaktifkan ${a.username}`} onClick={() => setDeactivate(a.username)}>Nonaktifkan</button>}</li>)}</ul></section>}
    </div>
      <section className="card card-b"><h2>Tambah anggota</h2>
        <form onSubmit={event => { event.preventDefault(); if (missing) return; void run(async () => {
          const body = { name: name.trim(), username: username.trim(), password };
          if (kind === 'supervisor' && role === 'owner') await api.createSupervisor(body);
          else await api.createTechnician({ ...body, skill, level });
          setName(''); setUsername(''); setPassword(''); setMessage(`Akun ${body.username} berhasil dibuat.`);
        }); }}><fieldset className="form-stack" disabled={busy}>
          {role === 'owner' ? <fieldset className="choices"><legend>Perannya apa?</legend>{roleCard('teknisi', 'Teknisi', 'Mengerjakan perbaikan dan mengirim laporan.')}{roleCard('supervisor', 'Supervisor', 'Memutuskan masalah dan membagi tugas.')}</fieldset> : <p className="sub">Anda bisa menambah teknisi. Supervisor hanya bisa dibuat oleh owner.</p>}
          <label className="field">Nama lengkap<input className="input" required maxLength={100} autoComplete="off" value={name} onChange={e => setName(e.target.value)} /></label>
          <label className="field">Nama pengguna untuk masuk<input className="input" required minLength={3} maxLength={100} pattern="[a-zA-Z0-9_.\-]+" title="Huruf, angka, titik, garis bawah, atau tanda hubung" autoComplete="off" autoCapitalize="none" value={username} onChange={e => setUsername(e.target.value)} /></label>
          <label className="field">Kata sandi awal<PasswordInput required minLength={12} maxLength={256} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
          <p className="sub">Minimal 12 karakter. Berikan langsung ke orangnya, jangan lewat grup.</p>
          {kind === 'teknisi' && <>
            <label className="field">Keahlian<select className="sel" value={skill} onChange={e => setSkill(e.target.value)}><option value="mekanik">Mekanik</option><option value="listrik">Listrik</option></select></label>
            <label className="field">Tingkat<select className="sel" value={level} onChange={e => setLevel(e.target.value)}><option value="junior">Junior</option><option value="senior">Senior</option></select></label>
          </>}
          <button className="btn primary big" disabled={busy || !!missing}>{busy ? 'Menyimpan…' : `Buat akun ${kind}`}</button>
          {missing && <p className="sub">{missing}</p>}
        </fieldset></form>
      </section>
    </div>
    {deactivate && <ConfirmDialog title="Nonaktifkan supervisor?" description={`Akun ${deactivate} akan keluar dan tidak bisa login kembali.`} confirmLabel="Nonaktifkan akun" onCancel={() => setDeactivate(null)} onConfirm={() => { const target = deactivate; setDeactivate(null); void run(async () => { await api.deactivateSupervisor(target); setMessage(`Akun ${target} dinonaktifkan.`); }); }} />}
  </div>;
}
