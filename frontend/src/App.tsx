import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, setRole } from './api';
import CommandPalette, { type PaletteCommand } from './components/CommandPalette';
import ControlDeck, { HeroReadouts, MachineSwitcher, worstUnit } from './components/ControlDeck';
import UnitInspector from './components/UnitInspector';
import ControlSide from './components/ControlSide';
import AccountMenu from './components/AccountMenu';
import DangerReport from './components/DangerReport';
import NotificationBell from './components/NotificationBell';
import ServiceStatus from './components/ServiceStatus';
import { canSupervise } from './types';
import type { Role, AuthUser, DemoSessionInfo } from './types';
import SessionGate from './SessionGate';
import ConnectionStatus from './components/ConnectionStatus';
import Welcome from './components/Welcome';
import { RequestState, usePolling, errorMessage } from './usePolling';
import NotFound from './components/NotFound';
import { useNavigation, type Tab } from './navigation';
import { UnsavedChangesPrompt } from './useUnsavedChanges';
import { useTheme } from './useTheme';
import { useTasks, type TaskTarget, type UiRole } from './tasks';
import { alertState, roleName } from './plain';
import LanguageSelect from './components/LanguageSelect';
import { useLanguage } from './i18n/language';
import { translate } from './i18n/translate';

const Cases = lazy(() => import('./components/Cases'));
const Chat = lazy(() => import('./components/Chat'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const FacilityMap = lazy(() => import('./components/FacilityMap'));
const Inventory = lazy(() => import('./components/Inventory'));
const Procurement = lazy(() => import('./components/Procurement'));
const Profile = lazy(() => import('./components/Profile'));
const WorkOrders = lazy(() => import('./components/WorkOrders'));
const MyTasks = lazy(() => import('./components/MyTasks'));
const TechnicianTasks = lazy(() => import('./components/TechnicianTasks'));
const TeamManagement = lazy(() => import('./components/TeamManagement'));
const Membership = lazy(() => import('./components/Membership'));
const WorkflowGuide = lazy(() => import('./components/WorkflowGuide'));
const PerformanceLab = lazy(() => import('./components/PerformanceLab'));
const KnowledgeBase = lazy(() => import('./components/KnowledgeBase'));

const routeFallback = (
  <div className="card card-b" role="status" aria-live="polite" style={{ minHeight: 240 }}>
    Memuat…
  </div>
);

const TABS: [Tab, string][] = [
  ['tugas', 'Tugas saya'],
  ['ringkasan', 'Ruang kendali'],
  ['kasus', 'Masalah mesin'],
  ['wo', 'Perintah kerja'],
  ['inventaris', 'Stok suku cadang'],
  ['pengadaan', 'Beli suku cadang'],
  ['asisten', 'Tanya asisten'],
  ['pengetahuan', 'Basis pengetahuan'],
  ['tim', 'Kelola tim'],
  ['paket', 'Paket'],
];
const BUYER_TABS: Tab[] = ['tugas', 'inventaris', 'pengadaan'];
/** Bottom bar for technicians on a phone. */
const PHONE_TABS: [Tab, string, string][] = [
  ['tugas', 'Tugas', 'M9 5h10M9 12h10M9 19h10M4 5l1 1 1.5-2M4 12l1 1 1.5-2M4 19l1 1 1.5-2'],
  ['ringkasan', 'Mesin', 'M4 20V9l5 3V9l5 3V5h6v15H4ZM8 16h.01M12 16h.01M16 16h.01'],
  ['inventaris', 'Stok', 'm4 8 8-4 8 4v8l-8 4-8-4V8Zm0 0 8 4 8-4M12 12v8'],
  ['asisten', 'Tanya', 'M4 5h16v11H9l-5 4V5ZM8 10h8'],
];

/** Sidebar icon per page, drawn on a 24px grid. */
const TAB_ICONS: Record<string, string> = {
  tugas: 'M9 5h10M9 12h10M9 19h10M4 5l1 1 1.5-2M4 12l1 1 1.5-2M4 19l1 1 1.5-2',
  ringkasan: 'M4 20V9l5 3V9l5 3V5h6v15H4ZM8 16h.01M12 16h.01M16 16h.01',
  kasus: 'M12 4 3 20h18L12 4ZM12 10v4M12 17h.01',
  wo: 'M9 3h6v4H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5',
  inventaris: 'm4 8 8-4 8 4v8l-8 4-8-4V8Zm0 0 8 4 8-4M12 12v8',
  pengadaan: 'M3 4h2l2.5 11h11L21 8H6.5M9 20h.01M18 20h.01',
  asisten: 'M4 5h16v11H9l-5 4V5ZM8 10h8',
  pengetahuan: 'M5 4h13v16H7a2 2 0 0 1-2-2V4ZM5 18a2 2 0 0 1 2-2h11M9 8h5',
  tim: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6',
  paket: 'M3 6h18v12H3zM3 10h18M7 15h4',
  performance: 'M4 17a8 8 0 1 1 16 0M12 17l4-5',
};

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
  const { tab, caseId, pumpId, workId, poId, planId, profileSection, navigate } = useNavigation();
  const { theme, toggleTheme } = useTheme();
  const lang = useLanguage();
  const overview = usePolling(api.overview, 15000, true, ['overview'], 10000);
  const ov = overview.data;
  const refresh = overview.refresh;
  const [role, setRoleState] = useState<Role>(user?.role ?? (store.get('mm_role', 'teknisi') === 'supervisor' ? 'supervisor' : 'teknisi'));
  // Sync module-level x-role synchronously so child effects never send a stale demo role header.
  setRole(role);
  const [useLlm, setUseLlm] = useState(store.get('mm_ai', '1') === '1'); // kunci baru: 'mm_llm' lama tersimpan '0' tanpa pilihan pengguna
  const [autoBusy, setAutoBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [selectedMachine, setSelectedMachine] = useState<string | null>(null);
  const [procTarget, setProcTarget] = useState<{ pumpId: string; componentId: string; caseId?: string } | null>(null);
  const tt = useRef<number>();
  const settings = useRef<HTMLDetailsElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => { setRole(role); store.set('mm_role', role); }, [role]);
  useEffect(() => { if (user) setRoleState(user.role); }, [user?.role]);
  useEffect(() => { store.set('mm_ai', useLlm ? '1' : '0'); }, [useLlm]);

  useEffect(() => () => window.clearTimeout(tt.current), []);
  useEffect(() => {
    const close = (event: PointerEvent) => { if (settings.current && !settings.current.contains(event.target as Node)) settings.current.open = false; };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && settings.current?.open) { settings.current.open = false; settings.current.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, []);

  const flash = (m: string) => { setToast(m); window.clearTimeout(tt.current); tt.current = window.setTimeout(() => setToast(''), 3800); };
  const openCase = (id: string) => navigate('kasus', id);
  const openProcurement = (targetPumpId: string, targetCompId: string, caseId?: string) => {
    setProcTarget({ pumpId: targetPumpId, componentId: targetCompId, caseId });
    navigate('pengadaan');
  };
  const toggleAuto = async () => {
    if (!ov || autoBusy) return;
    setAutoBusy(true);
    try { await api.auto(!ov.auto); await refresh(); } catch (error: unknown) { flash(errorMessage(error)); } finally { setAutoBusy(false); }
  };

  const uiRole: UiRole = demoSession?.active_role ?? role;
  const me = demoSession ? `demo:${demoSession.id}:${demoSession.active_role}` : user?.username ?? `local-${role}`;
  const tasks = useTasks(uiRole, !!demoSession, me, ov?.pumps);
  const openTask = (target: TaskTarget) => {
    if (target.to === 'case') openCase(target.id);
    else if (target.to === 'po') navigate('pengadaan', target.id);
    else if (target.to === 'need') openProcurement(target.pumpId, target.componentId, target.caseId);
    else if (target.to === 'work') navigate('tugas', target.order.id);
    else if (target.to === 'machine') navigate('ringkasan', target.id, true);
  };

  const handleDemoRoleSwitch = async (nextRole: 'teknisi' | 'supervisor' | 'procurement') => {
    if (demoBusy) return;
    setDemoBusy(true);
    try {
      await api.demoSwitchRole(nextRole);
      await refreshDemo();
      flash(`Anda sekarang mencoba sebagai ${roleName[nextRole]}.`);
    } catch (err: unknown) { flash(errorMessage(err)); } finally { setDemoBusy(false); }
  };

  const handleDemoReset = async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    try {
      await api.demoReset();
      await refreshDemo();
      await refresh();
      flash('Demo diulang dari awal.');
    } catch (err: unknown) { flash(errorMessage(err)); } finally { setDemoBusy(false); }
  };

  const critical = ov?.pumps.filter((p) => alertState(p) === 'kritis').length ?? 0;
  const isMap = (tab === 'ringkasan' && !pumpId) || tab === 'tampilan3d';
  // Only these pages are built from the overview; the others load their own data and must not wait for it.
  const needsOverview = tab === 'ringkasan' || tab === 'tampilan3d' || tab === 'asisten';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [chatMounted, setChatMounted] = useState(tab === 'asisten');
  useEffect(() => { if (tab === 'asisten') setChatMounted(true); }, [tab]);
  const go = (next: Tab) => { setRailOpen(false); if (next === 'ringkasan') setSelectedMachine(null); if (next === 'pengadaan') setProcTarget(null); navigate(next); };
  const openUnit = (id: string) => { setRailOpen(false); navigate('ringkasan', id, true); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen((open) => !open); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleTabs = TABS.filter(([k]) => uiRole === 'procurement' ? BUYER_TABS.includes(k) : !['tim', 'paket'].includes(k) || (canSupervise(role) && !demoSession));
  const facility = ov && isMap ? <FacilityMap ov={ov} updated={overview.updated} freshness={<RequestState {...overview} retry={refresh} />} demoRole={!user || !!demoSession} selected={selectedMachine ?? (tab === 'tampilan3d' ? pumpId : null)} onSelect={(id) => { if (tab === 'tampilan3d') navigate('ringkasan'); setSelectedMachine(id); }} onOpenCase={openCase} onOpenUnit={(id) => navigate('ringkasan', id, true)} onOpenProcurement={openProcurement} onOpenGuide={() => setGuideOpen(true)} onChanged={refresh} zonePages={visibleTabs.map(([id, label]) => ({ id, label }))} onOpenPage={go} /> : null;
  const pageTitle = tab === 'ringkasan' ? (pumpId ? `Mesin ${pumpId}` : 'Ruang kendali') : tab === 'tampilan3d' ? 'Peta 3D' : tab === 'profil' ? 'Profil' : tab === 'performance' ? 'Performance Lab' : tab === 'hilang' ? 'Halaman tidak ditemukan' : TABS.find(([k]) => k === tab)?.[1] ?? '';
  useEffect(() => { document.title = [translate(pageTitle), 'ManualMechanic'].filter(Boolean).join(', '); }, [pageTitle, lang]);
  const [dangerOpened, setDangerOpened] = useState(0);
  const commands: PaletteCommand[] = [
    ...visibleTabs.map(([k, l]) => ({ id: `go:${k}`, group: 'Halaman', label: l, keywords: { kasus: 'kasus', wo: 'work order wo', inventaris: 'inventaris gudang sparepart', pengadaan: 'pengadaan po supplier', ringkasan: 'dashboard peta 3d unit' }[k as string] ?? '', run: () => go(k) })),
    ...(canSupervise(role) && !demoSession ? [{ id: 'go:performance', group: 'Pengembang', label: 'Performance Lab (RAG Benchmark)', keywords: 'performance lab rust benchmark', run: () => go('performance') }] : []),
    { id: 'act:guide', group: 'Perintah', label: 'Buka panduan', keywords: 'panduan help guide cara pakai error', run: () => setGuideOpen(true) },
    { id: 'act:theme', group: 'Perintah', label: theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap', keywords: 'tema gelap terang', run: toggleTheme },
    ...(ov?.llm_available ? [{ id: 'act:llm', group: 'Perintah', label: useLlm ? 'Matikan jawaban AI lengkap' : 'Nyalakan jawaban AI lengkap', keywords: 'gemini asisten', run: () => setUseLlm(!useLlm) }] : []),
    ...(user && !demoSession ? [{ id: 'go:profil', group: 'Halaman', label: 'Profil saya', run: () => go('profil') }] : []),
  ];
  const stop = (k: Tab, label: string, badge?: ReactNode) => (
    <button key={k} type="button" className="rail-stop" aria-current={tab !== k ? undefined : k === 'ringkasan' && pumpId ? 'location' : 'page'} onClick={() => go(k)}>
      <svg className="rail-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TAB_ICONS[k]} /></svg><span>{label}</span>{badge}
    </button>
  );

  return (
    <div className={`shell${railOpen ? ' rail-open' : ''}${uiRole === 'teknisi' ? ' has-phone-nav' : ''}`}>
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <nav className="rail" aria-label="Navigasi utama">
        <a className="rail-brand" href="/" aria-label="ManualMechanic, buka Tugas saya" onClick={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); go('tugas'); } }}>
          <img className="rail-logo" src="/logo-mark.svg" width={36} height={36} alt="" aria-hidden="true" />
          <span>ManualMechanic<small>Perawatan mesin hidrolik</small></span>
        </a>
        <div className="rail-line">
          <div className="rail-group">{visibleTabs.filter(([k]) => k !== 'paket').map(([k, label]) => stop(k, label, k === 'tugas' && tasks.total > 0 ? <span className="count alert">{tasks.total}<span className="sr-only"> menunggu Anda</span></span> : k === 'ringkasan' && critical > 0 ? <span className="count warn">{critical}<span className="sr-only"> mesin kritis</span></span> : undefined))}</div>
          {canSupervise(role) && !demoSession && (
            <div className="rail-group">
              <div className="rail-group-label">Pengembang</div>
              {stop('performance', 'Performance Lab')}
            </div>
          )}
        </div>
        {(!user || demoSession) && <div className="rail-foot">
          <div className="rail-who">
            <span className="demo-tag">DEMO</span>
            <div><b>{demoSession ? 'Sesi demo' : 'Mode lokal'}</b><span>{roleName[uiRole]}</span></div>
          </div>
        </div>}
      </nav>

      <div className="workspace-main">
      <header className="topbar">
        <div className="topbar-in">
          <button type="button" className="icon-btn rail-toggle" aria-label="Buka navigasi" aria-expanded={railOpen} onClick={() => setRailOpen(!railOpen)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <img className="topbar-logo" src="/logo-mark.svg" width={44} height={44} alt="" aria-hidden="true" />
          <div className="topbar-title">{pageTitle}</div>
          <button type="button" className="palette-trigger" onClick={() => setPaletteOpen(true)} aria-label="Cari (Ctrl+K)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="label-long">Cari mesin, masalah, atau suku cadang</span><span className="label-short">Cari</span>
            <kbd>Ctrl K</kbd>
          </button>
          <span className="spacer" />
          <DangerReport units={ov?.pumps.map((pump) => pump.id) ?? []} onOpenCase={openCase} onSent={() => void refresh()} opened={dangerOpened} />
          <button type="button" className="btn sm topbar-guide-btn" onClick={() => setGuideOpen(true)} aria-label="Buka panduan penggunaan">
            <span>Panduan</span>
          </button>
          {visibleTabs.some(([k]) => k === 'paket') && (
            <button type="button" className="icon-btn topbar-plan" aria-label="Paket" title="Paket" aria-current={tab === 'paket' ? 'page' : undefined} onClick={() => go('paket')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TAB_ICONS.paket} /></svg><span className="topbar-plan-label">Paket</span>
            </button>
          )}
          <details className="controls agent-settings" ref={settings} onToggle={(event) => setSettingsOpen(event.currentTarget.open)}><summary className="icon-btn" aria-label="Pengaturan sistem" title="Pengaturan sistem"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg></summary><div className="agent-settings-panel card">
            <LanguageSelect />
            {!user && !demoSession && <label className="ctl">Peran demo
              <select className="sel" value={role} onChange={(e) => setRoleState(e.target.value as Role)}>
                <option value="teknisi">Teknisi</option><option value="supervisor">Supervisor</option>
              </select>
            </label>}
            <label className="ctl" title={ov?.llm_available ? `Memakai ${ov.llm_model}` : undefined}>
              Jawaban AI lengkap
              <button role="switch" aria-checked={useLlm && !!ov?.llm_available} className={`switch ${useLlm && ov?.llm_available ? 'on' : ''}`} disabled={!ov?.llm_available} onClick={() => setUseLlm(!useLlm)} aria-label="Jawaban AI lengkap" />
            </label>
            {!ov?.llm_available && <span className="sub">Belum tersedia di server ini.</span>}
            <label className="ctl">Pemantauan otomatis
              <button role="switch" aria-checked={!!ov?.auto} className={`switch ${ov?.auto ? 'on' : ''}`} disabled={!canSupervise(role) || !!demoSession || !ov || autoBusy || !!overview.error} onClick={toggleAuto} aria-label="Pemantauan otomatis" title={!canSupervise(role) ? 'Hanya owner atau supervisor yang dapat mengubah pemantauan otomatis.' : undefined} />
              {!canSupervise(role) && <span className="sub">Hanya owner atau supervisor</span>}
            </label>
            <p className="sub">Pemantauan otomatis memeriksa mesin terus-menerus dan membuat masalah baru bila ada yang tidak wajar. Perbaikan tetap menunggu persetujuan supervisor.</p>
            {settingsOpen && canSupervise(role) && !demoSession && <ServiceStatus />}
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
          {user && !demoSession && <AccountMenu user={user} active={tab === 'profil'} loggingOut={loggingOut} onOpen={(section) => { setRailOpen(false); navigate('profil', section); }} onGuide={() => setGuideOpen(true)} logout={logout} />}
        </div>
      </header>

      {demoSession && (
        <div className="demo-sandbox-bar" role="region" aria-label="Mode demo">
          <div className="page row wrap demo-bar-in">
            <span className="demo-tag">DEMO</span><span className="demo-text grow">Data latihan, tidak memengaruhi mesin atau supplier sungguhan.</span>
            <div className="row wrap">
              <label className="row"><span className="label-long">Coba sebagai</span>
                <select className="sel" aria-label="Coba sebagai" disabled={demoBusy} value={demoSession.active_role} onChange={(e) => void handleDemoRoleSwitch(e.target.value as 'teknisi' | 'supervisor' | 'procurement')}>
                  <option value="teknisi">Teknisi</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="procurement">Pengadaan</option>
                </select>
              </label>
              <button type="button" className="btn sm" disabled={demoBusy || demoSession.remaining_resets <= 0} onClick={() => void handleDemoReset()}><span>Ulangi</span><span className="label-long">demo ({demoSession.remaining_resets} kali lagi)</span></button>
              <button type="button" className="btn sm" disabled={loggingOut} onClick={() => void logout()}><span>Keluar</span><span className="label-long">demo</span></button>
            </div>
          </div>
        </div>
      )}

      <main id="main-content">
      {tab !== 'profil' && tab !== 'tugas' && ((!ov && needsOverview) || !!overview.error) && <div className="page connection"><RequestState {...overview} retry={refresh} />{!user && !demoSession && <span className="sub">Mode lokal tanpa akun.</span>}</div>}
      <Suspense fallback={routeFallback}>
      {user && !demoSession && tab === 'profil' && <Profile section={profileSection} onSection={(section) => navigate('profil', section === 'profil' ? undefined : section)} logout={logout} loggingOut={loggingOut} />}
      {(!user || demoSession) && tab === 'profil' && <div className="page"><p className="notice warn" role="status">Halaman profil hanya tersedia saat login akun aktif.</p></div>}
      {tab === 'tugas' && (uiRole === 'teknisi'
        ? <TechnicianTasks name={user && !demoSession ? user.name || user.username : 'Teknisi'} tasks={tasks} workId={workId} onWork={(id) => navigate('tugas', id ?? undefined)} onOpen={openTask} onAsk={() => go('asisten')} onChanged={refresh} />
        : <MyTasks role={uiRole} tasks={tasks} ov={ov} flash={flash} onChanged={refresh} onOpen={openTask} onNavigate={go} />)}
      {tab === 'tim' && !demoSession && <TeamManagement role={role} />}
      {tab === 'paket' && !demoSession && <Membership role={role} planId={planId} onPlan={(id) => navigate('paket', id ?? undefined)} />}
      {tab === 'hilang' && <NotFound onHome={() => go('tugas')} />}
      {tab === 'pengetahuan' && <KnowledgeBase demo={!!demoSession} role={role} pumps={ov?.pumps} />}
      {tab === 'performance' && (canSupervise(role) && !demoSession
        ? <PerformanceLab />
        : <div className="page"><p className="notice warn" role="status">Performance Lab hanya tersedia untuk owner atau supervisor di luar sesi demo.</p></div>)}
      {ov && tab === 'ringkasan' && pumpId && <Dashboard ov={ov} canManage={canSupervise(role)} selected={pumpId} onSelect={(id) => navigate('ringkasan', id, true)} onOpenCase={openCase} onBack={() => { setSelectedMachine(null); navigate('ringkasan'); }} flash={flash} refresh={refresh} />}
      {facility && (tab === 'ringkasan' ? <div className="control-room"><div className="cr-hero">{facility}<HeroReadouts ov={ov!} id={selectedMachine ?? worstUnit(ov!.pumps)?.id ?? null} /><MachineSwitcher pumps={ov!.pumps} id={selectedMachine ?? worstUnit(ov!.pumps)?.id ?? null} onSelect={setSelectedMachine} />{(selectedMachine ?? worstUnit(ov!.pumps)?.id) && <UnitInspector key={selectedMachine ?? 'top'} ov={ov!} id={(selectedMachine ?? worstUnit(ov!.pumps)!.id)} onOpenUnit={openUnit} onOpenCase={openCase} onClose={selectedMachine ? () => setSelectedMachine(null) : undefined} />}</div><ControlDeck ov={ov!} focusId={selectedMachine} onOpenCase={openCase} onOpenCases={() => go('kasus')} onSelect={setSelectedMachine} onOpenBoard={() => document.getElementById('board-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} /><ControlSide ov={ov!} selected={selectedMachine} onSelect={setSelectedMachine} onOpenUnit={openUnit} onOpenCase={openCase} onOpenCases={() => go('kasus')} onOpenProcurement={(id) => id ? navigate('pengadaan', id) : go('pengadaan')} flash={flash} refresh={refresh} /></div> : facility)}
      {tab === 'kasus' && <Cases role={role} onHome={() => go('tugas')} onOpenProcurement={openProcurement} labels={ov?.fault_labels ?? {}} overview={ov} updated={overview.updated} onOpenUnit={(id) => navigate('ringkasan', id, true)} flash={flash} selected={caseId} onSelect={openCase} onClear={() => navigate('kasus')} onChanged={refresh} authenticated={!!user && !demoSession} demo={!!demoSession} />}
      {tab === 'wo' && <WorkOrders role={role} flash={flash} onChanged={refresh} onOpenCase={openCase} />}
      {tab === 'inventaris' && <Inventory role={role} onBuy={uiRole === 'procurement' ? undefined : (target) => { if (target) openProcurement(target.pumpId, target.componentId, target.caseId); else { setProcTarget(null); navigate('pengadaan'); } }} />}
      {tab === 'pengadaan' && <Procurement ov={ov} role={uiRole} actor={me} orderId={poId} onOrder={(id) => navigate('pengadaan', id ?? undefined)} onHome={() => go('tugas')} initialPumpId={procTarget?.pumpId} initialComponentId={procTarget?.componentId} initialCaseId={procTarget?.caseId} flash={flash} />}
      {ov && chatMounted && <div hidden={tab !== 'asisten'}><Chat username={user?.username ?? 'demo'} useLlm={useLlm && ov.llm_available} units={ov.pumps.map((pump) => pump.id)} onOpenCase={openCase} onChanged={refresh} onReportDanger={() => setDangerOpened((n) => n + 1)} /></div>}
      </Suspense>
      </main>
      </div>
      {uiRole === 'teknisi' && <nav className="phone-nav" aria-label="Navigasi cepat">{PHONE_TABS.map(([k, label, path]) => <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg><span>{label}</span>{k === 'tugas' && tasks.total > 0 && <span className="count alert">{tasks.total}</span>}</button>)}</nav>}
      <Welcome who={user && !demoSession ? user.username : 'demo'} name={user && !demoSession ? (user.name || user.username).split(' ')[0] : ''} role={uiRole} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} ov={ov ?? undefined} commands={commands} onOpenUnit={openUnit} onOpenCase={openCase} />
      {guideOpen && (
        <Suspense fallback={null}>
          <WorkflowGuide
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            ov={ov ?? null}
            role={uiRole}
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
