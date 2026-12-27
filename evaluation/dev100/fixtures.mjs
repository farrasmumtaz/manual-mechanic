// Pembangun kondisi awal. Isi per kasus ada di berkas fixture privat, bukan di sini.
// Tidak ada operasi yang boleh menulis jawaban chat, hasil prediksi, atau penjelasan SHAP: semuanya tetap dihitung aplikasi.
export class FixtureError extends Error {}
const TABLES = new Set(['pumps', 'asset_components', 'inventory', 'component_part_compatibilities', 'inventory_reservations', 'work_orders', 'purchase_requests', 'purchase_orders', 'purchase_order_lines', 'case_history', 'supplier_offers']);
const NAME = /^[a-z_"A-Z]+$/;
const need = (ok, message) => { if (!ok) throw new FixtureError(message); };

export function makeFixtureContext({ db, as, config, sim, seedCatalog, demo }) {
  const saved = {};
  const fill = (v) => typeof v === 'string' ? (v === '$sesi' ? (demo ? saved.sesi : null) : v.replace(/\$([a-z_]+)/g, (_, k) => { need(k in saved, `nilai $${k} belum ada`); return saved[k]; }))
    : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? ('ago' in v ? Date.now() / 1000 - v.ago : 'date_in' in v ? new Date(Date.now() + v.date_in * 1000) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'version' && typeof x === 'string' ? Number(fill(x)) : fill(x)]))) : v;
  const vectors = ({ bank, level }) => (bank ? sim.profiles.banks[bank]?.[level] : sim.profiles.healthy);
  const readings = async ({ unit, bank, level, n = 30, age = 0, freeze, zero, set }) => {
    const rows = vectors({ bank, level }); need(rows?.length, `bank sensor tidak ada: ${bank}/${level}`);
    for (let i = 0; i < n; i++) {
      const features = sim.vec2obj(rows[i % rows.length]);
      for (const [s, v] of Object.entries(freeze ?? {})) { features[`${s}_mean`] = v; features[`${s}_std`] = 0; }
      for (const s of zero ?? []) { features[`${s}_mean`] = 0; features[`${s}_std`] = 0; }
      Object.assign(features, set ?? {});
      await db.x('INSERT INTO sensor_readings (pump_id, ts, features) VALUES ($1,$2,$3::jsonb)', [unit, Date.now() / 1000 - age - (n - 1 - i) * 3, JSON.stringify(features)]);
    }
  };
  const call = async (step) => {
    const r = await as(step.as ?? 'supervisor', step.method ?? 'POST', fill(step.path), step.body ? fill(step.body) : undefined);
    need(r.status < 300, `${step.path} menjawab ${r.status}: ${JSON.stringify(r.body).slice(0, 300)}`);
    return r.body;
  };
  const ops = {
    /** Unit HPU lengkap dengan empat komponen simulasi, lewat seed katalog milik aplikasi sendiri. */
    async hpu({ id, name = id, location = 'Data uji', model = 'HPU-55' }) { await db.x("INSERT INTO pumps (id,name,location,model,criticality,is_demo,identity_source) VALUES ($1,$2,$3,$4,'sedang',true,'Fixture evaluasi') ON CONFLICT (id) DO NOTHING", [id, name, location, model]); await seedCatalog(db); },
    /** Aset yang hanya tercatat namanya, tanpa komponen simulasi. */
    async unit({ id, name = id }) { await db.x("INSERT INTO pumps (id,name,location,criticality,is_demo,identity_source) VALUES ($1,$2,'Data uji','sedang',false,'Fixture evaluasi') ON CONFLICT (id) DO NOTHING", [id, name]); },
    async row({ table, values }) {
      need(TABLES.has(table) && Object.keys(values).every((k) => NAME.test(k)), `tabel atau kolom fixture tidak diizinkan: ${table}`);
      const keys = Object.keys(values);
      const casts = Object.fromEntries((await db.q('SELECT column_name, udt_name FROM information_schema.columns WHERE table_name=$1', [table])).map((c) => [c.column_name, c.udt_name]));
      const params = keys.map((k) => { const v = fill(values[k]); return casts[k] === 'jsonb' ? JSON.stringify(v) : v; });
      await db.x(`INSERT INTO ${table} (${keys.map((k) => `"${k}"`).join(',')}) VALUES (${keys.map((k, i) => `$${i + 1}::${casts[k]}`).join(',')})`, params);
    },
    readings,
    async clear_readings({ unit }) { await db.x('DELETE FROM sensor_readings WHERE pump_id=$1', [unit]); },
    /** Hasilnya dihitung model dan aturan aplikasi; fixture hanya memicunya. */
    async diagnose({ unit, complaint = '', as: role = 'supervisor', save = 'kasus', expect }) {
      const c = await call({ as: role, path: '/diagnose', body: { pump_id: unit, complaint, use_llm: false } });
      saved[save] = c.id;
      saved.wo = (await db.one('SELECT id FROM work_orders WHERE pump_id=$1 ORDER BY created_at DESC, id DESC LIMIT 1', [unit]))?.id ?? '';
      if (expect) need(c.status === expect, `diagnosis ${unit} berstatus ${c.status}, diharapkan ${expect}`);
    },
    async version({ save = 'versi', case: id = '$kasus' }) { const c = await call({ as: 'supervisor', method: 'GET', path: `/cases/${fill(id)}` }); saved[save] = c.approval?.version ?? c.state?.assessments?.length; },
    async approve({ case: id = '$kasus', save = 'wo' }) {
      await ops.version({ save: 'versi', case: id });
      const c = await call({ path: `/cases/${fill(id)}/approve`, body: { version: Number(saved.versi) } });
      need(c.status === 'disetujui_dijalankan', `persetujuan berstatus ${c.status} (${c.hold ?? ''} ${c.message ?? ''})`);
      saved[save] = (await db.one('SELECT id FROM work_orders WHERE case_id=$1 ORDER BY created_at DESC LIMIT 1', [fill(id)]))?.id;
    },
    async chat({ as: role = 'teknisi', message, save }) { const r = await call({ as: role, path: '/chat', body: { message, case_id: null, use_llm: false, history: [] } }); if (save) { need(r.case?.id, 'chat fixture tidak membuat kasus'); saved[save] = r.case.id; saved.wo = (await db.one('SELECT id FROM work_orders WHERE case_id=$1 ORDER BY created_at DESC LIMIT 1', [r.case.id]))?.id ?? ''; } },
    async api(step) { await call(step); },
    async last({ table, save }) { need(TABLES.has(table), 'tabel tidak diizinkan'); saved[save] = (await db.one(`SELECT id FROM ${table} ORDER BY id DESC LIMIT 1`))?.id; need(saved[save], `belum ada baris ${table}`); },
    /** Memundurkan jam pembacaan dan penilaian yang sudah dihitung aplikasi, tanpa mengubah hasilnya. */
    async backdate({ case: id = '$kasus', reading = 0, assessed = 0, index = -1 }) {
      const c = await db.one('SELECT state, pump_id FROM cases WHERE id=$1', [fill(id)]), state = typeof c.state === 'string' ? JSON.parse(c.state) : c.state;
      const a = state.assessments.at(index); need(a, 'penilaian tidak ada');
      if (a.reading_ts) a.reading_ts -= reading; a.assessed_at -= assessed; if (a.inferred_at) a.inferred_at -= assessed;
      await db.x('UPDATE cases SET state=$1::jsonb WHERE id=$2', [JSON.stringify(state), fill(id)]);
      if (reading) await db.x('UPDATE sensor_readings SET ts=ts-$1 WHERE pump_id=$2', [reading, c.pump_id]);
    },
    async ml_down() { config.ML_URL = 'http://127.0.0.1:9'; },
  };
  return { saved, fill, as, ops,
    /** Unit contoh bawaan punya pembacaan sehat yang segar, sama seperti SIM_ON_READ di server, tetapi berurutan tetap. */
    async baseReadings() { for (const p of await db.q('SELECT id FROM pumps WHERE is_demo ORDER BY id')) { await db.x('DELETE FROM sensor_readings WHERE pump_id=$1', [p.id]); await readings({ unit: p.id }); } } };
}
export async function runSteps(ctx, steps) {
  for (const [i, { op, ...args }] of steps.entries()) {
    need(ctx.ops[op], `operasi fixture tidak dikenal: ${op}`);
    try { await ctx.ops[op](args); } catch (e) { throw new FixtureError(`langkah ${i + 1} (${op}): ${e.message}`); }
  }
}
/** Tindakan yang ditanyakan pengguna, dijalankan lewat API dengan akunnya sendiri. Dicatat terpisah dari jawaban chat. */
export async function runProbes(ctx, probes, take, diff) {
  const out = [];
  for (const { label, as, method = 'POST', path, body, repeat = 1, parallel = false, save_version } of probes) {
    if (save_version) await ctx.ops.version({}).catch(() => {});
    const before = await take(), send = () => ctx.as(as, method, ctx.fill(path), body ? ctx.fill(body) : undefined);
    const responses = parallel ? await Promise.all(Array.from({ length: repeat }, send)) : [];
    if (!parallel) for (let i = 0; i < repeat; i++) responses.push(await send());
    out.push({ label, as, method, path: ctx.fill(path), responses, effects: diff(before, await take()) });
  }
  return out;
}
