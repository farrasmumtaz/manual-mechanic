import type { ReactNode } from 'react';
import { locale } from '../i18n/translate';

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'acc' | 'run' | 'stale';
export const Badge = ({ tone, symbol, children }: { tone: Tone; symbol?: string; children: ReactNode }) => (
  <span className={`badge b-${tone}`}>
    {symbol ? <span className="badge-sym" aria-hidden="true">{symbol}</span> : <span className="badge-dot" aria-hidden="true" />}
    {children}
  </span>
);

const STATE: Record<string, [Tone, string, string]> = {
  normal: ['ok', 'Normal', '●'],
  waspada: ['warn', 'Waspada', '▲'],
  kritis: ['bad', 'Kritis', '✖'],
  sensor: ['stale', 'Sensor bermasalah', '◇'],
  ml_error: ['stale', 'Belum bisa dinilai', '◇'],
  'tidak ada data': ['stale', 'Tidak ada data', '◇'],
};
export const STATE_LABEL: Record<string, string> = Object.fromEntries(Object.entries(STATE).map(([key, [, label]]) => [key, label]));
/** Marks readings that come from the simulator, whatever state they show. */
export const SimulatedTag = () => <span className="source-tag is-simulated" title="Angka sensornya dari simulasi, bukan dari mesin asli.">Simulasi</span>;

export const StateBadge = ({ simulated, ...status }: { state: string; stale?: boolean; staleReason?: string; danger?: boolean; simulated?: boolean }) =>
  simulated ? <span className="row wrap"><SensorState {...status} /><SimulatedTag /></span> : <SensorState {...status} />;
const SensorState = ({ state, stale, staleReason, danger }: { state: string; stale?: boolean; staleReason?: string; danger?: boolean }) => {
  if (danger) return <span className="row wrap"><Badge tone="bad" symbol="✖">Bahaya belum selesai</Badge><span className="sub">Sensor: <span>{stale ? staleLabel(staleReason) : STATE[state]?.[1] ?? state}</span></span></span>;
  if (stale) return <Badge tone="stale" symbol="◇">{staleLabel(staleReason)}</Badge>;
  const [t, l, sym] = STATE[state] ?? ['info', state, '◆'];
  return <Badge tone={t} symbol={sym}>{l}</Badge>;
};

export const CASE: Record<string, [Tone, string]> = {
  selesai_otomatis: ['run', 'Sedang dikerjakan'], disetujui_dijalankan: ['run', 'Sedang dikerjakan'], selesai: ['ok', 'Selesai'],
  menunggu_persetujuan: ['warn', 'Perlu keputusan'], menunggu_klarifikasi: ['warn', 'Menunggu jawaban teknisi'],
  dieskalasi: ['warn', 'Butuh teknisi senior'], ditolak: ['info', 'Ditolak'], sensor_bermasalah: ['stale', 'Sensor bermasalah'],
  tidak_ada_gangguan: ['ok', 'Tidak ada gangguan'], dipantau: ['info', 'Dipantau'], gagal: ['bad', 'Gagal'], selesai_llm: ['acc', 'Dijawab asisten'],
};
export const CaseBadge = ({ status }: { status: string }) => {
  const [t, l] = CASE[status] ?? ['info', status];
  return <Badge tone={t}>{l}</Badge>;
};

export const RiskBadge = ({ risk }: { risk: string | null }) =>
  !risk ? null : <Badge tone={risk === 'tinggi' ? 'bad' : risk === 'sedang' ? 'warn' : 'ok'}>{`Risiko ${risk}`}</Badge>;

export const WO_TONE: Record<string, Tone> = { terbuka: 'warn', terjadwal: 'run', selesai: 'ok', dibatalkan: 'info' };
export const WO_LABEL: Record<string, string> = { terbuka: 'Belum ditugaskan', terjadwal: 'Sedang dikerjakan', selesai: 'Selesai', dibatalkan: 'Dibatalkan' };
export const PRIORITY_LABEL: Record<string, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };
export const WorkOrderBadge = ({ status }: { status: string }) => <Badge tone={WO_TONE[status] ?? 'info'}>{WO_LABEL[status] ?? status}</Badge>;
export const PriorityBadge = ({ priority }: { priority: string }) => <Badge tone={priority === 'tinggi' ? 'bad' : priority === 'sedang' ? 'warn' : 'info'}>{PRIORITY_LABEL[priority] ?? priority}</Badge>;

export const fmtTime = (ts: number) =>
  new Date(ts * 1000).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const pct = (v: number | null | undefined) => (v == null ? '-' : `${Math.round(v * 100)}%`);

export type Freshness = 'fresh' | 'stale' | 'invalid' | 'missing';
const FRESH_LABEL: Record<Freshness, string> = { fresh: 'Data baru', stale: 'Data kedaluwarsa', invalid: 'Data tidak valid', missing: 'Data tidak ada' };
/** A reading with a wrong clock has no age, so it is invalid and not old. */
export const freshnessOf = (status: { stale?: boolean; stale_reason?: string; state?: string } | null | undefined): Freshness =>
  !status ? 'missing' : status.stale ? /tidak valid/.test(status.stale_reason ?? '') ? 'invalid' : 'stale' : status.state === 'sensor' || status.state === 'ml_error' ? 'invalid' : status.state === 'tidak ada data' ? 'missing' : 'fresh';
export const staleLabel = (stale_reason?: string) => FRESH_LABEL[freshnessOf({ stale: true, stale_reason })];
export const FreshnessTag = ({ freshness, at }: { freshness: Freshness; at?: number | null }) => (
  <span className={`fresh-tag is-${freshness}`}>{FRESH_LABEL[freshness]}{at ? <time dateTime={new Date(at * 1000).toISOString()}> · {fmtTime(at)}</time> : null}</span>
);

/** Goes beside every number that is not the condition now. */
export const NotCurrent = ({ reason }: { reason?: string | null }) => !reason ? null : <p className="notice warn">{`Bukan kondisi sekarang: ${reason}.`}</p>;

/** Model confidence, never a damage percentage. */
export const ConfidenceMeter = ({ value, label = 'Keyakinan model' }: { value: number | null | undefined; label?: string }) => (
  <div className="conf-meter">
    <span className="conf-meter-label">{label}</span>
    <div className="conf-meter-row">
      <span className="conf-meter-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(1, value ?? 0)) * 100}%` }} /></span>
      <b>{pct(value)}</b>
    </div>
    <small>Seberapa yakin model, bukan persentase kerusakan.</small>
  </div>
);

const SOURCE_LABEL: Record<string, string> = { model: 'model', rule: 'aturan', technician: 'teknisi', teknisi: 'teknisi' };
export const SourceTag = ({ source }: { source: string | null | undefined }) => !source ? null : (
  <span className={`source-tag is-${source === 'teknisi' ? 'technician' : source}`} title="Sumber penilaian">{SOURCE_LABEL[source] ?? source}</span>
);

export const HashBadge = ({ hash, label = 'SHA-256' }: { hash: string | null | undefined; label?: string }) => !hash ? null : (
  <span className="hash-badge" title={`${label} ${hash}`}>
    <span>{label} {hash.slice(0, 10)}…</span>
    <button type="button" aria-label={`Salin ${label} lengkap`} onClick={() => void navigator.clipboard?.writeText(hash)}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
    </button>
  </span>
);

export const fmtIdr = (v: number | null | undefined) => v == null ? '-' : `Rp ${Math.round(v).toLocaleString(locale())}`;

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
