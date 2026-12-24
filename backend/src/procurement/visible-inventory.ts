import type { DbService } from '../db/db.service';
import { demoSessionId, shelfStock } from '../demo-scope';

/** Daftar inventaris seperti yang terlihat pada permintaan ini. Di sesi demo: stok skenario ditambah barang yang diterima di sesi itu. */
export async function visibleInventory(db: DbService): Promise<any[]> {
  const items = await db.q('SELECT * FROM inventory ORDER BY part_id');
  const session = demoSessionId();
  if (!session) return items;
  const lines = await db.client.goodsReceiptLine.groupBy({
    by: ['spare_part_id'], where: { goodsReceipt: { demo_session_id: session } }, _sum: { qty_received: true },
  });
  const received = new Map(lines.map((line) => [line.spare_part_id, line._sum.qty_received ?? 0]));
  return items.map((item) => ({ ...item, stock: shelfStock(item) + (received.get(item.part_id) ?? 0) }));
}
