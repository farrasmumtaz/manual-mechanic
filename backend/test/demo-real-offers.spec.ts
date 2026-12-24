import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { configureHttpSecurity } from '../src/security/http-security';

describe('Penawaran supplier asli di sesi demo', () => {
  let app: INestApplication;
  let db: DbService;
  const REAL = { spare_part_id: 'SP-002', component_id: 'Asli-02:valve' };
  const PRACTICE = { spare_part_id: 'SP-002', component_id: 'Pump-03:valve' };
  const catalog = (target: typeof REAL) => `/api/procurement/catalog?spare_part_id=${target.spare_part_id}&component_id=${target.component_id}`;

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
    await db.client.pump.create({ data: { id: 'Asli-02', name: 'Mesin asli', is_demo: false } });
    await db.client.assetComponent.create({
      data: {
        id: REAL.component_id, pump_id: 'Asli-02', component_key: 'valve', position_code: 'valve', component_role: 'valve', name: 'Katup',
        installed_part_number: part, identity_status: 'verified',
      },
    });
    await db.client.componentPartCompatibility.create({
      data: {
        id: 'compat-asli-02', component_id: REAL.component_id, spare_part_id: 'SP-002', installed_part_number: part, part_number: part, compatibility_spec: {},
        verification_status: 'verified', source: 'Katalog', approved: true, reviewed_by: 'budi', reviewed_at: new Date(),
      },
    });
    await db.client.supplier.create({ data: { id: 'SUP-ASLI-02', code: 'ASLI-02', name: 'Supplier Asli', city: 'Bekasi', contact_label: '-', is_demo: false } });
    await db.client.supplierOffer.create({
      data: {
        id: 'OFF-ASLI-02', supplier_id: 'SUP-ASLI-02', spare_part_id: 'SP-002', part_number: part, spec_match: {}, unit_price_idr: 1_500_000n,
        shipping_cost_idr: 0n, available_qty: 4, lead_time_days: 3, is_demo: false, updated_at: new Date(), valid_until: new Date(Date.now() + 86400_000),
      },
    });
  });
  afterAll(async () => { await app?.close(); });

  it('hides real offers from a demo session and still shows them to the team', async () => {
    const team = request(app.getHttpServer());
    expect((await team.get(catalog(REAL)).set('x-role', 'supervisor').expect(200)).body.offers).toHaveLength(1);

    const demo = request.agent(app.getHttpServer());
    await demo.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201);
    const compare = (target: typeof REAL) => demo.post('/api/procurement/compare').set('x-mm-client', 'web').send({ ...target, required_qty: 1 }).expect(201);
    expect((await demo.get(catalog(REAL)).expect(200)).body.offers).toEqual([]);
    expect((await compare(REAL)).body.options).toEqual([]);

    expect((await demo.get(catalog(PRACTICE)).expect(200)).body.offers.length).toBeGreaterThan(0);
    expect((await compare(PRACTICE)).body.options.length).toBeGreaterThan(0);
  });
});
