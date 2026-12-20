import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview, Pump } from '../types';
import { FAULT, guess, nextStep, problemTitle } from '../plain';

const URGENCY: Record<string, number> = { kritis: 0, sensor: 1, ml_error: 1, waspada: 2, 'tidak ada data': 3, normal: 4 };
const CLOSED = new Set(['selesai', 'tidak_ada_gangguan', 'ditolak']);
const CASE_URGENCY: Record<string, number> = { menunggu_persetujuan: 0, menunggu_klarifikasi: 1, dieskalasi: 2, sensor_bermasalah: 3, gagal: 4 };

const worst = (pumps: Pump[]) => [...pumps].sort((a, b) => (URGENCY[a.status.state] ?? 5) - (URGENCY[b.status.state] ?? 5) || (b.status.confidence ?? 0) - (a.status.confidence ?? 0))[0];

/** Four answers before any detail: what is happening, how sure, what next, who acts. */
export default function QuestionStrip({ ov, onOpenCase, onSelect }: { ov: Overview; onOpenCase: (id: string) => void; onSelect: (id: string) => void }) {
  const cases = useQuery({ queryKey: ['cases', 'all'], queryFn: ({ signal }) => api.cases(signal), staleTime: 15000, refetchInterval: 30000 }, queryClient);
  const critical = ov.pumps.filter((p) => p.status.state === 'kritis').length;
  const watch = ov.pumps.filter((p) => p.status.state === 'waspada').length;
  const unreliable = ov.pumps.filter((p) => p.status.stale || ['sensor', 'ml_error', 'tidak ada data'].includes(p.status.state)).length;
  const top = worst(ov.pumps);
  const topStale = !!top && (top.status.stale || ['sensor', 'ml_error', 'tidak ada data'].includes(top.status.state));
  const topFault = top?.status.label && top.status.state !== 'normal' ? FAULT[top.status.label]?.problem ?? ov.fault_labels[top.status.label] ?? top.status.label : null;

  const open = (cases.data ?? []).filter((c) => !CLOSED.has(c.status)).sort((a, b) => (CASE_URGENCY[a.status] ?? 9) - (CASE_URGENCY[b.status] ?? 9) || b.created_at - a.created_at);
  const nextCase = open[0];
  const [step, who] = nextCase ? nextStep(nextCase) : [null, null];
  const waiting = open.filter((c) => c.status === 'menunggu_persetujuan').length;

  const whatTone = critical ? 'is-bad' : watch ? 'is-warn' : unreliable ? 'is-stale' : '';
  const sureTone = topStale ? 'is-stale' : '';

  return (
    <section className="question-strip" aria-label="Ringkasan keadaan pabrik">
      <div className={`question-tile ${whatTone}`}>
        <span className="eyebrow">Ada apa?</span>
        <strong>{critical ? `${critical} mesin kritis` : watch ? `${watch} mesin perlu diwaspadai` : unreliable ? `${unreliable} mesin datanya tidak bisa dipercaya` : 'Semua mesin normal'}</strong>
        <p>{top && top.status.state !== 'normal'
          ? <><span className="plate">{top.id}</span> {topStale ? (top.status.stale_reason ?? 'data sensor tidak baru') : topFault ?? 'perlu dicek'}</>
          : `${ov.pumps.length} mesin dipantau${unreliable ? `, ${unreliable} dengan data bermasalah` : ''}.`}</p>
        {top && top.status.state !== 'normal' && <button type="button" className="btn sm" onClick={() => onSelect(top.id)}>Sorot di peta</button>}
      </div>

      <div className={`question-tile ${sureTone}`}>
        <span className="eyebrow">Seberapa yakin?</span>
        <strong>{!top || top.status.state === 'normal' ? 'Tidak ada dugaan' : topStale ? 'Belum bisa dinilai' : guess(top.status.confidence)}</strong>
        <p>{topStale
          ? 'Data lama atau tidak valid tidak dipakai sebagai dasar keputusan.'
          : top && top.status.confidence != null && top.status.state !== 'normal'
            ? <>Keyakinan model <span className="num">{Math.round(top.status.confidence * 100)}%</span>, bukan persentase kerusakan. Belum divalidasi di mesin nyata.</>
            : 'Model belum memberi dugaan untuk mesin mana pun.'}</p>
      </div>

      <div className={`question-tile${waiting ? ' is-warn' : ''}`}>
        <span className="eyebrow">Apa berikutnya?</span>
        <strong>{cases.isLoading ? 'Memuat…' : step ?? 'Tidak ada tindakan'}</strong>
        <p>{nextCase ? <><span className="plate">{nextCase.id}</span> {problemTitle(nextCase, ov.fault_labels)}</> : cases.error ? 'Daftar masalah belum dapat dimuat.' : 'Tidak ada masalah yang berjalan.'}</p>
        {nextCase && <button type="button" className="btn sm cta" onClick={() => onOpenCase(nextCase.id)}>Buka {nextCase.id}</button>}
      </div>

      <div className="question-tile">
        <span className="eyebrow">Siapa bertindak?</span>
        <strong>{who ?? '—'}</strong>
        <p>{waiting ? `${waiting} masalah menunggu persetujuan manusia.` : open.length ? `${open.length} masalah berjalan.` : 'Belum ada yang perlu ditugaskan.'}</p>
      </div>
    </section>
  );
}
