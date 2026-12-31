import { useQuery } from '@tanstack/react-query';
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type DangerNow } from '../api';
import { DangerNowSheet } from './DangerNowField';
import { queryClient } from '../queryClient';
import { errorMessage } from '../usePolling';
import type { Overview } from '../types';
import ComponentDetailPanel, { PART_STATE } from './ComponentDetailPanel';
import ExplodedCalloutOverlay from './ExplodedCalloutOverlay';
import SensorDetailPanel from './SensorDetailPanel';
import { Badge, StateBadge } from './ui';
import { FAULT, guess, mapPump, num } from '../plain';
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
  DEFAULT_TILT,
  MIN_OVERVIEW_TILT,
  PARTS_3D,
  SENSORS_3D,
  SENSOR_GROUP_LABELS,
  type SensorGroup,
} from '../scene/hydraulicConfig';
import { ZONES, type ZoneId } from '../scene/facilityZones';
import type { ZonePage } from './FacilityZones';
import type { Tab } from '../navigation';
import { useHydraulicMlData } from '../scene/useHydraulicMlData';
import type { ProjectedCalloutResult, SelectedSceneItem } from '../scene/DetailedHydraulicUnit';
import { locale, translateList } from '../i18n/translate';

const itemLabel = (item: NonNullable<SelectedSceneItem>) => (item.kind === 'part' ? PARTS_3D : SENSORS_3D).find((p) => p.id === item.id)?.label ?? item.id;

const FacilityScene = lazy(() => import('./FacilityScene'));

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('[3D SceneBoundary]', error); }
  render() { return this.state.failed ? <div className="facility-placeholder" role="status">Peta 3D tidak dapat ditampilkan di browser ini. Pilih mesin dari daftar di bawah.</div> : this.props.children; }
}

export default function FacilityMap({ ov, updated, freshness, demoRole = false, selected, onSelect, onOpenCase, onOpenUnit, onOpenProcurement, onOpenGuide, onChanged, zonePages, onOpenPage }: { ov: Overview; updated?: number | null; freshness?: ReactNode; demoRole?: boolean; selected: string | null; onSelect: (id: string | null) => void; onOpenCase: (id: string) => void; onOpenUnit: (id: string) => void; onOpenProcurement?: (pumpId: string, componentId: string) => void; onOpenGuide?: () => void; onChanged?: () => void; zonePages?: ZonePage[]; onOpenPage?: (page: Tab) => void }) {
  const { theme } = useTheme();
  const scenePumps = useMemo(() => ov.pumps.map(mapPump), [ov.pumps]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [tilt, setTilt] = useState(DEFAULT_TILT);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const [zone, setZone] = useState<ZoneId | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [focusSelection, setFocusSelection] = useState(true);
  const [skipAnimation, setSkipAnimation] = useState(false);
  const [explosion, setExplosion] = useState<ExplosionControllerState>(createInitialExplosionState);
  const [activeSensorGroup, setActiveSensorGroup] = useState<SensorGroup | 'all'>('pressure');
  const [selectedItem, setSelectedItem] = useState<SelectedSceneItem>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [projectedCallouts, setProjectedCallouts] = useState<ProjectedCalloutResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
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
    setProjectedCallouts(null);
    if (selected) {
      setZone(null);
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

  useEffect(() => { if (zoom <= 1) { setPan([0, 0]); setZone(null); } }, [zoom]);

  /** Show one part or sensor on its own, or everything again when `item` is null. Opens the machine first if it is closed. */
  const selectSceneItem = useCallback((item: SelectedSceneItem, componentId: string | null = null) => {
    setSelectedComponentId(componentId);
    setSelectedItem(item);
    setPan([0, 0]);
    if (!item) { setAnnouncement('Semua bagian mesin ditampilkan.'); return; }
    setZoom(2);
    setAnnouncement(`Hanya menampilkan ${itemLabel(item)}.`);
    if (selected) {
      setFocusSelection(true);
      setExplosion((cur) => cur.phase === 'exploded' && cur.targetPumpId === selected ? cur : transitionOpen(cur, selected, performance.now(), immediate));
    }
  }, [selected, immediate]);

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
    setTilt(DEFAULT_TILT);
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
    setZone(null);
    onSelect(id);
  };

  /** Move the camera to a room; choosing the same room again goes back to the whole map. */
  const selectZone = (id: ZoneId) => {
    const next = zone === id ? null : id;
    setZone(next);
    setFocusSelection(false);
    setZoom(next ? 1.7 : 1);
    setPan([0, 0]);
    setAnnouncement(next ? `Peta menampilkan ${ZONES.find((item) => item.id === next)!.label}.` : 'Seluruh peta ditampilkan.');
  };

  const handleSkipAnimation = () => {
    setSkipAnimation(true);
    if (selected) {
      setExplosion((cur) => transitionOpen(cur, selected, performance.now(), true));
    }
  };

  const analyze = async (id: string, dangerNow: DangerNow) => {
    setAsking(null);
    if (pendingAnalysis.current) return;
    pendingAnalysis.current = true; setAnalyzing(true); setAnalysisError('');
    try { const result = await api.diagnose(id, '', false, dangerNow); onChanged?.(); if (mounted.current) onOpenCase(result.id); }
    catch (error: unknown) { if (mounted.current) setAnalysisError(errorMessage(error)); }
    finally { pendingAnalysis.current = false; if (mounted.current) setAnalyzing(false); }
  };

  const isExplodedView = Boolean(pump && explosion.phase !== 'overview');
  const rotateBy = useCallback((quarterTurns: number) => setRotation((value) => value + quarterTurns), []);
  const rotate = (step: number) => { const next = rotation + step; setRotation(next); setAnnouncement(`Arah tampilan ${((next % 4 + 4) % 4) * 90} derajat.`); };
  const tiltBy = useCallback((degrees: number) => setTilt((value) => Math.max(isExplodedView ? -45 : MIN_OVERVIEW_TILT, Math.min(88, value + degrees))), [isExplodedView]);
  const tiltStep = (degrees: number) => { tiltBy(degrees); setAnnouncement(degrees > 0 ? 'Peta dilihat dari lebih atas.' : 'Peta dilihat dari lebih bawah.'); };
  const label = pump?.status.label;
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
  const zoomBy = useCallback((delta: number) => setZoom((value) => {
    const [min, max] = isExplodedView ? [1.2, 4] : [1, 2.8];
    return Math.round(Math.max(min, Math.min(max, value + delta)) * 1000) / 1000;
  }), [isExplodedView]);

  return <div className="page facility-page">
    {asking && <DangerNowSheet pumpId={asking} onClose={() => setAsking(null)} onConfirm={(value) => void analyze(asking, value)} />}
    <div className="page-head"><div><h1>Ruang kendali</h1><p>Pilih mesin untuk melihat bagian dalamnya.{!demoRole && (ov.simulator || ov.ml.source === 'demo_synthetic') && ' Data sensornya dari simulasi.'}</p></div>
      {freshness ?? (updated != null && <span className="sub">Pembaruan terakhir: <time className="mono" dateTime={new Date(updated).toISOString()}>{new Date(updated).toLocaleTimeString(locale())}</time></span>)}</div>
    {!ov.ml.ok && <div className="notice bad">Pemeriksaan otomatis sedang tidak tersedia. Kondisi di peta bisa jadi sudah lama.</div>}
    <section className="facility card" aria-label="Peta kondisi mesin">
      {!ov.pumps.length ? <div className="facility-placeholder">Belum ada mesin terdaftar. Hubungi supervisor untuk menyiapkannya.</div> : <>
        <div className={`facility-layout ${pump ? '' : 'facility-layout-overview'} ${isExplodedView ? 'is-exploded' : ''}`}>
          <div ref={canvasPanelRef} className="facility-canvas-panel"><div className="facility-meta">
            {zones.length > 0 && <div className="facility-zones" aria-label="Warna area pabrik">{zones.map(([key, name]) => <span key={key}><i className={`zone-dot zone-${key}`} aria-hidden="true" />{name}</span>)}</div>}
            <div className="facility-status-legend" aria-label="Keterangan status"><span><b className="symbol-normal" aria-hidden="true">●</b>Normal</span><span><b className="symbol-warning" aria-hidden="true">▲</b>Waspada</span><span><b className="symbol-critical" aria-hidden="true">✖</b>Kritis</span><span><b className="symbol-unavailable" aria-hidden="true">◆</b>Data bermasalah</span></div>
          </div>

          {pump && isExplodedView && selectedItem && (
            <div className="sensor-group-bar" role="group" aria-label="Bagian yang ditampilkan">
              <button type="button" className="btn sm primary" onClick={() => selectSceneItem(null)}>Tampilkan semua bagian</button>
              <span className="sub">Hanya menampilkan <b>{itemLabel(selectedItem)}</b></span>
            </div>
          )}
          {pump && isExplodedView && !selectedItem && (
            <div className="sensor-group-bar" role="toolbar" aria-label="Pilih sensor yang ditampilkan">
              <span className="sub">Tampilkan sensor:</span>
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
                pumps={scenePumps}
                selected={pump?.id ?? null}
                focusSelected={focusSelection}
                onSelect={selectUnit}
                onRequestClose={requestClose}
                zoom={zoom}
                rotation={rotation}
                tilt={tilt}
                pan={pan}
                setPan={setPan}
                onRotate={rotateBy}
                onTilt={tiltBy}
                onZoom={zoomBy}
                reducedMotion={reducedMotion}
                dark={theme === 'dark'}
                explosionPhase={explosion.phase}
                phaseStartMs={explosion.phaseStartMs}
                partsState={partsState}
                sensorsState={sensorsState}
                activeSensorGroup={activeSensorGroup}
                selectedItem={selectedItem}
                onSelectItem={selectSceneItem}
                onProjectCallouts={setProjectedCallouts}
                skipAnimation={skipAnimation}
                zone={zone}
                onSelectZone={selectZone}
                zonePages={zonePages}
                onOpenPage={onOpenPage}
              />
            </Suspense></SceneBoundary>
            {pump && explosion.phase === 'exploded' && (
              <ExplodedCalloutOverlay
                projection={projectedCallouts}
                partsState={partsState}
                sensorsState={sensorsState}
                activeSensorGroup={activeSensorGroup}
                selectedItem={selectedItem}
                onSelectItem={selectSceneItem}
              />
            )}
            <div className="facility-controls" aria-label="Kontrol peta">
              <button className="btn sm" aria-label="Perbesar peta" onClick={() => setZoom((value) => Math.min(2.8, value + 0.25))}>+</button>
              <button className="btn sm" aria-label="Perkecil peta" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>−</button>
              <button className="btn sm" aria-label="Putar peta ke kiri 90 derajat" onClick={() => rotate(-1)}>↶</button>
              <button className="btn sm" aria-label="Putar peta ke kanan 90 derajat" onClick={() => rotate(1)}>↷</button>
              <button className="btn sm" aria-label="Lihat peta dari lebih atas" onClick={() => tiltStep(15)}>↑</button>
              <button className="btn sm" aria-label="Lihat peta dari lebih bawah" onClick={() => tiltStep(-15)}>↓</button>
              {!reducedMotion && <button className="btn sm" aria-pressed={skipAnimation} onClick={handleSkipAnimation}>{skipAnimation ? 'Animasi dilewati' : 'Lewati animasi'}</button>}
              <button className="btn sm" onClick={handleResetView}>Reset tampilan</button>
            </div>
            <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
          </div></div>

          {pump && <div className="facility-panel">
            <div className="facility-panel-head"><h3>Mesin terpilih</h3><button className="btn sm" onClick={() => { setZoom(1); setPan([0, 0]); setSelectedItem(null); setExplosion(createInitialExplosionState()); onSelect(null); }}>Tutup</button></div>
            <strong><span className="plate">{pump.id}</span> {pump.name}</strong>
            <span className="sub">{pump.location}, model {pump.model}</span>
            <StateBadge state={pump.status.state} stale={pump.status.stale} staleReason={pump.status.stale_reason} danger={!!pump.danger_case} simulated={pump.is_demo} />
            <dl className="facility-facts"><div><dt>Dugaan sistem</dt><dd>{label && label !== 'sensor' ? FAULT[label]?.problem ?? (label === 'normal' ? 'Tidak ada gangguan' : ov.fault_labels[label] ?? label) : 'Belum tersedia'}</dd></div>{label && label !== 'sensor' && label !== 'normal' && <div><dt>Skor model (eksperimental)</dt><dd>{guess(pump.status.confidence)}</dd></div>}<div><dt>Perintah kerja berjalan</dt><dd className="num">{pump.open_work_orders}</dd></div><div><dt>Masalah terbuka</dt><dd>{pump.open_case ? <span className="plate">{pump.open_case}</span> : 'Tidak ada'}</dd></div></dl>
            {pump.status.error && <p role="status">{pump.status.error}</p>}
            {pump.status.stale_reason && <p role="status">Kondisi belum bisa dinilai: {pump.status.stale_reason}.</p>}
            {pump.status.flags && pump.status.flags.length > 0 && <p><b>Yang tidak wajar:</b> {translateList(pump.status.flags, '; ')}</p>}
            {analysisError && <p className="form-error" role="alert">{analysisError}</p>}
            <div className="row wrap">
              {pump.open_case ? <button className="btn sm" onClick={() => onOpenCase(pump.open_case!)}>Buka masalah</button> : <button className="btn sm primary" disabled={analyzing || !ov.ml.ok} onClick={() => setAsking(pump.id)}>{analyzing ? 'Memeriksa…' : 'Periksa mesin ini'}</button>}
              <button className="btn sm" onClick={() => onOpenUnit(pump.id)}>Lihat detail mesin</button>
            </div>

            {analyzing && (
              <div className="analysis-progress" role="status" aria-label={`Pemeriksaan ${pump.id}`}>
                <span className="analysis-spinner" aria-hidden="true" />
                <span>Sistem sedang memeriksa {pump.id}.</span>
                <span className="num sub" aria-hidden="true">{analysisElapsedSec} detik</span>
              </div>
            )}

            {(pump.status.state === 'kritis' || pump.status.state === 'waspada') && (
              <div className="next-step-guide" role="note" aria-label="Langkah berikutnya">
                <strong>Langkah berikutnya</strong>
                <p>{pump.open_case
                  ? `Buka masalah ${pump.open_case} untuk membaca dugaan sistem dan memutuskan siapa yang memeriksa.`
                  : 'Tekan Periksa mesin ini. Sistem akan mencatat masalahnya dan menyarankan langkah perbaikan.'}</p>
                {onOpenGuide && <button type="button" className="link-button" onClick={onOpenGuide}>Buka panduan</button>}
              </div>
            )}

            <div className="component-list-fallback" aria-label="Daftar bagian mesin">
              <h4>Bagian mesin</h4>
              {componentsQuery.isLoading ? <span className="sub">Memuat bagian mesin…</span> : componentsQuery.error ? <p className="sub" role="alert">Bagian mesin belum dapat dimuat. <button type="button" className="link-button" onClick={() => void componentsQuery.refetch()}>Coba lagi</button></p> : (
                <div className="component-list-grid">
                  {components.map((comp) => {
                    const isSel = selectedBackendComponentId === comp.id;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        className={`facility-unit ${isSel ? 'is-selected' : ''}`}
                        aria-pressed={isSel}
                        onClick={() => { const part = PARTS_3D.find((p) => p.assetComponentKey && p.assetComponentKey === comp.ml_target); if (part) selectSceneItem({ kind: 'part', id: part.id }, comp.id); else { setSelectedItem(null); setSelectedComponentId(comp.id); } }}
                      >
                        <span>{comp.name}{components.some((other) => other.id !== comp.id && other.name === comp.name) && <small> {comp.position_code}</small>}</span>
                        <Badge tone={PART_STATE[comp.display_state][0]} symbol={PART_STATE[comp.display_state][2]}>{PART_STATE[comp.display_state][1]}</Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <details className="component-list-fallback">
              <summary>Semua sensor ({SENSORS_3D.length})</summary>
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
                      <span>{s.label}</span>
                      <span className="num">{st?.mean != null ? `${num(st.mean, 1)} ${s.unit}` : '—'}</span>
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
            onClose={() => selectSceneItem(null)}
          />
        )}

        <details className="facility-unit-list"><summary>Pilih dari daftar mesin</summary><div className="facility-units" aria-label="Pilih mesin pada peta">{ov.pumps.map((item) => <button key={item.id} className={`facility-unit ${pump?.id === item.id ? 'is-selected' : ''}`} aria-pressed={pump?.id === item.id} onClick={() => selectUnit(item.id)}><span>{item.id}</span><StateBadge state={item.status.state} stale={item.status.stale} staleReason={item.status.stale_reason} danger={!!item.danger_case} simulated={item.is_demo} /></button>)}</div></details>
      </>}
    </section>
  </div>;
}
