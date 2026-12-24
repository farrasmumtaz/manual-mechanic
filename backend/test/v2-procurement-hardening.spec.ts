import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { ProcurementController } from '../src/procurement/procurement.controller';
import { configureHttpSecurity } from '../src/security/http-security';

describe('Procurement hardening: separation of duties, reservations, actor resolution', () => {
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

  afterAll(async () => { await app?.close(); });

  const as = (role: string) => ({
    post: (url: string) => request(app.getHttpServer()).post(url).set('x-mm-client', 'web').set('x-role', role),
  });

  it('refuses approval by the account that created the PO, and accepts another approver', async () => {
    const ver = await as('teknisi').post('/api/verifications').send({
      pump_id: 'Pump-03', component_id: 'Pump-03:valve', status: 'confirmed_part', severity_override: 'kritis',
      findings: 'Kumparan katup putus, ganti SP-002', confirmed_spare_part_id: 'SP-002', required_qty: 1,
    }).expect(201);
    const draft = await as('supervisor').post('/api/procurement/purchase-orders').send({
      pump_id: 'Pump-03', component_id: 'Pump-03:valve', verification_id: ver.body.id, offer_id: 'OFF-SP002-01', qty: 1,
      recommendation_reason: 'Uji pemisahan tugas', idempotency_key: `sod-${Date.now()}`,
    }).expect(201);
    await as('supervisor').post(`/api/procurement/purchase-orders/${draft.body.id}/submit`).send({}).expect(201);

    const self = await as('supervisor').post(`/api/procurement/purchase-orders/${draft.body.id}/approve`).send({ note: 'setujui sendiri' }).expect(403);
    expect(self.body.message).toMatch(/pembuatnya sendiri/);
    expect((await db.client.purchaseOrder.findUnique({ where: { id: draft.body.id } }))?.status).toBe('PENDING_APPROVAL');

    const other = await as('owner').post(`/api/procurement/purchase-orders/${draft.body.id}/approve`).send({ note: 'ditinjau owner' }).expect(201);
    expect(other.body.status).toBe('APPROVED');
  });

  it('releases a reservation for its creator only, restoring available stock', async () => {
    const partId = 'reservation-release-fixture';
    await db.client.inventory.create({ data: { part_id: partId, part_number: 'PN-RELEASE-FIXTURE', stock: 2 } });
    const url = `/api/procurement/inventory-check?part=${partId}&qty=1`;
    const before = await request(app.getHttpServer()).get(url).expect(200);
    const res = await as('teknisi').post('/api/procurement/reservations').send({ part_id: partId, qty: 1 }).expect(201);

    await as('procurement').post(`/api/procurement/reservations/${res.body.id}/release`).send({}).expect(403);
    const released = await as('teknisi').post(`/api/procurement/reservations/${res.body.id}/release`).send({ reason: 'batal dipakai' }).expect(201);
    expect(released.body.status).toBe('released');
    await as('teknisi').post(`/api/procurement/reservations/${res.body.id}/release`).send({}).expect(409);

    const after = await request(app.getHttpServer()).get(url).expect(200);
    expect(after.body.available_stock).toBe(before.body.available_stock);
  });

  it('expires stale reservations that are not tied to a work order', async () => {
    const old = new Date(Date.now() - (CONFIG.RESERVATION_TTL_HOURS + 1) * 3600_000);
    await db.client.inventoryReservation.create({ data: { id: 'RES-STALE-1', part_id: 'SP-001', qty: 1, status: 'active', actor: 'local-teknisi', created_at: old } });
    await request(app.getHttpServer()).get('/api/procurement/inventory-check?part=SP-001&qty=1').expect(200);
    const stale = await db.client.inventoryReservation.findUnique({ where: { id: 'RES-STALE-1' } });
    expect(stale?.status).toBe('released');
    expect(stale?.released_at).toBeTruthy();
  });

  it('acts as the logged-in account even when a demo cookie is still present', async () => {
    const auth = { enabled: true, current: jest.fn().mockResolvedValue({ username: 'budi', role: 'supervisor' }) };
    const demo = { resolve: jest.fn().mockResolvedValue({ id: 'DEMO-1', active_role: 'teknisi' }) };
    const controller = new ProcurementController(auth as any, demo as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const actor = await (controller as any).actorFrom({ headers: {} });
    expect(actor).toEqual({ username: 'budi', role: 'supervisor', demoSessionId: null });
    expect(demo.resolve).not.toHaveBeenCalled();
  });
});
