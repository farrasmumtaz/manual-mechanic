import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { configureHttpSecurity } from '../src/security/http-security';

describe('ManualMechanic v2 — Isolated Demo Session Acceptance Suite (AC-15)', () => {
  let app: INestApplication;
  let db: DbService;

  beforeAll(async () => {
    process.env.AUTH_ENABLED = 'false';
    process.env.SEED_DEMO_DATA = 'true';
    CONFIG.SIM_ENABLED = false;
    CONFIG.AUTO_AGENT = false;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    configureHttpSecurity(app);
    await app.init();
    db = moduleRef.get(DbService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('isolates two demo sessions from viewing, editing, or approving each other and protects operational stock', async () => {
    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    const sessionA = await agentA
      .post('/api/demo/sessions')
      .set('x-mm-client', 'web')
      .send({ scenario: 'normal_procurement' })
      .expect(201);
    const sessionB = await agentB
      .post('/api/demo/sessions')
      .set('x-mm-client', 'web')
      .send({ scenario: 'stock_sufficient' })
      .expect(201);

    expect(sessionA.body.id).not.toBe(sessionB.body.id);
    // Pompa bocor dimulai dengan rencana yang menunggu supervisor; tanpa layanan ML, dengan kasus contoh.
    for (const [session, statuses] of [[sessionA, ['dipantau']], [sessionB, ['menunggu_persetujuan', 'dipantau']]] as const) {
      const seededCase = await db.client.maintenanceCase.findUniqueOrThrow({ where: { id: session.body.seeded.case_id } });
      expect(statuses).toContain(seededCase.status);
      expect(seededCase.demo_session_id).toBe(session.body.id);
    }

    // Session A verifies SP-002 and drafts + submits PO
    const verA = await agentA
      .post('/api/verifications')
      .set('x-mm-client', 'web')
      .send({
        case_id: sessionA.body.seeded.case_id,
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        status: 'confirmed_part',
        findings: 'Demo session A menemukan kumparan katup rusak',
        confirmed_spare_part_id: 'SP-002',
        required_qty: 1,
      })
      .expect(201);

    const poA = await agentA
      .post('/api/procurement/purchase-orders')
      .set('x-mm-client', 'web')
      .send({
        case_id: sessionA.body.seeded.case_id,
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        verification_id: verA.body.id,
        offer_id: 'OFF-SP002-01',
        qty: 1,
        recommendation_reason: 'Pengadaan demo sesi A',
      })
      .expect(201);

    await agentA
      .post(`/api/procurement/purchase-orders/${poA.body.id}/submit`)
      .set('x-mm-client', 'web')
      .send({})
      .expect(201);

    // Switch Session B to supervisor and try to access or approve Session A's PO -> MUST be 403!
    await agentB
      .post('/api/demo/sessions/role')
      .set('x-mm-client', 'web')
      .send({ role: 'supervisor' })
      .expect(201);

    await agentB
      .get(`/api/procurement/purchase-orders/${poA.body.id}`)
      .expect(403);

    await agentB
      .post(`/api/procurement/purchase-orders/${poA.body.id}/approve`)
      .set('x-mm-client', 'web')
      .send({ note: 'Cross-session attack' })
      .expect(403);

    // Session B's PO list MUST NOT contain Session A's PO
    const listB = await agentB.get('/api/procurement/purchase-orders').expect(200);
    expect(listB.body.some((p: any) => p.id === poA.body.id)).toBe(false);

    // Switch Session A to supervisor, approve, dispatch, and record Goods Receipt
    const opStockBefore = (await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock;

    await agentA
      .post('/api/demo/sessions/role')
      .set('x-mm-client', 'web')
      .send({ role: 'supervisor' })
      .expect(201);

    await agentA
      .post(`/api/procurement/purchase-orders/${poA.body.id}/approve`)
      .set('x-mm-client', 'web')
      .send({ note: 'Setujui di sesi A' })
      .expect(201);

    await agentA
      .post(`/api/procurement/purchase-orders/${poA.body.id}/dispatch`)
      .set('x-mm-client', 'web')
      .send({})
      .expect(201);

    const poLineId = poA.body.lines[0].id;
    await agentA
      .post(`/api/procurement/purchase-orders/${poA.body.id}/receipts`)
      .set('x-mm-client', 'web')
      .send({ po_line_id: poLineId, qty_received: 1, idempotency_key: `demo-gr-${poA.body.id}` })
      .expect(201);

    // Real operational inventory MUST remain untouched by isolated demo session!
    const opStockAfter = (await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock;
    expect(opStockAfter).toBe(opStockBefore);

    // Reset Session A clears Session A's PO without affecting Session B
    await agentA
      .post('/api/demo/sessions/reset')
      .set('x-mm-client', 'web')
      .send({})
      .expect(201);

    const listAAfterReset = await agentA.get('/api/procurement/purchase-orders').expect(200);
    expect(listAAfterReset.body).toHaveLength(0);

    const currentB = await agentB.get('/api/demo/sessions/current').expect(200);
    expect(currentB.body.active).toBe(true);
    expect(currentB.body.session.id).toBe(sessionB.body.id);
  });

  it('refuses operational writes from a demo session switched to supervisor', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201);
    await agent.post('/api/demo/sessions/role').set('x-mm-client', 'web').send({ role: 'supervisor' }).expect(201);

    const before = (await db.client.inventory.findUnique({ where: { part_id: 'SP-001' } }))!.stock;
    await agent
      .post('/api/inventory/SP-001/stock')
      .set('x-mm-client', 'web')
      .send({ operationId: '00000000-0000-4000-8000-000000000001', delta: 5, expectedStock: before, reason: 'demo mencoba ubah stok asli' })
      .expect(403);
    const operational = await db.client.maintenanceCase.create({ data: { id: 'C-OPS-DEMO', pump_id: 'Pump-03', status: 'menunggu_persetujuan', state: {}, trace: [], created_at: 1, updated_at: 1, mode: 'policy' } });
    for (const decision of ['approve', 'reject', 'answer']) {
      await agent.post(`/api/cases/${operational.id}/${decision}`).set('x-mm-client', 'web').send(decision === 'answer' ? { text: 'x' } : decision === 'reject' ? { note: 'x' } : {}).expect(404);
    }
    expect((await agent.post('/api/work-orders/WO-0001/complete').set('x-mm-client', 'web').send({ root_cause: 'x', action: 'y' }).expect(400)).body.detail).toBe('work order tidak ditemukan');

    // Chat menyimpan kasusnya di sesi demo dan tidak pernah membuka kasus operasional.
    const counts = () => Promise.all([db.client.maintenanceCase.count({ where: { demo_session_id: null } }), db.client.workOrder.count({ where: { demo_session_id: null } }), db.client.purchaseRequest.count(), db.client.notification.count()]);
    const saved = await counts();
    for (const message of ['Pump-03 oli cepat panas', 'Urutan prioritas semua unit', 'daftar work order', 'kenapa begitu?']) {
      const reply = await agent.post('/api/chat').set('x-mm-client', 'web').send({ message, use_llm: false, case_id: operational.id }).expect(201);
      expect(reply.body.case?.id).not.toBe(operational.id);
    }
    expect(await counts()).toEqual(saved);

    const after = (await db.client.inventory.findUnique({ where: { part_id: 'SP-001' } }))!.stock;
    expect(after).toBe(before);
    expect(await db.client.maintenanceCase.findUnique({ where: { id: operational.id } })).toEqual(operational);
    await db.client.maintenanceCase.delete({ where: { id: operational.id } });
    // Reads and sandbox procurement still work.
    await agent.get('/api/procurement/purchase-orders').expect(200);
  });
});
