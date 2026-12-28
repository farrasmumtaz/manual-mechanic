process.env.PGLITE_MEMORY = '1';
process.env.SIM_ENABLED = 'false';
process.env.AUTO_AGENT = 'false';
process.env.GEMINI_API_KEY = 'test-key';
process.env.GEMINI_MODEL = 'test-model';

import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Analysis } from '../src/ml/ml.service';
import { MlService } from '../src/ml/ml.service';
import { SimService } from '../src/sim/sim.service';
import { DbService } from '../src/db/db.service';
import { AgentService } from '../src/agent/agent.service';
const { AppModule } = require('../src/app.module');
const { CONFIG } = require('../src/config');
const { ToolsService } = require('../src/tools/tools.service');

let app: INestApplication;
let mlUp = false;
let stock: { part_id: string; stock: number | null }[] = [];
const realFetch = global.fetch;
const SUP = { 'x-role': 'supervisor' };

const api = () => request(app.getHttpServer());
const tick = async (n = 1) => { for (let i = 0; i < n; i++) await api().post('/api/scenario/tick').set(SUP); };
const closeFixtureWork = async (pumpId: string) => {
  const orders = (await api().get('/api/work-orders')).body;
  for (const order of orders.filter((o: { pump_id: string; status: string }) => o.pump_id === pumpId && !['selesai', 'dibatalkan'].includes(o.status))) {
    await api().post(`/api/work-orders/${order.id}/complete`).send({ root_cause: 'Inspeksi fixture selesai', action: 'Verifikasi sebelum skenario berikutnya' }).expect(201);
  }
};

beforeAll(async () => {
  try { mlUp = (await realFetch(`${CONFIG.ML_URL}/health`)).ok; } catch { mlUp = false; }
  if (!mlUp) throw new Error('Layanan ML wajib aktif untuk tes integrasi. Jalankan ML di ML_URL terlebih dahulu.');
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = mod.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  await app.get(require('../src/monitor/monitor.service').MonitorService).onApplicationBootstrap();
  stock = await app.get(DbService).client.inventory.findMany({ select: { part_id: true, stock: true } });
  // Simulator mati, jadi pembacaan segar disiapkan di sini: tanpa data sensor status unit memang bukan "normal".
  const sim = app.get(SimService), db = app.get(DbService);
  for (const pump of await db.client.pump.findMany({ select: { id: true } })) {
    await db.client.sensorReading.createMany({ data: Array.from({ length: 5 }, (_, i) => ({ pump_id: pump.id, ts: Date.now() / 1000 - 5 + i, features: sim.vec2obj(sim.profiles.healthy[i]) })) });
  }
});
afterAll(async () => {
  global.fetch = realFetch;
  if (!app) return;
  // Basis data uji dipakai bersama: bersihkan stok, pekerjaan, teknisi, dan pembacaan sensor agar suite lain tidak bergantung pada urutan berjalan.
  const db = app.get(DbService);
  for (const { part_id, stock: value } of stock) await db.client.inventory.update({ where: { part_id }, data: { stock: value } });
  await db.client.workOrder.updateMany({ where: { status: { notIn: ['selesai', 'dibatalkan'] } }, data: { status: 'dibatalkan' } });
  await db.client.technician.updateMany({ data: { available: true } });
  await db.client.sensorReading.deleteMany({});
  await app.close();
});

/** Persetujuan supervisor untuk versi penilaian yang sedang tampil. */
const approve = async (id: string) => {
  const { approval } = (await api().get(`/api/cases/${id}`)).body;
  return api().post(`/api/cases/${id}/approve`).set(SUP).send({ version: approval?.version, danger_now: 'tidak_ada' });
};
const run = (name: string, fn: () => Promise<void>) => it(name, fn);

describe('ManualMechanic end-to-end', () => {
  run('kontrol operasional hanya supervisor dan input mutasi divalidasi ketat', async () => {
    await api().post('/api/auto').send({ enabled: false }).expect(403);
    await api().post('/api/scenario/start').expect(403);
    await api().post('/api/auto').set(SUP).send({ enabled: 'false' }).expect(400);
    await api().post('/api/diagnose').send({ pump_id: 'Pump-01', use_llm: 'false', danger_now: 'tidak_ada' }).expect(400);
    await api().post('/api/diagnose').send({ pump_id: 'Pump-01', approved: true, danger_now: 'tidak_ada' }).expect(400);
    await api().post('/api/scenario/fault').set(SUP).send({ pump_id: 'Pump-01', fault: 'pump', severity: -1 }).expect(400);
    const previous = CONFIG.SCENARIO_CONTROLS_ENABLED; CONFIG.SCENARIO_CONTROLS_ENABLED = false;
    try { await api().post('/api/scenario/reset').set(SUP).expect(403); } finally { CONFIG.SCENARIO_CONTROLS_ENABLED = previous; }
    await api().post('/api/auto').set(SUP).send({ enabled: false }).expect(201);
  });
  run('health dan overview', async () => {
    expect((await api().get('/api/health')).body.ok).toBe(true);
    const o = (await api().get('/api/overview')).body;
    const units = await app.get(DbService).client.pump.findMany({ select: { id: true }, orderBy: { id: 'asc' } });
    expect(o.pumps.map((pump: { id: string }) => pump.id)).toEqual(units.map(({ id }) => id));
    const seededIds = ['Pump-01', 'Pump-02', 'Pump-03', 'Pump-04', 'Pump-05', 'Pump-06'];
    const seededUnits = o.pumps.filter((pump: { id: string }) => seededIds.includes(pump.id));
    expect(seededUnits.map((pump: { id: string }) => pump.id)).toEqual(seededIds);
    expect(o.ml.ok).toBe(true);
    expect(seededUnits.every((p: { status: { state: string } }) => p.status.state === 'normal')).toBe(true);
  });

  run('RAG mengembalikan sitasi bagian manual', async () => {
    const r = await app.get(ToolsService).call('search_manual', { query: 'pendingin oli tidak efisien suhu naik' });
    expect(r.results[0].citation).toMatch(/bagian 1\.3|Pendingin/);
  });

  run('inferensi ML mendiagnosis profil sehat dan pendingin tanpa mock analisis', async () => {
    const ml = app.get(MlService);
    const sim = app.get(SimService);
    const healthy = await ml.predict(sim.vec2obj(sim.profiles.healthy[0]));
    expect(ml.toAnalysis(healthy, {}).label).toBe('normal');
    const faulty = await ml.predict(sim.vec2obj(sim.profiles.banks.cooler['20'][0]));
    const analysis = ml.toAnalysis(faulty, {});
    expect(analysis.label).toBe('cooler');
    expect(analysis.components.cooler.p_degraded).toBeGreaterThan(0.8);
  });

  run('guardrail: risiko tinggi tanpa persetujuan ditolak di lapisan tool', async () => {
    const r = await app.get(ToolsService).call('create_work_order', { pump_id: 'Pump-01', title: 'x', description: 'y', priority: 'tinggi', risk: 'tinggi' });
    expect(r.requires_approval).toBe(true);
  });

  run('tingkat menengah: menunggu persetujuan, lalu WO dan jadwal dijalankan', async () => {
    await api().post('/api/scenario/fault').set(SUP).send({ pump_id: 'Pump-02', fault: 'cooler', rate: 0.5 });
    await tick(1);
    // Policy assertions use a fixed diagnosis; random UCI cycles can contain multiple faults.
    const spy = jest.spyOn(app.get(ToolsService), 'analyze').mockResolvedValue(fake({ cooler: 0.95, normal: 0.05 }));
    try {
    const { id } = (await api().post('/api/diagnose').send({ pump_id: 'Pump-02', danger_now: 'tidak_ada' })).body;
    const c = (await api().get(`/api/cases/${id}`)).body;
    expect(c.fault).toBe('cooler');
    expect(c.status).toBe('menunggu_persetujuan');
    expect(c.trace.some((t: any) => ['create_work_order', 'schedule_technician'].includes(t.tool))).toBe(false);
    const approvals = await Promise.all([0, 1].map(() => api().post(`/api/cases/${c.id}/approve`).set(SUP).send({ version: c.assessments.at(-1).version, danger_now: 'tidak_ada' })));
    // Klik kedua pada versi yang sama mendapat hasil yang sama, bukan pekerjaan kedua.
    expect(approvals.map((r) => [r.status, r.body.status])).toEqual([[201, 'disetujui_dijalankan'], [201, 'disetujui_dijalankan']]);
    expect(await app.get(DbService).client.workOrder.count({ where: { case_id: c.id } })).toBe(1);
    const wos = (await api().get('/api/work-orders')).body;
    expect(wos.some((w: any) => w.pump_id === 'Pump-02' && w.status === 'terjadwal')).toBe(true);
    } finally { spy.mockRestore(); }
  });

  run('tingkat parah: menunggu persetujuan supervisor, lalu dieksekusi', async () => {
    await api().post('/api/scenario/fault').set(SUP).send({ pump_id: 'Pump-03', fault: 'pump', rate: 1 });
    await tick(1);
    const diagnosis = fake({ pump: 0.95, normal: 0.05 });
    diagnosis.components.pump.severity = 1;
    diagnosis.components.pump.confidence = 0.95;
    diagnosis.flags = ['Pompa: mendekati gagal total'];
    const spy = jest.spyOn(app.get(ToolsService), 'analyze').mockResolvedValue(diagnosis);
    try {
    const c = (await api().post('/api/diagnose').send({ pump_id: 'Pump-03', danger_now: 'tidak_ada' })).body;
    expect(c.risk).toBe('tinggi');
    expect(c.status).toBe('menunggu_persetujuan');
    expect(c.trace.some((t: any) => t.tool === 'create_work_order')).toBe(false);
    const again = (await api().post('/api/diagnose').send({ pump_id: 'Pump-03', danger_now: 'tidak_ada' })).body;
    expect(again.id).toBe(c.id); // satu kasus terbuka per unit, tidak duplikat
    expect((await api().post(`/api/cases/${c.id}/approve`)).status).toBe(403);
    const ok = (await approve(c.id)).body;
    expect(ok.status).toBe('disetujui_dijalankan');
    const wo = (await api().get('/api/work-orders')).body.find((w: any) => w.pump_id === 'Pump-03');
    expect(wo).toBeTruthy();
    await api().post(`/api/work-orders/${wo.id}/complete`).send({ root_cause: ' ', action: '' }).expect(400);
    const completions = await Promise.all([0, 1].map(() => api().post(`/api/work-orders/${wo.id}/complete`).send({ root_cause: 'Seal aus', action: 'Ganti seal kit', verified_for_rag: true })));
    expect(completions.map((r) => r.status).sort()).toEqual([201, 400]);
    const hist = await app.get(ToolsService).call('search_history', { pump_id: 'Pump-03' });
    expect(hist.cases.filter((h: { root_cause: string }) => h.root_cause === 'Seal aus')).toHaveLength(1);
    } finally { spy.mockRestore(); }
  });

  run('skenario demo Pump-03: ML nyata menunjuk pompa dan menunggu persetujuan, bukan eskalasi majemuk', async () => {
    const ml = app.get(MlService), sim = app.get(SimService);
    await app.get(DbService).client.inventory.updateMany({ data: { stock: 9 } }); // dipulihkan di afterAll
    const worst = Object.values(sim.profiles.banks.pump).at(-1)!;
    const labels = await Promise.all(worst.map(async (vec) => ml.toAnalysis(await ml.predict(sim.vec2obj(vec)), {}).label));
    expect(labels.filter((label) => label === 'pump').length / labels.length).toBeGreaterThanOrEqual(0.9);
    await closeFixtureWork('Pump-03');
    await api().post('/api/scenario/reset').set(SUP);
    await api().post('/api/scenario/fault').set(SUP).send({ pump_id: 'Pump-03', fault: 'pump', rate: 1 }).expect(201);
    await tick(1);
    const c = (await api().post('/api/diagnose').send({ pump_id: 'Pump-03', danger_now: 'tidak_ada' })).body;
    expect(c).toMatchObject({ fault: 'pump', status: 'menunggu_persetujuan' });
    expect((await approve(c.id)).body.status).toBe('disetujui_dijalankan');
    await closeFixtureWork('Pump-03');
    await api().post('/api/scenario/reset').set(SUP);
  });

  run('sensor mati: agent tidak menuduh mesin, membuat tiket sensor', async () => {
    await api().post('/api/scenario/dropout').set(SUP).send({ pump_id: 'Pump-04', sensor: 'VS1' });
    await tick(5);
    const c = (await api().post('/api/diagnose').send({ pump_id: 'Pump-04', danger_now: 'tidak_ada' })).body;
    expect(c.status).toBe('sensor_bermasalah');
    expect(c.summary).toMatch(/VS1/);
  });

  run('chat: keluhan pada unit sehat memicu inspeksi fisik, bukan perbaikan', async () => {
    const healthy = fake({ normal: 0.99, pump: 0.01 });
    healthy.label = 'normal'; healthy.confidence = 0.99; healthy.is_anomaly = false;
    const spy = jest.spyOn(app.get(ToolsService), 'analyze').mockResolvedValue(healthy);
    try {
    const r = (await api().post('/api/chat').send({ message: 'Unit 1 terasa agak berisik' })).body;
    expect(r.case.status).toBe('menunggu_klarifikasi');
    expect(await app.get(DbService).client.workOrder.findMany({ where: { case_id: r.case.id } })).toEqual([expect.objectContaining({ title: 'Inspeksi visual Pump-01', technician_id: null })]);
    } finally { spy.mockRestore(); }
  });

  const fake = (probs: Record<string, number>): Analysis => {
    const top = Object.entries(probs).sort((a, b) => b[1] - a[1])[0];
    const comp = (k: string) => ({ level: 1, severity: 0.5, confidence: 0.6, probs: {}, p_degraded: probs[k] ?? 0 });
    return {
      ready: true, is_anomaly: true, anomaly_score: -0.6, threshold: -0.48, label: top[0] as Analysis['label'], confidence: top[1], probs,
      components: { pump: comp('pump'), valve: comp('valve'), cooler: comp('cooler'), accumulator: comp('accumulator') }, flags: [], source: 'test',
    };
  };

  run('keyakinan menengah: agent bertanya balik, jawaban teknisi memperbarui hipotesis', async () => {
    await closeFixtureWork('Pump-01');
    await api().post('/api/scenario/reset').set(SUP);
    await tick(5);
    const tools = app.get(ToolsService);
    const spy = jest.spyOn(tools, 'analyze').mockResolvedValue(fake({ pump: 0.62, valve: 0.33, normal: 0.05 }) as any);
    const c = (await api().post('/api/diagnose').send({ pump_id: 'Pump-01', danger_now: 'tidak_ada' })).body;
    expect(c.status).toBe('menunggu_klarifikasi');
    expect(c.question).toMatch(/tersendat|berisik/);
    const r = (await api().post(`/api/cases/${c.id}/answer`).send({ text: 'ya gerak aktuator tersendat dan macet' })).body;
    spy.mockRestore();
    expect(r.probs.valve).toBeGreaterThan(r.probs.pump);
    expect(r.fault).toBe('valve');
    expect(['menunggu_persetujuan', 'selesai_otomatis']).toContain(r.status);
  });

  run('keyakinan rendah (<50%): eskalasi ke teknisi senior', async () => {
    await closeFixtureWork('Pump-04');
    const tools = app.get(ToolsService);
    const spy = jest.spyOn(tools, 'analyze').mockResolvedValue(fake({ pump: 0.4, valve: 0.35, cooler: 0.25 }) as any);
    const c = (await api().post('/api/diagnose').send({ pump_id: 'Pump-04', danger_now: 'tidak_ada' })).body;
    spy.mockRestore();
    expect(c.status).toBe('dieskalasi');
    expect(c.trace.some((t: any) => t.tool === 'escalate_to_senior')).toBe(true);
  });

  run('mode LLM: loop function calling (Gemini dimock) memanggil tool nyata', async () => {
    let n = 0;
    global.fetch = (async (url: any, init: any) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        n++;
        const body = n === 1
          ? { candidates: [{ content: { parts: [{ functionCall: { name: 'get_sensor_data', args: { pump_id: 'Pump-06' } } }] } }] }
          : { candidates: [{ content: { parts: [{ text: 'Pump-06 normal.' }] } }] };
        return new Response(JSON.stringify(body), { status: 200 });
      }
      return realFetch(url, init);
    }) as any;
    const r = (await api().post('/api/chat').send({ message: 'cek Pump-06', use_llm: true })).body;
    global.fetch = realFetch;
    // Kalimat AI dibuang; data yang sudah dibaca server tetap sampai ke pengguna.
    expect(JSON.stringify(r)).not.toContain('Pump-06 normal.');
    expect(r.reply).toMatch(/Bukti:\n- (?:Pembacaan|Tekanan)/);
    expect(r.case.mode).toBe('llm');
    expect(r.case.trace.some((t: any) => t.tool === 'get_sensor_data')).toBe(true);
  });

  run('Prisma transaction rolls back all writes and foreign keys reject orphan sensors', async () => {
    const db = app.get(DbService);
    await expect(db.transaction(async () => {
      await db.client.inventory.create({ data: { part_id: 'ROLLBACK-TEST', stock: 1 } });
      throw new Error('rollback fixture');
    })).rejects.toThrow('rollback fixture');
    expect(await db.client.inventory.findUnique({ where: { part_id: 'ROLLBACK-TEST' } })).toBeNull();
    await expect(db.client.sensorReading.create({ data: { pump_id: 'missing-unit', ts: 1, features: {} } })).rejects.toMatchObject({ code: 'P2003' });
  });

  run('duplicate requests share one order, purchase, and technician assignment', async () => {
    const db = app.get(DbService);
    const tools = app.get(ToolsService) as import('../src/tools/tools.service').ToolsService;
    const fixture = 'idempotency-fixture';
    await db.client.pump.create({ data: { id: 'Pump-Test', name: 'Concurrency fixture', is_demo: true } });
    await db.client.assetComponent.create({ data: {
      id: fixture, pump_id: 'Pump-Test', position_code: 'main', component_key: 'pump',
      component_role: 'main_pump', name: 'Pompa fixture', identity_status: 'simulated',
    } });
    await db.client.inventory.create({ data: { part_id: fixture, part_number: 'PN-FIXTURE', stock: 1 } });
    await db.client.componentPartCompatibility.create({ data: {
      id: fixture, component_id: fixture, spare_part_id: fixture, part_number: 'PN-FIXTURE',
      compatibility_spec: {}, verification_status: 'simulated', source: 'Fixture idempotensi',
    } });
    await db.client.technician.create({ data: { id: 'T-Test', name: 'Fixture', skill: 'fixture', available: true } });
    await db.client.maintenanceCase.create({ data: { id: fixture, pump_id: 'Pump-Test', status: 'menunggu_persetujuan', state: { pump_id: 'Pump-Test', approved_by: 'supervisor', plan: { fault: 'pump' } }, created_at: 1 } });
    const orders = await Promise.all([0, 1].map(() => tools.create_work_order({
      pump_id: 'Pump-Test', component_id: fixture, part: fixture, case_id: fixture, title: 'Idempotency fixture', description: 'fixture', priority: 'rendah',
    }, true)));
    const [first, second] = orders;
    if (!('id' in first) || !('id' in second)) throw new Error('Fixture orders failed');
    expect(first.id).toBe(second.id);
    const id = first.id;
    if (!id) throw new Error('Fixture order not created');
    const purchases = await Promise.all([0, 1].map(() => tools.create_purchase_request({ work_order_id: id, part_name: fixture, qty: 1, reason: 'fixture' })));
    const [firstPurchase, secondPurchase] = purchases;
    if (!('id' in firstPurchase) || !('id' in secondPurchase)) throw new Error('Fixture purchases failed');
    expect(firstPurchase.id).toBe(secondPurchase.id);
    const schedules = await Promise.all([0, 1].map(() => tools.schedule_technician({ work_order_id: id, skill: 'fixture' })));
    expect(schedules.every((value) => value.scheduled && value.technician_id === 'T-Test')).toBe(true);
    const nextId = db.nextId.bind(db);
    const failHistory = jest.spyOn(db, 'nextId').mockImplementation((prefix, counter) => {
      if (counter === 'case_history') throw new Error('history unavailable');
      return nextId(prefix, counter);
    });
    try { await expect(app.get(AgentService).completeWorkOrder(id, 'seal', 'replace')).rejects.toThrow('history unavailable'); }
    finally { failHistory.mockRestore(); }
    expect((await db.client.workOrder.findUniqueOrThrow({ where: { id } })).status).toBe('terjadwal');
    expect((await db.client.technician.findUniqueOrThrow({ where: { id: 'T-Test' } })).available).toBe(false);
    expect(await db.client.caseHistory.count({ where: { work_order_id: id } })).toBe(0);
  });
});
