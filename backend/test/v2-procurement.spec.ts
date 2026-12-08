import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { StatusStore } from '../src/monitor/status.store';
import { compareProcurementOptions } from '../src/procurement/procurement.math';
import { RagService } from '../src/rag/rag.service';
import { configureHttpSecurity } from '../src/security/http-security';
import { SimService } from '../src/sim/sim.service';

describe('ManualMechanic v2 — Maintenance-to-Procurement Acceptance Suite', () => {
  let app: INestApplication;
  let db: DbService;
  let status: StatusStore;
  let sim: SimService;
  let rag: RagService;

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
    status = moduleRef.get(StatusStore);
    sim = moduleRef.get(SimService);
    rag = moduleRef.get(RagService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('AC-3 & AC-4: marks stale sensor data as abu-abu (never normal) and unconfirmed ML prediction as unconfirmed', async () => {
    // Insert a stale reading (> DATA_STALE_SECONDS old) for Pump-04
    const staleTs = Date.now() / 1000 - (CONFIG.DATA_STALE_SECONDS + 120);
    await db.client.sensorReading.deleteMany({ where: { pump_id: 'Pump-04' } });
    await db.client.sensorReading.create({
      data: { pump_id: 'Pump-04', ts: staleTs, features: { PS1_mean: 160 } },
    });
    status.map['Pump-04'] = {
      state: 'normal',
      label: 'normal',
      confidence: 0.99,
      components: {
        pump: { level: 0, severity: 0, confidence: 0.99, p_degraded: 0.01, probs: { '0': 0.99 } },
        valve: { level: 100, severity: 0, confidence: 0.99, p_degraded: 0.01, probs: { '100': 0.99 } },
        cooler: { level: 100, severity: 0, confidence: 0.99, p_degraded: 0.01, probs: { '100': 0.99 } },
        accumulator: { level: 130, severity: 0, confidence: 0.99, p_degraded: 0.01, probs: { '130': 0.99 } },
      },
    };

    const staleRes = await request(app.getHttpServer())
      .get('/api/components/Pump-04:pump')
      .expect(200);
    expect(staleRes.body.data_quality).toBe('stale');
    expect(staleRes.body.display_state).toBe('abu-abu');
    expect(staleRes.body.display_state).not.toBe('hijau');

    // Fresh reading with unconfirmed ML moderate degradation on Pump-03:valve
    const freshTs = Date.now() / 1000 - 5;
    await db.client.sensorReading.create({
      data: { pump_id: 'Pump-03', ts: freshTs, features: { PS1_mean: 145 } },
    });
    status.map['Pump-03'] = {
      state: 'waspada',
      label: 'valve',
      confidence: 0.78,
      components: {
        pump: { level: 0, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '0': 0.95 } },
        valve: { level: 80, severity: 0.667, confidence: 0.78, p_degraded: 0.78, probs: { '80': 0.78 } },
        cooler: { level: 100, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '100': 0.95 } },
        accumulator: { level: 130, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '130': 0.95 } },
      },
    };

    const unconfirmedRes = await request(app.getHttpServer())
      .get('/api/components/Pump-03:valve')
      .expect(200);
    expect(unconfirmedRes.body.data_quality).toBe('fresh');
    expect(unconfirmedRes.body.display_state).toBe('kuning');
    expect(unconfirmedRes.body.technician_confirmation).toBe('unconfirmed');
    expect(unconfirmedRes.body.status_source).toBe('model');
    expect(unconfirmedRes.body.confidence_disclaimer).toContain('bukan persentase kerusakan');
  });

  it('AC-5: rejects incompatible or unverified parts and blocks PO creation when part is unverified', async () => {
    // Incompatible part (SP-001 seal kit for valve component)
    await request(app.getHttpServer())
      .post('/api/verifications')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        status: 'confirmed_part',
        findings: 'Mencoba memilih seal kit pompa untuk katup proporsional',
        confirmed_spare_part_id: 'SP-001',
        required_qty: 1,
      })
      .expect(400);

    // Unverified compatibility mapping (SP-006 on pump)
    await request(app.getHttpServer())
      .post('/api/verifications')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:pump',
        status: 'confirmed_part',
        findings: 'Mencoba memilih part unverified SP-006',
        confirmed_spare_part_id: 'SP-006',
        required_qty: 1,
      })
      .expect(400);

    // needs_investigation verification blocks PO drafting
    const invVer = await request(app.getHttpServer())
      .post('/api/verifications')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        status: 'needs_investigation',
        findings: 'Respon katup lambat, perlu cek tekanan pilot terlebih dahulu',
        uncertainty_reason: 'Belum pasti apakah kumparan atau spool yang macet',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/procurement/purchase-orders')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        verification_id: invVer.body.id,
        offer_id: 'OFF-SP002-01',
        qty: 1,
        recommendation_reason: 'Seharusnya diblokir karena belum dikonfirmasi',
      })
      .expect(400);
  });

  it('AC-6: resolves stock-sufficient component via warehouse reservation without creating a PO', async () => {
    const check = await request(app.getHttpServer())
      .get('/api/procurement/inventory-check?part=SP-001&qty=1')
      .expect(200);
    expect(check.body.sufficient).toBe(true);
    expect(check.body.available_stock).toBeGreaterThanOrEqual(1);

    const poCountBefore = await db.client.purchaseOrder.count();
    const res = await request(app.getHttpServer())
      .post('/api/procurement/reservations')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ part_id: 'SP-001', qty: 1 })
      .expect(201);

    expect(res.body.procurement_required).toBe(false);
    expect(res.body.status).toBe('active');
    expect(await db.client.purchaseOrder.count()).toBe(poCountBefore);

    const checkAfter = await request(app.getHttpServer())
      .get('/api/procurement/inventory-check?part=SP-001&qty=1')
      .expect(200);
    expect(checkAfter.body.reserved_stock).toBeGreaterThanOrEqual(1);
    expect(checkAfter.body.available_stock).toBe(check.body.available_stock - 1);
  });

  it('AC-7: computes deterministic procurement totals with and without downtime assumptions (exact integer IDR)', () => {
    const offers = [
      {
        id: 'O-FAST', supplier_id: 'SUP-01', supplier_name: 'Fast', supplier_city: 'Bekasi',
        spare_part_id: 'SP-002', part_number: 'COIL-PR24-55', part_name: 'Kumparan',
        unit_price_idr: 3450000n, shipping_cost_idr: 150000n, tax_rate_bps: 0, currency: 'IDR',
        available_qty: 4, lead_time_days: 1, warranty_months: 12, is_demo: true,
        updated_at: new Date(), valid_until: new Date(Date.now() + 86400_000),
      },
      {
        id: 'O-CHEAP', supplier_id: 'SUP-03', supplier_name: 'Cheap', supplier_city: 'Surabaya',
        spare_part_id: 'SP-002', part_number: 'COIL-PR24-55', part_name: 'Kumparan',
        unit_price_idr: 2850000n, shipping_cost_idr: 220000n, tax_rate_bps: 0, currency: 'IDR',
        available_qty: 10, lead_time_days: 6, warranty_months: 6, is_demo: true,
        updated_at: new Date(), valid_until: new Date(Date.now() + 86400_000),
      },
    ];

    // Without downtime input: cheapest direct total wins (2_850_000 + 220_000 = 3_070_000)
    const noDt = compareProcurementOptions(offers, 1, null);
    expect(noDt.downtime_included).toBe(false);
    expect(noDt.recommended_offer_id).toBe('O-CHEAP');
    expect(noDt.options[0].direct_total_idr).toBe(3070000);
    expect(noDt.options[0].estimated_downtime_loss_idr).toBeNull();

    // With downtime input (Rp 200_000/hour, 8h/day, 2h install):
    // O-FAST: 3_600_000 + (1*8 + 2)*200_000 = 5_600_000
    // O-CHEAP: 3_070_000 + (6*8 + 2)*200_000 = 13_070_000
    const withDt = compareProcurementOptions(offers, 1, {
      downtime_cost_per_hour_idr: 200000,
      operating_hours_per_day: 8,
      technician_wait_hours: 0,
      installation_hours: 2,
      assumption_label: 'Skenario uji lini press',
    });
    expect(withDt.downtime_included).toBe(true);
    expect(withDt.recommended_offer_id).toBe('O-FAST');
    expect(withDt.options[0].estimated_total_idr).toBe(5600000);
    expect(withDt.options[1].estimated_total_idr).toBe(13070000);
  });

  it('AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14: full PO lifecycle, RBAC, approval invalidation, idempotency, Goods Receipt, PDF, and Telegram resilience', async () => {
    // 1. Technician verifies compatible part SP-002 on Pump-03:valve
    const ver = await request(app.getHttpServer())
      .post('/api/verifications')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        status: 'confirmed_part',
        severity_override: 'kritis',
        findings: 'Kumparan katup proporsional putus (resistansi tak terhingga), wajib ganti SP-002',
        confirmed_spare_part_id: 'SP-002',
        required_qty: 2,
      })
      .expect(201);

    // Expired offer MUST be blocked
    await request(app.getHttpServer())
      .post('/api/procurement/purchase-orders')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        verification_id: ver.body.id,
        offer_id: 'OFF-SP002-EXP',
        qty: 2,
        recommendation_reason: 'Mencoba penawaran kedaluwarsa',
      })
      .expect(400);

    // 2. Draft PO with idempotency key (AC-10)
    const draftKey = `draft-ac10-${Date.now()}`;
    const draft1 = await request(app.getHttpServer())
      .post('/api/procurement/purchase-orders')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        verification_id: ver.body.id,
        offer_id: 'OFF-SP002-01',
        qty: 2,
        recommendation_reason: 'Lead time tercepat 1 hari untuk menekan downtime',
        idempotency_key: draftKey,
      })
      .expect(201);

    const draft2 = await request(app.getHttpServer())
      .post('/api/procurement/purchase-orders')
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({
        pump_id: 'Pump-03',
        component_id: 'Pump-03:valve',
        verification_id: ver.body.id,
        offer_id: 'OFF-SP002-01',
        qty: 2,
        recommendation_reason: 'Lead time tercepat 1 hari untuk menekan downtime',
        idempotency_key: draftKey,
      })
      .expect(201);
    expect(draft2.body.id).toBe(draft1.body.id);
    expect(draft2.body.duplicate).toBe(true);

    const poId = draft1.body.id;

    // 3. Submit DRAFT -> PENDING_APPROVAL
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/submit`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({})
      .expect(201);

    // 4. AC-8: Unauthorized role (teknisi) CANNOT approve, and forged approved=true is rejected
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/approve`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ note: 'coba approve sendiri' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/approve`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({ approved: true, note: 'forged field' })
      .expect(400); // forbidNonWhitelisted rejects arbitrary `approved` field

    // Valid supervisor approval
    const approved1 = await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/approve`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({ note: 'Disetujui supervisor untuk pengadaan cepat' })
      .expect(201);
    expect(approved1.body.status).toBe('APPROVED');
    expect(approved1.body.approved_version).toBe(1);

    // 5. AC-9: Editing an APPROVED PO draft MUST invalidate prior approval
    const edited = await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/update`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ qty: 1 })
      .expect(201);
    expect(edited.body.status).toBe('DRAFT');
    expect(edited.body.version).toBe(2);
    expect(edited.body.approved_by).toBeNull();
    expect(edited.body.approval_invalidated).toBe(true);

    // Dispatch MUST fail because approval was invalidated
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/dispatch`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({})
      .expect(403);

    // Re-submit & re-approve v2
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/submit`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/approve`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({ note: 'Setujui ulang v2' })
      .expect(201);

    // 6. AC-11 & AC-14: Dispatch with simulated Telegram failure MUST keep PO DISPATCHED and NOT add stock
    const stockBeforeDispatch = (await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock;
    const prevToken = CONFIG.TELEGRAM_BOT_TOKEN;
    const prevChat = CONFIG.TELEGRAM_CHAT_ID;
    CONFIG.TELEGRAM_BOT_TOKEN = 'test-mock-token';
    CONFIG.TELEGRAM_CHAT_ID = 'test-mock-chat';
    const fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Telegram timeout'));

    try {
      const dispatch1 = await request(app.getHttpServer())
        .post(`/api/procurement/purchase-orders/${poId}/dispatch`)
        .set('x-mm-client', 'web')
        .set('x-role', 'supervisor')
        .send({ idempotency_key: `disp-${poId}` })
        .expect(201);
      expect(dispatch1.body.status).toBe('DISPATCHED');
      expect(dispatch1.body.dispatch_status).toBe('failed');
      expect(dispatch1.body.approved_by).toBeTruthy();

      // AC-11: Stock MUST NOT increase on dispatch!
      const stockAfterDispatch = (await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock;
      expect(stockAfterDispatch).toBe(stockBeforeDispatch);

      // AC-10: Double-click dispatch returns duplicate without creating another delivery
      const dispatch2 = await request(app.getHttpServer())
        .post(`/api/procurement/purchase-orders/${poId}/dispatch`)
        .set('x-mm-client', 'web')
        .set('x-role', 'supervisor')
        .send({ idempotency_key: `disp-${poId}` })
        .expect(201);
      expect(dispatch2.body.duplicate).toBe(true);
      expect(await db.client.notificationDelivery.count({ where: { entity_id: poId } })).toBe(1);

      // AC-14: Retry Telegram notification succeeds without duplicating PO
      fetchSpy.mockResolvedValueOnce({ ok: true, status: 200 } as Response);
      const retryRes = await request(app.getHttpServer())
        .post(`/api/procurement/purchase-orders/${poId}/retry-notification`)
        .set('x-mm-client', 'web')
        .set('x-role', 'supervisor')
        .send({})
        .expect(201);
      expect(retryRes.body.notification.status).toBe('sent');
      expect(retryRes.body.po.status).toBe('DISPATCHED');
      expect(retryRes.body.po.dispatch_status).toBe('sent');
    } finally {
      fetchSpy.mockRestore();
      CONFIG.TELEGRAM_BOT_TOKEN = prevToken;
      CONFIG.TELEGRAM_CHAT_ID = prevChat;
    }

    // 7. AC-13: PDF PO matches persisted snapshot & includes DEMO marker
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/procurement/purchase-orders/${poId}/pdf`)
      .buffer(true)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    const pdfText = Buffer.from(pdfRes.body).toString('utf8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain(edited.body.po_number);
    expect(pdfText).toContain('DEMO');
    expect(pdfText).toContain('DISPATCHED');

    // 8. AC-12: Goods Receipt increments stock once; replay is idempotent; over-receipt is rejected (409)
    const poDetail = await request(app.getHttpServer())
      .get(`/api/procurement/purchase-orders/${poId}`)
      .expect(200);
    const poLineId = poDetail.body.lines[0].id;
    const grKey = `gr-key-${poId}-1`;

    const gr1 = await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/receipts`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ po_line_id: poLineId, qty_received: 1, idempotency_key: grKey, notes: 'Barang diterima baik' })
      .expect(201);
    expect(gr1.body.duplicate).toBe(false);
    expect((await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock).toBe(Number(stockBeforeDispatch) + 1);

    // Replay same idempotency key -> duplicate, stock unchanged
    const grReplay = await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/receipts`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ po_line_id: poLineId, qty_received: 1, idempotency_key: grKey })
      .expect(201);
    expect(grReplay.body.duplicate).toBe(true);
    expect((await db.client.inventory.findUnique({ where: { part_id: 'SP-002' } }))!.stock).toBe(Number(stockBeforeDispatch) + 1);

    // Over-receipt with new key -> 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/procurement/purchase-orders/${poId}/receipts`)
      .set('x-mm-client', 'web')
      .set('x-role', 'teknisi')
      .send({ po_line_id: poLineId, qty_received: 1, idempotency_key: `${grKey}-over` })
      .expect(409);
  });

  it('AC-16: unverified resolution notes stay out of RAG until explicitly verified', async () => {
    const token = `kavitasiunik${Date.now()}`;
    const woId = `WO-RAG-${Date.now()}`;
    await db.client.workOrder.create({
      data: {
        id: woId,
        pump_id: 'Pump-03',
        title: 'Uji catatan RAG',
        description: 'Pemeriksaan pasca perbaikan',
        priority: 'sedang',
        status: 'terbuka',
        part: '',
        created_at: Date.now() / 1000,
      },
    });

    // Complete WO with verified_for_rag = false
    const comp = await request(app.getHttpServer())
      .post(`/api/work-orders/${woId}/complete`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({
        root_cause: `Penyebab khusus ${token}`,
        action: `Tindakan khusus ${token}`,
        post_check_result: 'Tekanan stabil',
        verified_for_rag: false,
      })
      .expect(201);

    const historyId = comp.body.case_history_id;
    expect(historyId).toBeTruthy();

    // WO PDF should also be downloadable (AC-13)
    const woPdf = await request(app.getHttpServer())
      .get(`/api/work-orders/${woId}/pdf`)
      .buffer(true)
      .expect(200);
    expect(Buffer.from(woPdf.body).toString('utf8').startsWith('%PDF-1.4')).toBe(true);

    // Search RAG BEFORE verification -> MUST NOT appear
    await rag.build();
    const beforeHits = await rag.search(token, 5, 'history');
    expect(beforeHits.some((h) => h.locator === historyId)).toBe(false);

    // Verify note for RAG -> MUST appear
    await request(app.getHttpServer())
      .post(`/api/case-history/${historyId}/verify`)
      .set('x-mm-client', 'web')
      .set('x-role', 'supervisor')
      .send({})
      .expect(201);

    const afterHits = await rag.search(token, 5, 'history');
    expect(afterHits.some((h) => h.locator === historyId)).toBe(true);
  });
});
