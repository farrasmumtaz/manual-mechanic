import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { PurchaseOrder } from '../types';
import { rupiah } from '../plain';
import { personName, poName, poOpenQty, poReceived, type UiRole } from '../tasks';
import { errorMessage, useAction } from '../useAction';
import { useUnsavedChanges } from '../useUnsavedChanges';
import GroupedNumberInput from './GroupedNumberInput';
import LoadingSkeleton from './LoadingSkeleton';
import { Route, poJourney } from './Route';
import { Badge, HashBadge } from './ui';
import { locale } from '../i18n/translate';

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'acc' | 'run' | 'stale';
const STATUS: Record<string, [Tone, string]> = {
  DRAFT: ['info', 'Belum diajukan'], PENDING_APPROVAL: ['warn', 'Menunggu persetujuan'], APPROVED: ['ok', 'Sudah disetujui'],
  DISPATCHED: ['run', 'Dalam perjalanan'], REJECTED: ['bad', 'Ditolak'], CANCELLED: ['info', 'Dibatalkan'],
};
export const poBadge = (po: PurchaseOrder): [Tone, string] => poReceived(po) ? ['ok', 'Selesai'] : STATUS[po.status] ?? ['info', po.status];

const EVENT: Record<string, string> = {
  po_draft_created: 'Pengajuan dibuat', po_draft_updated: 'Pengajuan diubah', po_submitted_for_approval: 'Diajukan untuk disetujui', po_approved: 'Disetujui', po_rejected: 'Ditolak',
  po_cancelled: 'Dibatalkan', po_dispatched: 'Dikirim ke supplier', goods_receipt_recorded: 'Barang diterima', po_notification_retried: 'Pemberitahuan dikirim ulang',
};
const when = (iso: string) => new Date(iso).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function OrderDetail({ id, role, actor, flash, onBack, onHome }: { id: string; role: UiRole; actor: string; flash: (m: string) => void; onBack: () => void; onHome: () => void }) {
  const query = useQuery({ queryKey: ['purchase-order', id], queryFn: ({ signal }) => api.purchaseOrder(id, signal) }, queryClient);
  const { busy, saving, error, run } = useAction();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState('');
  const [got, setGot] = useState<string | null>(null);
  const [condition, setCondition] = useState('');
  useUnsavedChanges(saving || !!note || !!condition);
  const po = query.data;
  const back = <button type="button" className="btn crumb" onClick={onBack}>← Semua pembelian</button>;
  if (!po) return <div className="page procurement-page">{back}{query.error ? <p className="notice bad" role="alert">Pesanan tidak dapat dimuat: {errorMessage(query.error)} <button type="button" className="btn sm" onClick={() => void query.refetch()}>Coba lagi</button></p> : <LoadingSkeleton />}</div>;

  const boss = role === 'supervisor' || role === 'owner';
  const buyer = boss || role === 'procurement';
  const own = po.created_by === actor;
  const line = po.lines?.[0];
  const left = poOpenQty(po);
  const received = poReceived(po);
  const editable = ['DRAFT', 'PENDING_APPROVAL'].includes(po.status) || (po.status === 'APPROVED' && buyer);
  const cancellable = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(po.status) && (boss || own);
  const act = (fn: () => Promise<unknown>, message: string) => run(async (saved) => { await fn(); saved(); await query.refetch(); flash(message); });
  const incoming = got ?? String(left || 1);

  let action;
  if (po.status === 'DRAFT') action = <><h2>Ajukan untuk disetujui</h2><p>Belum ada yang dibayar. Orang lain harus menyetujui dulu.</p>
    <button className="btn primary big" disabled={busy} onClick={() => act(() => api.submitPurchaseOrder(po.id), 'Pengajuan terkirim.')}>Ajukan pembelian</button></>;
  else if (po.status === 'PENDING_APPROVAL' && rejecting) action = <><h2>Mengapa ditolak?</h2>
    <label className="field">Alasan (wajib)<textarea className="textarea" rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></label>
    <button className="btn danger big" disabled={busy || !note.trim()} onClick={() => act(async () => { await api.rejectPurchaseOrder(po.id, note); setNote(''); setRejecting(false); }, 'Pembelian ditolak.')}>Tolak pembelian</button>
    <button className="btn big" disabled={busy} onClick={() => { setRejecting(false); setNote(''); }}>Batal</button></>;
  else if (po.status === 'PENDING_APPROVAL' && boss && !own) action = <><h2>Setujui pembelian ini?</h2><p>Setelah disetujui, pesanan bisa dikirim ke {po.supplier_name}.</p>
    <button className="btn primary big" disabled={busy} onClick={() => act(() => api.approvePurchaseOrder(po.id), 'Pembelian disetujui.')}>Setujui pembelian</button>
    <button className="btn big" disabled={busy} onClick={() => setRejecting(true)}>Tolak</button></>;
  else if (po.status === 'PENDING_APPROVAL') action = <><h2>Menunggu persetujuan</h2>
    <p id="why-not">{own ? 'Anda yang mengajukan, jadi harus disetujui orang lain.' : 'Peran Anda tidak bisa menyetujui pembelian.'} Yang bisa menyetujui: owner atau supervisor{own ? ' lain' : ''}.</p>
    {boss && <button className="btn primary big" disabled aria-describedby="why-not">Setujui pembelian</button>}
    <button className="btn big" onClick={onHome}>Kembali ke Tugas saya</button></>;
  else if (po.status === 'APPROVED' && buyer) action = <><h2>Kirim pesanan</h2><p>{po.is_demo ? 'Ini data latihan, jadi pesanan hanya dikirim ke tujuan demo.' : `Pesanan dikirim ke ${po.supplier_name}.`} Stok gudang belum berubah sampai barangnya diterima.</p>
    <button className="btn primary big" disabled={busy} onClick={() => act(() => api.dispatchPurchaseOrder(po.id, `dispatch:${po.id}:v${po.version}`), 'Pesanan terkirim ke supplier.')}>Kirim pesanan ke supplier</button></>;
  else if (po.status === 'APPROVED') action = <><h2>Sudah disetujui</h2><p>Bagian pengadaan akan mengirim pesanannya ke supplier. Anda tidak perlu melakukan apa pun.</p></>;
  else if (received) action = <><span className="done-mark" aria-hidden="true">✓</span><h2>Barang sudah diterima</h2><p>Stok gudang sudah bertambah dan siap dipakai.</p>
    <button className="btn primary big" onClick={onHome}>Kembali ke Tugas saya</button></>;
  else if (po.status === 'DISPATCHED') action = <>
    {po.dispatch_status === 'failed' && <div className="notice warn"><b>Pemberitahuan ke supplier gagal terkirim.</b>{buyer && <button className="btn sm" disabled={busy} onClick={() => act(() => api.retryPoNotification(po.id), 'Pemberitahuan dikirim ulang.')}>Kirim ulang</button>}</div>}
    {buyer && line ? <form className="form-stack" onSubmit={(e) => {
      e.preventDefault();
      void act(async () => {
        await api.recordGoodsReceipt(po.id, { po_line_id: line.id, qty_received: Number(incoming) || 1, idempotency_key: `gr:${po.id}:${po.receipts.length + 1}:${incoming}`, notes: condition.trim() || undefined });
        setCondition(''); setGot(null);
      }, 'Barang tercatat. Stok gudang sudah bertambah.');
    }}>
      <h2>Barang sudah tiba?</h2>
      <label className="field">Jumlah yang diterima<GroupedNumberInput className="input" min={1} max={left} value={incoming} disabled={busy} onValueChange={setGot} /></label><p className="sub">Dipesan {line.qty}, belum diterima {left}.</p>
      <label className="field">Catatan kondisi barang (boleh dikosongkan)<input className="input" value={condition} maxLength={500} disabled={busy} placeholder="Contoh: kemasan utuh" onChange={(e) => setCondition(e.target.value)} /></label>
      <button className="btn primary big" disabled={busy || !(Number(incoming) >= 1 && Number(incoming) <= left)}>Catat barang diterima</button>
      <p className="sub">Stok gudang bertambah setelah Anda mencatatnya di sini.</p>
    </form> : <><h2>Barang dalam perjalanan</h2><p>Perkiraan sampai {po.estimated_delivery_days} hari setelah dikirim. Pengadaan atau supervisor yang mencatat saat barang tiba.</p></>}</>;
  else action = <><h2>{po.status === 'REJECTED' ? 'Pembelian ditolak' : 'Pembelian dibatalkan'}</h2><p>{po.approvals?.find((a) => a.decision === 'REJECTED')?.note ?? 'Buat pengajuan baru bila suku cadang masih dibutuhkan.'}</p>
    <button className="btn big" onClick={onBack}>Lihat semua pembelian</button></>;

  const row = (label: string, value: ReactNode, num = false) => <div className={label === 'Total' ? 'is-total' : undefined}><dt>{label}</dt><dd className={num ? 'num' : undefined}>{value}</dd></div>;
  return <div className="page procurement-page">{back}
    <header className="detail-head"><div className="row wrap"><span className="plate">{po.pump_id}</span><span className="plate">{po.po_number}</span><Badge tone={poBadge(po)[0]}>{poBadge(po)[1]}</Badge>{po.is_demo && <span className="demo-tag">DEMO</span>}<HashBadge hash={po.snapshot_hash} label="Snapshot" /></div><h1>{`Pembelian ${poName(po).toLowerCase()}`}</h1></header>
    <div className="card card-b"><Route journey={poJourney(po)} label={`Pembelian ${po.po_number}`} /></div>
    {error && <div className="notice bad" role="alert">{error}</div>}
    <div className="detail-grid"><div className="detail-main">
      <section className="card card-b"><h2>Rincian pesanan</h2>
        <dl className="plain-rows">
          {row('Barang', line ? <>{line.part_name} ({line.part_number})</> : '—')}{row('Jumlah', line?.qty ?? '—')}{row('Supplier', `${po.supplier_name}, ${po.supplier_city}`)}
          {row('Harga barang', rupiah(po.subtotal_idr), true)}{row('Ongkos kirim', rupiah(po.shipping_idr), true)}{po.tax_idr > 0 && row('Pajak', rupiah(po.tax_idr), true)}{row('Total', rupiah(po.total_idr), true)}
          {row('Diajukan oleh', personName(po.created_by))}{po.approved_by && row('Disetujui oleh', personName(po.approved_by))}
        </dl>
        <div className="row wrap"><a className="btn" href={api.poPdfUrl(po.id)} target="_blank" rel="noreferrer">Unduh surat pesanan (PDF)</a>{editable && !editing && <button className="btn" disabled={busy} onClick={() => { setQty(String(line?.qty ?? 1)); setEditing(true); }}>Ubah jumlah</button>}</div>
        {editing && editable && <form className="row wrap edit-qty" onSubmit={(e) => {
          e.preventDefault();
          void run(async (saved) => { const r = await api.updatePurchaseOrderDraft(po.id, { qty: Number(qty) }); setEditing(false); saved(); await query.refetch(); flash(r.approval_invalidated ? 'Jumlah diubah. Pembelian perlu disetujui lagi.' : 'Jumlah diubah.'); });
        }}>
          <label className="field">Jumlah baru<GroupedNumberInput className="input" min={1} max={50} value={qty} onValueChange={setQty} /></label>
          <button className="btn primary" disabled={busy || !(Number(qty) >= 1)}>Simpan</button><button type="button" className="btn" onClick={() => setEditing(false)}>Batal</button>
          {po.status !== 'DRAFT' && <p className="sub">Setelah diubah, pembelian harus diajukan dan disetujui lagi.</p>}</form>}
        {cancellable && <CancelOrder busy={busy} onCancel={(reason) => act(() => api.cancelPurchaseOrder(po.id, reason), 'Pembelian dibatalkan.')} />}
      </section>
      {!!po.audit_events?.length && <details className="card card-b"><summary>Riwayat</summary><ul className="plain-list">{po.audit_events.slice(0, 12).map((ev) => <li key={ev.id}><b>{EVENT[ev.action] ?? ev.action.replace(/_/g, ' ')}{ev.outcome !== 'success' ? ' (tidak berhasil)' : ''}</b><span>{personName(ev.actor)}, {when(ev.created_at)}{ev.reason ? `. ${ev.reason}` : ''}</span></li>)}</ul></details>}
    </div><aside className="card card-b detail-action form-stack" aria-label="Yang perlu dilakukan">{action}</aside></div>
  </div>;
}

function CancelOrder({ busy, onCancel }: { busy: boolean; onCancel: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return <details><summary>Batalkan pembelian</summary><div className="row wrap edit-qty"><label className="field">Alasan pembatalan<input className="input" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label><button className="btn danger" disabled={busy || !reason.trim()} onClick={() => onCancel(reason.trim())}>Batalkan pembelian</button></div></details>;
}
