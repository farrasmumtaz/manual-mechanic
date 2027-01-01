import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AgentService } from '../src/agent/agent.service';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { MlService } from '../src/ml/ml.service';
import { configureHttpSecurity } from '../src/security/http-security';
import { ToolsService } from '../src/tools/tools.service';

const SEAL = 'SP-001', PRIVATE = 'T-9f1c2d3e-0000-4000-8000-00000000abcd';

/** Supervisor memilih teknisi dan teknisi menutup pekerjaan di demo, tanpa satu pun data asli berubah. */
describe.each([true, false])('perintah kerja di sesi demo, login aktif: %s', (authEnabled) => {
  let app: INestApplication, db: DbService;
  const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, SIMULATE_RECOVERY: CONFIG.SIMULATE_RECOVERY };
  const auth = process.env.AUTH_ENABLED;
  type Client = ReturnType<typeof request.agent>;

  beforeAll(async () => {
    process.env.AUTH_ENABLED = 'false';
    // Pemulihan simulasi sengaja aktif: penutupan pekerjaan demo tetap tidak boleh menulis pembacaan sensor.
    Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, SIMULATE_RECOVERY: true });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    configureHttpSecurity(app);
    await app.init();
    db = app.get(DbService);
    process.env.AUTH_ENABLED = String(authEnabled);
    (app.get(AuthService) as { enabled: boolean }).enabled = authEnabled;
    await db.client.technician.create({ data: { id: PRIVATE, name: 'Nama Asli Rahasia', skill: 'mekanik', level: 'senior', available: true, contact: '@rahasia' } });
    // Di produksi, baris teknisi contoh pernah diganti menjadi anggota tim asli.
    for (const id of ['T-03', 'T-05']) await db.client.technician.update({ where: { id }, data: { name: `Orang Asli Rahasia ${id}`, contact: '@rahasia' } });
    await db.client.workOrder.create({ data: { id: 'WO-ASLI', pump_id: 'Pump-03', title: 'Pekerjaan asli', priority: 'sedang', status: 'terbuka', part: SEAL, created_at: 1 } });
  });
  beforeEach(() => db.client.requestLimit.deleteMany({}));
  afterAll(async () => {
    await db.client.workOrder.delete({ where: { id: 'WO-ASLI' } });
    await db.client.technician.delete({ where: { id: PRIVATE } });
    for (const [id, name, contact] of [['T-03', 'Citra Lestari', '@citra'], ['T-05', 'Eko Wahyudi', '@eko']]) await db.client.technician.update({ where: { id }, data: { name, contact } });
    await db.client.requestLimit.deleteMany({});
    Object.assign(CONFIG, saved);
    if (auth === undefined) delete process.env.AUTH_ENABLED; else process.env.AUTH_ENABLED = auth;
    await app?.close();
  });

  const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
  const start = async (scenario: string) => {
    const client = request.agent(app.getHttpServer());
    const { body } = await post(client, '/demo/sessions', { scenario }).expect(201);
    return { client, id: body.id as string, caseId: body.seeded.case_id as string };
  };
  const as = (client: Client, role: string) => post(client, '/demo/sessions/role', { role }).expect(201);
  const orders = async (client: Client, query = '') => (await client.get(`/api/records/work-orders?page=1&pageSize=20${query}`).expect(200)).body.items as any[];
  const stock = async (client: Client) => (await client.get('/api/inventory').expect(200)).body.find((p: any) => p.part_id === SEAL).stock;
  const report = { root_cause: 'Seal aus', action: 'Ganti seal' };
  const operational = async () => JSON.stringify([
    await db.client.inventory.findMany({ orderBy: { part_id: 'asc' } }), await db.client.stockMovement.count(), await db.client.technician.findMany({ orderBy: { id: 'asc' } }),
    await db.client.sensorReading.count(), await db.client.workOrder.findMany({ where: { demo_session_id: null }, orderBy: { id: 'asc' } }), await db.client.caseHistory.count({ where: { demo_session_id: null } }),
    await db.client.inventoryReservation.count({ where: { demo_session_id: null } }), await db.client.notification.count(), await db.client.agentLog.count({ where: { case_id: null } }), await db.client.auditEvent.count({ where: { demo_session_id: null } }),
  ], (_key, value) => typeof value === 'bigint' ? Number(value) : value);
  /** Pekerjaan perbaikan dengan suku cadang, seperti yang dibuat setelah supervisor menyetujui rencana. */
  const repair = async (id: string, caseId: string) => {
    const order = `WO-${id}`;
    await db.client.workOrder.create({ data: { id: order, pump_id: 'Pump-03', case_id: caseId, demo_session_id: id, title: 'Kebocoran internal pompa pada Pump-03', priority: 'sedang', status: 'terbuka', part: SEAL, created_at: 1 } });
    return order;
  };

  it('supervisor memilih teknisi, teknisi menutup pekerjaan, dan hanya data sesi itu yang berubah', async () => {
    const before = await operational();
    const a = await start('stock_sufficient'), b = await start('stock_sufficient');
    const order = await repair(a.id, a.caseId);

    // Belum ditugaskan: tidak muncul di tugas teknisi dan tidak bisa ia tutup.
    await as(a.client, 'teknisi');
    expect(await orders(a.client, '&mine=true')).toEqual([]);
    await post(a.client, `/work-orders/${order}/assign`, { technician_id: 'T-01', expected_technician_id: null }).expect(403);
    await post(a.client, `/work-orders/${order}/complete`, report).expect(403);

    await as(a.client, 'supervisor');
    const options = (await a.client.get(`/api/work-orders/${order}/assignment`).expect(200)).body;
    expect(options.technicians.filter((t: any) => t.eligible).map((t: any) => t.id)).toEqual(expect.arrayContaining(['T-01', 'T-05']));
    const people = (await a.client.get('/api/technicians').expect(200)).body;
    const list = (await a.client.get('/api/records/work-orders').expect(200)).body;
    expect(list.technicians).toHaveLength(6);
    expect(list.items[0].assignment_reason).not.toMatch(/belum ada|tidak ada/i);
    expect(JSON.stringify([options, people, list])).not.toMatch(/Rahasia|@/i);
    await post(a.client, `/work-orders/${order}/assign`, { technician_id: PRIVATE, expected_technician_id: null }).expect(404);
    await post(a.client, `/work-orders/${order}/assign`, { technician_id: 'T-01', expected_technician_id: null }).expect(201);
    await post(a.client, `/work-orders/${order}/assign`, { technician_id: 'T-05', expected_technician_id: 'T-01' }).expect(201);

    // Nama contoh yang tampil di setiap halaman, walau barisnya di database sudah berisi nama asli.
    expect(options.technicians.map((t: any) => t.name)).toEqual(expect.arrayContaining(['Citra Lestari', 'Eko Wahyudi']));
    const shown = JSON.stringify([await orders(a.client), (await a.client.get('/api/work-orders').expect(200)).body, (await a.client.get(`/api/cases/${a.caseId}/context`).expect(200)).body, (await a.client.get(`/api/cases/${a.caseId}`).expect(200)).body]);
    expect(shown).toContain('Eko Wahyudi');
    expect(shown).not.toContain('Rahasia');
    expect(await orders(a.client, '&q=eko')).toHaveLength(1);
    expect(await orders(a.client, '&q=rahasia')).toEqual([]);

    await as(a.client, 'procurement');
    await post(a.client, `/work-orders/${order}/complete`, report).expect(403);
    await as(a.client, 'teknisi');
    expect(await orders(a.client, '&mine=true')).toEqual([expect.objectContaining({ id: order, technician_id: 'T-05', can_complete: true })]);
    expect(await stock(a.client)).toBe(2);
    await post(a.client, `/work-orders/${order}/complete`, { ...report, part_installed: true }).expect(201);
    expect((await orders(a.client))[0].status).toBe('selesai');
    expect(await stock(a.client)).toBe(1);
    expect((await a.client.get(`/api/procurement/inventory-check?part=${SEAL}`).expect(200)).body.available_stock).toBe(1);
    expect(await stock(b.client)).toBe(2);
    expect(await operational()).toBe(before);

    await post(a.client, '/demo/sessions/reset').expect(201);
    expect(await stock(a.client)).toBe(2);
    expect(await db.client.workOrder.count({ where: { demo_session_id: a.id } })).toBe(0);
    for (const { client } of [a, b]) await post(client, '/demo/sessions/exit').expect(201);
    expect(await operational()).toBe(before);
  });

  it('pompa bocor: demo dimulai dengan rencana yang menunggu supervisor, dan persetujuannya membuat perintah kerja', async () => {
    const before = await operational(), { client, id, caseId } = await start('stock_sufficient');
    expect((await client.get('/api/demo/sessions/current').expect(200)).body.session.active_role).toBe('supervisor');
    const shown = (await client.get(`/api/cases/${caseId}`).expect(200)).body;
    expect(shown).toMatchObject({ status: 'menunggu_persetujuan', fault: 'pump' });
    await post(client, `/cases/${caseId}/approve`, { version: shown.approval.version, danger_now: 'tidak_ada' }).expect(201);
    const [order] = await orders(client);
    expect(order).toMatchObject({ part: SEAL, technician_id: expect.stringMatching(/^T-\d+$/) });
    await as(client, 'teknisi');
    await post(client, `/work-orders/${order.id}/complete`, { ...report, part_installed: true }).expect(201);
    expect(await stock(client)).toBe(1);
    expect(await db.client.maintenanceCase.count({ where: { demo_session_id: id, status: 'selesai' } })).toBe(1);
    await post(client, '/demo/sessions/exit').expect(201);
    expect(await operational()).toBe(before);
  });

  it('pompa bocor tetap bisa dimulai saat layanan ML mati', async () => {
    const diagnose = jest.spyOn(app.get(AgentService), 'diagnose').mockRejectedValueOnce(new Error('ML mati'));
    const { client, caseId } = await start('stock_sufficient');
    expect((await client.get(`/api/cases/${caseId}`).expect(200)).body).toMatchObject({ status: 'dipantau', fault: 'pump' });
    diagnose.mockRestore();
    await post(client, '/demo/sessions/exit').expect(201);
  });

  it('kasus saat layanan ML mati ditulis tanpa rincian teknis', async () => {
    const predict = jest.spyOn(app.get(MlService), 'predict').mockRejectedValue(new TypeError('fetch failed'));
    app.get(ToolsService)['cache'].clear();
    try {
      const { client } = await start('stock_sufficient');
      const { body } = await post(client, '/diagnose', { pump_id: 'Pump-03', danger_now: 'tidak_ada' }).expect(201);
      expect(predict).toHaveBeenCalled();
      expect(body.summary).toBe('Sensor terbaca, tetapi kondisi mesin belum bisa dinilai: layanan prediksi kerusakan sedang tidak merespons');
      expect(JSON.stringify(body)).not.toContain('fetch failed');
      await post(client, '/demo/sessions/exit').expect(201);
    } finally { predict.mockRestore(); }
  });

  it('stok yang tidak dipasang tetap, dan suku cadang yang disisihkan hanya terpakai sekali', async () => {
    for (const [part_installed, left] of [[false, 2], [true, 1]] as const) {
      const s = await start('stock_sufficient'), order = await repair(s.id, s.caseId);
      await db.client.inventoryReservation.create({ data: { id: `R-${order}`, part_id: SEAL, case_id: s.caseId, work_order_id: order, demo_session_id: s.id, qty: 1, actor: 'tes' } });
      await as(s.client, 'supervisor');
      await post(s.client, `/work-orders/${order}/complete`, { ...report, part_installed }).expect(201);
      expect(await stock(s.client)).toBe(left);
      expect(await db.client.inventoryReservation.findMany({ where: { demo_session_id: s.id }, select: { status: true } })).toEqual([{ status: part_installed ? 'consumed' : 'released' }]);
      await post(s.client, '/demo/sessions/exit').expect(201);
    }
  });

  it('pekerjaan asli dan milik sesi lain dijawab seperti tidak ada', async () => {
    const a = await start('stock_sufficient'), b = await start('stock_sufficient');
    const other = await repair(b.id, b.caseId), before = await operational();
    await as(a.client, 'supervisor');
    for (const id of [other, 'WO-ASLI', 'WO-TIDAK-ADA']) {
      await a.client.get(`/api/work-orders/${id}/assignment`).expect(404);
      await post(a.client, `/work-orders/${id}/assign`, { technician_id: 'T-01', expected_technician_id: null }).expect(404);
      const { status, body } = await post(a.client, `/work-orders/${id}/complete`, report);
      expect({ status, detail: body.detail }).toEqual({ status: 400, detail: 'work order tidak ditemukan' });
    }
    // Sebaliknya, jalur operasional tidak bisa menutup pekerjaan demo.
    expect(await app.get(AgentService).completeWorkOrder(other)).toEqual({ error: 'work order tidak ditemukan' });
    expect(await operational()).toBe(before);
    for (const { client } of [a, b]) await post(client, '/demo/sessions/exit').expect(201);
  });

  it('selang bocor: bahaya baru selesai setelah teknisi mencatat dan supervisor meninjau', async () => {
    const before = await operational();
    const { client, id, caseId } = await start('burst_hose');
    const role = async () => (await client.get('/api/demo/sessions/current').expect(200)).body.session.active_role;
    expect(await role()).toBe('supervisor');
    const shown = async () => (await client.get(`/api/cases/${caseId}`).expect(200)).body;
    expect(await shown()).toMatchObject({ pump_id: 'Pump-03', status: 'dieskalasi', risk: 'tinggi', state: { danger_active: true } });
    const [inspection] = await orders(client);
    expect(inspection).toMatchObject({ title: 'Eskalasi diagnosis Pump-03', priority: 'tinggi', technician_id: null });
    const repairOrder = await repair(id, caseId);
    const result = { root_cause: 'Selang tekanan pecah', action: 'Mesin dihentikan, selang diganti', post_check_result: 'Tidak ada kebocoran' };

    await as(client, 'supervisor');
    // Perbaikan ditahan, dan satu orang tidak bisa mencatat sekaligus menutup bahaya.
    await post(client, `/work-orders/${repairOrder}/assign`, { technician_id: 'T-01', expected_technician_id: null }).expect(409);
    await post(client, `/work-orders/${repairOrder}/complete`, result).expect(400);
    await post(client, `/work-orders/${inspection.id}/assign`, { technician_id: 'T-01', expected_technician_id: null }).expect(409);
    await post(client, `/work-orders/${inspection.id}/assign`, { technician_id: 'T-03', expected_technician_id: null }).expect(201);
    await as(client, 'teknisi');
    expect((await post(client, `/work-orders/${inspection.id}/complete`, result).expect(201)).body).toMatchObject({ pending_review: true });
    expect((await post(client, `/work-orders/${inspection.id}/complete`, result).expect(201)).body).toMatchObject({ pending_review: true });
    expect((await shown()).state.danger_active).toBe(true);
    await as(client, 'supervisor');
    expect((await post(client, `/work-orders/${inspection.id}/complete`, result).expect(201)).body).toMatchObject({ ok: true });
    expect((await shown()).state.danger_active).toBe(false);
    expect(await operational()).toBe(before);

    // Mengulang demo membuat laporan baru, dan keluar tidak menyisakan apa pun.
    await as(client, 'teknisi');
    const again = (await post(client, '/demo/sessions/reset').expect(201)).body.seeded.case_id;
    expect(await role()).toBe('supervisor');
    expect((await client.get(`/api/cases/${again}`).expect(200)).body.state.danger_active).toBe(true);
    await post(client, '/demo/sessions/exit').expect(201);
    expect(await db.client.maintenanceCase.count({ where: { demo_session_id: id } }) + await db.client.workOrder.count({ where: { demo_session_id: id } })).toBe(0);
    expect(await operational()).toBe(before);
  });
});
