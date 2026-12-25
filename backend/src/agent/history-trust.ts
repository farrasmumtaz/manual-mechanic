import type { DbService } from '../db/db.service';

/**
 * Riwayat hanya menjadi bukti bila yang mengesahkannya supervisor atau owner. Kolom `verified` saja tidak cukup:
 * catatan lama bisa disahkan teknisi. Barisnya tidak diubah; supervisor dapat mengesahkannya ulang lewat aplikasi.
 * Peran diambil dari jejak audit saat pengesahan, lalu dari akun pengesahnya. Tanpa login (hanya lokal) tidak ada peran yang bisa dicek.
 */
export const trustedHistorySql = (h: string) => `${h}.verified AND ${h}.verified_by IS NOT NULL AND ${h}.verified_at IS NOT NULL${process.env.AUTH_ENABLED === 'false' ? '' : `
  AND COALESCE(
    (SELECT a.actor_role FROM audit_events a WHERE a.entity_type = 'case_history' AND a.entity_id = ${h}.id AND a.actor = ${h}.verified_by
       AND a.action = 'case_history_verified_for_rag' AND a.outcome = 'success' ORDER BY a.created_at DESC, a.id DESC LIMIT 1),
    (SELECT u.role FROM app_users u WHERE u.id = ${h}.verified_by OR u.username = ${h}.verified_by ORDER BY (u.id = ${h}.verified_by) DESC LIMIT 1)
  ) IN ('supervisor', 'owner')`}`;

/** Salinan baris dengan `verified` hanya bila pengesahannya sah. Data tersimpan tidak disentuh. */
export async function withHistoryTrust<T extends { id: string; verified?: boolean | null }>(db: Pick<DbService, 'q'>, rows: T[]): Promise<T[]> {
  const claimed = rows.filter((row) => row.verified).map((row) => row.id);
  if (!claimed.length) return rows;
  const trusted = new Set((await db.q(`SELECT h.id FROM case_history h WHERE h.id = ANY($1::text[]) AND ${trustedHistorySql('h')}`, [claimed])).map((row: { id: string }) => row.id));
  return rows.map((row) => (row.verified && !trusted.has(row.id) ? { ...row, verified: false } : row));
}
