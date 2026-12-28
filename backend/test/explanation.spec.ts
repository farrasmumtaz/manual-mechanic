import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AgentService } from '../src/agent/agent.service';
import { assessmentsOf, latestAssessment, type Assessment } from '../src/agent/assessment';
import { CaseStore } from '../src/agent/case.store';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { COMP_KEYS, now } from '../src/domain';
import { ADDITIVITY_TOLERANCE, explainAssessment, snapshotHash } from '../src/ml/explanation';
import { MlService } from '../src/ml/ml.service';
import type { LocalShapExplanation } from '../src/ml/xai.contract';
import { configureHttpSecurity } from '../src/security/http-security';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/** Penjelasan SHAP dengan layanan ML dan model asli, sama seperti e2e.spec.ts. */
const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, SIM_ON_READ: CONFIG.SIM_ON_READ, GEMINI_API_KEY: CONFIG.GEMINI_API_KEY };
let app: INestApplication, db: DbService, ml: MlService, sim: SimService, tools: ToolsService, agent: AgentService, cases: CaseStore, pumps = 0;
type Client = ReturnType<typeof request.agent>;

beforeAll(async () => {
  Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, SIM_ON_READ: false, GEMINI_API_KEY: '' });
  app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
  app.setGlobalPrefix('api');
  configureHttpSecurity(app);
  await app.init();
  db = app.get(DbService); ml = app.get(MlService); sim = app.get(SimService); tools = app.get(ToolsService); agent = app.get(AgentService); cases = app.get(CaseStore);
});
// Batas permintaan dihitung per alamat IP lintas berkas tes, jadi berkas ini tidak boleh menghabiskannya.
const clearLimits = () => db.client.requestLimit.deleteMany({});
beforeEach(clearLimits);
afterEach(() => { jest.restoreAllMocks(); (tools as any).cache.clear(); });
afterAll(async () => { await clearLimits(); Object.assign(CONFIG, saved); await app?.close(); });

const local = async (features: Record<string, number>, components: string[]) => (await ml.explain(features, components)).local_shap_attribution;
const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
const visitor = () => request.agent(app.getHttpServer());
/** Siklus UCI asli dari bank simulator: hanya komponen ini yang menurun. */
const cycle = (component: string, n = 0) => {
  const levels = Object.values((sim.profiles as any).banks[component]) as number[][][];
  return sim.vec2obj(levels.at(-1)![n]);
};
/** Mesin operasional baru yang dihapus lagi, supaya data suite lain tidak berubah. */
async function withPump(work: (pump: string, read: (features: Record<string, number>, age?: number) => Promise<unknown>) => Promise<void>) {
  const pump = `Pump-X${++pumps}`, rollback = new Error('ROLLBACK');
  try {
    await db.transaction(async () => {
      await db.client.pump.create({ data: { id: pump } });
      await work(pump, (features, age = 0) => db.client.sensorReading.create({ data: { pump_id: pump, ts: now() - age, features } }));
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
}
const assess = async (pump: string) => (await tools.maintenancePlan(pump)).assessment as Assessment;
/** Isi seluruh tabel yang bisa dipengaruhi sebuah kasus. */
const everything = async () => JSON.stringify([
  await db.client.maintenanceCase.findMany({ orderBy: { id: 'asc' } }), await db.client.workOrder.findMany({ orderBy: { id: 'asc' } }), await db.client.purchaseRequest.findMany({ orderBy: { id: 'asc' } }),
  await db.client.inventory.findMany({ orderBy: { part_id: 'asc' } }), await db.client.notification.count(), await db.client.agentLog.count(), await db.client.sensorReading.count(),
], (_, value) => (typeof value === 'bigint' ? String(value) : value));

describe('penjelasan dari model asli', () => {
  it.each(COMP_KEYS)('%s: skor awal + seluruh kontribusi = p_degraded yang tersimpan', async (component) => withPump(async (pump, read) => {
    await read(cycle(component));
    const entry = await assess(pump);
    expect(entry).toMatchObject({ fault: component, provenance: { model_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/), background_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) } });
    const out = await explainAssessment(entry, local);
    expect(out).toMatchObject({ availability: 'available', reason: null, background: { cycles: 21, unstable_cycles: 11, cycles_used_in_training: 15 } });
    const [item] = out.components;
    expect(item.component).toBe(component);
    expect(item.sensors).toHaveLength(17);
    const sum = item.sensors.reduce((total, sensor) => total + sensor.contribution, item.base_value);
    expect(Math.abs(sum - item.p_degraded)).toBeLessThanOrEqual(ADDITIVITY_TOLERANCE);
    expect(Math.abs(item.p_degraded - entry.provenance!.p_degraded[component])).toBeLessThanOrEqual(1.0001e-4);
    // Tiga teratas + sensor lainnya = total penuh, dan tiap sensor = mean + std.
    const top = item.sensors.slice(0, 3), others = item.sensors.slice(3);
    expect(Math.min(...top.map((s) => Math.abs(s.contribution)))).toBeGreaterThanOrEqual(Math.max(...others.map((s) => Math.abs(s.contribution))));
    for (const sensor of item.sensors) {
      expect(sensor.contribution).toBeCloseTo(sensor.mean.contribution + sensor.std.contribution, 12);
      expect(sensor.mean.observed).toBe(entry.features![`${sensor.sensor_id}_mean`]);
    }
    // Skor pendingin berurutan tidak punya arti, jadi tidak pernah dikirim sebagai angka.
    expect(item.evaluation!.chronological_accuracy === null).toBe(component === 'cooler');
  }));

  it('gangguan majemuk: setiap komponen yang terdeteksi dijelaskan sendiri', async () => withPump(async (pump, read) => {
    await read(cycle('valve'));
    const entry = await assess(pump);
    const out = await explainAssessment({ ...entry, multiple_faults: ['valve', 'pump'] }, local);
    expect(out.components.map((item) => item.component)).toEqual(['valve', 'pump']);
  }));

  it('kontribusi mean dan std yang berlawanan tetap dikirim terpisah', async () => {
    const seen: number[] = [];
    for (let n = 0; n < 6; n++) {
      const block = await local(cycle('valve', n), ['valve']);
      const parts = block.classifiers!.valve.contributions!;
      for (let i = 0; i < parts.length; i += 2) if (parts[i].contribution * parts[i + 1].contribution < 0) seen.push(Math.min(Math.abs(parts[i].contribution), Math.abs(parts[i + 1].contribution)));
    }
    expect(Math.max(...seen)).toBeGreaterThan(0.001);
  });

  it('kondisi normal: tidak ada SHAP yang dihitung', async () => withPump(async (pump, read) => {
    await read(sim.vec2obj(sim.profiles.healthy[0]));
    const explain = jest.fn();
    expect(await explainAssessment(await assess(pump), explain)).toMatchObject({ availability: 'normal', components: [], reason: null });
    expect(explain).not.toHaveBeenCalled();
  }));
});

describe('kecocokan dengan prediksi historis', () => {
  let entry: Assessment, block: LocalShapExplanation;
  beforeAll(async () => {
    await withPump(async (pump, read) => { await read(cycle('pump')); entry = await assess(pump); });
    block = await local(entry.features!, ['pump']);
  });
  const reason = async (change: (entry: any, block: any) => void) => {
    const copy = structuredClone({ entry, block });
    change(copy.entry, copy.block);
    const out = await explainAssessment(copy.entry, async () => copy.block);
    if (out.availability === 'unavailable') expect(out).toMatchObject({ components: [], background: null, confidence: null });
    return out.reason;
  };

  it('menerima yang cocok', async () => expect(await reason(() => undefined)).toBeNull());

  it.each<[string, string, (entry: any, block: any) => void]>([
    ['model lain', 'model_changed', (_, b) => { b.model_fingerprint = '0'.repeat(64); }],
    ['layanan lama tanpa sidik jari model', 'model_changed', (_, b) => { delete b.model_fingerprint; }],
    ['acuan lain', 'reference_changed', (_, b) => { b.background_fingerprint = '0'.repeat(64); }],
    ['penjelas lain', 'explainer_changed', (_, b) => { b.explainer_version = 'shap-9'; }],
    ['pembacaan tersimpan berubah', 'snapshot_changed', (e) => { e.features.PS1_mean += 0.001; }],
    ['pembacaan tidak tersimpan', 'unverifiable', (e) => { e.features = null; }],
    ['penilaian lama tanpa identitas', 'unverifiable', (e) => { delete e.provenance; }],
    ['skor tersimpan berbeda', 'check_failed', (e) => { e.provenance.p_degraded.pump -= 0.0003; }],
    ['skor tidak tersimpan', 'check_failed', (e) => { delete e.provenance.p_degraded.pump; }],
    ['target lain', 'check_failed', (_, b) => { b.classifiers.pump.target = 'class_2'; }],
    ['komponen gagal dihitung', 'check_failed', (_, b) => { b.classifiers.pump = { availability: 'unavailable' }; }],
    ['kontribusi hilang', 'check_failed', (_, b) => { b.classifiers.pump.contributions.pop(); }],
    ['kontribusi bukan angka', 'check_failed', (_, b) => { b.classifiers.pump.contributions[5].contribution = null; }],
    ['fitur ganda', 'check_failed', (_, b) => { b.classifiers.pump.contributions[1] = b.classifiers.pump.contributions[0]; }],
    ['nilai sensor bukan milik pembacaan ini', 'check_failed', (_, b) => { b.classifiers.pump.contributions[0].observed_value += 1; }],
    ['sensor tidak valid', 'sensor_invalid', (e) => { e.status = 'sensor_invalid'; }],
    ['data basi', 'stale', (e) => { e.status = 'stale'; }],
    ['penilaian gagal', 'not_assessed', (e) => { e.status = 'unavailable'; }],
  ])('menolak: %s', async (_name, expected, change) => expect(await reason(change)).toBe(expected));

  it('satu kontribusi yang berubah di luar tiga teratas menggagalkan pemeriksaan', async () => {
    const smallest = block.classifiers!.pump.contributions!.reduce((low, part, i, all) => (Math.abs(part.contribution) < Math.abs(all[low].contribution) ? i : low), 0);
    expect(await reason((_, b) => { b.classifiers.pump.contributions[smallest].contribution += 0.0005; })).toBeNull();
    expect(await reason((_, b) => { b.classifiers.pump.contributions[smallest].contribution += 0.002; })).toBe('check_failed');
  });

  it('hash pembacaan tidak bergantung urutan kunci', () => {
    const reversed = Object.fromEntries(Object.entries(entry.features!).reverse());
    expect(snapshotHash(reversed)).toBe(entry.provenance!.snapshot_hash);
  });

  it.each([['jaringan putus', () => Promise.reject(new TypeError('fetch failed'))], ['waktu habis', () => Promise.reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' }))],
    ['layanan lama', async () => new Response('Not Found', { status: 404 })], ['jawaban rusak', async () => new Response('<html>', { status: 200 })], ['jawaban kosong', async () => new Response('{}', { status: 200 })],
  ] as const)('layanan penjelas gagal (%s): tidak tersedia, tanpa galat', async (_name, answer) => {
    jest.spyOn(global, 'fetch').mockImplementation(answer as typeof fetch);
    expect(await explainAssessment(entry, local)).toMatchObject({ availability: 'unavailable', reason: 'service_unavailable', components: [] });
  });

  it('pembacaan baru tidak mengubah penjelasan penilaian lama', async () => withPump(async (pump, read) => {
    await read(cycle('pump'), 5);
    const first = await assess(pump), before = await explainAssessment(first, local);
    await read(cycle('valve'));
    const second = await assess(pump);
    expect(second.fault).toBe('valve');
    expect(await explainAssessment(first, local)).toEqual(before);
    expect((await explainAssessment(second, local)).components[0].component).toBe('valve');
  }));
});

describe('SHAP tidak memengaruhi keputusan', () => {
  it.each(COMP_KEYS)('%s: rencana, risiko, bukti, dan ruang lingkup sama dengan dan tanpa identitas SHAP', async (component) => withPump(async (pump, read) => {
    const features = cycle(component), strip = ({ assessment: { id: _id, assessed_at: _at, provenance: _p, inferred_at: _i, evidence: _e, ...rest }, ...result }: any) => JSON.stringify([rest, result.plan, result.decision.probs, result.decision.risk, result.next, result.question, result.confidence]);
    await read(features);
    const full = await ml.predict(features);
    const { model_fingerprint: _m, background_fingerprint: _b, explainer_version: _v, ...old } = full;
    const results: string[] = [];
    for (const raw of [full, old]) {
      (tools as any).cache.clear();
      jest.spyOn(ml, 'predict').mockResolvedValue(raw);
      const result: any = await tools.maintenancePlan(pump);
      expect(!!result.assessment.provenance).toBe(raw === full);
      results.push(strip(result));
    }
    expect(results[1]).toBe(results[0]);
  }));
});

describe('GET /cases/:id/explanation', () => {
  const start = async (scenario: string) => { const client = visitor(); await post(client, '/demo/sessions', { scenario }).expect(201); return client; };

  it('menjelaskan kasus, hanya untuk sesinya sendiri, tanpa menulis apa pun atau memanggil Gemini', async () => {
    const owner = await start('normal_procurement'), other = await start('stock_sufficient');
    const calls = jest.spyOn(global, 'fetch');
    const kase = (await post(owner, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
    expect(calls.mock.calls.some(([url]) => String(url).includes('/explain'))).toBe(false);

    const before = await everything();
    const { body } = await owner.get(`/api/cases/${kase.id}/explanation`).expect(200);
    expect(body).toMatchObject({ case_id: kase.id, version: 1, availability: 'available', components: [expect.objectContaining({ component: 'valve' })] });
    expect((await owner.get(`/api/cases/${kase.id}/explanation?version=1`).expect(200)).body).toEqual(body);
    expect(await everything()).toBe(before);
    expect(calls.mock.calls.every(([url]) => String(url).startsWith(CONFIG.ML_URL))).toBe(true);

    for (const stranger of [other, visitor()]) for (const path of ['', '?version=1']) await stranger.get(`/api/cases/${kase.id}/explanation${path}`).expect(404);
    for (const version of ['2', '0', '-1', 'x', '']) await owner.get(`/api/cases/${kase.id}/explanation?version=${version}`).expect(404);

    // Persetujuan berjalan sama walau layanan penjelas mati.
    jest.restoreAllMocks();
    const live = global.fetch;
    const broken = jest.spyOn(global, 'fetch').mockImplementation((url, init) => (String(url).includes('/explain') ? Promise.reject(new TypeError('mati')) : live(url, init)));
    expect((await owner.get(`/api/cases/${kase.id}/explanation`).expect(200)).body).toMatchObject({ availability: 'unavailable', reason: 'service_unavailable' });
    await post(owner, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
    const { approval } = (await owner.get(`/api/cases/${kase.id}`).expect(200)).body;
    expect((await post(owner, `/cases/${kase.id}/approve`, { version: approval.version, danger_now: 'tidak_ada' }).expect(201)).body.status).toBe('disetujui_dijalankan');
    expect(broken).toHaveBeenCalled();
  });

  it('persetujuan, work order, pembelian, dan stok sama dengan dan tanpa identitas SHAP', async () => {
    const predict = ml.predict.bind(ml), results: unknown[] = [];
    for (const identified of [true, false]) {
      (tools as any).cache.clear();
      jest.spyOn(ml, 'predict').mockImplementation(async (features) => {
        const { model_fingerprint, background_fingerprint, explainer_version, ...plain } = await predict(features);
        return identified ? { model_fingerprint, background_fingerprint, explainer_version, ...plain } : plain;
      });
      const client = await start('normal_procurement');
      const { id } = (await post(client, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
      expect(!!latestAssessment((await cases.get(id))!.state)!.provenance).toBe(identified);
      await post(client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
      const { approval } = (await client.get(`/api/cases/${id}`).expect(200)).body;
      const approved = (await post(client, `/cases/${id}/approve`, { version: approval.version, danger_now: 'tidak_ada' }).expect(201)).body;
      const orders = (await client.get('/api/work-orders').expect(200)).body, purchases = (await client.get('/api/purchase-requests').expect(200)).body;
      expect(orders).toHaveLength(1);
      expect(purchases).toHaveLength(1);
      results.push({
        status: approved.status,
        orders: orders.map(({ pump_id, fault, status, parts, technician }: any) => ({ pump_id, fault, status, parts, technician })),
        purchases: purchases.map(({ part_name, qty, reason, status }: any) => ({ part_name, qty, reason: String(reason).replace(/(WO|C|PR)-[\w-]+/g, '$1'), status })),
        stock: await db.client.inventory.findMany({ orderBy: { part_id: 'asc' } }),
      });
    }
    expect(results[1]).toEqual(results[0]);
  });

  it('butuh login saat akun aktif', async () => {
    const auth = app.get(AuthService) as { enabled: boolean }, before = auth.enabled;
    auth.enabled = true;
    try { await visitor().get('/api/cases/C-0001/explanation').expect(401); }
    finally { auth.enabled = before; }
  });

  it('penilaian terakhir yang gagal tidak diganti diam-diam dengan yang pertama; kasus lama tidak diubah', async () => {
    const owner = await start('normal_procurement');
    const { id } = (await post(owner, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
    const { state } = (await cases.get(id))!;
    const first = latestAssessment(state)!;
    await db.client.maintenanceCase.update({ where: { id }, data: { state: { ...state, assessments: [first, { ...first, id: 'gagal', version: 2, status: 'sensor_invalid' }] } } });
    expect((await owner.get(`/api/cases/${id}/explanation`).expect(200)).body).toMatchObject({ version: 2, availability: 'unavailable', reason: 'sensor_invalid', components: [] });
    expect((await owner.get(`/api/cases/${id}/explanation?version=1`).expect(200)).body).toMatchObject({ version: 1, availability: 'available' });

    const { provenance: _none, ...legacy } = first;
    await db.client.maintenanceCase.update({ where: { id }, data: { state: { ...state, assessments: [legacy] } } });
    const before = await everything();
    expect((await owner.get(`/api/cases/${id}`).expect(200)).body.assessments).toHaveLength(1);
    expect((await owner.get(`/api/cases/${id}/explanation`).expect(200)).body).toMatchObject({ availability: 'unavailable', reason: 'unverifiable' });
    expect(await everything()).toBe(before);
    expect(assessmentsOf((await cases.get(id))!.state)[0]).not.toHaveProperty('provenance');
  });

  it('laporan bahaya tetap diproses saat layanan penjelas mati', async () => {
    const live = global.fetch, owner = await start('normal_procurement');
    const spy = jest.spyOn(global, 'fetch').mockImplementation((url, init) => (String(url).includes('/explain') ? Promise.reject(new TypeError('mati')) : live(url, init)));
    const { body } = await post(owner, '/chat', { message: 'Pump-03 mengeluarkan asap dan api', use_llm: false }).expect(201);
    const id = body.case?.id ?? body.case_id;
    expect((await cases.get(id))!.state.danger_active).toBe(true);
    expect(spy.mock.calls.some(([url]) => String(url).includes('/explain'))).toBe(false);
  });
});
