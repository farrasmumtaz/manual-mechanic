import type { ReactNode } from 'react';

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'acc';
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
  sensor: ['info', 'Sensor bermasalah', '◆'],
  ml_error: ['bad', 'Belum bisa dinilai', '◆'],
  'tidak ada data': ['info', 'Tidak ada data', '◆'],
};
export const STATE_LABEL: Record<string, string> = Object.fromEntries(Object.entries(STATE).map(([key, [, label]]) => [key, label]));
export const StateBadge = ({ state, stale }: { state: string; stale?: boolean }) => {
  if (stale) return <Badge tone="warn" symbol="◆">Data kedaluwarsa</Badge>;
  const [t, l, sym] = STATE[state] ?? ['info', state, '◆'];
  return <Badge tone={t} symbol={sym}>{l}</Badge>;
};

export const CASE: Record<string, [Tone, string]> = {
  selesai_otomatis: ['acc', 'Sedang dikerjakan'], disetujui_dijalankan: ['acc', 'Sedang dikerjakan'], selesai: ['ok', 'Selesai'],
  menunggu_persetujuan: ['warn', 'Perlu keputusan'], menunggu_klarifikasi: ['warn', 'Menunggu jawaban teknisi'],
  dieskalasi: ['acc', 'Butuh teknisi senior'], ditolak: ['info', 'Ditolak'], sensor_bermasalah: ['info', 'Sensor bermasalah'],
  tidak_ada_gangguan: ['ok', 'Tidak ada gangguan'], dipantau: ['info', 'Dipantau'], gagal: ['bad', 'Gagal'], selesai_llm: ['acc', 'Dijawab asisten'],
};
export const CaseBadge = ({ status }: { status: string }) => {
  const [t, l] = CASE[status] ?? ['info', status];
  return <Badge tone={t}>{l}</Badge>;
};

export const RiskBadge = ({ risk }: { risk: string | null }) =>
  !risk ? null : <Badge tone={risk === 'tinggi' ? 'bad' : risk === 'sedang' ? 'warn' : 'ok'}>Risiko {risk}</Badge>;

export const WO_TONE: Record<string, Tone> = { terbuka: 'warn', terjadwal: 'acc', selesai: 'ok', dibatalkan: 'info' };
export const WO_LABEL: Record<string, string> = { terbuka: 'Belum ditugaskan', terjadwal: 'Sedang dikerjakan', selesai: 'Selesai', dibatalkan: 'Dibatalkan' };
export const PRIORITY_LABEL: Record<string, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };
export const WorkOrderBadge = ({ status }: { status: string }) => <Badge tone={WO_TONE[status] ?? 'info'}>{WO_LABEL[status] ?? status}</Badge>;
export const PriorityBadge = ({ priority }: { priority: string }) => <Badge tone={priority === 'tinggi' ? 'bad' : priority === 'sedang' ? 'warn' : 'info'}>{PRIORITY_LABEL[priority] ?? priority}</Badge>;

export const fmtTime = (ts: number) =>
  new Date(ts * 1000).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const pct = (v: number | null | undefined) => (v == null ? '-' : `${Math.round(v * 100)}%`);

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
