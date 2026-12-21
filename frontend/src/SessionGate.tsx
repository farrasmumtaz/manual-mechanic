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
  const [slide, setSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  useSessionActivity(session.data, !loggedOut && !!session.data?.enabled && !demoSession);
  const submitting = useRef(false);

  useEffect(() => {
    if (carouselPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setSlide((current) => (current + 1) % 3);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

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
    <aside
      className="auth-brand"
      onMouseEnter={() => setCarouselPaused(true)}
      onMouseLeave={() => setCarouselPaused(false)}
      onFocus={() => setCarouselPaused(true)}
      onBlur={() => setCarouselPaused(false)}
    >
      <div className="auth-silk-bg" />
      <div className="auth-brand-top">
        <div className="auth-brand-mark"><BrandMark size={28} /><span>ManualMechanic</span></div>
      </div>

      {/* Auto-swiping tilted multi-card floating showcase */}
      <div className="auth-stage" aria-hidden="true">
        <div className="auth-track" style={{ transform: `translate3d(-${slide * 100}%, 0, 0)` }}>
          {/* Slide 0: Monitoring & Telemetri */}
          <div className="auth-slide">
            <div className="auth-collage">
              <div className="cm-card cm-peek-top cm-float-c">
                <div className="cm-kicker"><span className="cm-sq green" /><span>Accumulator</span></div>
                <div className="cm-mini-row"><span className="cm-dot green" /><b>HPU-75</b><span className="cm-pill green">Fresh</span></div>
              </div>

              <div className="cm-col cm-col-left">
                <div className="cm-card cm-chart-card cm-float-a">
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
                </div>

                <div className="cm-card cm-kpi-card cm-float-b">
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
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="cm-col cm-col-right">
                <div className="cm-card cm-kpi-card cm-float-b">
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
                    <BrandMark size={38} />
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-c">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq violet">3D</span><span>Active Units</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">6 / 6</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">Fresh ↗</span>
                    <span className="cm-sub">HPU-55</span>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-a">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq amber">WO</span><span>Work Order</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">12</div>
                  <div className="cm-meta">
                    <span className="cm-pill amber">3 Open</span>
                    <span className="cm-sub">Demo</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slide 1: Pengadaan & Stok Gudang */}
          <div className="auth-slide">
            <div className="auth-collage">
              <div className="cm-card cm-peek-top cm-float-b">
                <div className="cm-kicker"><span className="cm-sq blue" /><span>Valve Spool</span></div>
                <div className="cm-mini-row"><span className="cm-dot green" /><b>Bin A-04</b><span className="cm-pill green">Fresh</span></div>
              </div>

              <div className="cm-col cm-col-left">
                <div className="cm-card cm-chart-card cm-float-c">
                  <div className="cm-card-head">
                    <span className="cm-card-title">Warehouse Stock</span>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-bars">
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">142 pcs</span>
                      <div className="cm-stack">
                        <i className="b-blue h-lg" />
                        <i className="b-sky h-sm" />
                        <i className="b-navy h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Seal</span>
                    </div>
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">86 pcs</span>
                      <div className="cm-stack">
                        <i className="b-sky h-md" />
                        <i className="b-green h-sm" />
                        <i className="b-blue h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Spool</span>
                    </div>
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">48 pcs</span>
                      <div className="cm-stack">
                        <i className="b-amber h-sm" />
                        <i className="b-green h-md" />
                        <i className="b-navy h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Filter</span>
                    </div>
                  </div>
                  <div className="cm-legend">
                    <span><i className="b-blue" />Seal</span>
                    <span><i className="b-green" />Spool</span>
                    <span><i className="b-amber" />Filter</span>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-a">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq violet">LT</span><span>Lead Time</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">4 days</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">On Time ↗</span>
                    <span className="cm-sub">PO-09</span>
                  </div>
                  <div className="cm-float-badge cobalt">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="cm-col cm-col-right">
                <div className="cm-card cm-kpi-card cm-float-a">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq amber">SK</span><span>Seal Kit</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">24 sets</div>
                  <div className="cm-meta">
                    <span className="cm-pill amber">Low Stock</span>
                    <span className="cm-sub">Min 10</span>
                  </div>
                  <div className="cm-float-badge emerald">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m9 11 3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-b">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq green">SP</span><span>Supplier PO</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">6 Orders</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">Dispatched</span>
                    <span className="cm-sub">Demo</span>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-c">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq blue">SC</span><span>Stock Check</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">94%</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">Verified</span>
                    <span className="cm-sub">Bin A-04</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slide 2: Diagnostik & Perawatan */}
          <div className="auth-slide">
            <div className="auth-collage">
              <div className="cm-card cm-peek-top cm-float-a">
                <div className="cm-kicker"><span className="cm-sq amber" /><span>HPU-37</span></div>
                <div className="cm-mini-row"><span className="cm-dot amber" /><b>Pump-01</b><span className="cm-pill amber">Stale</span></div>
              </div>

              <div className="cm-col cm-col-left">
                <div className="cm-card cm-chart-card cm-float-b">
                  <div className="cm-card-head">
                    <span className="cm-card-title">Data Quality</span>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-bars">
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">92%</span>
                      <div className="cm-stack">
                        <i className="b-green h-xl" />
                        <i className="b-sky h-sm" />
                        <i className="b-blue h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Fresh</span>
                    </div>
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">94%</span>
                      <div className="cm-stack">
                        <i className="b-blue h-lg" />
                        <i className="b-sky h-md" />
                        <i className="b-navy h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Valid</span>
                    </div>
                    <div className="cm-bar-group">
                      <span className="cm-bar-val">3 Open</span>
                      <div className="cm-stack">
                        <i className="b-amber h-sm" />
                        <i className="b-sky h-xs" />
                        <i className="b-green h-xs" />
                      </div>
                      <span className="cm-bar-lbl">Stale</span>
                    </div>
                  </div>
                  <div className="cm-legend">
                    <span><i className="b-green" />Fresh</span>
                    <span><i className="b-amber" />Stale</span>
                    <span><i className="b-blue" />Missing</span>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-c">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq blue">RAG</span><span>Manual RAG</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">33 chunks</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">Cited ↗</span>
                    <span className="cm-sub">Exact</span>
                  </div>
                  <div className="cm-float-badge cobalt">
                    <BrandMark size={38} />
                  </div>
                </div>
              </div>

              <div className="cm-col cm-col-right">
                <div className="cm-card cm-kpi-card cm-float-c">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq violet">3D</span><span>Exploded 3D</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">4 Parts</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">Interactive</span>
                    <span className="cm-sub">HPU-75</span>
                  </div>
                  <div className="cm-float-badge emerald">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3 2 8l10 5 10-5-10-5Z" />
                      <path d="m2 16 10 5 10-5" />
                      <path d="m2 12 10 5 10-5" />
                    </svg>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-a">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq green">MT</span><span>Maintenance</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">98%</div>
                  <div className="cm-meta">
                    <span className="cm-pill green">On Track</span>
                    <span className="cm-sub">Shift A</span>
                  </div>
                </div>

                <div className="cm-card cm-kpi-card cm-float-b">
                  <div className="cm-card-head">
                    <div className="cm-kicker"><span className="cm-sq amber">CT</span><span>Crew Tasks</span></div>
                    <span className="cm-dots">⋮</span>
                  </div>
                  <div className="cm-big-num">5 Today</div>
                  <div className="cm-meta">
                    <span className="cm-pill amber">2 Active</span>
                    <span className="cm-sub">Demo</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Story-style progress indicator pills */}
      <div className={`auth-pager${carouselPaused ? ' is-paused' : ''}`} role="tablist" aria-label="Showcase">
        {['Monitoring', 'Inventory', 'Diagnostics'].map((label, idx) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={slide === idx}
            aria-label={label}
            className={`auth-pager-pill${slide === idx ? ' is-active' : ''}`}
            onClick={() => setSlide(idx)}
          >
            <span className="auth-pager-fill" key={slide === idx ? `active-${slide}` : `idle-${idx}`} />
          </button>
        ))}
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
