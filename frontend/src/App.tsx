import { useEffect, useRef, useState } from 'react';
import { api, setRole } from './api';
import Cases from './components/Cases';
import Chat from './components/Chat';
import Dashboard from './components/Dashboard';
import FacilityMap from './components/FacilityMap';
import Inventory from './components/Inventory';
import Procurement from './components/Procurement';
import Profile from './components/Profile';
import ProfileAvatar from './components/ProfileAvatar';
import NotificationBell from './components/NotificationBell';
import ServiceStatus from './components/ServiceStatus';
import WorkOrders from './components/WorkOrders';
import SupervisorTasks from './components/SupervisorTasks';
import TeamManagement from './components/TeamManagement';
import { canSupervise } from './types';
import type { Role, AuthUser, DemoSessionInfo } from './types';
import SessionGate from './SessionGate';
import ConnectionStatus from './components/ConnectionStatus';
import { RequestState, usePolling, errorMessage } from './usePolling';
import { useNavigation, type Tab } from './navigation';
import { UnsavedChangesPrompt } from './useUnsavedChanges';
import { useTheme } from './useTheme';

const TABS: [Tab, string][] = [
  ['tugas', 'Tugas saya'],
  ['kasus', 'Kasus'],
  ['wo', 'Work order'],
  ['inventaris', 'Inventaris'],
  ['pengadaan', 'Pengadaan'],
  ['tim', 'Tim'],
  ['asisten', 'Asisten'],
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
  const woOpen = ov?.pumps.reduce((a, p) => a + p.open_work_orders, 0) ?? 0;
  const isMap = (tab === 'ringkasan' && !pumpId) || tab === 'tampilan3d';

  return (
    <>
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <header className="topbar">
        <div className="topbar-in">
          <a className="brand" href="/" title="Kembali ke dashboard" aria-label="ManualMechanic — Dashboard" aria-current={tab === 'ringkasan' ? 'page' : undefined} onClick={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) { event.preventDefault(); setSelectedMachine(null); navigate('ringkasan'); } }}>
            <span className="brand-mark"><svg width="16" height="16" viewBox="0 0 32 32"><path d="M7 23V9l9 9 9-9v14" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <span className="brand-name">ManualMechanic</span>
          </a>
          <nav className="nav" aria-label="Navigasi utama">
            {TABS.filter(([k]) => (k !== 'tim' || (canSupervise(role) && !demoSession))).map(([k, l]) => (
              <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => navigate(k)}>
                {l}
                {k === 'kasus' && waiting > 0 && <span className="count alert">{String(waiting).padStart(2, '0')}</span>}
                {k === 'wo' && woOpen > 0 && <span className="count">{String(woOpen).padStart(2, '0')}</span>}
              </button>
            ))}
          </nav>
          <details className="controls agent-settings" ref={settings}><summary>Pengaturan agent</summary><div className="agent-settings-panel card">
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
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>
          <NotificationBell onOpenCase={openCase} demo={!user || !!demoSession} />
          {user && !demoSession && <ProfileAvatar user={user} active={tab === 'profil'} onClick={() => navigate('profil')} />}
        </div>
      </header>

      {demoSession && (
        <div className="demo-sandbox-bar" role="region" aria-label="Banner Sesi Demo Terisolasi">
          <div className="page row wrap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Sesi Demo Terisolasi ({demoSession.id})</strong> · Skenario: <code>{demoSession.scenario}</code> · {demoSession.labels.sensor_data} · {demoSession.labels.supplier_catalog} · {demoSession.labels.transactions}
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
      {tab !== 'profil' && tab !== 'tugas' && (!isMap || !ov) && <div className="page connection"><RequestState {...overview} retry={refresh} />{!user && !demoSession && <span className="sub">Lingkungan demo · Pergantian peran bukan autentikasi pengguna.</span>}</div>}
      {user && !demoSession && tab === 'profil' && <Profile logout={logout} loggingOut={loggingOut} />}
      {(!user || demoSession) && tab === 'profil' && <div className="page"><p className="notice warn" role="status">Halaman profil hanya tersedia saat login akun aktif.</p></div>}
      {tab === 'tugas' && (canSupervise(role) ? <SupervisorTasks role={role} onOpenCase={openCase} flash={flash} onChanged={refresh} /> : <WorkOrders role={role} mine flash={flash} onChanged={refresh} onOpenCase={openCase} />)}
      {tab === 'tim' && !demoSession && <TeamManagement role={role} />}
      {ov && tab === 'ringkasan' && pumpId && <Dashboard ov={ov} canManage={canSupervise(role)} selected={pumpId} onSelect={(id) => navigate('ringkasan', id, true)} onOpenCase={openCase} onBack={() => { setSelectedMachine(null); navigate('ringkasan'); }} flash={flash} refresh={refresh} />}
      {ov && isMap && <FacilityMap ov={ov} updated={overview.updated} freshness={<RequestState {...overview} retry={refresh} />} demoRole={!user || !!demoSession} selected={selectedMachine ?? (tab === 'tampilan3d' ? pumpId : null)} onSelect={(id) => { if (tab === 'tampilan3d') navigate('ringkasan'); setSelectedMachine(id); }} onOpenCase={openCase} onOpenUnit={(id) => navigate('ringkasan', id, true)} onOpenProcurement={openProcurement} onChanged={refresh} />}
      {ov && tab === 'kasus' && <Cases role={role} labels={ov.fault_labels} overview={ov} updated={overview.updated} onOpenUnit={(id) => navigate('ringkasan', id, true)} flash={flash} selected={caseId} onSelect={openCase} onClear={() => navigate('kasus')} onChanged={refresh} authenticated={!!user && !demoSession} />}
      {ov && tab === 'wo' && <WorkOrders role={role} flash={flash} onChanged={refresh} onOpenCase={openCase} />}
      {ov && tab === 'inventaris' && <Inventory role={role} />}
      {ov && tab === 'pengadaan' && <Procurement ov={ov} role={demoSession?.active_role ?? role} initialPumpId={procTarget?.pumpId} initialComponentId={procTarget?.componentId} flash={flash} />}
      {ov && <div hidden={tab !== 'asisten'}><Chat username={user?.username ?? 'demo'} useLlm={useLlm && ov.llm_available} onOpenCase={openCase} onChanged={refresh} /></div>}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
