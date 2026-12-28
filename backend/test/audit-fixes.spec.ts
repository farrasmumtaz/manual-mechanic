import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AgentService } from '../src/agent/agent.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { seedV2Catalog } from '../src/db/v2-seed';
import { COMP_KEYS } from '../src/domain';
import { MlService, type MlRaw } from '../src/ml/ml.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

const DAY = 86400;
const original = { ...CONFIG };
const PUMPS = ['Pump-71', 'Pump-72', 'Pump-73'];
const [P, Q] = PUMPS;
let app: INestApplication, db: DbService, sim: SimService, tools: ToolsService, agent: AgentService, predict: jest.SpyInstance;

const raw = (faults: Partial<Record<(typeof COMP_KEYS)[number], number>> = {}): MlRaw => ({
  source: 'fixture', anomaly: { score: Object.keys(faults).length ? -0.7 : -0.4, threshold: -0.5, is_anomaly: Object.keys(faults).length > 0 },
  components: Object.fromEntries(COMP_KEYS.map((k) => [k, { level: 1, severity: faults[k] ?? 0, confidence: 0.99, p_degraded: faults[k] ? 0.97 : 0.001, probs: {} }])),
});
const http = () => request(app.getHttpServer());
const post = (role: string, url: string, body: object = {}) => http().post(url).set('x-mm-client', 'web').set('x-role', role).send(body);
const healthy = () => sim.vec2obj(sim.profiles.healthy[0]);
const put = (pump: string, features: Record<string, number | null> = healthy(), ageSec = 0) =>
  db.client.sensorReading.create({ data: { pump_id: pump, ts: Date.now() / 1000 - ageSec, features } });
const statusOf = async (pump: string) => (await http().get('/api/overview').expect(200)).body.pumps.find((p: { id: string }) => p.id === pump).status;
const verify = async (status: string, extra: object = {}, pump = P, key = 'valve') => {
  await http().get(`/api/components?pump_id=${pump}`).expect(200);
  return (await post('teknisi', '/api/verifications', { pump_id: pump, component_id: `${pump}:${key}`, status, findings: 'Hasil pemeriksaan uji', ...extra }).expect(201)).body;
};
const confirmValve = () => verify('confirmed_part', { confirmed_spare_part_id: 'SP-002', required_qty: 1 });
const draft = async (role: string, verificationId: string, offer = 'OFF-SP002-01') => post(role, '/api/procurement/purchase-orders', {
  pump_id: P, component_id: `${P}:valve`, verification_id: verificationId, offer_id: offer, qty: 1, recommendation_reason: 'Kebutuhan uji audit',
});
const approvedPo = async () => {
  const po = (await draft('teknisi', (await confirmValve()).id)).body;
  await post('teknisi', `/api/procurement/purchase-orders/${po.id}/submit`).expect(201);
  await post('supervisor', `/api/procurement/purchase-orders/${po.id}/approve`).expect(201);
  return po.id as string;
};

async function clean() {
  const where = { pump_id: { in: PUMPS } };
  await db.client.pump.updateMany({ where: { id: { in: PUMPS } }, data: { is_demo: true } });
  const pos = (await db.client.purchaseOrder.findMany({ where, select: { id: true } })).map((p) => p.id);
  await db.client.auditEvent.deleteMany({ where: { entity_id: { in: pos } } });
  await db.client.goodsReceipt.deleteMany({ where: { purchase_order_id: { in: pos } } });
  await db.client.notificationDelivery.deleteMany({ where: { entity_id: { in: pos } } });
  await db.client.purchaseOrder.deleteMany({ where });
  await db.client.inventoryReservation.deleteMany({ where: { part_id: 'AUDIT-PART' } });
  await db.client.stockMovement.deleteMany({ where: { partId: 'AUDIT-PART' } });
  await db.client.technicalVerification.deleteMany({ where });
  await db.client.caseHistory.deleteMany({ where });
  const cases = (await db.client.maintenanceCase.findMany({ where, select: { id: true } })).map((c) => c.id);
  await db.client.agentLog.deleteMany({ where: { case_id: { in: cases } } });
  const orders = await db.client.workOrder.findMany({ where });
  await db.client.purchaseRequest.deleteMany({ where: { work_order_id: { in: orders.map((o) => o.id) } } });
  await db.client.workOrder.deleteMany({ where });
  await db.client.technician.updateMany({ where: { id: { in: orders.flatMap((o) => o.technician_id ?? []) } }, data: { available: true } });
  await db.client.maintenanceCase.deleteMany({ where });
  await db.client.sensorReading.deleteMany({ where });
  await db.client.componentPartCompatibility.deleteMany({ where: { spare_part_id: 'AUDIT-PART' } });
  await db.client.inventory.deleteMany({ where: { part_id: 'AUDIT-PART' } });
}

beforeAll(async () => {
  Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, DATA_STALE_SECONDS: 600 });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  db = app.get(DbService); sim = app.get(SimService); tools = app.get(ToolsService); agent = app.get(AgentService);
  for (const id of PUMPS) await db.client.pump.upsert({ where: { id }, create: { id, name: id, model: 'HPU-55', criticality: 'sedang', is_demo: true }, update: { is_demo: true } });
  await seedV2Catalog(db); // komponen dan kecocokan part disetujui per instance
});
beforeEach(async () => {
  await clean();
  await db.client.requestLimit.deleteMany({}); // batas panggilan AI dihitung per alamat IP lintas berkas tes
  predict = jest.spyOn(app.get(MlService), 'predict').mockResolvedValue(raw());
});
afterEach(() => { jest.restoreAllMocks(); Object.assign(CONFIG, original, { SIM_ENABLED: false, AUTO_AGENT: false, DATA_STALE_SECONDS: 600 }); });
afterAll(async () => {
  await clean();
  await db.client.componentPartCompatibility.deleteMany({ where: { component: { pump_id: { in: PUMPS } } } });
  await db.client.assetComponent.deleteMany({ where: { pump_id: { in: PUMPS } } });
  await db.client.pump.deleteMany({ where: { id: { in: PUMPS } } });
  Object.assign(CONFIG, original);
  await app.close();
});

describe('Kesegaran dan kewajaran data sensor', () => {
  it('tidak menyatakan unit normal dari data basi', async () => {
    await put(P, healthy(), 30 * DAY);
    expect(await statusOf(P)).toMatchObject({ state: 'tidak ada data', stale: true });
    await put(P);
    expect((await statusOf(P)).state).toBe('normal');
  });

  it('menunda diagnosis pada data basi', async () => {
    predict.mockResolvedValue(raw({ pump: 1 }));
    await put(P, healthy(), 30 * DAY);
    const result = (await post('teknisi', '/api/diagnose', { pump_id: P, danger_now: 'tidak_ada' }).expect(201)).body;
    expect(result.status).toBe('gagal');
    expect(result.summary).toMatch(/kedaluwarsa/);
  });

  it('menahan persetujuan bila data menjadi basi saat menunggu; hanya inspeksi yang dibuka', async () => {
    predict.mockResolvedValue(raw({ pump: 1 }));
    const reading = await put(P);
    const waiting = (await post('teknisi', '/api/diagnose', { pump_id: P, danger_now: 'tidak_ada' }).expect(201)).body;
    expect(waiting.status).toBe('menunggu_persetujuan');
    await db.client.sensorReading.update({ where: { id: reading.id }, data: { ts: reading.ts! - DAY } });
    const held = (await post('supervisor', `/api/cases/${waiting.id}/approve`, { version: 1, danger_now: 'tidak_ada' }).expect(201)).body;
    expect(held).toMatchObject({ status: 'menunggu_persetujuan', hold: 'stale', approval: { ready: false } });
    const orders = await db.client.workOrder.findMany({ where: { pump_id: P, created_at: { gte: waiting.created_at } } });
    expect(orders).toEqual([expect.objectContaining({ title: `Inspeksi visual ${P}`, technician_id: null })]);
  });

  it.each([['PS1_mean', 9999], ['TS1_mean', -50], ['CE_mean', 140]])('mencurigai sensor saat %s = %d', async (feature, value) => {
    await put(P, { ...healthy(), [feature]: value });
    expect(await statusOf(P)).toMatchObject({ state: 'sensor', suspect: [feature.replace('_mean', '')] });
  });

  it('mencurigai sensor yang macet di satu nilai', async () => {
    for (let i = 5; i > 0; i--) await put(P, { ...healthy(), TS2_mean: 42, TS2_std: 0 }, i);
    expect(await tools.check_sensor_validity({ pump_id: P })).toEqual({ valid: false, suspect_sensors: ['TS2'] });
  });

  it('mencurigai PS4 nol pada pendingin sehat, tetapi menerimanya pada pendingin rusak', async () => {
    for (let i = 5; i > 0; i--) await put(P, { ...healthy(), PS4_mean: 0, PS4_std: 0 }, i);
    expect(await tools.check_sensor_validity({ pump_id: P })).toEqual({ valid: false, suspect_sensors: ['PS4'] });
    const j = sim.profiles.features.indexOf('PS4_mean');
    const dead = sim.profiles.banks.cooler['3'].filter((row) => row[j] === 0).slice(0, 5);
    expect(dead).toHaveLength(5);
    for (const row of dead) await put(Q, sim.vec2obj(row));
    expect(await tools.check_sensor_validity({ pump_id: Q })).toEqual({ valid: true, suspect_sensors: [] });
  });
});

describe('Verifikasi teknisi terhadap kondisi terbaru', () => {
  const component = async () => (await http().get(`/api/components/${P}:pump`).expect(200)).body;
  it('verifikasi alarm palsu yang lama tidak menutupi kondisi kritis', async () => {
    const row = await verify('rejected_false_alarm', {}, P, 'pump');
    await db.client.technicalVerification.update({ where: { id: row.id }, data: { created_at: new Date(Date.now() - 60 * DAY * 1000) } });
    predict.mockResolvedValue(raw({ pump: 1 }));
    await put(P); await statusOf(P);
    expect((await component()).display_state).toBe('merah');
  });

  it('verifikasi alarm palsu yang baru tidak menampilkan hijau saat model menilai kritis', async () => {
    predict.mockResolvedValue(raw({ pump: 1 }));
    await put(P); await statusOf(P);
    await verify('rejected_false_alarm', {}, P, 'pump');
    const current = await component();
    expect(current.display_state).toBe('kuning');
    expect(current.status_text).toMatch(/model/i);
    predict.mockResolvedValue(raw());
    await put(P); await statusOf(P);
    expect((await component()).display_state).toBe('hijau');
  });

  it('kebutuhan part yang sudah dikerjakan tidak terus tampil sebagai masalah', async () => {
    const row = await verify('needs_investigation', {}, P, 'pump');
    await put(P); await statusOf(P);
    expect((await component()).display_state).toBe('kuning');
    await db.client.technicalVerification.update({ where: { id: row.id }, data: { created_at: new Date(Date.now() - DAY * 1000) } });
    await db.client.caseHistory.create({ data: { id: `H-${P}`, pump_id: P, fault: 'pump', ts: Date.now() / 1000, root_cause: 'Seal', action: 'Ganti' } });
    expect((await component()).display_state).toBe('hijau');
  });
});

describe('Work order dan riwayat', () => {
  const order = (data: object = {}) => db.client.workOrder.create({ data: { id: `WO-${P}`, pump_id: P, title: 'Uji', description: 'Uji', status: 'terbuka', ...data } });

  const auditPart = async (stock: number) => {
    await db.client.inventory.create({ data: { part_id: 'AUDIT-PART', name: 'Part audit', part_number: 'AUDIT-PN', stock } });
    await db.client.componentPartCompatibility.create({ data: { id: `AUDIT-${P}`, component_id: `${P}:pump`, spare_part_id: 'AUDIT-PART', part_number: 'AUDIT-PN', compatibility_spec: {}, verification_status: 'simulated', source: 'Fixture audit' } });
  };

  it('tidak menulis data sensor buatan saat simulator mati', async () => {
    await order();
    expect(await agent.completeWorkOrder(`WO-${P}`)).toMatchObject({ ok: true });
    expect(await db.client.sensorReading.count({ where: { pump_id: P } })).toBe(0);
  });

  it.each(['sensor_bermasalah', 'tidak_ada_gangguan'])('menutup kasus %s bersama work order-nya', async (status) => {
    await db.client.maintenanceCase.create({ data: { id: `C-${P}`, pump_id: P, status, state: { pump_id: P }, trace: [], created_at: 1, updated_at: 1 } });
    await order({ case_id: `C-${P}` });
    await agent.completeWorkOrder(`WO-${P}`);
    expect((await db.client.maintenanceCase.findUniqueOrThrow({ where: { id: `C-${P}` } })).status).toBe('selesai');
  });

  it('memotong stok sebesar reservasi work order', async () => {
    await auditPart(5);
    await order({ part: 'AUDIT-PART' });
    await post('teknisi', '/api/procurement/reservations', { part_id: 'AUDIT-PART', component_id: `${P}:pump`, qty: 2, work_order_id: `WO-${P}` }).expect(201);
    expect(await agent.completeWorkOrder(`WO-${P}`)).toMatchObject({ ok: true });
    expect((await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'AUDIT-PART' } })).stock).toBe(3);
    expect((await db.client.workOrder.findUniqueOrThrow({ where: { id: `WO-${P}` } })).part_consumed_qty).toBe(2);
    expect(await db.client.inventoryReservation.count({ where: { part_id: 'AUDIT-PART', status: 'active' } })).toBe(0);
  });

  it('memakai reservasi yang dibuat dari kasus work order', async () => {
    await auditPart(2);
    await db.client.maintenanceCase.create({ data: { id: `C-${P}`, pump_id: P, status: 'dieskalasi', state: { pump_id: P }, trace: [], created_at: 1, updated_at: 1 } });
    await order({ part: 'AUDIT-PART', case_id: `C-${P}` });
    await post('teknisi', '/api/procurement/reservations', { part_id: 'AUDIT-PART', component_id: `${P}:pump`, qty: 2, case_id: `C-${P}` }).expect(201);
    expect(await agent.completeWorkOrder(`WO-${P}`)).toMatchObject({ ok: true });
    expect((await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'AUDIT-PART' } })).stock).toBe(0);
  });

  it('tidak mengambil stok yang direservasi pekerjaan lain', async () => {
    await auditPart(1);
    await order({ part: 'AUDIT-PART' });
    await post('teknisi', '/api/procurement/reservations', { part_id: 'AUDIT-PART', component_id: `${P}:pump`, qty: 1 }).expect(201);
    expect(await agent.completeWorkOrder(`WO-${P}`)).toEqual({ error: expect.stringContaining('direservasi') });
    expect((await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'AUDIT-PART' } })).stock).toBe(1);
  });

  it('menolak reservasi untuk work order yang tidak ada', async () => {
    await auditPart(1);
    await post('teknisi', '/api/procurement/reservations', { part_id: 'AUDIT-PART', component_id: `${P}:pump`, qty: 1, work_order_id: 'WO-TIDAK-ADA' }).expect(404);
  });

  it('hanya memberi agent riwayat terverifikasi, termasuk pengalaman unit lain lewat RAG', async () => {
    await db.client.pump.update({ where: { id: P }, data: { is_demo: false } }); // riwayat unit simulator memang tidak masuk indeks
    await db.client.caseHistory.create({ data: { id: `H-${P}`, pump_id: P, fault: 'pump', ts: Date.now() / 1000, symptoms: 'zirkon berdecit', root_cause: 'bantalan zirkon retak', action: 'ganti bantalan zirkon', verified: false } });
    await tools.refreshKnowledge();
    const search = async (): Promise<any> => tools.search_history({ pump_id: Q, fault: 'pump', query: 'bantalan zirkon retak' } as never);
    expect((await tools.search_history({ pump_id: P })).cases).toEqual([]);
    expect(JSON.stringify((await search()).similar)).not.toContain('zirkon');
    for (const role of ['teknisi', 'procurement']) await post(role, `/api/case-history/H-${P}/verify`).expect(403);
    expect((await tools.search_history({ pump_id: P })).cases).toEqual([]);
    await post('supervisor', `/api/case-history/H-${P}/verify`).expect(201);
    expect((await tools.search_history({ pump_id: P })).cases).toHaveLength(1);
    expect((await search()).similar[0]).toMatchObject({ pump_id: P, kind: 'history' });
  });

  describe('Catatan lama yang disahkan sebelum hanya supervisor boleh mengesahkan', () => {
    const id = `H-lama-${P}`, users = ['teknisi', 'supervisor', 'owner'].map((role) => ({ id: `uji-${role}`, username: `akun-${role}`, role, passwordHash: 'x' }));
    const auth = process.env.AUTH_ENABLED;
    const removeUsers = () => db.client.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
    const audited = (actor: string, actor_role: string, outcome = 'success') => db.client.auditEvent.create({ data: { actor, actor_role, action: 'case_history_verified_for_rag', entity_type: 'case_history', entity_id: id, outcome } });
    beforeEach(async () => {
      await removeUsers();
      await db.client.user.createMany({ data: users });
      await db.client.pump.update({ where: { id: P }, data: { is_demo: false } });
      predict.mockResolvedValue(raw({ pump: 1 }));
    });
    afterEach(async () => {
      process.env.AUTH_ENABLED = auth;
      await db.client.auditEvent.deleteMany({ where: { entity_id: id } });
      await removeUsers();
    });

    /** Semua tempat riwayat bisa memengaruhi jawaban Asisten, dengan login aktif seperti di produksi. */
    async function influence(verified_by: string | null) {
      const saved = await db.client.caseHistory.create({ data: { id, pump_id: P, component_id: `${P}:pump`, fault: 'pump', ts: Date.now() / 1000, symptoms: 'zirkon berdecit', root_cause: 'bantalan zirkon retak', action: 'ganti bantalan zirkon', verified: true, verified_by, verified_at: new Date() } });
      process.env.AUTH_ENABLED = 'true';
      await tools.refreshKnowledge();
      await put(P);
      const found = (await tools.search_history({ pump_id: P, fault: 'pump', query: 'bantalan zirkon retak' })) as any;
      const kase = await agent.diagnose(P, 'pompa berisik') as any;
      const get = async (path: string) => (await http().get(path).expect(200)).body;
      const learning = await get(`/api/cases/${kase.id}/learning`), cbr = await get(`/api/cases/${kase.id}/cbr`);
      expect(await db.client.caseHistory.findUnique({ where: { id } })).toEqual(saved); // catatan aslinya tidak pernah diubah
      return {
        cases: found.cases.length, similar: JSON.stringify(found.similar).includes('zirkon'),
        advice: JSON.stringify([kase.state.advice, kase.trace]).includes('zirkon'),
        evidence: kase.state.evidence_summary.items.find((e: any) => e.id === 'EV-HISTORY').status,
        learning: learning.available_for_experience_reuse, cbr: JSON.stringify(cbr).includes(id),
      };
    }
    const NONE = { cases: 0, similar: false, advice: false, evidence: 'missing', learning: false, cbr: false };
    const USED = { cases: 1, similar: true, advice: true, evidence: 'available', learning: true, cbr: true };

    it.each([['id teknisi', 'uji-teknisi'], ['username teknisi', 'akun-teknisi'], ['tanpa akun', 'technician'], ['akun yang sudah dihapus', 'uji-hilang'], ['pengesah kosong', null]])(
      'tidak dipakai sebagai bukti: %s', async (_n, by) => { expect(await influence(by)).toEqual(NONE); });

    it.each(['uji-supervisor', 'akun-supervisor', 'uji-owner'])('tetap dipakai bila disahkan %s', async (by) => { expect(await influence(by)).toEqual(USED); });

    it('memakai peran saat pengesahan, bukan peran akun sekarang', async () => {
      await audited('akun-supervisor', 'teknisi');
      expect(await influence('akun-supervisor')).toEqual(NONE);
    });

    it('jejak audit milik orang lain atau yang ditolak tidak membuat catatan teknisi dipercaya', async () => {
      await audited('akun-supervisor', 'supervisor');
      await audited('akun-teknisi', 'supervisor', 'denied');
      expect(await influence('akun-teknisi')).toEqual(NONE);
    });

    it('dipercaya lagi setelah supervisor mengesahkannya ulang', async () => {
      expect(await influence('uji-teknisi')).toEqual(NONE);
      process.env.AUTH_ENABLED = 'false';
      await post('supervisor', `/api/case-history/${id}/verify`).expect(201);
      process.env.AUTH_ENABLED = 'true';
      await tools.refreshKnowledge();
      const found = (await tools.search_history({ pump_id: P, query: 'bantalan zirkon retak' })) as any;
      expect(found.cases).toHaveLength(1);
      expect(JSON.stringify(found.similar)).toContain('zirkon');
    });

    it('klarifikasi kasus lama tidak memakai riwayat tersimpan yang pengesahannya tidak sah', async () => {
      await influence('uji-teknisi');
      const row = await db.client.caseHistory.findUniqueOrThrow({ where: { id } });
      await db.client.maintenanceCase.updateMany({ where: { pump_id: P }, data: { status: 'ditolak' } });
      await db.client.maintenanceCase.create({ data: { id: `C-lama-${P}`, pump_id: P, status: 'menunggu_klarifikasi', risk: 'sedang', mode: 'policy', trace: [], created_at: 1, updated_at: 1,
        state: { pump_id: P, risk: 'sedang', complaint: 'pompa berisik', investigation_mode: 'observation_based', evidence_context: { pumpId: P, sensorValid: false, ml: null, historyCases: [JSON.parse(JSON.stringify(row))] } } } });
      const done = await agent.continueCase(`C-lama-${P}`, 'pompa berdecit kasar') as any;
      expect(done.status).toBe('menunggu_persetujuan');
      expect(done.state.preliminary_hypotheses.length).toBeGreaterThan(0);
      expect(JSON.stringify([done.state.preliminary_hypotheses, done.state.evidence_summary])).not.toContain(id);
    });
  });

  it('menjadwalkan teknisi dalam waktu pabrik (WIB), bukan waktu server', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask'], now: new Date('2026-12-15T20:30:00Z') });
    try {
      await db.client.technician.updateMany({ data: { available: true } });
      await order({ priority: 'tinggi' });
      expect(await tools.schedule_technician({ work_order_id: `WO-${P}`, skill: 'mekanik' }, { technicianId: null, expectedTechnicianId: null })).toMatchObject({ scheduled: true, scheduled_at: '2026-12-16 05:30' });
      await db.client.workOrder.create({ data: { id: `WO-${Q}`, pump_id: Q, title: 'Uji', status: 'terbuka', priority: 'sedang' } });
      expect(await tools.schedule_technician({ work_order_id: `WO-${Q}`, skill: 'mekanik' }, { technicianId: null, expectedTechnicianId: null })).toMatchObject({ scheduled_at: '2026-12-17 08:00' });
    } finally { jest.useRealTimers(); }
  });
});

describe('Chat dan triase', () => {
  const chat = async (message: string) => (await post('teknisi', '/api/chat', { message, use_llm: false, history: [] }).expect(201)).body;
  it.each(['status unit 71', 'bagaimana kondisi pompa 71?', 'cek unit 71'])('"%s" tidak membuat work order pada unit sehat', async (message) => {
    await put(P);
    expect((await chat(message)).reply).toMatch(/Pump-71/);
    expect(await db.client.workOrder.count({ where: { pump_id: P } })).toBe(0);
  });

  it('pertanyaan status tidak membuka kasus', async () => {
    predict.mockResolvedValue(raw({ pump: 1 }));
    await put(P);
    expect((await chat('status unit 71')).reply).toMatch(/kritis/);
    expect(await db.client.maintenanceCase.count({ where: { pump_id: P } })).toBe(0);
  });

  it('keluhan nyata tetap membuat inspeksi', async () => {
    await put(P);
    await chat('Unit 71 terasa agak berisik');
    expect(await db.client.workOrder.count({ where: { pump_id: P } })).toBe(1);
  });

  it('triase tidak membuat kasus gagal saat ML mati dan tidak menyebut unit normal', async () => {
    predict.mockRejectedValue(new Error('ML mati'));
    await put(P); await put(Q);
    const result = (await post('supervisor', '/api/triage').expect(201)).body;
    expect(result.unavailable).toEqual(expect.arrayContaining([P, Q]));
    expect(await db.client.maintenanceCase.count({ where: { pump_id: { in: PUMPS } } })).toBe(0);
    expect((await chat('prioritas')).reply).not.toMatch(/Semua unit dalam kondisi normal/);
  });
});

describe('Aturan pengadaan', () => {
  const denied = (action: string, id: string) => db.client.auditEvent.count({ where: { action, entity_id: id, outcome: 'denied' } });

  it('melarang supervisor menyetujui PO yang ia ubah', async () => {
    const po = (await draft('teknisi', (await confirmValve()).id)).body;
    await post('supervisor', `/api/procurement/purchase-orders/${po.id}/update`, { qty: 2 }).expect(201);
    await post('teknisi', `/api/procurement/purchase-orders/${po.id}/submit`).expect(201);
    await post('supervisor', `/api/procurement/purchase-orders/${po.id}/approve`).expect(403);
    expect(await denied('po_approved_denied', po.id)).toBe(1);
    await post('owner', `/api/procurement/purchase-orders/${po.id}/approve`).expect(201);
  });

  it('melarang teknisi membatalkan atau mengubah PO yang sudah disetujui', async () => {
    const id = await approvedPo();
    await post('teknisi', `/api/procurement/purchase-orders/${id}/cancel`).expect(403);
    await post('teknisi', `/api/procurement/purchase-orders/${id}/update`, { qty: 2 }).expect(403);
    expect(await denied('po_cancel_denied', id)).toBe(1);
    expect((await db.client.purchaseOrder.findUniqueOrThrow({ where: { id } })).status).toBe('APPROVED');
    await post('supervisor', `/api/procurement/purchase-orders/${id}/cancel`).expect(201);
    await post('supervisor', `/api/procurement/purchase-orders/${id}/cancel`).expect(409);
  });

  it('pembuat masih dapat membatalkan drafnya sendiri', async () => {
    const po = (await draft('teknisi', (await confirmValve()).id)).body;
    await post('procurement', `/api/procurement/purchase-orders/${po.id}/cancel`).expect(403);
    await post('teknisi', `/api/procurement/purchase-orders/${po.id}/cancel`).expect(201);
  });

  it('menyimpan audit penolakan draf dan pengiriman', async () => {
    const before = await denied('po_draft_blocked_expired_offer', 'OFF-SP002-EXP');
    const verification = await confirmValve();
    await draft('teknisi', verification.id, 'OFF-SP002-EXP').then((r) => expect(r.status).toBe(400));
    expect(await denied('po_draft_blocked_expired_offer', 'OFF-SP002-EXP')).toBe(before + 1);
    const unconfirmed = await verify('needs_investigation', {}, Q);
    await post('teknisi', '/api/procurement/purchase-orders', { pump_id: Q, component_id: `${Q}:valve`, verification_id: unconfirmed.id, offer_id: 'OFF-SP002-01', qty: 1, recommendation_reason: 'Uji' }).expect(400);
    expect(await denied('po_draft_blocked_unverified', unconfirmed.id)).toBe(1);
    const po = (await draft('teknisi', verification.id)).body;
    await post('supervisor', `/api/procurement/purchase-orders/${po.id}/dispatch`).expect(403);
    expect(await denied('po_dispatch_denied_unapproved', po.id)).toBe(1);
  });

  it('memblokir PO bila verifikasi yang lebih baru membantah kebutuhan part', async () => {
    const old = await confirmValve();
    const po = (await draft('teknisi', old.id)).body;
    await post('teknisi', `/api/procurement/purchase-orders/${po.id}/submit`).expect(201);
    await verify('rejected_false_alarm');
    expect((await draft('teknisi', old.id)).status).toBe(400);
    await post('supervisor', `/api/procurement/purchase-orders/${po.id}/approve`).expect(400);
  });

  it('penerimaan ganda bersamaan dengan kunci sama hanya menambah stok sekali', async () => {
    const id = await approvedPo();
    await post('supervisor', `/api/procurement/purchase-orders/${id}/dispatch`).expect(201);
    const line = await db.client.purchaseOrderLine.findFirstOrThrow({ where: { purchase_order_id: id } });
    const before = (await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'SP-002' } })).stock;
    const results = await Promise.all([0, 1].map(() => post('teknisi', `/api/procurement/purchase-orders/${id}/receipts`, { po_line_id: line.id, qty_received: 1, idempotency_key: `gr-${id}` })));
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect((await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'SP-002' } })).stock).toBe(before! + 1);
    await db.client.goodsReceipt.deleteMany({ where: { purchase_order_id: id } });
    await db.client.stockMovement.deleteMany({ where: { id: { startsWith: 'gr:' }, partId: 'SP-002' } });
    await db.client.inventory.update({ where: { part_id: 'SP-002' }, data: { stock: before } });
  });
});

describe('Sesi demo', () => {
  const start = async (scenario = 'normal_procurement') => {
    const client = request.agent(app.getHttpServer());
    const session = (await client.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario }).expect(201)).body;
    return { client, session };
  };

  it('tidak melihat kasus, work order, notifikasi, atau permintaan pembelian operasional', async () => {
    await db.client.maintenanceCase.create({ data: { id: `C-${P}`, pump_id: P, status: 'menunggu_persetujuan', state: { pump_id: P }, trace: [], created_at: Date.now() / 1000, updated_at: 1 } });
    await db.client.workOrder.create({ data: { id: `WO-${P}`, pump_id: P, title: 'Operasional', status: 'terbuka', created_at: Date.now() / 1000 } });
    await db.client.purchaseRequest.create({ data: { id: `PR-${P}`, part_name: 'x', qty: 1, work_order_id: `WO-${P}`, status: 'menunggu persetujuan', created_at: Date.now() / 1000 } });
    await tools.send_notification({ recipient: 'supervisor', message: 'rahasia operasional' });
    const { client, session } = await start();
    const list = (await client.get('/api/cases').expect(200)).body;
    expect(list.map((c: { id: string }) => c.id)).toEqual([session.seeded.case_id]);
    await client.get(`/api/cases/${session.seeded.case_id}`).expect(200);
    await client.get(`/api/cases/C-${P}`).expect(404);
    await client.get(`/api/cases/C-${P}/context`).expect(404);
    for (const url of ['/api/work-orders', '/api/notifications', '/api/purchase-requests']) expect((await client.get(url).expect(200)).body).toEqual([]);
    const pump = (await client.get('/api/overview').expect(200)).body.pumps.find((p: { id: string }) => p.id === P);
    expect(pump).toMatchObject({ open_work_orders: 0, open_case: null });
    const operational = (await http().get('/api/cases').expect(200)).body.map((c: { id: string }) => c.id);
    expect(operational).toContain(`C-${P}`);
    expect(operational).not.toContain(session.seeded.case_id);
    await http().get(`/api/cases/${session.seeded.case_id}`).expect(404);
  });

  it('dapat direset setelah batas panggilan tercapai', async () => {
    const { client, session } = await start();
    await db.client.demoSession.update({ where: { id: session.id }, data: { call_count: 400 } });
    await client.post('/api/demo/sessions/reset').set('x-mm-client', 'web').send({}).expect(201);
    expect((await client.get('/api/demo/sessions/current').expect(200)).body.active).toBe(true);
  });

  it('membersihkan data sesi yang kedaluwarsa', async () => {
    const { session } = await start();
    await db.client.demoSession.update({ where: { id: session.id }, data: { expires_at: new Date(0) } });
    await start();
    expect(await db.client.demoSession.findUnique({ where: { id: session.id } })).toBeNull();
    expect(await db.client.maintenanceCase.findUnique({ where: { id: session.seeded.case_id } })).toBeNull();
  });

  it('skenario kegagalan Telegram gagal sekali lalu berhasil saat dicoba ulang', async () => {
    const { client, session } = await start('telegram_failure');
    const send = (url: string, body: object = {}) => client.post(`/api/${url}`).set('x-mm-client', 'web').send(body).expect(201);
    const role = (name: string) => send('demo/sessions/role', { role: name });
    const component_id = 'Pump-03:valve';
    const ver = (await send('verifications', { case_id: session.seeded.case_id, pump_id: 'Pump-03', component_id, status: 'confirmed_part', findings: 'Kumparan putus', confirmed_spare_part_id: 'SP-002' })).body;
    const po = (await send('procurement/purchase-orders', { pump_id: 'Pump-03', component_id, verification_id: ver.id, offer_id: 'OFF-SP002-01', qty: 1, recommendation_reason: 'Uji Telegram' })).body;
    await send(`procurement/purchase-orders/${po.id}/submit`);
    await role('supervisor');
    await send(`procurement/purchase-orders/${po.id}/approve`);
    const dispatched = (await send(`procurement/purchase-orders/${po.id}/dispatch`)).body;
    expect(dispatched).toMatchObject({ status: 'DISPATCHED', dispatch_status: 'failed', notification: { status: 'failed' } });
    // Walau Telegram asli sudah diatur, sesi demo tidak boleh mengirim pesan ke grup asli.
    const realFetch = global.fetch;
    const telegram: string[] = [];
    Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: 'uji', TELEGRAM_CHAT_ID: '1' });
    global.fetch = (async (url: string, init?: RequestInit) => { if (String(url).includes('api.telegram.org')) { telegram.push(String(url)); return new Response('{}'); } return realFetch(url, init); }) as typeof fetch;
    try {
      expect((await send(`procurement/purchase-orders/${po.id}/retry-notification`)).body.notification.status).toBe('simulated');
      expect(telegram).toEqual([]);
    } finally { global.fetch = realFetch; Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' }); }
  });
});

describe('Antrean Telegram pada serverless', () => {
  it('mengirim pesan yang tertahan saat overview dibaca, tanpa menunggu tindakan pengguna', async () => {
    const realFetch = global.fetch;
    let sent = 0;
    await db.client.notification.deleteMany({});
    const waiting = (message: string) => db.client.notification.create({ data: { ts: 1, recipient: 'supervisor', channel: 'telegram', message, status: 'diantrekan' } });
    Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: 'uji', TELEGRAM_CHAT_ID: '1' });
    process.env.VERCEL = '1';
    global.fetch = (async (url: string) => { if (String(url).includes('api.telegram.org')) sent++; return new Response('{}', { status: 200 }); }) as typeof fetch;
    try {
      const first = await waiting('Mesin perlu diperiksa');
      await http().get('/api/work-orders').set('x-role', 'teknisi').expect(200);
      expect(sent).toBe(0);
      await http().get('/api/overview').set('x-role', 'teknisi').expect(200);
      expect(sent).toBe(1);
      expect(await db.client.notification.findUnique({ where: { id: first.id } })).toMatchObject({ status: 'terkirim' });
      // Layar yang terus membaca overview tidak memeriksa antrean setiap kali.
      await waiting('Pesan kedua');
      await http().get('/api/overview').set('x-role', 'teknisi').expect(200);
      expect(sent).toBe(1);
    } finally { global.fetch = realFetch; delete process.env.VERCEL; Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' }); await db.client.notification.deleteMany({}); }
  });

  it('mengirim notifikasi agent di akhir permintaan pada Vercel', async () => {
    const realFetch = global.fetch;
    const sent: string[] = [];
    await db.client.notification.deleteMany({});
    Object.assign(CONFIG, { TELEGRAM_BOT_TOKEN: 'uji', TELEGRAM_CHAT_ID: '1' });
    process.env.VERCEL = '1';
    global.fetch = (async (url: string, init: RequestInit) => { sent.push(`${url} ${init.body}`); return new Response('{}', { status: 200 }); }) as typeof fetch;
    try {
      predict.mockResolvedValue(raw({ pump: 1 }));
      await put(P);
      await post('teknisi', '/api/diagnose', { pump_id: P, danger_now: 'tidak_ada' }).expect(201);
      expect(sent.filter((s) => s.includes('api.telegram.org') && s.includes('PERSETUJUAN DIPERLUKAN'))).toHaveLength(1);
      expect(await db.client.notification.findFirst({ orderBy: { id: 'desc' } })).toMatchObject({ status: 'terkirim' });
    } finally { global.fetch = realFetch; delete process.env.VERCEL; }
  });
});
