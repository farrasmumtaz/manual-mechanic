import type { ActionSummary } from '../types';
import { CaseBadge, WorkOrderBadge, fmtTime } from './ui';
import { when } from '../plain';

export default function ChatActionSummary({ summary, onOpenCase }: { summary: ActionSummary; onOpenCase: (id: string) => void }) {
  return <section className="chat-action-summary" aria-label={`Hasil tersimpan ${summary.case_id}`}>
    <strong>Tercatat sebagai {summary.case_id}</strong>
    <p className="sub">Keadaan masalah pada {fmtTime(summary.checked_at)}. Termasuk pekerjaan yang sudah ada sebelum pesan ini.</p>
    {summary.status && <CaseBadge status={summary.status} />}
    {!summary.order_count && <p>Belum ada perintah kerja untuk masalah ini.</p>}
    {summary.orders.length > 0 && <ul>{summary.orders.map(order => <li key={order.id}>
      <strong>{order.id}</strong> {order.status && <WorkOrderBadge status={order.status} />}
      <p>{order.technician ? `Teknisi: ${order.technician}` : 'Belum ada teknisi'}{order.scheduled_at ? `. Jadwal: ${when(order.scheduled_at)}` : ''}</p>
      {order.purchases.map(p => <p key={p.id}>Pengajuan {p.id}: {p.qty ?? '—'} {p.part_name ?? 'suku cadang belum diisi'}, {p.status ?? 'status belum tersedia'}</p>)}
    </li>)}</ul>}
    {summary.order_count > summary.orders.length && <p className="sub">Menampilkan {summary.orders.length} dari {summary.order_count} pekerjaan. Sisanya ada di halaman Perintah kerja.</p>}
    <button className="btn sm" onClick={() => onOpenCase(summary.case_id)}>Buka masalah {summary.case_id}</button>
  </section>;
}
