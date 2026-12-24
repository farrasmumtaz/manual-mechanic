import { groupNumber } from './GroupedNumberInput';
import { useUrlFilters } from '../useUrlFilters';
import { api } from '../api';
import { Badge, Empty } from './ui';
import { RequestState, usePolling } from '../usePolling';
import InventoryEditor from './InventoryEditor';
import type { Role } from '../types';
import { canSupervise } from '../types';
import { useDebounced } from '../useDebounced';
import SearchField from './SearchField';

export type PurchaseTarget = { pumpId: string; componentId: string; caseId?: string };

/** `onBuy` opens the purchase form; null means the machine is unknown, so only the purchase page opens. */
export default function Inventory({ role, onBuy }: { role: Role; onBuy?: (target: PurchaseTarget | null) => void }) {
  const result = usePolling(api.inventory, 60000, true, ['inventory']);
  const purchases = usePolling(api.purchases, 60000, true, ['purchases']);
  const [filters, updateFilters] = useUrlFilters({ q: '' });
  const query = filters.q;
  const setQuery = (value: string) => updateFilters({ q: value }, true);
  const search = useDebounced(query);
  const inv = result.data ?? [];
  const pr = purchases.data ?? [];
  const orders = usePolling(api.workOrders, 60000, pr.length > 0, ['work-orders', 'all']);
  const matched = inv.filter((item) => [item.name, item.part_number, item.location].join(' ').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page">
      <div className="page-head"><div><h1>Stok suku cadang</h1><p>Barang yang ada di gudang dan letaknya.</p></div></div>
      <RequestState {...result} retry={result.refresh} />
      {canSupervise(role) && result.data && <InventoryEditor parts={inv} refresh={result.refresh} />}
      {!canSupervise(role) && <p className="sub">Hanya owner atau supervisor yang dapat mengubah stok.</p>}
      <div className="filters"><SearchField label="Cari suku cadang" value={query} onChange={(value) => { setQuery(value); }} placeholder="Nama atau lokasi" pending={query !== search} /></div>
      {result.data && <div className="grid inventory-grid">
        <div className="card">
          <div className="card-h"><h3>Barang di gudang</h3></div>
          <table><thead><tr><th>Suku cadang</th><th>Lokasi</th><th>Stok</th></tr></thead><tbody>
            {matched.map((i) => <tr key={i.part_id}><td>{i.name}<div className="sub">{i.part_number || 'Nomor barang belum diisi'}</div></td><td className="sub mono">{i.location}</td><td>{typeof i.stock !== 'number' ? '—' : i.stock <= 0 ? <Badge tone="bad">Kosong</Badge> : typeof i.min_stock === 'number' && i.stock <= i.min_stock ? <><span className="num">{groupNumber(i.stock)}</span> <Badge tone="warn">Stok menipis</Badge></> : <span className="num">{groupNumber(i.stock)}</span>}</td></tr>)}
          </tbody></table>
          {!matched.length && <Empty>Tidak ada suku cadang yang cocok.</Empty>}
        </div>
        <div className="card">
          <div className="card-h"><h3>Permintaan pembelian otomatis</h3></div>
          <RequestState {...purchases} retry={purchases.refresh} showUpdated={false} />
          {pr.length === 0 ? purchases.data && <Empty>Belum ada. Sistem membuatnya sendiri bila suku cadang yang dibutuhkan kosong.</Empty> : (
            <table className="work-orders-table"><thead><tr><th>Nomor</th><th>Suku cadang</th><th>Jumlah</th><th>Status</th></tr></thead><tbody>
              {pr.map((p) => {
                const job = orders.data?.find((w) => w.id === p.work_order_id);
                const closed = !!job && ['selesai', 'dibatalkan'].includes(job.status);
                // The request has no approval of its own: it only says what to buy. Approval happens on the purchase order.
                const wanted = p.status === 'menunggu persetujuan' && !closed;
                return <tr key={p.id} className="work-order-row"><td className="id"><span className="plate">{p.id}</span></td><td>{inv.find((i) => i.part_id === p.part_name)?.name ?? p.part_name}<div className="sub">{p.reason}</div></td><td className="num" data-label="Jumlah">{groupNumber(p.qty)}</td><td>{wanted ? <Badge tone="warn">Perlu dibelikan</Badge> : closed ? <Badge tone="info">Pekerjaan sudah ditutup</Badge> : <Badge tone="info">{p.status.charAt(0).toUpperCase() + p.status.slice(1)}</Badge>}
                  {wanted && onBuy && <div className="request-buy"><button type="button" className="btn sm" aria-label={`Buat pembelian untuk ${p.id}`} disabled={!orders.data && !orders.error} onClick={() => onBuy(job ? { pumpId: job.pump_id, componentId: job.component_id ?? '', caseId: job.case_id || undefined } : null)}>Buat pembelian</button></div>}</td></tr>;
              })}
            </tbody></table>
          )}
        </div>
      </div>}
    </div>
  );
}
