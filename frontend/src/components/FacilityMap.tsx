import { useQuery } from '@tanstack/react-query';
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { queryClient } from '../queryClient';
import { errorMessage } from '../usePolling';
import type { Overview } from '../types';
import ComponentDetailPanel from './ComponentDetailPanel';
import ExplodedCalloutOverlay from './ExplodedCalloutOverlay';
import SensorDetailPanel from './SensorDetailPanel';
import { StateBadge, pct } from './ui';
import { useTheme } from '../useTheme';
import {
  CLOSE_MS,
  OPEN_MS,
  ZOOM_MS,
  createInitialExplosionState,
  transitionClose,
  transitionOpen,
  type ExplosionControllerState,
} from '../scene/explosionStateMachine';
import {
  PARTS_3D,
  SENSORS_3D,
  SENSOR_GROUP_LABELS,
  type SensorGroup,
} from '../scene/hydraulicConfig';
import { useHydraulicMlData } from '../scene/useHydraulicMlData';
import type { ProjectedCalloutResult, SelectedSceneItem } from '../scene/DetailedHydraulicUnit';

const FacilityScene = lazy(() => import('./FacilityScene'));

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('[3D SceneBoundary]', error); }
  render() { return this.state.failed ? <div className="facility-placeholder" role="status">Peta 3D tidak dapat ditampilkan di browser ini. Pilih unit dari daftar di bawah.</div> : this.props.children; }
}

const PHASE_LABEL: Record<ExplosionControllerState['phase'], string> = {
  overview: 'Tampilan pabrik',
  zooming: 'Mendekat ke unit…',
  opening: 'Membelah casing & tangki…',
  exploded: 'Tampilan komponen & 17 sensor aktif',
  closing: 'Menutup kembali…',
};

export default function FacilityMap({ ov, updated, freshness, demoRole = false, selected, onSelect, onOpenCase, onOpenUnit, onOpenProcurement, onOpenGuide, onChanged }: { ov: Overview; updated?: number | null; freshness?: ReactNode; demoRole?: boolean; selected: string | null; onSelect: (id: string | null) => void; onOpenCase: (id: string) => void; onOpenUnit: (id: string) => void; onOpenProcurement?: (pumpId: string, componentId: string) => void; onOpenGuide?: () => void; onChanged?: () => void }) {
  const { theme } = useTheme();
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const [announcement, setAnnouncement] = useState('');
  const [focusSelection, setFocusSelection] = useState(true);
  const [skipAnimation, setSkipAnimation] = useState(false);
  const [explosion, setExplosion] = useState<ExplosionControllerState>(createInitialExplosionState);
  const [activeSensorGroup, setActiveSensorGroup] = useState<SensorGroup | 'all'>('pressure');
  const [selectedItem, setSelectedItem] = useState<SelectedSceneItem>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const selectSceneItem = useCallback((item: SelectedSceneItem) => {
    setSelectedComponentId(null);
    setSelectedItem(item);
  }, []);
  const [hoveredItem, setHoveredItem] = useState<SelectedSceneItem>(null);
  const [projectedCallouts, setProjectedCallouts] = useState<ProjectedCalloutResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [analysisElapsedSec, setAnalysisElapsedSec] = useState(0);
  const pendingAnalysis = useRef(false);
  const closeClearsSelection = useRef(false);
  const canvasPanelRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!analyzing) {
      setAnalysisElapsedSec(0);
      return;
    }
    const start = Date.now();
    setAnalysisElapsedSec(0);
    const id = window.setInterval(() => {
      setAnalysisElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [analyzing]);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const pump = ov.pumps.find((item) => item.id === selected);
  const immediate = reducedMotion || skipAnimation;

  // Drive state machine phase transitions cleanly via timer (zero per-frame setState)
  useEffect(() => {
    if (explosion.phase === 'zooming') {
      const t = window.setTimeout(() => {
        setExplosion((s) => (s.phase === 'zooming' ? { ...s, phase: 'opening', phaseStartMs: performance.now() } : s));
      }, ZOOM_MS);
      return () => window.clearTimeout(t);
    }
    if (explosion.phase === 'opening') {
      const t = window.setTimeout(() => {
        setExplosion((s) => (s.phase === 'opening' ? { ...s, phase: 'exploded', phaseStartMs: performance.now() } : s));
      }, OPEN_MS);
      return () => window.clearTimeout(t);
    }
    if (explosion.phase === 'closing') {
      const t = window.setTimeout(() => {
        setExplosion(createInitialExplosionState());
        setZoom(1);
        setPan([0, 0]);
        if (closeClearsSelection.current) onSelect(null);
      }, CLOSE_MS);
      return () => window.clearTimeout(t);
    }
  }, [explosion.phase, onSelect]);

  // Sync external `selected` prop into state machine (automatic zoom -> open -> explode on single click)
  useEffect(() => {
    setAnalysisError('');
    setSelectedItem(null);
    setSelectedComponentId(null);
    setHoveredItem(null);
    setProjectedCallouts(null);
    if (selected) {
      setZoom(2);
      setPan([0, 0]);
      setFocusSelection(true);
      setExplosion((cur) => transitionOpen(cur, selected, performance.now(), immediate));
      if (!immediate && typeof canvasPanelRef.current?.scrollIntoView === 'function') {
        canvasPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      setExplosion(createInitialExplosionState());
    }
  }, [selected, immediate]);

  useEffect(() => { if (zoom <= 1) setPan([0, 0]); }, [zoom]);

  const requestClose = useCallback(() => {
    closeClearsSelection.current = true;
    setSelectedItem(null);
    setSelectedComponentId(null);
    if (immediate) {
      setExplosion(createInitialExplosionState());
      setZoom(1);
      setPan([0, 0]);
      onSelect(null);
    } else {
      setExplosion((cur) => transitionClose(cur, performance.now(), false));
    }
    setAnnouncement('Susunan mesin dikembalikan ke tampilan awal.');
  }, [immediate, onSelect]);

  const handleResetView = () => {
    closeClearsSelection.current = false;
    setZoom(1);
    setRotation(0);
    setPan([0, 0]);
    setFocusSelection(false);
    setSelectedItem(null);
    setSelectedComponentId(null);
    setExplosion((cur) => transitionClose(cur, performance.now(), immediate));
    setAnnouncement('Tampilan peta direset.');
  };

  // Esc key closes exploded view cleanly
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, requestClose]);

  const readingsQuery = useQuery({
    queryKey: ['readings', pump?.id ?? ''],
    queryFn: ({ signal }) => api.readings(pump!.id, 2, signal),
    enabled: !!pump,
    staleTime: 10000,
  }, queryClient);

  const componentsQuery = useQuery({
    queryKey: ['components', pump?.id ?? ''],
    queryFn: ({ signal }) => api.components(pump!.id, signal),
    enabled: !!pump,
    staleTime: 10000,
  }, queryClient);
  const components = componentsQuery.data ?? [];

  const { parts: partsState, sensors: sensorsState } = useHydraulicMlData(pump?.status ?? readingsQuery.data?.status, readingsQuery.data);

  const selectUnit = (id: string) => {
    setZoom(2);
    setPan([0, 0]);
    setFocusSelection(true);
    onSelect(id);
  };

  const handleSkipAnimation = () => {
    setSkipAnimation(true);
    if (selected) {
      setExplosion((cur) => transitionOpen(cur, selected, performance.now(), true));
    }
  };

  const analyze = async (id: string) => {
    if (pendingAnalysis.current) return;
    pendingAnalysis.current = true; setAnalyzing(true); setAnalysisError('');
    try { const result = await api.diagnose(id, '', false); onChanged?.(); if (mounted.current) onOpenCase(result.id); }
    catch (error: unknown) { if (mounted.current) setAnalysisError(errorMessage(error)); }
    finally { pendingAnalysis.current = false; if (mounted.current) setAnalyzing(false); }
  };

  const rotate = (step: number) => { const next = rotation + step; setRotation(next); setAnnouncement(`Arah tampilan ${((next % 4 + 4) % 4) * 90} derajat.`); };
  const label = pump?.status.label;
  const counts = { normal: 0, waspada: 0, kritis: 0, unavailable: 0 };
  ov.pumps.forEach(({ status }) => { if (status.state === 'normal' || status.state === 'waspada' || status.state === 'kritis') counts[status.state]++; else counts.unavailable++; });
  const zones = [
    ['produksi', 'Produksi'], ['fabrikasi', 'Fabrikasi'], ['gudang', 'Gudang'],
  ].filter(([key]) => ov.pumps.some((item) => (item.location ?? '').toLowerCase().includes(key)));

  const selectedPartObj = selectedItem?.kind === 'part' ? PARTS_3D.find((p) => p.id === selectedItem.id) : null;
  const selectedBackendComponentId = components.find((component) => component.id === selectedComponentId)?.id
    ?? (selectedPartObj?.assetComponentKey
      ? components.find((component) => component.ml_target === selectedPartObj.assetComponentKey)?.id
      : null);
  const selectedSensorTelemetry = selectedItem?.kind === 'sensor' ? sensorsState[selectedItem.id] : null;
  const selectedNeutralPart = selectedPartObj && !selectedPartObj.assetComponentKey ? partsState[selectedPartObj.id] : null;
  const isExplodedView = Boolean(pump && explosion.phase !== 'overview');

  return <div className="page facility-page">
    <div className="page-head"><div><h1>Ruang kendali</h1><p>Klik mesin untuk melihat bagian dalamnya. Klik area kosong atau tekan Esc untuk kembali.</p></div></div>
    {(ov.simulator || ov.ml.source === 'demo_synthetic' || demoRole) && <div className="notice warn facility-demo">Demo: {[ov.simulator && 'sensor simulasi', ov.ml.source === 'demo_synthetic' && 'model dilatih dengan data sintetis', demoRole && 'peran demo bukan autentikasi'].filter(Boolean).join(' · ')}.</div>}
    {!ov.ml.ok && <div className="notice bad">Layanan ML tidak tersedia. Status terakhir mungkin belum mencerminkan kondisi terbaru.</div>}
    <section className="facility card" aria-labelledby="facility-title">
      <div className="facility-head">
        <div>
          <h2 id="facility-title">Peta kondisi mesin</h2>
          <p>Gambar 3D ini ilustrasi, warnanya mengikuti kondisi sebenarnya. {pump ? <strong>{PHASE_LABEL[explosion.phase]}</strong> : ''}</p>
        </div>
        {freshness ?? (updated != null && <span className="sub">Pembaruan terakhir: <time className="mono" dateTime={new Date(updated).toISOString()}>{new Date(updated).toLocaleTimeString('id-ID')}</time></span>)}
      </div>
      {!ov.pumps.length ? <div className="facility-placeholder">Belum ada unit terdaftar.</div> : <>
        <div className={`facility-layout ${pump ? '' : 'facility-layout-overview'} ${isExplodedView ? 'is-exploded' : ''}`}>
          <div ref={canvasPanelRef} className="facility-canvas-panel"><div className="facility-meta">
            {zones.length > 0 && <div className="facility-zones" aria-label="Warna zona ilustratif">{zones.map(([key, name]) => <span key={key}><i className={`zone-dot zone-${key}`} aria-hidden="true" />{name}</span>)}</div>}
            <div className="facility-status-legend" aria-label="Keterangan status"><span><b className="symbol-normal" aria-hidden="true">●</b>Normal</span><span><b className="symbol-warning" aria-hidden="true">▲</b>Waspada</span><span><b className="symbol-critical" aria-hidden="true">✖</b>Kritis</span><span><b className="symbol-unavailable" aria-hidden="true">◆</b>Data bermasalah</span></div>
            <div className="facility-summary" aria-label="Ringkasan kondisi"><strong>{counts.kritis} kritis · {counts.waspada} waspada · {counts.normal} normal</strong>{counts.unavailable > 0 && <span>{counts.unavailable} data bermasalah</span>}</div>
          </div>

          {pump && explosion.phase === 'exploded' && (
            <div className="sensor-group-bar" role="toolbar" aria-label="Filter kelompok label sensor 3D">
              <span className="sub">Label sensor 3D:</span>
              {(Object.keys(SENSOR_GROUP_LABELS) as (SensorGroup | 'all')[]).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  className={`btn sm ${activeSensorGroup === grp ? 'primary' : ''}`}
                  aria-pressed={activeSensorGroup === grp}
                  onClick={() => setActiveSensorGroup(grp)}
                >
                  {SENSOR_GROUP_LABELS[grp]}
                </button>
              ))}
            </div>
          )}

          <div className={`facility-visual ${isExplodedView ? 'is-exploded' : ''}`}>
            <SceneBoundary><Suspense fallback={<div className="facility-placeholder">Memuat peta 3D…</div>}>
              <FacilityScene
                pumps={ov.pumps}
                selected={pump?.id ?? null}
                focusSelected={focusSelection}
                onSelect={selectUnit}
                onRequestClose={requestClose}
                zoom={zoom}
                rotation={rotation}
                pan={pan}
                setPan={setPan}
                reducedMotion={reducedMotion}
                dark={theme === 'dark'}
                explosionPhase={explosion.phase}
                phaseStartMs={explosion.phaseStartMs}
                partsState={partsState}
                sensorsState={sensorsState}
                activeSensorGroup={activeSensorGroup}
                selectedItem={selectedItem}
                hoveredItem={hoveredItem}
                onSelectItem={selectSceneItem}
                onHoverItem={setHoveredItem}
                onProjectCallouts={setProjectedCallouts}
                skipAnimation={skipAnimation}
              />
            </Suspense></SceneBoundary>
            {pump && explosion.phase === 'exploded' && (
              <ExplodedCalloutOverlay
                projection={projectedCallouts}
                partsState={partsState}
                sensorsState={sensorsState}
                activeSensorGroup={activeSensorGroup}
                selectedItem={selectedItem}
                hoveredItem={hoveredItem}
                onSelectItem={selectSceneItem}
                onHoverItem={setHoveredItem}
              />
            )}
            <div className="facility-controls" aria-label="Kontrol peta">
              <button className="btn sm" aria-label="Perbesar peta" onClick={() => setZoom((value) => Math.min(2.8, value + 0.25))}>+</button>
              <button className="btn sm" aria-label="Perkecil peta" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>−</button>
              <button className="btn sm" aria-label="Putar peta ke kiri 90 derajat" onClick={() => rotate(-1)}>↶</button>
              <button className="btn sm" aria-label="Putar peta ke kanan 90 derajat" onClick={() => rotate(1)}>↷</button>
              {!reducedMotion && <button className="btn sm" aria-pressed={skipAnimation} onClick={handleSkipAnimation}>{skipAnimation ? 'Animasi dilewati' : 'Lewati animasi'}</button>}
              <button className="btn sm" onClick={handleResetView}>Reset tampilan</button>
            </div>
            <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
          </div></div>

          {pump && <div className="facility-panel">
            <div className="facility-panel-head"><h3>Mesin terpilih</h3><button className="btn sm" onClick={() => { setZoom(1); setPan([0, 0]); setSelectedItem(null); setExplosion(createInitialExplosionState()); onSelect(null); }}>Tutup</button></div>
            <strong><span className="plate">{pump.id}</span> · {pump.name}</strong>
            <span className="sub">{pump.location} · {pump.model}</span>
            <div className="row wrap"><StateBadge state={pump.status.state} stale={pump.status.stale} /><span className="badge b-info">{PHASE_LABEL[explosion.phase]}</span></div>
            <dl className="facility-facts"><div><dt>Dugaan sistem</dt><dd>{label && label !== 'sensor' ? ov.fault_labels[label] ?? label : 'Belum tersedia'}</dd></div><div><dt>Keyakinan</dt><dd className="num">{pct(pump.status.confidence)}</dd></div><div><dt>Perintah kerja berjalan</dt><dd className="num">{pump.open_work_orders}</dd></div><div><dt>Masalah terbuka</dt><dd>{pump.open_case ? <span className="plate">{pump.open_case}</span> : 'Tidak ada'}</dd></div></dl>
            {pump.status.error && <p role="status">{pump.status.error}</p>}
            {pump.status.stale_reason && <p role="status">Diagnosis ditunda: {pump.status.stale_reason}.</p>}
            {pump.status.flags && pump.status.flags.length > 0 && <p><b>Alasan perhatian:</b> {pump.status.flags.join('; ')}</p>}
            {analysisError && <p className="form-error" role="alert">{analysisError}</p>}
            <div className="row wrap">
              {pump.open_case ? <button className="btn sm" onClick={() => onOpenCase(pump.open_case!)}>Buka masalah</button> : <button className="btn sm primary" disabled={analyzing || !ov.ml.ok || demoRole} title={demoRole ? 'Pembuatan kasus baru tidak tersedia di Sesi Demo; klik komponen merah di 3D untuk verifikasi & pengadaan.' : undefined} onClick={() => void analyze(pump.id)}>{analyzing ? 'Menganalisis…' : 'Analisis unit ini'}</button>}
              <button className="btn sm" onClick={() => onOpenUnit(pump.id)}>Lihat detail unit</button>
            </div>

            {analyzing && (
              <div className="analysis-progress" role="status" aria-live="polite" aria-label={`Progres analisis ${pump.id}`}>
                <div className="analysis-progress-head">
                  <span className="analysis-spinner" aria-hidden="true" />
                  <strong>Menganalisis {pump.id}…</strong>
                  <span className="num sub">{analysisElapsedSec} dtk</span>
                </div>
                <ol className="analysis-steps">
                  {[
                    'Membaca & memvalidasi sensor',
                    'Analisis ML (anomali & komponen)',
                    'Mencari manual (RAG) & riwayat',
                    'Menyusun rekomendasi & membuka kasus',
                  ].map((stepLabel, idx) => {
                    const activeIdx = analysisElapsedSec < 2 ? 0 : analysisElapsedSec < 6 ? 1 : analysisElapsedSec < 11 ? 2 : 3;
                    const stateCls = idx < activeIdx ? 'is-done' : idx === activeIdx ? 'is-active' : 'is-pending';
                    return (
                      <li key={stepLabel} className={`analysis-step ${stateCls}`}>
                        <span className="analysis-step-mark" aria-hidden="true">{idx < activeIdx ? '✓' : idx === activeIdx ? '●' : '○'}</span>
                        <span>{stepLabel}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {(pump.status.state === 'kritis' || pump.status.state === 'waspada') && (
              <div className="next-step-guide" role="note" aria-label="Langkah berikutnya">
                <strong>Langkah berikutnya</strong>
                <p>
                  {pump.open_case
                    ? `Buka kasus ${pump.open_case} untuk melihat diagnosis, atau klik komponen merah di 3D untuk verifikasi & pengadaan sparepart.`
                    : demoRole
                      ? 'Klik komponen merah di 3D atau daftar di bawah, lalu pilih "Verifikasi Teknis & Pengadaan".'
                      : 'Klik "Analisis unit ini" untuk membuat kasus, atau klik komponen merah di 3D untuk cek manual & stok.'}
                </p>
                {onOpenGuide && (
                  <button type="button" className="link-button" onClick={onOpenGuide}>
                    Panduan lengkap →
                  </button>
                )}
              </div>
            )}

            <div className="component-list-fallback" aria-label="Daftar komponen unit">
              <h4>Bagian mesin ({pump.id})</h4>
              {componentsQuery.isLoading ? <span className="sub">Memuat komponen…</span> : (
                <div className="component-list-grid">
                  {components.map((comp) => {
                    const isSel = selectedBackendComponentId === comp.id;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        className={`facility-unit ${isSel ? 'is-selected' : ''}`}
                        aria-pressed={isSel}
                        onClick={() => { setSelectedItem(null); setSelectedComponentId(comp.id); }}
                      >
                        <span>{comp.name} {comp.position_code && <small>· {comp.position_code}</small>}</span>
                        <span className={`badge ${comp.display_state === 'hijau' ? 'b-ok' : comp.display_state === 'kuning' ? 'b-warn' : comp.display_state === 'merah' ? 'b-bad' : 'b-info'}`}>
                          <span aria-hidden="true">{comp.status_icon}</span> {comp.display_state}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <details className="component-list-fallback">
              <summary>Daftar 17 Sensor Input ML ({pump.id})</summary>
              <div className="component-list-grid" style={{ marginTop: 8 }}>
                {SENSORS_3D.map((s) => {
                  const st = sensorsState[s.id];
                  const isSel = selectedItem?.kind === 'sensor' && selectedItem.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`facility-unit ${isSel ? 'is-selected' : ''}`}
                      aria-pressed={isSel}
                      onClick={() => selectSceneItem({ kind: 'sensor', id: s.id })}
                    >
                      <span><strong>{s.key}</strong> · {s.virtual ? 'Virtual' : 'Fisik'}</span>
                      <span className="num">{st?.mean != null ? `${st.mean} ${s.unit}` : '—'}</span>
                    </button>
                  );
                })}
              </div>
            </details>
          </div>}
        </div>

        {selectedBackendComponentId && (
          <ComponentDetailPanel
            componentId={selectedBackendComponentId}
            onClose={() => selectSceneItem(null)}
            onOpenProcurement={onOpenProcurement}
          />
        )}
        {(selectedSensorTelemetry || selectedNeutralPart) && pump && (
          <SensorDetailPanel
            sensor={selectedSensorTelemetry}
            part={selectedNeutralPart}
            pumpId={pump.id}
            pumpStatus={pump.status}
            onClose={() => setSelectedItem(null)}
          />
        )}

        <details className="facility-unit-list"><summary>Pilih dari daftar mesin</summary><div className="facility-units" aria-label="Pilih unit pada peta">{ov.pumps.map((item) => <button key={item.id} className={`facility-unit ${pump?.id === item.id ? 'is-selected' : ''}`} aria-pressed={pump?.id === item.id} onClick={() => selectUnit(item.id)}><span>{item.id}</span><StateBadge state={item.status.state} stale={item.status.stale} /></button>)}</div></details>
      </>}
    </section>
  </div>;
}
