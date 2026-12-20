import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, setRole } from './api';
import CommandPalette, { type PaletteCommand } from './components/CommandPalette';
import ControlSide from './components/ControlSide';
import ProfileAvatar from './components/ProfileAvatar';
import NotificationBell from './components/NotificationBell';
import ServiceStatus from './components/ServiceStatus';
import { canSupervise } from './types';
import type { Role, AuthUser, DemoSessionInfo } from './types';
import SessionGate from './SessionGate';
import ConnectionStatus from './components/ConnectionStatus';
import { RequestState, usePolling, errorMessage } from './usePolling';
import { useNavigation, type Tab } from './navigation';
import { UnsavedChangesPrompt } from './useUnsavedChanges';
import { useTheme } from './useTheme';

const Cases = lazy(() => import('./components/Cases'));
const Chat = lazy(() => import('./components/Chat'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const FacilityMap = lazy(() => import('./components/FacilityMap'));
const Inventory = lazy(() => import('./components/Inventory'));
const Procurement = lazy(() => import('./components/Procurement'));
const Profile = lazy(() => import('./components/Profile'));
const WorkOrders = lazy(() => import('./components/WorkOrders'));
const SupervisorTasks = lazy(() => import('./components/SupervisorTasks'));
const TeamManagement = lazy(() => import('./components/TeamManagement'));
const WorkflowGuide = lazy(() => import('./components/WorkflowGuide'));
const PerformanceLab = lazy(() => import('./components/PerformanceLab'));
const KnowledgeBase = lazy(() => import('./components/KnowledgeBase'));

const routeFallback = (
  <div className="card card-b" role="status" aria-live="polite" style={{ minHeight: 240 }}>
    Memuat tampilan…
  </div>
);

const TABS: [Tab, string][] = [
  ['tugas', 'Tugas saya'],
  ['kasus', 'Kasus'],
  ['wo', 'Work order'],
  ['inventaris', 'Inventaris'],
  ['pengadaan', 'Pengadaan'],
  ['tim', 'Tim'],
  ['asisten', 'Asisten'],
  ['pengetahuan', 'Basis pengetahuan'],
];

const store = {
  get(k: string, d: string) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* abaikan */ } },
};

export default function App() {
  return (
    <>
      <ConnectionStatus />
      <UnsavedChangesPrompt />
      <SessionGate>
        {(user, logout, loggingOut, demoSession, refreshDemo) => (
          <Workspace
            key={demoSession ? `demo:${demoSession.id}:${demoSession.active_role}` : user ? `${user.username}:${user.role}` : 'demo'}
            user={user}
            logout={logout}
            loggingOut={loggingOut}
            demoSession={demoSession}
            refreshDemo={refreshDemo}
          />
        )}
      </SessionGate>
    </>
  );
}

function Workspace({
  user,
  logout,
  loggingOut,
  demoSession,
  refreshDemo,
}: {
  user: AuthUser | null;
  logout: (serverAlreadyClosed?: boolean) => Promise<void>;
  loggingOut: boolean;
  demoSession: DemoSessionInfo | null;
  refreshDemo: () => Promise<void>;
}) {
  const { tab, caseId, pumpId, navigate } = useNavigation();
  const { theme, toggleTheme } = useTheme();
  const overview = usePolling(api.overview, 15000, true, ['overview'], 10000);
  const ov = overview.data;
  const refresh = overview.refresh;
  const [role, setRoleState] = useState<Role>(user?.role ?? (store.get('mm_role', 'teknisi') === 'supervisor' ? 'supervisor' : 'teknisi'));
  // Sync module-level x-role synchronously so child effects never send a stale demo role header.
  setRole(role);
  const [useLlm, setUseLlm] = useState(store.get('mm_llm', '0') === '1');
  const [autoBusy, setAutoBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [selectedMachine, setSelectedMachine] = useState<string | null>(null);
  const [procTarget, setProcTarget] = useState<{ pumpId: string; componentId: string } | null>(null);
  const tt = useRef<number>();
  const settings = useRef<HTMLDetailsElement>(null);

  useEffect(() => { setRole(role); store.set('mm_role', role); }, [role]);
  useEffect(() => { if (user) setRoleState(user.role); }, [user?.role]);
  useEffect(() => { store.set('mm_llm', useLlm ? '1' : '0'); }, [useLlm]);

  useEffect(() => () => window.clearTimeout(tt.current), []);
  useEffect(() => {
    const close = (event: PointerEvent) => { if (settings.current && !settings.current.contains(event.target as Node)) settings.current.open = false; };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && settings.current?.open) { settings.current.open = false; settings.current.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, []);

  const flash = (m: string) => { setToast(m); window.clearTimeout(tt.current); tt.current = window.setTimeout(() => setToast(''), 3800); };
  const openCase = (id: string) => navigate('kasus', id);
  const openProcurement = (targetPumpId: string, targetCompId: string) => {
    setProcTarget({ pumpId: targetPumpId, componentId: targetCompId });
    navigate('pengadaan');
  };
  const toggleAuto = async () => {
    if (!ov || autoBusy) return;
    setAutoBusy(true);
    try { await api.auto(!ov.auto); await refresh(); } catch (error: unknown) { flash(errorMessage(error)); } finally { setAutoBusy(false); }
  };

  const handleDemoRoleSwitch = async (nextRole: 'teknisi' | 'supervisor' | 'procurement') => {
    if (demoBusy) return;
    setDemoBusy(true);
    try {
      await api.demoSwitchRole(nextRole);
      await refreshDemo();
      flash(`Peran sandbox demo diubah ke ${nextRole}.`);
    } catch (err: unknown) { flash(errorMessage(err)); } finally { setDemoBusy(false); }
  };

  const handleDemoReset = async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    try {
      await api.demoReset();
      await refreshDemo();
      await refresh();
      flash('Sesi demo direset ke kondisi awal skenario.');
    } catch (err: unknown) { flash(errorMessage(err)); } finally { setDemoBusy(false); }
  };

  const waiting = ov?.pumps.filter((p) => p.open_case).length ?? 0;
  const critical = ov?.pumps.filter((p) => p.status.state === 'kritis').length ?? 0;
  const woOpen = ov?.pumps.reduce((a, p) => a + p.open_work_orders, 0) ?? 0;
  const isMap = (tab === 'ringkasan' && !pumpId) || tab === 'tampilan3d';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [chatMounted, setChatMounted] = useState(tab === 'asisten');
  useEffect(() => { if (tab === 'asisten') setChatMounted(true); }, [tab]);
  const go = (next: Tab) => { setRailOpen(false); if (next === 'ringkasan') setSelectedMachine(null); navigate(next); };
  const openUnit = (id: string) => { setRailOpen(false); navigate('ringkasan', id, true); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen((open) => !open); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const facility = ov && isMap ? <FacilityMap ov={ov} updated={overview.updated} freshness={<RequestState {...overview} retry={refresh} />} demoRole={!user || !!demoSession} selected={selectedMachine ?? (tab === 'tampilan3d' ? pumpId : null)} onSelect={(id) => { if (tab === 'tampilan3d') navigate('ringkasan'); setSelectedMachine(id); }} onOpenCase={openCase} onOpenUnit={(id) => navigate('ringkasan', id, true)} onOpenProcurement={openProcurement} onOpenGuide={() => setGuideOpen(true)} onChanged={refresh} /> : null;
  const visibleTabs = TABS.filter(([k]) => k !== 'tim' || (canSupervise(role) && !demoSession));
  const pageTitle = tab === 'ringkasan' ? (pumpId ? `Unit ${pumpId}` : 'Ruang kendali') : tab === 'tampilan3d' ? 'Peta 3D' : tab === 'profil' ? 'Profil' : tab === 'performance' ? 'Performance Lab' : TABS.find(([k]) => k === tab)?.[1] ?? '';
  const commands: PaletteCommand[] = [
    { id: 'go:ringkasan', group: 'Halaman', label: 'Ruang kendali', keywords: 'dashboard ringkasan peta', run: () => go('ringkasan') },
    ...visibleTabs.map(([k, l]) => ({ id: `go:${k}`, group: 'Halaman', label: l, run: () => go(k) })),
    ...(canSupervise(role) && !demoSession ? [{ id: 'go:performance', group: 'Pengembang', label: 'Performance Lab (RAG Benchmark)', keywords: 'performance lab rust benchmark', run: () => go('performance') }] : []),
    { id: 'act:guide', group: 'Perintah', label: 'Buka panduan penanganan gangguan', keywords: 'panduan help guide cara pakai error', run: () => setGuideOpen(true) },
    { id: 'act:theme', group: 'Perintah', label: theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap', keywords: 'tema gelap terang', run: toggleTheme },
    ...(ov?.llm_available ? [{ id: 'act:llm', group: 'Perintah', label: useLlm ? 'Matikan mode LLM' : 'Nyalakan mode LLM', keywords: 'gemini asisten', run: () => setUseLlm(!useLlm) }] : []),
    ...(user && !demoSession ? [{ id: 'go:profil', group: 'Halaman', label: 'Profil saya', run: () => go('profil') }] : []),
  ];
  const stop = (k: Tab, label: string, badge?: ReactNode) => (
    <button key={k} type="button" className="rail-stop" aria-current={tab === k && !(k === 'ringkasan' && pumpId) ? 'page' : undefined} onClick={() => go(k)}>
      <span>{label}</span>{badge}
    </button>
  );

  return (
    <div className={`shell${railOpen ? ' rail-open' : ''}`}>
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <nav className="rail" aria-label="Navigasi utama">
        <a className="rail-brand" href="/" aria-label="ManualMechanic — Ruang kendali" onClick={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); go('ringkasan'); } }}>
          <span className="brand-mark"><svg width="14" height="14" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 23V9l9 9 9-9v14" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          <span>ManualMechanic<small>Maintenance &amp; pengadaan HPU</small></span>
        </a>
        <div className="rail-line">
          <div className="rail-group">
            <div className="rail-group-label">Pantau</div>
            {stop('ringkasan', 'Ruang kendali', critical > 0 ? <span className="count alert">{critical}</span> : undefined)}
            {stop('tampilan3d', 'Peta 3D')}
            {stop('tugas', 'Tugas saya')}
          </div>
          <div className="rail-group">
            <div className="rail-group-label">Tangani</div>
            {stop('kasus', 'Kasus', waiting > 0 ? <span className="count warn">{waiting}</span> : undefined)}
            {stop('wo', 'Work order', woOpen > 0 ? <span className="count">{woOpen}</span> : undefined)}
            {stop('asisten', 'Asisten')}
            {stop('pengetahuan', 'Basis pengetahuan')}
          </div>
          <div className="rail-group">
            <div className="rail-group-label">Suku cadang</div>
            {stop('inventaris', 'Inventaris')}
            {stop('pengadaan', 'Pengadaan')}
            {canSupervise(role) && !demoSession && stop('tim', 'Tim')}
          </div>
          {canSupervise(role) && !demoSession && (
            <div className="rail-group">
              <div className="rail-group-label">Pengembang</div>
              {stop('performance', 'Performance Lab')}
            </div>
          )}
        </div>
        <div className="rail-foot">
          <div className="rail-who">
            {user && !demoSession ? <ProfileAvatar user={user} active={tab === 'profil'} onClick={() => go('profil')} /> : <span className="demo-tag">DEMO</span>}
            <div><b>{user && !demoSession ? (user.name || user.username) : demoSession ? 'Sesi demo' : 'Mode lokal'}</b><span>{demoSession?.active_role ?? role}</span></div>
          </div>
        </div>
      </nav>

      <div className="workspace-main">
      <header className="topbar">
        <div className="topbar-in">
          <button type="button" className="icon-btn rail-toggle" aria-label="Buka navigasi" aria-expanded={railOpen} onClick={() => setRailOpen(!railOpen)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div className="topbar-title">{pageTitle}{ov && tab === 'ringkasan' && !pumpId && <span> · {ov.pumps.length} unit dipantau</span>}</div>
          <span className="spacer" />
          <button type="button" className="btn sm topbar-guide-btn" onClick={() => setGuideOpen(true)} aria-label="Buka panduan penggunaan">
            <span aria-hidden="true">?</span> <span>Panduan</span>
          </button>
          <button type="button" className="palette-trigger" onClick={() => setPaletteOpen(true)} aria-label="Cari (Ctrl+K)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="label-long">Cari unit, kasus, atau perintah</span><span className="label-short">Cari</span>
            <kbd>Ctrl K</kbd>
          </button>
          <details className="controls agent-settings" ref={settings}><summary className="icon-btn" aria-label="Pengaturan agent" title="Pengaturan agent"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg></summary><div className="agent-settings-panel card">
            {!user && !demoSession && <label className="ctl">Peran demo
              <select className="sel" value={role} onChange={(e) => setRoleState(e.target.value as Role)}>
                <option value="teknisi">Teknisi</option><option value="supervisor">Supervisor</option>
              </select>
            </label>}
            <label className="ctl" title={ov?.llm_available ? `Gemini: ${ov.llm_model}` : 'GEMINI_API_KEY belum diisi di backend'}>
              Mode LLM
              <button role="switch" aria-checked={useLlm && !!ov?.llm_available} className={`switch ${useLlm && ov?.llm_available ? 'on' : ''}`} disabled={!ov?.llm_available} onClick={() => setUseLlm(!useLlm)} aria-label="Mode LLM" />
            </label>
            {!ov?.llm_available && <span className="sub">Mode LLM belum tersedia pada layanan.</span>}
            <label className="ctl">Agent otomatis
              <button role="switch" aria-checked={!!ov?.auto} className={`switch ${ov?.auto ? 'on' : ''}`} disabled={!canSupervise(role) || !!demoSession || !ov || autoBusy || !!overview.error} onClick={toggleAuto} aria-label="Agent otomatis" title={!canSupervise(role) ? 'Hanya owner atau supervisor yang dapat mengubah agent otomatis.' : undefined} />
              {!canSupervise(role) && <span className="sub">Hanya owner atau supervisor</span>}
            </label>
            <p className="sub">Mode LLM mengubah cara Asisten menjawab. Agent otomatis memantau unit dan dapat membuat kasus serta tindakan; risiko tinggi memerlukan persetujuan supervisor.</p>
          </div></details>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
          >
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
            )}
          </button>
          <NotificationBell onOpenCase={openCase} demo={!user || !!demoSession} />
        </div>
      </header>

      {demoSession && (
        <div className="demo-sandbox-bar" role="region" aria-label="Banner Sesi Demo Terisolasi">
          <div className="page row wrap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span className="demo-tag">DEMO</span> <strong>Sesi Demo Terisolasi ({demoSession.id})</strong> · Skenario: <code>{demoSession.scenario}</code> · {demoSession.labels.sensor_data} · {demoSession.labels.supplier_catalog} · {demoSession.labels.transactions}
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span>Peran Sandbox:</span>
                <select className="sel" aria-label="Peran Sandbox Demo" disabled={demoBusy} value={demoSession.active_role} onChange={(e) => void handleDemoRoleSwitch(e.target.value as any)}>
                  <option value="teknisi">Teknisi</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="procurement">Procurement</option>
                </select>
              </label>
              <button type="button" className="btn sm" disabled={demoBusy || demoSession.remaining_resets <= 0} onClick={() => void handleDemoReset()}>
                Reset Demo ({demoSession.remaining_resets})
              </button>
              <button type="button" className="btn sm" disabled={loggingOut} onClick={() => void logout()}>
                Keluar Demo
              </button>
            </div>
          </div>
        </div>
      )}

      <main id="main-content">
      <div className="page service-container"><ServiceStatus /></div>
      {tab !== 'profil' && tab !== 'tugas' && (!ov || !!overview.error) && <div className="page connection"><RequestState {...overview} retry={refresh} />{!user && !demoSession && <span className="sub">Lingkungan demo · Pergantian peran bukan autentikasi pengguna.</span>}</div>}
      <Suspense fallback={routeFallback}>
      {user && !demoSession && tab === 'profil' && <Profile logout={logout} loggingOut={loggingOut} />}
      {(!user || demoSession) && tab === 'profil' && <div className="page"><p className="notice warn" role="status">Halaman profil hanya tersedia saat login akun aktif.</p></div>}
      {tab === 'tugas' && (canSupervise(role) ? <SupervisorTasks role={role} onOpenCase={openCase} flash={flash} onChanged={refresh} /> : <WorkOrders role={role} mine flash={flash} onChanged={refresh} onOpenCase={openCase} />)}
      {tab === 'tim' && !demoSession && <TeamManagement role={role} />}
      {tab === 'pengetahuan' && <KnowledgeBase />}
      {tab === 'performance' && (canSupervise(role) && !demoSession
        ? <PerformanceLab />
        : <div className="page"><p className="notice warn" role="status">Performance Lab hanya tersedia untuk owner atau supervisor di luar sesi demo.</p></div>)}
      {ov && tab === 'ringkasan' && pumpId && <Dashboard ov={ov} canManage={canSupervise(role)} demo={!!demoSession} selected={pumpId} onSelect={(id) => navigate('ringkasan', id, true)} onOpenCase={openCase} onBack={() => { setSelectedMachine(null); navigate('ringkasan'); }} flash={flash} refresh={refresh} />}
      {facility && (tab === 'ringkasan' ? <div className="control-room">{facility}<ControlSide ov={ov!} demo={!!demoSession} selected={selectedMachine} onSelect={setSelectedMachine} onOpenUnit={openUnit} onOpenCase={openCase} onOpenProcurement={() => go('pengadaan')} flash={flash} refresh={refresh} /></div> : facility)}
      {ov && tab === 'kasus' && <Cases role={role} labels={ov.fault_labels} overview={ov} updated={overview.updated} onOpenUnit={(id) => navigate('ringkasan', id, true)} flash={flash} selected={caseId} onSelect={openCase} onClear={() => navigate('kasus')} onChanged={refresh} authenticated={!!user && !demoSession} />}
      {ov && tab === 'wo' && <WorkOrders role={role} flash={flash} onChanged={refresh} onOpenCase={openCase} />}
      {ov && tab === 'inventaris' && <Inventory role={role} />}
      {ov && tab === 'pengadaan' && <Procurement ov={ov} role={demoSession?.active_role ?? role} initialPumpId={procTarget?.pumpId} initialComponentId={procTarget?.componentId} flash={flash} />}
      {ov && chatMounted && <div hidden={tab !== 'asisten'}><Chat username={user?.username ?? 'demo'} useLlm={useLlm && ov.llm_available} onOpenCase={openCase} onChanged={refresh} /></div>}
      </Suspense>
      </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} ov={ov ?? undefined} commands={commands} onOpenUnit={openUnit} onOpenCase={openCase} />
      {guideOpen && (
        <Suspense fallback={null}>
          <WorkflowGuide
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            ov={ov ?? null}
            role={demoSession?.active_role ?? role}
            demo={!!demoSession}
            onSelectCriticalUnit={(id) => {
              navigate('ringkasan');
              setSelectedMachine(id);
            }}
            onOpenCase={openCase}
            onNavigate={go}
          />
        </Suspense>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
