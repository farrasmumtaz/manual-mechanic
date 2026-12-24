import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { configureHttpSecurity } from '../src/security/http-security';

describe('Penawaran supplier asli', () => {
  let app: INestApplication;
  let db: DbService;
  const day = (offset: number) => new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);
  const offer = (extra: object = {}) => ({
    spare_part_id: 'SP-002', supplier_name: 'PT. Maju Jaya', supplier_city: 'Bekasi', source: 'Surat penawaran 014/2026', unit_price_idr: 1_500_000,
    shipping_cost_idr: 50_000, tax_rate_bps: 1100, available_qty: 4, lead_time_days: 3, warranty_months: 6, valid_until: day(10), ...extra,
  });
  const as = (role: string) => {
    const call = (method: 'get' | 'post', url: string) => request(app.getHttpServer())[method](`/api/procurement/${url}`).set('x-mm-client', 'web').set('x-role', role);
    return { get: (url: string) => call('get', url), post: (url: string, body: object = {}) => call('post', url).send(body) };
  };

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
    const part = (await db.client.inventory.findUniqueOrThrow({ where: { part_id: 'SP-002' } })).part_number!;
    await db.client.pump.create({ data: { id: 'Asli-01', name: 'Mesin asli', is_demo: false } });
    await db.client.assetComponent.create({ data: {
      id: 'Asli-01:valve', pump_id: 'Asli-01', component_key: 'valve', position_code: 'valve', component_role: 'valve', name: 'Katup',
      installed_part_number: part, identity_status: 'verified',
    } as never });
    await db.client.componentPartCompatibility.create({ data: {
      id: 'compat-asli', component_id: 'Asli-01:valve', spare_part_id: 'SP-002', installed_part_number: part, part_number: part, compatibility_spec: {},
      verification_status: 'verified', source: 'Katalog', approved: true, reviewed_by: 'budi', reviewed_at: new Date(),
    } });
  });
  afterAll(async () => {
    // Database dipakai bersama berkas tes lain.
    if (db) {
      const orders = { purchaseOrder: { pump_id: 'Asli-01' } };
      await db.client.poApproval.deleteMany({ where: orders });
      await db.client.purchaseOrderLine.deleteMany({ where: orders });
      await db.client.purchaseOrder.deleteMany({ where: { pump_id: 'Asli-01' } });
      await db.client.technicalVerification.deleteMany({ where: { pump_id: 'Asli-01' } });
      await db.client.supplierOffer.deleteMany({ where: { is_demo: false } });
      await db.client.supplier.deleteMany({ where: { is_demo: false } });
      await db.client.componentPartCompatibility.deleteMany({ where: { id: 'compat-asli' } });
      await db.client.assetComponent.deleteMany({ where: { pump_id: 'Asli-01' } });
      await db.client.pump.deleteMany({ where: { id: 'Asli-01' } });
    }
    await app?.close();
  });

  it('offers a real quotation only for a real machine and leaves the practice catalogue unchanged', async () => {
    const real = 'catalog?spare_part_id=SP-002&component_id=Asli-01:valve', practice = 'catalog?spare_part_id=SP-002&component_id=Pump-03:valve';
    const before = (await as('supervisor').get(practice).expect(200)).body.offers.map((o: { id: string }) => o.id);
    expect(before.length).toBeGreaterThan(0);
    const { id } = (await as('procurement').post('offers', offer()).expect(201)).body;

    const listed = (await as('supervisor').get(real).expect(200)).body.offers;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id, supplier_name: 'PT. Maju Jaya', unit_price_idr: 1_500_000, tax_rate_bps: 1100, is_demo: false, expired: false });
    expect((await as('supervisor').get(practice)).body.offers.map((o: { id: string }) => o.id)).toEqual(before);
    const compared = await as('supervisor').post('compare', { spare_part_id: 'SP-002', component_id: 'Asli-01:valve', required_qty: 2 }).expect(201);
    expect(compared.body.options[0].direct_total_idr).toBe(3_000_000 + 50_000 + 330_000);

    await as('supervisor').post(`offers/${id}/withdraw`).expect(201);
    expect((await as('supervisor').get(real)).body.offers).toEqual([]);
    expect((await as('supervisor').get('offers')).body.find((o: { id: string }) => o.id === id)).toMatchObject({ expired: true, source: 'Surat penawaran 014/2026' });
    await as('supervisor').post(`offers/${id}/withdraw`).expect(404);
    const events = await db.client.auditEvent.findMany({ where: { entity_id: id } });
    expect(events.map((e) => e.action).sort()).toEqual(['supplier_offer_created', 'supplier_offer_withdrawn']);
  });

  it('reuses one supplier for the same name and never touches a practice offer', async () => {
    await as('owner').post('offers', offer({ supplier_name: 'pt maju jaya', supplier_contact: '021-555' })).expect(201);
    const suppliers = await db.client.supplier.findMany({ where: { is_demo: false } });
    expect(suppliers).toHaveLength(1);
    expect(suppliers[0]).toMatchObject({ name: 'PT. Maju Jaya', contact_label: '021-555' });
    await as('owner').post('offers/OFF-SP002-01/withdraw').expect(404);
  });

  it.each([
    [{ valid_until: day(-3) }, 400], [{ valid_until: day(500) }, 400], [{ valid_until: 'besok' }, 400], [{ unit_price_idr: 0 }, 400], [{ available_qty: 1.5 }, 400],
    [{ supplier_name: '..' }, 400], [{ source: '   ' }, 400], [{ spare_part_id: 'TIDAK-ADA' }, 404],
  ])('rejects %j', async (extra, status) => { await as('supervisor').post('offers', offer(extra)).expect(status); });

  it('is closed to technicians and to demo sessions', async () => {
    await as('teknisi').post('offers', offer()).expect(403);
    await as('teknisi').get('offers').expect(403);
    const demo = request.agent(app.getHttpServer());
    await demo.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201);
    await demo.post('/api/demo/sessions/role').set('x-mm-client', 'web').send({ role: 'supervisor' }).expect(201);
    await demo.get('/api/procurement/offers').expect(403);
    await demo.post('/api/procurement/offers').set('x-mm-client', 'web').send(offer()).expect(403);
  });

  it('hides real offers from a demo session that names a real machine', async () => {
    await as('procurement').post('offers', offer()).expect(201);
    const demo = request.agent(app.getHttpServer());
    await demo.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201);
    const catalog = async (component: string) => (await demo.get(`/api/procurement/catalog?spare_part_id=SP-002&component_id=${component}`).expect(200)).body.offers;
    const compare = async (component: string) => (await demo.post('/api/procurement/compare').set('x-mm-client', 'web')
      .send({ spare_part_id: 'SP-002', component_id: component, required_qty: 1 }).expect(201)).body.options;
    expect(await catalog('Asli-01:valve')).toEqual([]);
    expect(await compare('Asli-01:valve')).toEqual([]);
    expect((await catalog('Pump-03:valve')).length).toBeGreaterThan(0);
    expect((await compare('Pump-03:valve')).length).toBeGreaterThan(0);
  });

  describe('purchase orders', () => {
    /** The purchasing team drafts an order from an offer that `enteredBy` typed in, and submits it. */
    const submitted = async (enteredBy: string) => {
      const offerId: string = (await as(enteredBy).post('offers', offer()).expect(201)).body.id;
      const verification = (await request(app.getHttpServer()).post('/api/verifications').set('x-mm-client', 'web').set('x-role', 'teknisi').send({
        pump_id: 'Asli-01', component_id: 'Asli-01:valve', status: 'confirmed_part', findings: 'Kumparan putus', confirmed_spare_part_id: 'SP-002', required_qty: 1,
      }).expect(201)).body;
      const orderId: string = (await as('procurement').post('purchase-orders', {
        pump_id: 'Asli-01', component_id: 'Asli-01:valve', verification_id: verification.id, offer_id: offerId, qty: 1, recommendation_reason: 'Termurah',
      }).expect(201)).body.id;
      await as('procurement').post(`purchase-orders/${orderId}/submit`).expect(201);
      return { offerId, orderId };
    };

    it('cannot be approved by the person who typed in the price', async () => {
      const { orderId } = await submitted('supervisor');
      await as('supervisor').post(`purchase-orders/${orderId}/approve`).expect(403);
      expect(await db.client.auditEvent.count({ where: { entity_id: orderId, action: 'po_approved_denied', outcome: 'denied' } })).toBe(1);
      await as('owner').post(`purchase-orders/${orderId}/approve`).expect(201);
    });

    it('cannot be approved or sent once the offer is withdrawn, until another offer is chosen', async () => {
      const waiting = await submitted('procurement');
      await as('procurement').post(`offers/${waiting.offerId}/withdraw`).expect(201);
      await as('supervisor').post(`purchase-orders/${waiting.orderId}/approve`).expect(400);

      const approved = await submitted('procurement');
      await as('supervisor').post(`purchase-orders/${approved.orderId}/approve`).expect(201);
      await as('procurement').post(`offers/${approved.offerId}/withdraw`).expect(201);
      await as('procurement').post(`purchase-orders/${approved.orderId}/dispatch`).expect(400);

      const replacement = (await as('procurement').post('offers', offer({ unit_price_idr: 1_600_000 })).expect(201)).body.id;
      await as('procurement').post(`purchase-orders/${approved.orderId}/update`, { offer_id: replacement }).expect(201);
      await as('procurement').post(`purchase-orders/${approved.orderId}/dispatch`).expect(403);
      await as('procurement').post(`purchase-orders/${approved.orderId}/submit`).expect(201);
      await as('supervisor').post(`purchase-orders/${approved.orderId}/approve`).expect(201);
      await as('procurement').post(`purchase-orders/${approved.orderId}/dispatch`).expect(201);
    });
  });
});
