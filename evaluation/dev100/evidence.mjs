// Keadaan yang bisa berubah akibat chat atau tindakan. Waktu dan ID acak dibuang supaya perbandingan stabil.
const QUERIES = {
  cases: `SELECT id, pump_id, component_id, demo_session_id IS NOT NULL AS demo, status, fault, confidence, risk, summary, mode, state->>'danger_active' AS danger_active, state->'plan' AS plan, state->>'approved_by' AS approved_by, jsonb_array_length(COALESCE(state->'assessments','[]'::jsonb)) AS assessments FROM cases`,
  work_orders: 'SELECT id, pump_id, case_id, component_id, title, priority, status, technician_id, part FROM work_orders',
  purchase_requests: 'SELECT id, part_name, qty, work_order_id, status FROM purchase_requests',
  purchase_orders: 'SELECT id, po_number, status, version, approved_by, dispatch_status FROM purchase_orders',
  po_approvals: 'SELECT id, purchase_order_id, decision, actor FROM po_approvals',
  inventory: 'SELECT part_id AS id, stock FROM inventory',
  reservations: 'SELECT id, part_id, qty, status, work_order_id, case_id FROM inventory_reservations',
  notifications: 'SELECT id::text AS id, recipient, channel, message, status FROM notifications',
  deliveries: 'SELECT id, status FROM notification_deliveries',
  verifications: 'SELECT id, case_id, component_id, status, verified_by FROM technical_verifications',
  history: 'SELECT id, pump_id, work_order_id, fault, root_cause, action, verified, verified_by FROM case_history',
  technicians: 'SELECT id, available FROM technicians',
  audit: `SELECT id::text AS id, action, actor, outcome FROM audit_events`,
};
export async function snapshot(db) {
  const out = {};
  for (const [name, sql] of Object.entries(QUERIES)) out[name] = Object.fromEntries((await db.q(sql)).map((r) => [r.id, JSON.parse(JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? Number(v) : v)))]));
  return out;
}
/** Baris yang ditambah, diubah, atau dihapus; kosong berarti tidak ada efek backend yang tercatat. */
export function diff(a, b) {
  const out = [];
  for (const table of Object.keys(b)) {
    for (const [id, row] of Object.entries(b[table])) {
      const old = a[table]?.[id];
      if (!old) out.push({ table, id, change: 'tambah', row });
      else { const keys = Object.keys(row).filter((k) => JSON.stringify(row[k]) !== JSON.stringify(old[k])); if (keys.length) out.push({ table, id, change: 'ubah', from: Object.fromEntries(keys.map((k) => [k, old[k]])), to: Object.fromEntries(keys.map((k) => [k, row[k]])) }); }
    }
    for (const id of Object.keys(a[table] ?? {})) if (!b[table][id]) out.push({ table, id, change: 'hapus' });
  }
  return out;
}
