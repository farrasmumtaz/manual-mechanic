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
import LanguageSelect from './components/LanguageSelect';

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
  const [forgotOpen, setForgotOpen] = useState(false);
  const [step, setStep] = useState<'login' | 'demo'>('login');
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const goToStep = (next: 'login' | 'demo') => { focusStep.current = true; setError(''); setStep(next); };
  useEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    stepHeading.current?.focus();
  }, [step]);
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
  return <main className="auth auth-light">
    <aside className="auth-brand" aria-hidden="true">
      <div className="auth-brand-top">
        <div className="auth-brand-mark"><BrandMark size={30} /><span>ManualMechanic</span></div>
      </div>

      <div className="auth-showcase">
        <p className="auth-brand-line">Manual perawatan, data sensor, dan suku cadang mesin dalam satu tempat.</p>

        {/* Light-mode dashboard window mockup matching ManualMechanic's shell UI */}
        <div className="dash-mock">
          <div className="dash-mock-bar">
            <span className="dash-dot" /><span className="dash-dot" /><span className="dash-dot" />
            <div className="dash-mock-url" />
          </div>
          <div className="dash-mock-body">
            {/* Floating icon rail matching .rail-line in industrial.css */}
            <div className="dash-rail">
              <span className="dash-rail-item active" />
              <span className="dash-rail-item" />
              <span className="dash-rail-item" />
              <span className="dash-rail-item" />
              <span className="dash-rail-item" />
              <span className="dash-rail-avatar" />
            </div>

            <div className="dash-main">
              {/* Topbar */}
              <div className="dash-topbar">
                <BrandMark size={20} />
                <span className="dash-skel w-24 h-3" />
                <span className="dash-search" />
                <span className="dash-chip-btn" />
              </div>

              {/* KPI strip */}
              <div className="dash-kpis">
                <div className="dash-kpi">
                  <span className="dash-skel w-12 h-2 muted" />
                  <span className="dash-skel w-16 h-4 dark" />
                  <span className="dash-pill blue" />
                </div>
                <div className="dash-kpi">
                  <span className="dash-skel w-14 h-2 muted" />
                  <span className="dash-skel w-12 h-4 dark" />
                  <span className="dash-pill green" />
                </div>
                <div className="dash-kpi">
                  <span className="dash-skel w-10 h-2 muted" />
                  <span className="dash-skel w-14 h-4 dark" />
                  <span className="dash-pill amber" />
                </div>
              </div>

              {/* Main grid: trend chart card + unit list */}
              <div className="dash-grid">
                <div className="dash-card">
                  <div className="dash-card-head">
                    <span className="dash-skel w-20 h-2.5 dark" />
                    <span className="dash-pill blue" />
                  </div>
                  <svg className="dash-chart" viewBox="0 0 260 96" fill="none">
                    <defs>
                      <linearGradient id="mm-dash-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line x1="0" y1="24" x2="260" y2="24" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="0" y1="52" x2="260" y2="52" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="0" y1="80" x2="260" y2="80" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <path d="M0 74 C28 68, 42 46, 70 50 C98 54, 114 28, 146 34 C178 40, 198 18, 226 22 C244 25, 252 15, 260 12 L260 96 L0 96 Z" fill="url(#mm-dash-grad)" />
                    <path d="M0 74 C28 68, 42 46, 70 50 C98 54, 114 28, 146 34 C178 40, 198 18, 226 22 C244 25, 252 15, 260 12" stroke="#1D4ED8" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="146" cy="34" r="3.5" fill="#fff" stroke="#1D4ED8" strokeWidth="2" />
                    <circle cx="226" cy="22" r="3.5" fill="#fff" stroke="#2563EB" strokeWidth="2" />
                  </svg>
                </div>

                <div className="dash-card dash-list">
                  <span className="dash-skel w-16 h-2.5 dark" />
                  <div className="dash-row"><span className="dash-badge blue" /><span className="dash-skel w-20 h-2" /><span className="dash-dot-sm ok" /></div>
                  <div className="dash-row"><span className="dash-badge sky" /><span className="dash-skel w-16 h-2" /><span className="dash-dot-sm ok" /></div>
                  <div className="dash-row"><span className="dash-badge slate" /><span className="dash-skel w-20 h-2" /><span className="dash-dot-sm warn" /></div>
                  <div className="dash-row"><span className="dash-badge blue" /><span className="dash-skel w-14 h-2" /><span className="dash-dot-sm ok" /></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>

    <section className="auth-panel">
      <div className="auth-inner">
        {/* Pure company logo ONLY above heading — no text label */}
        <div className="auth-logo-pure"><BrandMark size={44} /></div>

        {step === 'demo' ? <>
          <button type="button" className="auth-back" disabled={busy} onClick={() => goToStep('login')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            Kembali ke halaman masuk
          </button>

          <header className="auth-head">
            <h1 ref={stepHeading} tabIndex={-1}>Pilih contoh keadaan</h1>
            <p>Coba aplikasi dengan data latihan. Semua peran bisa dicoba, dan tidak ada mesin atau supplier sungguhan yang terpengaruh.</p>
          </header>

          <form className="auth-form" onSubmit={(e) => { e.preventDefault(); void startDemo(); }}>
            <fieldset className="auth-options" disabled={busy}>
              <legend className="sr-only">Contoh keadaan</legend>
              {DEMO_SCENARIOS.map((s) => <label key={s.id} className="auth-option">
                <input type="radio" name="demo-scenario" value={s.id} checked={demoScenario === s.id} onChange={() => setDemoScenario(s.id)} />
                <span>{s.label}</span>
              </label>)}
            </fieldset>
            {error && <div className="notice bad" role="alert">{error}</div>}
            <button className="auth-btn" disabled={busy || loggingOut}>{busy ? 'Menyiapkan demo…' : 'Mulai demo'}</button>
          </form>
        </> : <>
        <header className="auth-head">
          <h1 ref={stepHeading} tabIndex={-1}>Selamat datang kembali</h1>
          <p>Masuk untuk melanjutkan pekerjaan perawatan mesin.</p>
        </header>

        <RequestState {...session} retry={session.refresh} showUpdated={false} />

        <form className="auth-form" onSubmit={async (e) => {
          e.preventDefault(); if (submitting.current) return;
          submitting.current = true; setBusy(true); setError('');
          try { await queryClient.cancelQueries({ queryKey: ['session'] }); const value = await api.login(username.trim(), password); clearPrivateCache(); writeLocation('/', true); identity.current = value.user ? `${value.user.username}:${value.user.role}` : null; queryClient.setQueryData(['session'], value); setLoggedOut(false); setPassword(''); publishSessionChange(); await session.refresh(); } catch (failure: unknown) { setError(errorMessage(failure)); } finally { submitting.current = false; setBusy(false); }
        }}>
          <div className="auth-field">
            <label htmlFor="login-username">Nama pengguna</label>
            <input id="login-username" className="input" placeholder="Masukkan nama pengguna" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={100} disabled={busy} value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="auth-field">
            <label htmlFor="login-password">Kata sandi</label>
            <PasswordInput id="login-password" placeholder="Masukkan kata sandi" autoComplete="current-password" required maxLength={256} disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="auth-row">
            <button type="button" className="auth-link" aria-expanded={forgotOpen} aria-controls="login-forgot" onClick={() => setForgotOpen((open) => !open)}>Lupa kata sandi?</button>
          </div>
          {forgotOpen && <p id="login-forgot" className="auth-hint">Hubungi owner atau supervisor Anda untuk mengatur ulang kata sandi. Kata sandi belum bisa diganti sendiri dari halaman ini.</p>}
          {error && <div className="notice bad" role="alert">{error}</div>}
          <button className="auth-btn" disabled={busy || loggingOut || !username.trim() || !password}>{loggingOut ? 'Menyiapkan sesi…' : busy ? 'Memeriksa…' : 'Masuk'}</button>
        </form>

        <div className="auth-or"><span>Atau</span></div>

        <button type="button" className="auth-btn ghost" disabled={busy || loggingOut} onClick={() => goToStep('demo')}>Coba demo</button>

        <p className="auth-foot">Belum punya akun? <span>Minta ke owner atau supervisor.</span></p>
        </>}
        <div className="auth-language"><LanguageSelect /></div>
      </div>
    </section>
  </main>;
}

function BrandMark({ size }: { size: number }) {
  return <img className="auth-mark" src="/logo-mark.svg" width={size} height={size} alt="" aria-hidden="true" />;
}
