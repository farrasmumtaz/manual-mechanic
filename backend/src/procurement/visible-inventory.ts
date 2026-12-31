import type { DbService } from '../db/db.service';
import { demoSessionId, shelfStock } from '../demo-scope';

/** Perubahan stok yang terjadi di dalam satu sesi demo: barang diterima dikurangi suku cadang yang dipasang. Gudang asli tidak berubah. */
export async function demoStockChange(db: DbService, session: string | null): Promise<Map<string, number>> {
  const change = new Map<string, number>();
  if (!session) return change;
  const [received, used] = await Promise.all([
    db.client.goodsReceiptLine.groupBy({ by: ['spare_part_id'], where: { goodsReceipt: { demo_session_id: session } }, _sum: { qty_received: true } }),
    db.client.inventoryReservation.groupBy({ by: ['part_id'], where: { demo_session_id: session, status: 'consumed' }, _sum: { qty: true } }),
  ]);
  for (const line of received) change.set(line.spare_part_id, line._sum.qty_received ?? 0);
  for (const item of used) change.set(item.part_id, (change.get(item.part_id) ?? 0) - (item._sum.qty ?? 0));
  return change;
}

/** Daftar inventaris seperti yang terlihat pada permintaan ini. Di sesi demo: stok skenario ditambah perubahan di sesi itu. */
export async function visibleInventory(db: DbService): Promise<any[]> {
  const items = await db.q('SELECT * FROM inventory ORDER BY part_id');
  const session = demoSessionId();
  if (!session) return items;
  const change = await demoStockChange(db, session);
  return items.map((item) => ({ ...item, stock: shelfStock(item) + (change.get(item.part_id) ?? 0) }));
}
