import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type DangerNow } from '../api';
import { DangerNowSheet } from './DangerNowField';
import type { AssetComponentSummary, Overview, Pump, ReadingsResp } from '../types';
import { RequestState, usePolling, errorMessage } from '../usePolling';
import { FAULT, guess, guessText, notCurrent, when } from '../plain';
import { MultipleFaults } from './MultipleFaults';
import { jobTitle } from '../tasks';
import SensorChart from './SensorChart';
import ConfirmDialog from './ConfirmDialog';
import { CONFIRM_LABEL, PART_STATE } from './ComponentDetailPanel';
import { Badge, Empty, FreshnessTag, NotCurrent, StateBadge, WorkOrderBadge, freshnessOf } from './ui';
import { translate, translateList } from '../i18n/translate';

const FAULTS: [string, string][] = [['pump', 'Kebocoran pompa'], ['valve', 'Katup lambat'], ['cooler', 'Pendingin'], ['accumulator', 'Akumulator']];

/** The technician's finding on a part, if any. It outranks the sensor guess, as in the 3D view. */
const findingOn = (parts: AssetComponentSummary[], target: string) => {
  const found = parts.filter((p) => p.ml_target === target && p.status_source === 'technician');
  return found.find((p) => p.display_state !== 'hijau') ?? found[0];
};

function Health({ data, parts }: { data: ReadingsResp; parts: AssetComponentSummary[] }) {
  const comps = data.status?.components;
  if (!comps) return <Empty>Sistem belum bisa menilai bagian mesin ini.</Empty>;
  return (
    <div className="comp">
      {Object.entries(comps).map(([k, c]) => {
        const meta = data.components[k];
        const finding = findingOn(parts, k);
        const tone = c.severity >= 1 ? 'bad' : c.severity > 0 ? 'warn' : '';
        return (
          <div className="comp-row" key={k}>
            <div className="top">
              <span className="name">{FAULT[k]?.part.replace(/^./, (first) => first.toUpperCase()) ?? meta?.name ?? k}</span>
              {finding ? <Badge tone={PART_STATE[finding.display_state][0]} symbol={PART_STATE[finding.display_state][2]}>{PART_STATE[finding.display_state][1]}</Badge> : <span className="sub">{c.severity >= 1 ? 'Parah' : c.severity > 0 ? 'Mulai menurun' : 'Baik'}{c.severity > 0 && `, ${translate(guess(c.confidence).toLowerCase())}`}</span>}
            </div>
            <div className="bar"><i className={tone} style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, c.p_degraded))})` }} /></div>
            {finding && <span className="sub">{CONFIRM_LABEL[finding.technician_confirmation] ?? finding.status_text}</span>}
          </div>
        );
      })}
      <p className="sub">Makin panjang bilahnya, makin besar kemungkinan bagian itu sudah menurun. Ini dugaan sistem, jadi tetap periksa di mesin.</p>
    </div>
  );
}

/** What is wrong with this machine, in one title and one sentence. */
function verdict(pump: Pump, labels: Record<string, string>, flagged: boolean): [title: string, text: string] {
  const { state, label, stale, stale_reason, error, flags } = pump.status;
  if (pump.danger_case) return ['Ada laporan bahaya yang belum selesai', 'Mesin ini belum dinyatakan aman, apa pun pembacaan sensornya. Hanya inspeksi yang diizinkan sampai laporannya ditutup supervisor atau owner.'];
  if (stale || state === 'tidak ada data') return ['Kondisi mesin belum diketahui', stale_reason ? `Data sensornya tidak bisa dipakai: ${stale_reason}.` : 'Belum ada data sensor yang masuk.'];
  if (state === 'sensor') return ['Sensor perlu diperiksa', 'Data sensor tidak bisa dipercaya, jadi kondisi mesin belum bisa dinilai.'];
  if (state === 'ml_error') return ['Kondisi mesin belum bisa dinilai', error ? `Pemeriksaan otomatis gagal: ${error}` : 'Pemeriksaan otomatis sedang tidak tersedia.'];
  const fault = label ? FAULT[label] : undefined;
  if (state === 'normal' && (pump.open_case || pump.open_work_orders)) return ['Sensor mesin normal', 'Masih ada masalah atau pekerjaan yang belum selesai di mesin ini.'];
  if (state === 'normal' && flagged) return ['Sensor mesin normal', 'Teknisi menandai salah satu bagian mesin ini. Lihat Kondisi tiap bagian.'];
  if (state === 'normal') return ['Sensor mesin normal', pump.is_demo ? 'Angka sensornya dari simulasi, bukan dari mesin asli.' : 'Tidak ada gangguan yang terbaca sensor. Ini bukan bukti mesin sudah diperiksa langsung.'];
  return [fault?.problem ?? (label && label !== 'normal' ? labels[label] ?? label : 'Ada pembacaan yang tidak wajar'), fault?.symptom ?? (flags?.length ? `${flags.join('; ')}.` : 'Sensornya berbeda dari saat mesin sehat.')];
}

/** Machine page: what is wrong, what to do now, then the data behind it. */
export default function Dashboard({ ov, canManage, selected, onSelect, onOpenCase, onBack, flash, refresh }: { ov: Overview; canManage: boolean; selected: string; onSelect: (id: string) => void; onOpenCase: (id: string) => void; onBack?: () => void; flash: (m: string) => void; refresh: () => void }) {
  const pump = ov.pumps.find((p) => p.id === selected);
  const loadReadings = useCallback((signal: AbortSignal) => api.readings(selected, 60, signal), [selected]);
  const readings = usePolling(loadReadings, Math.max(10000, ov.tick_seconds * 1000), !!pump, ['readings', selected, 60], 10000);
  const data = readings.data;
  // Same resource as the 3D view, so both show the same condition for a part.
  const parts = usePolling(useCallback((signal: AbortSignal) => api.components(selected, signal), [selected]), 30000, !!pump, ['components', selected], 10000).data ?? [];
  const workOrders = usePolling(api.workOrders, 30000, true, ['work-orders', 'all']);
  const orders = workOrders.data?.filter((w) => w.pump_id === selected);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [faultPump, setFaultPump] = useState(selected);
  const [fault, setFault] = useState('cooler');
  const [sudden, setSudden] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const simPump = ov.pumps.some((p) => p.id === faultPump) ? faultPump : (ov.pumps[0]?.id ?? '');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [selected]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); if (mounted.current) { flash(ok); refresh(); void readings.refresh(); void workOrders.refresh(); } } catch (e: unknown) { if (mounted.current) flash(errorMessage(e)); } finally { if (mounted.current) setBusy(false); }
  };
  const check = async (id: string, dangerNow: DangerNow) => {
    setAsking(false); setChecking(true);
    await run(async () => { const c = await api.diagnose(id, '', false, dangerNow); if (mounted.current) onOpenCase(c.id); }, dangerNow === 'tidak_ada' ? 'Pemeriksaan selesai.' : 'Laporan bahaya tercatat.');
    if (mounted.current) setChecking(false);
  };

  const back = <button type="button" className="btn crumb" onClick={onBack}>← Kembali ke peta</button>;
  if (!pump) return <div className="page machine-page">{back}<div className="page-head"><div><h1 ref={heading} tabIndex={-1}>Mesin tidak ditemukan</h1><p>{selected} tidak ada di daftar mesin.</p></div></div>{ov.pumps[0] && <button className="btn" onClick={() => onSelect(ov.pumps[0].id)}>Buka {ov.pumps[0].id}</button>}</div>;

  const [title, text] = verdict(pump, ov.fault_labels, parts.some((p) => p.status_source === 'technician' && p.display_state !== 'hijau'));
  const abnormal = pump.status.state === 'kritis' || pump.status.state === 'waspada';
  return (
    <div className="page machine-page">
      {back}
      <div className="page-head"><div><h1 ref={heading} tabIndex={-1}><span className="plate">{pump.id}</span> {pump.name}</h1><p>{pump.location}, model {pump.model}</p></div><StateBadge state={pump.status.state} stale={pump.status.stale} staleReason={pump.status.stale_reason} danger={!!pump.danger_case} simulated={pump.is_demo} /></div>

      <section className={`card card-b machine-answer${abnormal || pump.open_case || pump.danger_case ? ' is-active' : ''}`} aria-labelledby="machine-answer">
        <h2 id="machine-answer">{title}</h2>
        <p>{text}</p>
        <MultipleFaults parts={pump.status.multiple_faults} />
        {abnormal && <p className="sub">{guessText(pump.status.confidence)}.</p>}
        {abnormal && !!pump.status.flags?.length && <p className="sub">Yang tidak wajar: {translateList(pump.status.flags, '; ')}.</p>}
        {pump.danger_case ? <button className="btn primary big" onClick={() => onOpenCase(pump.danger_case!)}>Buka masalah {pump.danger_case}</button> : pump.open_case ? <>
          <button className="btn primary big" onClick={() => onOpenCase(pump.open_case!)}>Buka masalah {pump.open_case}</button>
          <p className="sub">Masalah ini dicatat sebelumnya, jadi dugaannya bisa berbeda dari kondisi sensor sekarang.</p>
        </> : <>
          <button className={`btn big${abnormal ? ' primary' : ''}`} disabled={busy} onClick={() => setAsking(true)}>{checking ? 'Memeriksa…' : 'Periksa mesin ini'}</button>
          <p className="sub">Sistem membaca sensor, mencari panduan di manual, lalu menyarankan langkahnya.</p>
        </>}
      </section>

      <RequestState {...readings} retry={readings.refresh} />
      <div className="grid unit-detail">
        {data && <div className="card">
          <div className="card-h"><div><h3>Data sensor</h3><div className="sub">60 pembacaan terakhir. Garis putus-putus adalah nilai saat mesin sehat.</div></div><FreshnessTag freshness={freshnessOf(pump.status)} at={data.latest_ts} /></div>
          <div className="card-b"><NotCurrent reason={notCurrent(pump.status)} /><SensorChart data={data} /></div>
        </div>}
        <div className="grid">
          {data && <div className="card"><div className="card-h"><h3>Kondisi tiap bagian</h3></div><div className="card-b"><Health data={data} parts={parts} /></div></div>}
          <div className="card"><div className="card-h"><h3>Perintah kerja mesin ini</h3></div><div className="card-b">
            {(workOrders.error || !workOrders.data) && <RequestState {...workOrders} retry={workOrders.refresh} showUpdated={false} />}
            {orders?.map((w) => <div className="attention-row" key={w.id}><div><div className="row wrap"><span className="plate">{w.id}</span><WorkOrderBadge status={w.status} /></div><div>{jobTitle(w)}</div><div className="sub">{w.technician ?? 'Belum ada teknisi'}{w.scheduled_at ? `, ${when(w.scheduled_at)}` : ''}</div></div>{w.case_id && <button className="btn sm" aria-label={`Buka masalah ${w.case_id}`} onClick={() => onOpenCase(w.case_id)}>Buka masalah</button>}</div>)}
            {orders?.length === 0 && <Empty>Belum ada perintah kerja untuk mesin ini.</Empty>}
          </div></div>
        </div>
      </div>

      {ov.simulator && ov.scenario_controls_enabled && canManage && <details className="card demo-panel">
        <summary>Simulasi gangguan untuk demo</summary>
        <div className="card-h">
          <div className="sub">Data sensor diputar ulang dari {ov.ml.source === 'uci_real' ? 'rekaman mesin uji (dataset UCI)' : 'data buatan'}.</div>
          <Badge tone="info">Data baru tiap {ov.tick_seconds} detik</Badge>
        </div>
        <div className="card-b row wrap">
          <button className="btn" disabled={busy} onClick={() => run(() => api.scenarioStart(), 'Skenario demo dimulai. Pump-02 memburuk bertahap, Pump-03 langsung bocor berat.')}>Mulai skenario demo</button>
          <span className="sub">atau</span>
          <select aria-label="Mesin simulasi" className="sel" value={simPump} onChange={(e) => setFaultPump(e.target.value)}>{ov.pumps.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}</select>
          <select aria-label="Jenis gangguan simulasi" className="sel" value={fault} onChange={(e) => setFault(e.target.value)}>{FAULTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select aria-label="Perkembangan gangguan" className="sel" value={sudden ? 'y' : 'n'} onChange={(e) => setSudden(e.target.value === 'y')}><option value="n">Memburuk bertahap</option><option value="y">Langsung parah</option></select>
          <button className="btn" disabled={busy || !simPump} onClick={() => run(() => api.scenarioFault(simPump, fault, sudden), `Gangguan dimulai di ${simPump}.`)}>Mulai gangguan</button>
          <button className="btn" disabled={busy || !simPump} onClick={() => run(() => api.scenarioDropout(simPump, 'VS1'), `Sensor getaran ${simPump} dimatikan.`)}>Matikan sensor getaran</button>
          <span className="spacer" />
          <button className="btn danger" disabled={busy} onClick={() => setConfirmReset(true)}>Kembalikan semua mesin</button>
        </div>
      </details>}
      {asking && <DangerNowSheet pumpId={pump.id} onClose={() => setAsking(false)} onConfirm={(value) => void check(pump.id, value)} />}
      {confirmReset && <ConfirmDialog title="Kembalikan simulasi semua mesin?" description="Simulasi kembali ke kondisi normal. Masalah dan perintah kerja tetap tersimpan." confirmLabel="Kembalikan" onCancel={() => setConfirmReset(false)} onConfirm={() => { setConfirmReset(false); void run(() => api.scenarioReset(), 'Simulasi semua mesin kembali normal.'); }} />}
    </div>
  );
}
