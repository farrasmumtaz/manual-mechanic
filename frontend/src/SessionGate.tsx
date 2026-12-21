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
        <div className="auth-brand-mark"><BrandMark size={38} /><span>ManualMechanic</span></div>

        <div className="auth-hydraulic-stage">
          <svg className="auth-hydraulic-svg" viewBox="0 0 600 412" fill="none">
            <defs>
              <linearGradient id="mm-body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#17345E" />
                <stop offset="100%" stopColor="#0C1E3A" />
              </linearGradient>
              <linearGradient id="mm-fluid-hi" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0EA5E9" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#7DD3FC" />
              </linearGradient>
              <linearGradient id="mm-fluid-ret" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="100%" stopColor="#3B82F6" />
              </linearGradient>
              <linearGradient id="mm-tank-liq" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.95" />
              </linearGradient>
              <clipPath id="mm-acc-clip">
                <rect x="62" y="274" width="84" height="90" rx="18" />
              </clipPath>
              <filter id="mm-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* === Pipe Casings (outer metallic wall) === */}
            <g className="pipe-casing" stroke="#23457A" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round">
              <path d="M172 110 H198 Q210 110 210 122 V174 Q210 186 222 186 H238" />
              <path d="M362 186 H388 Q400 186 400 174 V142 Q400 130 412 130 H434" />
              <path d="M498 242 V296" />
              <path d="M416 334 H156" />
              <path d="M300 242 V324 Q300 334 290 334" />
              <path d="M84 264 V166" />
              <path d="M238 222 H142 Q130 222 130 234 V264" />
            </g>

            {/* === Pipe Inner Dark Channel === */}
            <g stroke="#081529" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
              <path d="M172 110 H198 Q210 110 210 122 V174 Q210 186 222 186 H238" />
              <path d="M362 186 H388 Q400 186 400 174 V142 Q400 130 412 130 H434" />
              <path d="M498 242 V296" />
              <path d="M416 334 H156" />
              <path d="M300 242 V324 Q300 334 290 334" />
              <path d="M84 264 V166" />
              <path d="M238 222 H142 Q130 222 130 234 V264" />
            </g>

            {/* === Animated Pressurized Fluid Streams === */}
            <g filter="url(#mm-glow)" strokeLinecap="round" strokeLinejoin="round">
              <path id="p-sup1" className="fluid-flow fast" d="M172 110 H198 Q210 110 210 122 V174 Q210 186 222 186 H238" stroke="url(#mm-fluid-hi)" strokeWidth="5.5" />
              <path id="p-sup2" className="fluid-flow fast" d="M362 186 H388 Q400 186 400 174 V142 Q400 130 412 130 H434" stroke="url(#mm-fluid-hi)" strokeWidth="5.5" />
              <path id="p-ret1" className="fluid-flow slow" d="M498 242 V296" stroke="#3B82F6" strokeWidth="5" />
              <path id="p-ret2" className="fluid-flow slow" d="M416 334 H156" stroke="url(#mm-fluid-ret)" strokeWidth="5" />
              <path id="p-drain" className="fluid-flow slow" d="M300 242 V324 Q300 334 290 334" stroke="#2563EB" strokeWidth="4.5" />
              <path id="p-up" className="fluid-flow slow" d="M84 264 V166" stroke="#38BDF8" strokeWidth="5" />
              <path id="p-branch" className="fluid-flow med" d="M238 222 H142 Q130 222 130 234 V264" stroke="#60A5FA" strokeWidth="4.5" />
            </g>

            {/* === Travelling Fluid Bubbles / Particles === */}
            <g fill="#E0F2FE" opacity="0.9">
              <circle r="2.6"><animateMotion dur="1.7s" repeatCount="indefinite"><mpath href="#p-sup1" /></animateMotion></circle>
              <circle r="2.2"><animateMotion dur="1.7s" begin="0.85s" repeatCount="indefinite"><mpath href="#p-sup1" /></animateMotion></circle>
              <circle r="2.6"><animateMotion dur="1.6s" repeatCount="indefinite"><mpath href="#p-sup2" /></animateMotion></circle>
              <circle r="2.2"><animateMotion dur="1.6s" begin="0.8s" repeatCount="indefinite"><mpath href="#p-sup2" /></animateMotion></circle>
              <circle r="2.4"><animateMotion dur="2.5s" repeatCount="indefinite"><mpath href="#p-ret2" /></animateMotion></circle>
              <circle r="2.2"><animateMotion dur="2.5s" begin="1.25s" repeatCount="indefinite"><mpath href="#p-ret2" /></animateMotion></circle>
              <circle r="2.3"><animateMotion dur="1.5s" repeatCount="indefinite"><mpath href="#p-up" /></animateMotion></circle>
              <circle r="2.2"><animateMotion dur="1.8s" repeatCount="indefinite"><mpath href="#p-branch" /></animateMotion></circle>
            </g>

            {/* === Pipe Flanges (authentic joints) === */}
            <g fill="#385B94" stroke="#081529" strokeWidth="1.2">
              <rect x="170" y="99" width="7" height="22" rx="2" />
              <rect x="234" y="175" width="7" height="22" rx="2" />
              <rect x="234" y="211" width="7" height="22" rx="2" />
              <rect x="359" y="175" width="7" height="22" rx="2" />
              <rect x="430" y="119" width="7" height="22" rx="2" />
              <rect x="487" y="239" width="22" height="7" rx="2" />
              <rect x="487" y="292" width="22" height="7" rx="2" />
              <rect x="412" y="323" width="7" height="22" rx="2" />
              <rect x="152" y="323" width="7" height="22" rx="2" />
              <rect x="73" y="162" width="22" height="7" rx="2" />
              <rect x="73" y="260" width="22" height="7" rx="2" />
              <rect x="119" y="260" width="22" height="7" rx="2" />
              <rect x="289" y="239" width="22" height="7" rx="2" />
            </g>

            {/* === MACHINE 1: Hydraulic Pump Unit (Top-Left) === */}
            <g>
              <rect x="38" y="64" width="134" height="102" rx="16" fill="url(#mm-body)" stroke="#38BDF8" strokeOpacity="0.38" strokeWidth="1.5" />
              <rect x="52" y="78" width="106" height="16" rx="5" fill="#0A1830" />
              <circle cx="64" cy="86" r="3.5" fill="#38BDF8" className="led-pulse" />
              <circle cx="76" cy="86" r="3.5" fill="#4ADE80" />
              <rect x="92" y="83" width="56" height="6" rx="3" fill="rgba(255,255,255,0.18)" />
              <circle cx="105" cy="126" r="24" fill="#09172B" stroke="#2563EB" strokeWidth="2.5" />
              <g className="pump-spin" style={{ transformOrigin: '105px 126px' }}>
                <line x1="105" y1="106" x2="105" y2="146" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="85" y1="126" x2="125" y2="126" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="105" cy="126" r="6" fill="#0B2545" stroke="#7DD3FC" strokeWidth="2" />
              </g>
            </g>

            {/* === MACHINE 2: Control Valve Manifold (Center) === */}
            <g>
              <rect x="238" y="154" width="124" height="88" rx="14" fill="url(#mm-body)" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1.5" />
              <rect x="254" y="170" width="92" height="16" rx="8" fill="#081529" />
              <rect className="valve-spool" x="260" y="173" width="38" height="10" rx="5" fill="#38BDF8" />
              <circle cx="272" cy="210" r="14" fill="#081529" stroke="#2563EB" strokeWidth="2" />
              <line className="gauge-needle" x1="272" y1="210" x2="278" y2="201" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: '272px 210px' }} />
              <circle cx="272" cy="210" r="2.4" fill="#E0F2FE" />
              <circle cx="328" cy="210" r="14" fill="#081529" stroke="#2563EB" strokeWidth="2" />
              <line className="gauge-needle alt" x1="328" y1="210" x2="321" y2="201" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: '328px 210px' }} />
              <circle cx="328" cy="210" r="2.4" fill="#E0F2FE" />
            </g>

            {/* === MACHINE 3: Accumulator Tank with Live Fluid Wave (Bottom-Left) === */}
            <g>
              <rect x="52" y="264" width="104" height="110" rx="24" fill="url(#mm-body)" stroke="#38BDF8" strokeOpacity="0.38" strokeWidth="1.5" />
              <rect x="62" y="274" width="84" height="90" rx="18" fill="#071324" />
              <g clipPath="url(#mm-acc-clip)">
                <g className="tank-wave-y">
                  <path className="tank-wave-x" d="M22 316 Q42 308 62 316 T102 316 T142 316 T182 316 V380 H22 Z" fill="url(#mm-tank-liq)" />
                  <path className="tank-wave-x back" d="M22 322 Q42 314 62 322 T102 322 T142 322 T182 322 V380 H22 Z" fill="#7DD3FC" fillOpacity="0.26" />
                </g>
              </g>
              <rect x="62" y="274" width="84" height="90" rx="18" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              <line x1="70" y1="296" x2="80" y2="296" stroke="rgba(255,255,255,0.32)" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="70" y1="316" x2="84" y2="316" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="70" y1="336" x2="80" y2="336" stroke="rgba(255,255,255,0.32)" strokeWidth="1.5" strokeLinecap="round" />
            </g>

            {/* === MACHINE 4: Hydraulic Press Actuator (Right) === */}
            <g>
              <rect x="434" y="68" width="128" height="174" rx="16" fill="url(#mm-body)" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.5" />
              <rect x="468" y="88" width="60" height="72" rx="10" fill="#081529" stroke="#2563EB" strokeWidth="2" />
              <rect x="472" y="92" width="52" height="24" rx="6" fill="#38BDF8" fillOpacity="0.35" className="press-fluid" />
              <g className="piston-move">
                <rect x="472" y="114" width="52" height="14" rx="4" fill="#38BDF8" />
                <rect x="490" y="128" width="16" height="58" rx="4" fill="#CBD5E1" />
                <rect x="460" y="184" width="76" height="14" rx="5" fill="#1D4ED8" stroke="#7DD3FC" strokeWidth="1.2" />
              </g>
              <rect x="454" y="218" width="88" height="12" rx="4" fill="#0A1830" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
              <circle cx="544" cy="86" r="3.5" fill="#38BDF8" className="led-pulse" />
            </g>

            {/* === MACHINE 5: Heat Exchanger / Cooler (Bottom-Right) === */}
            <g>
              <rect x="416" y="296" width="138" height="76" rx="14" fill="url(#mm-body)" stroke="#60A5FA" strokeOpacity="0.38" strokeWidth="1.5" />
              <g stroke="#2563EB" strokeWidth="3.5" strokeLinecap="round" opacity="0.72">
                <line x1="436" y1="312" x2="436" y2="356" />
                <line x1="450" y1="312" x2="450" y2="356" />
                <line x1="464" y1="312" x2="464" y2="356" />
                <line x1="478" y1="312" x2="478" y2="356" />
                <line x1="492" y1="312" x2="492" y2="356" />
                <line x1="506" y1="312" x2="506" y2="356" />
                <line x1="520" y1="312" x2="520" y2="356" />
                <line x1="534" y1="312" x2="534" y2="356" />
              </g>
              <circle cx="485" cy="334" r="18" fill="#081529" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.8" />
              <g className="pump-spin slow" style={{ transformOrigin: '485px 334px' }}>
                <line x1="485" y1="320" x2="485" y2="348" stroke="#60A5FA" strokeWidth="2.8" strokeLinecap="round" />
                <line x1="471" y1="334" x2="499" y2="334" stroke="#60A5FA" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            </g>
          </svg>
        </div>

        <p className="auth-brand-line">Manual perawatan, data sensor, dan suku cadang mesin dalam satu tempat.</p>
      </div>
    </aside>
  </main>;
}

function BrandMark({ size }: { size: number }) {
  return <img className="auth-mark" src="/logo-mark.svg" width={size} height={size} alt="" aria-hidden="true" />;
}
