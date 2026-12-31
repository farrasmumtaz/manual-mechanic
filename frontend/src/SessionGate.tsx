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

const DEMO_SCENARIOS: Array<{ id: DemoScenario; label: string; hint: string }> = [
  { id: 'normal_procurement', label: 'Katup rusak, stok habis', hint: 'Bandingkan supplier dan ajukan pembelian.' },
  { id: 'stock_sufficient', label: 'Pompa bocor, stok ada', hint: 'Buat perintah kerja, pilih teknisi, lalu selesaikan.' },
  { id: 'burst_hose', label: 'Selang bocor, oli menyembur', hint: 'Tangani laporan bahaya sampai dinyatakan aman.' },
  { id: 'invalid_sensor', label: 'Sensor getaran mati', hint: 'Diagnosis ditahan sampai sensornya diperiksa.' },
  { id: 'ambiguous_part', label: 'Katup bermasalah, suku cadang belum pasti', hint: 'Pembelian ditahan sampai teknisi memastikan.' },
  { id: 'offer_expired', label: 'Katup rusak, penawaran kedaluwarsa', hint: 'Penawaran lama tidak bisa dipakai membeli.' },
  { id: 'telegram_failure', label: 'Katup rusak, pesan ke supplier gagal', hint: 'Kirim ulang tanpa membuat pesanan ganda.' },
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
  const [wavePhase, setWavePhase] = useState<'idle' | 'ebb' | 'prep' | 'flow'>('idle');
  const waveTimers = useRef<number[]>([]);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const clearWaveTimers = useCallback(() => {
    waveTimers.current.forEach((id) => window.clearTimeout(id));
    waveTimers.current = [];
  }, []);
  useEffect(() => clearWaveTimers, [clearWaveTimers]);
  const goToStep = (next: 'login' | 'demo') => {
    if (next === step || wavePhase !== 'idle') return;
    focusStep.current = true;
    setError('');
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setStep(next);
      return;
    }
    clearWaveTimers();
    setWavePhase('ebb');
    const t1 = window.setTimeout(() => {
      setStep(next);
      setWavePhase('prep');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setWavePhase('flow');
          const t2 = window.setTimeout(() => setWavePhase('idle'), 680);
          waveTimers.current.push(t2);
        });
      });
    }, 390);
    waveTimers.current.push(t1);
  };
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
    // Requests still running at logout come back as 401; that is the logout itself, not an expired session.
    const expired = () => { if (submitting.current || loggedOut) return; clearPrivateCache(); clearChats(); setLoggedOut(true); setDemoSession(null); setError('Sesi berakhir. Silakan masuk kembali.'); queryClient.setQueryData(['session'], { enabled: true, user: null }); };
    const updated = () => { void session.refresh(); };
    window.addEventListener('session-expired', expired); window.addEventListener('session-updated', updated);
    return () => { window.removeEventListener('session-expired', expired); window.removeEventListener('session-updated', updated); };
  }, [session.refresh, loggedOut]);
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

  if (!session.data) return <div className="page"><RequestState {...session} retry={session.refresh} />{session.error && <p className="notice warn"><b>Bila ada bahaya, hentikan mesin bila aman, jauhkan orang, dan hubungi supervisor langsung.</b></p>}</div>;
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
  return <main className="auth auth-light" data-step={step} data-phase={wavePhase}>
    <aside className="auth-brand" aria-hidden="true">
      <div className="auth-silk-bg" />
      <div className="auth-brand-top">
        <div className="auth-brand-mark"><BrandMark size={28} /><span>ManualMechanic</span></div>
      </div>

      {/* Scattered individual floating UI cards drifting smoothly on GPU transform */}
      <div className="auth-scatter">
        {/* Card 1: Top-right mini status */}
        <div className="sc-card sc-1"><div className="cm-card cm-drift-1">
          <div className="cm-kicker"><span className="cm-sq green" /><span>Accumulator</span></div>
          <div className="cm-mini-row"><span className="cm-dot green" /><b>HPU-75</b><span className="cm-pill green">Fresh</span></div>
        </div></div>

        {/* Card 2: Hero stacked bar chart (center-left) */}
        <div className="sc-card sc-2"><div className="cm-card cm-chart-card cm-drift-2">
          <div className="cm-card-head">
            <span className="cm-card-title">HPU-75 · Telemetry</span>
            <span className="cm-dots">⋮</span>
          </div>
          <div className="cm-bars">
            <div className="cm-bar-group">
              <span className="cm-bar-val">182 bar</span>
              <div className="cm-stack">
                <i className="b-sky h-md" />
                <i className="b-blue h-sm" />
                <i className="b-navy h-xs" />
              </div>
              <span className="cm-bar-lbl">Pump</span>
            </div>
            <div className="cm-bar-group">
              <span className="cm-bar-val">168 bar</span>
              <div className="cm-stack">
                <i className="b-green h-lg" />
                <i className="b-amber h-sm" />
                <i className="b-sky h-xs" />
              </div>
              <span className="cm-bar-lbl">Valve</span>
            </div>
            <div className="cm-bar-group">
              <span className="cm-bar-val">194 bar</span>
              <div className="cm-stack">
                <i className="b-blue h-xl" />
                <i className="b-amber h-md" />
                <i className="b-green h-sm" />
              </div>
              <span className="cm-bar-lbl">Cooler</span>
            </div>
          </div>
          <div className="cm-legend">
            <span><i className="b-blue" />Pump</span>
            <span><i className="b-green" />Valve</span>
            <span><i className="b-amber" />Cooler</span>
          </div>
        </div></div>

        {/* Card 3: Pump-01 pressure KPI (upper-right) */}
        <div className="sc-card sc-3"><div className="cm-card cm-kpi-card cm-drift-3">
          <div className="cm-card-head">
            <div className="cm-kicker"><span className="cm-sq blue">bar</span><span>Pump-01</span></div>
            <span className="cm-dots">⋮</span>
          </div>
          <div className="cm-big-num">186 bar</div>
          <div className="cm-meta">
            <span className="cm-pill green">+4.2% ↗</span>
            <span className="cm-sub">HPU-75</span>
          </div>
          <div className="cm-float-badge cobalt">
            <BrandMark size={36} />
          </div>
        </div></div>

        {/* Card 4: Active Units card (lower-left) */}
        <div className="sc-card sc-4"><div className="cm-card cm-kpi-card cm-drift-4">
          <div className="cm-card-head">
            <div className="cm-kicker"><span className="cm-sq violet">3D</span><span>Active Units</span></div>
            <span className="cm-dots">⋮</span>
          </div>
          <div className="cm-big-num">6 / 6</div>
          <div className="cm-meta">
            <span className="cm-pill green">Fresh ↗</span>
            <span className="cm-sub">HPU-55</span>
          </div>
        </div></div>

        {/* Card 5: Purchase Order card (bottom-right) */}
        <div className="sc-card sc-5"><div className="cm-card cm-kpi-card cm-drift-5">
          <div className="cm-card-head">
            <div className="cm-kicker"><span className="cm-sq green">PO</span><span>Purchase Order</span></div>
            <span className="cm-dots">⋮</span>
          </div>
          <div className="cm-big-num">Rp 14.8M</div>
          <div className="cm-meta">
            <span className="cm-pill green">Approved ↗</span>
            <span className="cm-sub">Demo</span>
          </div>
          <div className="cm-float-badge emerald">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
            </svg>
          </div>
        </div></div>

        {/* Card 6: Seal Kit card (mid-right) */}
        <div className="sc-card sc-6"><div className="cm-card cm-drift-1">
          <div className="cm-kicker"><span className="cm-sq amber">SK</span><span>Seal Kit</span></div>
          <div className="cm-mini-row"><b>24 sets</b><span className="cm-pill amber">Low Stock</span></div>
        </div></div>

        {/* Card 7: Manual RAG card (upper-left) */}
        <div className="sc-card sc-7"><div className="cm-card cm-drift-3">
          <div className="cm-kicker"><span className="cm-sq blue">RAG</span><span>Manual RAG</span></div>
          <div className="cm-mini-row"><b>33 chunks</b><span className="cm-pill green">Cited ↗</span></div>
        </div></div>

        {/* Card 8: Work Order card (center bridge filling empty middle space) */}
        <div className="sc-card sc-8"><div className="cm-card cm-kpi-card cm-drift-4">
          <div className="cm-card-head">
            <div className="cm-kicker"><span className="cm-sq amber">WO</span><span>Work Order</span></div>
            <span className="cm-dots">⋮</span>
          </div>
          <div className="cm-big-num">12</div>
          <div className="cm-meta">
            <span className="cm-pill amber">3 Open</span>
            <span className="cm-sub">Demo</span>
          </div>
        </div></div>
      </div>

      {/* Dual liquid wave edges — zero left/right snap, smooth cross-morph */}
      <svg className="auth-wave-edge auth-wave-right" viewBox="0 0 140 1000" preserveAspectRatio="none">
        <path className="wave-trail" d="M140,0 L26,0 C98,210 0,395 62,590 C112,748 10,882 48,1000 L140,1000 Z" />
        <path className="wave-front" d="M140,0 L56,0 C122,185 18,375 78,565 C128,720 26,865 64,1000 L140,1000 Z" fill="#ffffff" />
      </svg>
      <svg className="auth-wave-edge auth-wave-left" viewBox="0 0 140 1000" preserveAspectRatio="none">
        <path className="wave-trail" d="M0,0 L114,0 C42,210 140,395 78,590 C28,748 130,882 92,1000 L0,1000 Z" />
        <path className="wave-front" d="M0,0 L84,0 C18,185 122,375 62,565 C12,720 114,865 76,1000 L0,1000 Z" fill="#ffffff" />
      </svg>
      {/* Mobile-only organic curved bottom wave divider (hidden on desktop) */}
      <svg className="auth-mobile-wave" viewBox="0 0 430 74" preserveAspectRatio="none">
        <path d="M0,34 C96,74 176,10 282,36 C348,52 396,30 430,20 L430,74 L0,74 Z" fill="rgba(191,219,254,0.42)" />
        <path d="M0,44 C98,80 186,20 290,46 C356,62 400,42 430,34 L430,74 L0,74 Z" fill="#ffffff" />
      </svg>
    </aside>

    <section className="auth-panel">
      <div className="auth-inner" key={step}>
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
                <span>{s.label}<small>{s.hint}</small></span>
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
        <p className="notice warn">Bila ada bahaya, hentikan mesin bila aman, jauhkan orang, dan hubungi supervisor langsung.</p>
        </>}
        <div className="auth-language"><LanguageSelect /></div>
      </div>
    </section>
  </main>;
}

function BrandMark({ size }: { size: number }) {
  return <img className="auth-mark" src="/logo-mark.svg" width={size} height={size} alt="" aria-hidden="true" />;
}
