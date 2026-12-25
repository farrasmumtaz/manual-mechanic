import type { CSSProperties } from 'react';
import { translate } from '../i18n/translate';

export type StationState = 'done' | 'now' | 'waiting' | 'blocked' | 'todo';
export interface Journey { stations: string[]; index: number; state: Exclude<StationState, 'done' | 'todo'>; note: string; complete: boolean }

/** A route line: stations before `index` are passed, `index` is where the case stands now. */
export function Route({ journey, color, label }: { journey: Journey; color?: string; label: string }) {
  const { stations, index, state, complete } = journey;
  // The first and last dots sit at the edges, the others in the middle of their column; the line must end at a dot.
  const last = stations.length - 1;
  const reach = complete || index >= last ? 'calc(100% - 16px)' : index <= 0 ? '0px' : `calc(${((index + 0.5) / stations.length) * 100}% - 8px)`;
  const style = { '--reach': reach, ...(color ? { '--route': color } : {}) } as CSSProperties;
  return (
    <ol className="route" style={style} aria-label={`${translate(label)}: ${translate(stations[index])} (${translate(journey.note)})`}>
      <li className="route-fill" aria-hidden="true" />
      {stations.map((name, i) => {
        const s: StationState = complete || i < index ? 'done' : i === index ? (state === 'now' ? 'now' : state) : 'todo';
        const cls = s === 'waiting' || s === 'blocked' ? `${s} now` : s;
        return (
          <li key={name} className={`station ${cls}${i === index ? ' is-current' : ''}`} aria-current={i === index && !complete ? 'step' : undefined}>
            <span className="station-dot" aria-hidden="true" />
            <span className="station-name">{name}</span>
          </li>
        );
      })}
    </ol>
  );
}

const CASE_STATIONS = ['Masalah terdeteksi', 'Diperiksa sistem', 'Keputusan supervisor', 'Dikerjakan teknisi', 'Selesai'];

export function caseJourney(status: string): Journey {
  const j = (index: number, state: Journey['state'], note: string, complete = false): Journey => ({ stations: CASE_STATIONS, index, state, note, complete });
  switch (status) {
    case 'menunggu_klarifikasi': return j(1, 'waiting', 'menunggu jawaban teknisi');
    case 'sensor_bermasalah': return j(1, 'blocked', 'sensor perlu diperiksa');
    case 'diproses': case 'dipantau': return j(1, 'now', 'sedang dianalisis');
    case 'menunggu_persetujuan': return j(2, 'waiting', 'menunggu keputusan supervisor');
    case 'dieskalasi': return j(2, 'now', 'diteruskan ke teknisi senior');
    case 'ditolak': return j(2, 'blocked', 'dugaan ditolak');
    case 'gagal': return j(3, 'blocked', 'tindakan gagal dijalankan');
    case 'disetujui_dijalankan': case 'selesai_otomatis': case 'selesai_llm': return j(3, 'now', 'sedang dikerjakan teknisi');
    case 'selesai': case 'tidak_ada_gangguan': return j(4, 'now', 'masalah ditutup', true);
    default: return j(0, 'now', status);
  }
}

const PO_STATIONS = ['Disiapkan', 'Persetujuan', 'Disetujui', 'Dikirim supplier', 'Barang diterima'];

export function poJourney(po: { status: string; lines?: { remaining_qty: number }[] }): Journey {
  const j = (index: number, state: Journey['state'], note: string, complete = false): Journey => ({ stations: PO_STATIONS, index, state, note, complete });
  switch (po.status) {
    case 'DRAFT': return j(0, 'now', 'belum diajukan');
    case 'PENDING_APPROVAL': return j(1, 'waiting', 'menunggu persetujuan');
    case 'REJECTED': return j(1, 'blocked', 'ditolak');
    case 'APPROVED': return j(2, 'now', 'siap dikirim ke supplier');
    case 'CANCELLED': return j(0, 'blocked', 'dibatalkan');
    case 'DISPATCHED': {
      const lines = po.lines ?? [];
      const received = lines.length > 0 && lines.every((l) => l.remaining_qty === 0);
      return received ? j(4, 'now', 'barang diterima penuh', true) : j(3, 'now', 'menunggu barang tiba');
    }
    default: return j(0, 'now', po.status);
  }
}

export const COMPONENT_LINE: Record<string, string> = {
  pump: 'var(--line-pump)', valve: 'var(--line-valve)', cooler: 'var(--line-cooler)', accumulator: 'var(--line-accumulator)',
};
