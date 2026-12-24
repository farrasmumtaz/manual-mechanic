import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { runInDemo } from '../src/demo-scope';
import { configureHttpSecurity } from '../src/security/http-security';
import { ToolsService } from '../src/tools/tools.service';

const COIL = 'SP-002', SEAL = 'SP-001', VALVE = 'Pump-03:valve';

describe('Stok dan permintaan pembelian di sesi demo', () => {
  let app: INestApplication, db: DbService, tools: ToolsService;
  const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT };
  const shelf: Record<string, number | null> = {};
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
    tools = app.get(ToolsService);
    // Sama seperti di produksi: gudang asli berisi 6 kumparan, dan seal sedang habis.
    for (const [part_id, stock] of [[COIL, 6], [SEAL, 0]] as const) {
      shelf[part_id] = (await db.client.inventory.findUniqueOrThrow({ where: { part_id } })).stock;
      await db.client.inventory.update({ where: { part_id }, data: { stock } });
    }
  });
  // Batas pembukaan sesi demo dihitung per alamat IP lintas berkas tes, jadi berkas ini tidak boleh menghabiskannya.
  const clearLimits = () => db.client.requestLimit.deleteMany({});
  beforeEach(clearLimits);
  afterAll(async () => {
    await clearLimits();
    for (const [part_id, stock] of Object.entries(shelf)) await db.client.inventory.update({ where: { part_id }, data: { stock } });
    Object.assign(CONFIG, saved);
    await app?.close();
  });

  const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
  const start = async (scenario: string) => {
    const client = request.agent(app.getHttpServer());
    const { body } = await post(client, '/demo/sessions', { scenario }).expect(201);
    return { client, id: body.id as string, caseId: body.seeded.case_id as string, scenario };
  };
  const check = async (client: Client, part: string) => (await client.get(`/api/procurement/inventory-check?part=${part}`).expect(200)).body;
  const listed = async (client: Client, part: string) => (await client.get('/api/inventory').expect(200)).body.find((p: { part_id: string }) => p.part_id === part).stock;
  const order = async ({ client, caseId }: { client: Client; caseId: string }, qty = 1) => {
    const verification = (await post(client, '/verifications', {
      case_id: caseId, pump_id: 'Pump-03', component_id: VALVE, status: 'confirmed_part', findings: 'Kumparan putus', confirmed_spare_part_id: COIL, required_qty: qty,
    }).expect(201)).body;
    return (await post(client, '/procurement/purchase-orders', {
      case_id: caseId, pump_id: 'Pump-03', component_id: VALVE, verification_id: verification.id, offer_id: 'OFF-SP002-01', qty, recommendation_reason: 'Stok habis',
    }).expect(201)).body;
  };

  it.each(['normal_procurement', 'ambiguous_part', 'offer_expired', 'telegram_failure'])('%s: kumparan habis di semua halaman walau gudang asli berisi 6', async (scenario) => {
    const { client, id } = await start(scenario);
    expect(await check(client, COIL)).toMatchObject({ physical_stock: 0, available_stock: 0, sufficient: false });
    expect(await listed(client, COIL)).toBe(0);
    const component = (await client.get(`/api/components/${VALVE}`).expect(200)).body;
    expect(JSON.stringify(component)).toContain('"physical_stock":0');
    expect(await runInDemo({ id, scenario }, () => tools.check_inventory({ part_name: COIL }))).toMatchObject({ stock: 0, sufficient: false });
    expect((await post(client, '/chat', { message: 'stok kumparan', use_llm: false }).expect(201)).body.reply).toContain('Kumparan katup proporsional = 0');
  });

  it('penawaran contoh tetap berlaku lama setelah data awal dibuat, kecuali yang memang disiapkan kedaluwarsa', async () => {
    const offers = await db.client.supplierOffer.findMany({ where: { spare_part_id: COIL } });
    await db.client.supplierOffer.updateMany({ where: { spare_part_id: COIL }, data: { valid_until: new Date(Date.now() - 60 * 86400_000) } });
    try {
      const session = await start('normal_procurement');
      const catalog = async (query = '') => (await session.client.get(`/api/procurement/catalog?spare_part_id=${COIL}${query}`).expect(200)).body.offers as { id: string; expired: boolean }[];
      expect((await catalog()).map((offer) => offer.id).sort()).toEqual(['OFF-SP002-01', 'OFF-SP002-02', 'OFF-SP002-03']);
      expect((await catalog('&include_expired=true')).filter((offer) => offer.expired).map((offer) => offer.id)).toEqual(['OFF-SP002-EXP']);
      const po = await order(session);
      expect((await post(session.client, `/procurement/purchase-orders/${po.id}/submit`).expect(201)).body.status).toBe('PENDING_APPROVAL');
    } finally {
      for (const { id, valid_until } of offers) await db.client.supplierOffer.update({ where: { id }, data: { valid_until } });
    }
  });

  it('stock_sufficient: seal tersedia walau gudang asli sedang kosong', async () => {
    const { client } = await start('stock_sufficient');
    expect(await check(client, SEAL)).toMatchObject({ available_stock: 2, sufficient: true });
    expect(await listed(client, SEAL)).toBe(2);
  });

  it('di luar demo tetap memakai stok gudang asli', async () => {
    await start('normal_procurement');
    const visitor = request.agent(app.getHttpServer());
    expect(await listed(visitor, COIL)).toBe(6);
    expect(await check(visitor, COIL)).toMatchObject({ physical_stock: 6 });
    expect(await tools.check_inventory({ part_name: COIL })).toMatchObject({ stock: 6 });
  });

  it('barang yang diterima di demo menambah stok demo saja', async () => {
    const session = await start('normal_procurement');
    const po = await order(session);
    await post(session.client, `/procurement/purchase-orders/${po.id}/submit`).expect(201);
    await post(session.client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
    await post(session.client, `/procurement/purchase-orders/${po.id}/approve`, { note: 'ok' }).expect(201);
    await post(session.client, `/procurement/purchase-orders/${po.id}/dispatch`).expect(201);
    const receipt = (await post(session.client, `/procurement/purchase-orders/${po.id}/receipts`, { po_line_id: po.lines[0].id, qty_received: 1, idempotency_key: `gr-${po.id}` }).expect(201)).body;
    expect(receipt.new_stock_balance).toBe(1);
    expect(await check(session.client, COIL)).toMatchObject({ physical_stock: 1, sufficient: true });
    expect(await listed(session.client, COIL)).toBe(1);
    expect(await runInDemo(session, () => tools.check_inventory({ part_name: COIL }))).toMatchObject({ stock: 1 });
    expect((await db.client.inventory.findUniqueOrThrow({ where: { part_id: COIL } })).stock).toBe(6);
  });

  describe('status permintaan pembelian', () => {
    const WAITING = 'menunggu persetujuan', ORDERED = 'pembelian sudah dibuat';
    const wanted = async (qty: number) => {
      const session = await start('normal_procurement');
      const wo = await db.nextId('WO', 'work_orders'), pr = await db.nextId('PR', 'purchase_requests');
      await db.client.workOrder.create({ data: { id: wo, pump_id: 'Pump-03', component_id: VALVE, case_id: session.caseId, demo_session_id: session.id, title: `Ganti kumparan ${wo}`, part: COIL, status: 'terbuka', created_at: 1 } });
      await db.client.purchaseRequest.create({ data: { id: pr, part_name: COIL, qty, work_order_id: wo, status: WAITING, created_at: 1 } });
      const status = async () => (await session.client.get('/api/purchase-requests').expect(200)).body.find((p: { id: string }) => p.id === pr).status;
      return { ...session, status };
    };

    it('berubah setelah pesanannya dibuat, dan kembali terbuka bila pesanannya dibatalkan', async () => {
      const session = await wanted(1);
      expect(await session.status()).toBe(WAITING);
      const po = await order(session);
      expect(await session.status()).toBe(ORDERED);
      await post(session.client, `/procurement/purchase-orders/${po.id}/cancel`, { note: 'salah pilih' }).expect(201);
      expect(await session.status()).toBe(WAITING);
    });

    it('tetap terbuka bila pesanan masih kurang dari jumlah yang diminta', async () => {
      const session = await wanted(2);
      await order(session, 1);
      expect(await session.status()).toBe(WAITING);
    });

    it('tidak ikut berubah oleh pesanan untuk kasus lain', async () => {
      const session = await wanted(1);
      await order(await start('normal_procurement'));
      expect(await session.status()).toBe(WAITING);
    });
  });
});
