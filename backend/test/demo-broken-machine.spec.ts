import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { configureHttpSecurity } from '../src/security/http-security';

/** Mesin rusak pada "Coba Demo". Butuh layanan ML asli, sama seperti e2e.spec.ts. */
describe('broken machine inside a demo session', () => {
  let app: INestApplication, db: DbService;
  const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT };
  type Client = ReturnType<typeof request.agent>;

  beforeAll(async () => {
    CONFIG.SIM_ENABLED = false;
    CONFIG.AUTO_AGENT = false;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    configureHttpSecurity(app);
    await app.init();
    db = app.get(DbService);
  });
  afterAll(async () => { Object.assign(CONFIG, saved); await app?.close(); });

  const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
  const start = async (scenario: string) => {
    const client = request.agent(app.getHttpServer());
    const { body } = await post(client, '/demo/sessions', { scenario }).expect(201);
    return { client, id: body.id as string, caseId: body.seeded.case_id as string };
  };
  const supervisor = (client: Client) => post(client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
  const pump03 = async (client: Client) => (await client.get('/api/overview').expect(200)).body.pumps.find((p: { id: string }) => p.id === 'Pump-03');
  const visitor = () => request.agent(app.getHttpServer());
  /** Semua data yang tidak boleh disentuh sesi demo. */
  const operational = async () => ({
    cases: await db.client.maintenanceCase.findMany({ where: { demo_session_id: null }, orderBy: { id: 'asc' } }),
    orders: await db.client.workOrder.findMany({ where: { demo_session_id: null }, orderBy: { id: 'asc' } }),
    technicians: await db.client.technician.findMany({ orderBy: { id: 'asc' } }),
    stock: await db.client.inventory.findMany({ orderBy: { part_id: 'asc' } }),
    notifications: await db.client.notification.count(),
    readings: await db.client.sensorReading.count(),
    history: await db.client.caseHistory.count({ where: { demo_session_id: null } }),
    purchases: await db.client.purchaseRequest.count({ where: { OR: [{ work_order_id: null }, { workOrder: { demo_session_id: null } }] } }),
  });
  const leftovers = async (id: string, caseIds: string[], orderIds: string[]) => [
    await db.client.maintenanceCase.count({ where: { id: { in: caseIds } } }),
    await db.client.agentLog.count({ where: { case_id: { in: caseIds } } }),
    await db.client.workOrder.count({ where: { demo_session_id: id } }),
    await db.client.purchaseRequest.count({ where: { work_order_id: { in: orderIds } } }),
  ];

  /** Persetujuan supervisor untuk versi penilaian yang sedang tampil. */
  const approveShown = async (client: Client, id: string) => post(client, `/cases/${id}/approve`, { version: (await client.get(`/api/cases/${id}`).expect(200)).body.approval.version, danger_now: 'tidak_ada' });

  it('shows the same fault everywhere, waits for the supervisor, then removes everything on reset', async () => {
    const before = await operational();
    const a = await start('normal_procurement'), b = await start('stock_sufficient');

    const status = (await pump03(a.client)).status;
    expect(status).toMatchObject({ state: 'kritis', label: 'valve' });
    expect((await pump03(b.client)).status.label).toBe('pump');
    expect((await pump03(visitor())).status.label).not.toBe('valve');

    const readings = (await a.client.get('/api/pumps/Pump-03/readings?limit=60').expect(200)).body;
    expect(readings.readings).toHaveLength(60);
    expect(readings.status).toMatchObject({ state: 'kritis', label: 'valve' });
    const parts = (await a.client.get('/api/components?pump_id=Pump-03').expect(200)).body;
    const valve = parts.find((p: { id: string }) => p.id === 'Pump-03:valve');
    expect(valve).toBeDefined();
    expect(valve.health_status ?? valve.status).not.toBe('normal');

    const diagnosed = (await post(a.client, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
    expect(diagnosed).toMatchObject({ status: 'menunggu_persetujuan', fault: 'valve', risk: 'tinggi' });
    expect(await db.client.workOrder.count({ where: { demo_session_id: a.id } })).toBe(0);

    // Supervisor dikabari lewat pesan simulasi yang hanya terlihat di sesi ini.
    const messages = (await a.client.get('/api/notifications').expect(200)).body;
    expect(messages).toEqual([expect.objectContaining({ recipient: 'supervisor', status: 'disimulasikan', case_id: diagnosed.id, message: expect.stringMatching(/^PERSETUJUAN DIPERLUKAN Pump-03: /) })]);
    // Sesi B hanya melihat pesan dari pemeriksaannya sendiri, yang dibuat saat demonya dimulai.
    expect((await b.client.get('/api/notifications').expect(200)).body.map((m: { case_id: string }) => m.case_id)).toEqual([b.caseId]);

    // Hanya supervisor sesi itu sendiri yang bisa memutuskan.
    await post(a.client, `/cases/${diagnosed.id}/approve`).expect(403);
    await supervisor(b.client);
    await post(b.client, `/cases/${diagnosed.id}/approve`).expect(404);
    await visitor().post(`/api/cases/${diagnosed.id}/approve`).set('x-mm-client', 'web').set('x-role', 'supervisor').expect(404);
    await supervisor(a.client);
    const approved = (await approveShown(a.client, diagnosed.id)).body;
    expect(approved.status).toBe('disetujui_dijalankan');
    const orders = await db.client.workOrder.findMany({ where: { demo_session_id: a.id } });
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ pump_id: 'Pump-03', case_id: diagnosed.id, status: 'terjadwal' });
    expect(orders[0].technician_id).toBeTruthy();

    // Pengunjung lain dan data operasional tidak melihat apa pun.
    for (const client of [b.client, visitor()]) {
      expect(JSON.stringify((await client.get('/api/work-orders').expect(200)).body)).not.toContain(orders[0].id);
      expect(JSON.stringify((await client.get('/api/cases').expect(200)).body)).not.toContain(diagnosed.id);
    }
    expect(await operational()).toEqual(before);

    await post(a.client, '/demo/sessions/reset').expect(201);
    expect(await leftovers(a.id, [diagnosed.id], orders.map((o) => o.id))).toEqual([0, 0, 0, 0]);
    expect((await pump03(a.client)).status).toMatchObject({ state: 'kritis', label: 'valve' });
  });

  it('lets several visitors approve the same fault while the technician also has a real job', async () => {
    const first = await start('normal_procurement');
    const approve = async (client: Client) => {
      const { id } = (await post(client, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
      await supervisor(client);
      expect((await approveShown(client, id)).body.status).toBe('disetujui_dijalankan');
    };
    await approve(first.client);
    const { technician_id, title } = await db.client.workOrder.findFirstOrThrow({ where: { demo_session_id: first.id } });
    // Data operasional boleh memakai judul dan teknisi yang sama, dan tetap dibatasi satu yang aktif.
    const real = { pump_id: 'Pump-03', title, technician_id, status: 'terjadwal', created_at: 1 };
    await db.client.workOrder.updateMany({ where: { demo_session_id: null, technician_id, status: { notIn: ['selesai', 'dibatalkan'] } }, data: { status: 'dibatalkan' } });
    await db.client.workOrder.create({ data: { id: 'WO-REAL-1', ...real } });
    try {
      await expect(db.client.workOrder.create({ data: { id: 'WO-REAL-2', ...real, title: 'Pekerjaan lain' } })).rejects.toMatchObject({ code: 'P2002' });
      const second = await start('normal_procurement');
      await approve(second.client);
      expect(await db.client.workOrder.count({ where: { demo_session_id: { in: [first.id, second.id] }, technician_id } })).toBe(2);
      await post(second.client, '/demo/sessions/exit').expect(201);
    } finally { await db.client.workOrder.delete({ where: { id: 'WO-REAL-1' } }); }
    await post(first.client, '/demo/sessions/exit').expect(201);
  });

  it('waits for the supervisor on a medium risk, then creates one work order and removes it on exit', async () => {
    const before = await operational();
    const { client, id } = await start('stock_sufficient');
    const reply = (await post(client, '/chat', { message: 'Pump-03 terdengar kasar', use_llm: false }).expect(201)).body;
    expect(reply.case).toMatchObject({ fault: 'pump', risk: 'sedang', status: 'menunggu_persetujuan' });
    expect(await db.client.workOrder.count({ where: { demo_session_id: id } })).toBe(0);
    await supervisor(client);
    expect((await approveShown(client, reply.case.id)).status).toBe(201);
    const orders = await db.client.workOrder.findMany({ where: { demo_session_id: id } });
    expect(orders).toHaveLength(1);
    expect(await operational()).toEqual(before);
    await post(client, '/demo/sessions/exit').expect(201);
    expect(await leftovers(id, [reply.case.id], orders.map((o) => o.id))).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ['invalid_sensor', { state: 'sensor' }],
    ['ambiguous_part', { state: 'waspada', label: 'valve' }],
    ['offer_expired', { label: 'valve' }],
    ['telegram_failure', { label: 'valve' }],
  ])('puts the example machine of %s in the matching state', async (scenario, expected) => {
    const { client } = await start(scenario);
    expect((await pump03(client)).status).toMatchObject(expected);
  });
});
