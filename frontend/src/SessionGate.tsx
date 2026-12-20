import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import PasswordInput from './components/PasswordInput';
import { clearChats } from './chatSession';
import { canLeavePage } from './useUnsavedChanges';
import type { AuthUser, DemoScenario, DemoSessionInfo } from './types';
import { errorMessage, RequestState, usePolling } from './usePolling';
import { clearPrivateCache, queryClient } from './queryClient';
import { publishSessionChange, subscribeSessionChange } from './sessionSync';
import { writeLocation } from './location';
import { useSessionActivity } from './useSessionActivity';

const DEMO_SCENARIOS: Array<{ id: DemoScenario; label: string }> = [
  { id: 'normal_procurement', label: 'Stok gudang habis, harus membeli' },
  { id: 'stock_sufficient', label: 'Stok gudang masih cukup' },
  { id: 'invalid_sensor', label: 'Data sensor bermasalah' },
  { id: 'ambiguous_part', label: 'Suku cadang belum diketahui' },
  { id: 'offer_expired', label: 'Penawaran supplier kedaluwarsa' },
  { id: 'telegram_failure', label: 'Pemberitahuan ke supplier gagal' },
];

export default function SessionGate({
  children,
}: {
  children: (
    user: AuthUser | null,
    logout: (serverAlreadyClosed?: boolean) => Promise<void>,
    loggingOut: boolean,
    demoSession: DemoSessionInfo | null,
    refreshDemo: () => Promise<void>,
  ) => ReactNode;
}) {
  const identity = useRef<string | null>(null);
  const [demoSession, setDemoSession] = useState<DemoSessionInfo | null>(null);
  const [demoScenario, setDemoScenario] = useState<DemoScenario>('normal_procurement');

  const refreshDemo = useCallback(async () => {
    try {
      const res = await api.demoCurrent();
      setDemoSession(res.active ? res.session : null);
    } catch {
      setDemoSession(null);
    }
  }, []);

  const loadSession = useCallback(async (signal: AbortSignal) => {
    const value = await api.session(signal);
    const next = value.user ? `${value.user.username}:${value.user.role}` : null;
    if (next !== identity.current) { clearPrivateCache(); identity.current = next; }
    return value;
  }, []);
  const session = usePolling(loadSession, 30000, true, ['session'], 0);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);
  useSessionActivity(session.data, !loggedOut && !!session.data?.enabled && !demoSession);
  const submitting = useRef(false);

  useEffect(() => { void refreshDemo(); }, [refreshDemo]);
  useEffect(() => {
    const expired = () => { clearPrivateCache(); clearChats(); setLoggedOut(true); setDemoSession(null); setError('Sesi berakhir. Silakan masuk kembali.'); queryClient.setQueryData(['session'], { enabled: true, user: null }); };
    const updated = () => { void session.refresh(); };
    window.addEventListener('session-expired', expired); window.addEventListener('session-updated', updated);
    return () => { window.removeEventListener('session-expired', expired); window.removeEventListener('session-updated', updated); };
  }, [session.refresh]);
  useEffect(() => subscribeSessionChange(() => {
    clearPrivateCache(); clearChats(); setLoggedOut(true); setError('');
    void queryClient.cancelQueries({ queryKey: ['session'] }).then(async () => {
      queryClient.setQueryData(['session'], { enabled: true, user: null });
      await session.refresh(); setLoggedOut(false);
    });
  }), [session.refresh]);
  const logout = async (serverAlreadyClosed = false, confirmed = false) => {
    if (submitting.current) return;
    if (!serverAlreadyClosed && !confirmed && !canLeavePage(() => { void logout(serverAlreadyClosed, true); })) return;
    submitting.current = true;
    setLoggingOut(true); setError('');
    try {
      await queryClient.cancelQueries({ queryKey: ['session'] });
      if (demoSession) {
        await api.demoExit();
        setDemoSession(null);
      } else if (!serverAlreadyClosed) {
        await api.logout();
      }
      clearPrivateCache(); clearChats(); setLoggedOut(true); setPassword('');
      queryClient.setQueryData(['session'], { enabled: true, user: null });
      publishSessionChange();
      await session.refresh();
    } catch (e: unknown) { setError(errorMessage(e)); } finally { submitting.current = false; setLoggingOut(false); }
  };

  const startDemo = async () => {
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError('');
    try {
      const created = await api.demoStart(demoScenario);
      clearPrivateCache();
      setDemoSession(created);
      setLoggedOut(false);
      writeLocation('/', true);
    } catch (failure: unknown) {
      setError(errorMessage(failure));
    } finally {
      submitting.current = false; setBusy(false);
    }
  };

  if (!session.data) return <div className="page"><RequestState {...session} retry={session.refresh} /></div>;
  if (!session.data.enabled || (session.data.user && !loggedOut) || demoSession) {
    const effectiveUser: AuthUser | null = session.data.user && !loggedOut
      ? session.data.user
      : demoSession
        ? { username: `demo-${demoSession.active_role}`, role: (demoSession.active_role === 'supervisor' ? 'supervisor' : 'teknisi'), name: `Sesi Demo (${demoSession.id})` }
        : null;
    return <>
      {session.error && <div className="page"><RequestState {...session} retry={session.refresh} /></div>}
      {error && <div className="page"><div className="notice bad" role="alert">{error}</div></div>}
      {children(effectiveUser, logout, loggingOut, demoSession, refreshDemo)}
    </>;
  }
  return <main className="login-page">
    <form className="card card-b login-form" onSubmit={async (e) => {
      e.preventDefault(); if (submitting.current) return;
      submitting.current = true; setBusy(true); setError('');
      try { await queryClient.cancelQueries({ queryKey: ['session'] }); const value = await api.login(username.trim(), password); clearPrivateCache(); writeLocation('/', true); identity.current = value.user ? `${value.user.username}:${value.user.role}` : null; queryClient.setQueryData(['session'], value); setLoggedOut(false); setPassword(''); publishSessionChange(); await session.refresh(); } catch (failure: unknown) { setError(errorMessage(failure)); } finally { submitting.current = false; setBusy(false); }
    }}>
      <h1>Masuk ke ManualMechanic</h1>
      <RequestState {...session} retry={session.refresh} showUpdated={false} />
      <label className="field">Nama pengguna<input className="input" autoComplete="username" required maxLength={100} disabled={busy} value={username} onChange={(e) => setUsername(e.target.value)} /></label>
      <div className="field"><label htmlFor="login-password">Kata sandi</label><PasswordInput id="login-password" autoComplete="current-password" required maxLength={256} disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      {error && <div className="notice bad" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy || loggingOut || !username.trim() || !password}>{loggingOut ? 'Menyiapkan sesi…' : busy ? 'Memeriksa…' : 'Masuk'}</button>
      <p className="sub">Lupa kata sandi? Hubungi owner atau supervisor Anda. Kata sandi belum bisa diganti sendiri dari halaman ini.</p>

      <hr />
      <div className="demo-entry-box">
        <strong>Belum punya akun? Coba dulu dengan data latihan</strong>
        <p className="sub">Anda bisa mencoba semua peran. Tidak ada mesin atau supplier sungguhan yang terpengaruh.</p>
        <label className="field">Contoh keadaan
          <select className="sel" value={demoScenario} disabled={busy} onChange={(e) => setDemoScenario(e.target.value as DemoScenario)}>
            {DEMO_SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn" disabled={busy || loggingOut} onClick={() => void startDemo()}>
          Coba demo
        </button>
      </div>
    </form>
  </main>;
}
