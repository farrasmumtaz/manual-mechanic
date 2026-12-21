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
  return <main className="auth auth-saas">
    <section className="auth-panel">
      <div className="auth-inner">
        <div className="auth-logo"><BrandMark size={32} /><span>ManualMechanic</span></div>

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

    <aside className="auth-brand" aria-hidden="true">
      <div className="auth-brand-grid" />
      <span className="auth-glow auth-glow-a" />
      <span className="auth-glow auth-glow-b" />

      <div className="auth-showcase">
        <div className="auth-brand-mark"><BrandMark size={40} /><span>ManualMechanic</span></div>
        <p className="auth-brand-line">Manual perawatan, data sensor, dan suku cadang mesin dalam satu tempat.</p>

        <div className="auth-preview-stack">
          <div className="auth-preview-card">
            <div className="auth-preview-head">
              <span className="auth-preview-dot" />
              <span className="auth-preview-bar w-32" />
              <span className="auth-preview-pill" />
            </div>
            <div className="auth-preview-kpis">
              <div className="auth-preview-kpi">
                <span className="auth-preview-bar w-14 muted" />
                <span className="auth-preview-val" />
                <span className="auth-preview-trend" />
              </div>
              <div className="auth-preview-kpi">
                <span className="auth-preview-bar w-16 muted" />
                <span className="auth-preview-val short" />
                <span className="auth-preview-trend ok" />
              </div>
              <div className="auth-preview-kpi">
                <span className="auth-preview-bar w-12 muted" />
                <span className="auth-preview-val" />
                <span className="auth-preview-trend warn" />
              </div>
            </div>
            <svg className="auth-preview-chart" viewBox="0 0 360 112" fill="none">
              <defs>
                <linearGradient id="mm-chart-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="28" x2="360" y2="28" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 4" />
              <line x1="0" y1="60" x2="360" y2="60" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 4" />
              <line x1="0" y1="92" x2="360" y2="92" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 4" />
              <path d="M0 84 C34 78, 52 54, 88 58 C124 62, 144 34, 180 40 C216 46, 236 24, 272 28 C308 32, 330 16, 360 12 L360 112 L0 112 Z" fill="url(#mm-chart-fill)" />
              <path d="M0 84 C34 78, 52 54, 88 58 C124 62, 144 34, 180 40 C216 46, 236 24, 272 28 C308 32, 330 16, 360 12" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="180" cy="40" r="4" fill="#0B2545" stroke="#38BDF8" strokeWidth="2.2" />
              <circle cx="272" cy="28" r="4" fill="#0B2545" stroke="#60A5FA" strokeWidth="2.2" />
              <circle cx="360" cy="12" r="4" fill="#38BDF8" />
            </svg>
            <div className="auth-preview-rows">
              <div className="auth-preview-row"><span className="auth-preview-sq" /><span className="auth-preview-bar w-40" /><span className="auth-preview-chip" /></div>
              <div className="auth-preview-row"><span className="auth-preview-sq cobalt" /><span className="auth-preview-bar w-32" /><span className="auth-preview-chip ok" /></div>
            </div>
          </div>

          <div className="auth-preview-float">
            <div className="auth-float-bars">
              <span style={{ height: '38%' }} />
              <span style={{ height: '64%' }} />
              <span style={{ height: '48%' }} />
              <span style={{ height: '82%' }} />
              <span style={{ height: '94%' }} />
              <span style={{ height: '72%' }} />
            </div>
            <div className="auth-float-meta">
              <span className="auth-preview-bar w-20" />
              <span className="auth-preview-bar w-14 muted" />
            </div>
          </div>
        </div>
      </div>
    </aside>
  </main>;
}

function BrandMark({ size }: { size: number }) {
  return <img className="auth-mark" src="/logo-mark.svg" width={size} height={size} alt="" aria-hidden="true" />;
}
