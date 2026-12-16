import { TOOL_SPECS, ToolsService } from '../src/tools/tools.service';

function makeTools(overrides: {
  component?: any;
  kase?: any;
  verification?: any;
  compatibility?: any;
  stock?: any;
  offers?: any[];
  order?: any;
}) {
  const db: any = {
    inTransaction: false,
    transaction: async (fn: any) => fn(),
    one: async (sql: string) => {
      if (sql.includes('FROM work_orders')) return overrides.order ?? null;
      return { id: 'Pump-01' };
    },
    q: async () => [],
    client: {
      maintenanceCase: { findUnique: async () => overrides.kase ?? null },
      assetComponent: {
        findFirst: async () => overrides.component ?? null,
        findUnique: async () => overrides.component ?? null,
      },
      technicalVerification: { findFirst: async () => overrides.verification ?? null },
      componentPartCompatibility: { findFirst: async () => overrides.compatibility ?? null },
    },
  };

  const procurement: any = {
    checkInventory: async () =>
      overrides.stock ?? { found: true, part_id: 'SP-PGH-SEAL', name: 'Seal PGH', stock: 0, available_stock: 0, sufficient: false },
    searchSupplierCatalog: async () => ({ offers: overrides.offers ?? [] }),
    draftPurchaseOrder: async () => ({ id: 'PO-NEW', status: 'DRAFT' }),
  };

  const ml: any = { predict: async () => ({}), toAnalysis: () => ({}) };
  const sim: any = {
    recent: async () => [{ id: 1, ts: 100, features: { PS1_mean: 150 } }],
    profiles: { features: ['PS1_mean'], healthy: [[150]], banks: {}, components: {} },
  };

  return new ToolsService(db, ml, sim, {} as any, procurement);
}

describe('Phase H1.2: Procurement Readiness Evaluator & Conflict/Approval Hardening', () => {
  it('1. check_procurement_readiness terdaftar di TOOL_SPECS dan mengembalikan ready_for_draft_po saat gate lolos & stok kurang tapi ada penawaran', async () => {
    expect(TOOL_SPECS.some(([name]) => name === 'check_procurement_readiness')).toBe(true);

    const tools = makeTools({
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', identity_status: 'verified', pump: { is_demo: false } },
      kase: { id: 'C-01', pump_id: 'Pump-01', component_id: 'Pump-01:pump', state: { evidence_summary: { has_significant_conflict: false, assessed_at: 100 } } },
      verification: { status: 'confirmed_part', confirmed_spare_part_id: 'SP-PGH-SEAL', confirmed_part_number: 'R901-SEAL' },
      compatibility: { part_number: 'R901-SEAL', verification_status: 'verified', sparePart: { part_number: 'R901-SEAL' } },
      stock: { found: true, part_id: 'SP-PGH-SEAL', stock: 0, available_stock: 0, sufficient: false },
      offers: [{ id: 'OFF-1', supplier_name: 'Demo Supplier A' }],
    });

    const res = await tools.call('check_procurement_readiness', {
      pump_id: 'Pump-01',
      component_id: 'Pump-01:pump',
      case_id: 'C-01',
      required_qty: 1,
    });
    expect(res.status).toBe('ready_for_draft_po');
    expect(res.blockers).toEqual([]);
    expect(res.checks.every((c: any) => c.ok === true || c.key === 'inventory_stock')).toBe(true);
  });

  it('2. check_procurement_readiness mengembalikan stock_sufficient bila stok internal mencukupi', async () => {
    const tools = makeTools({
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', identity_status: 'verified', pump: { is_demo: false } },
      kase: { id: 'C-01', pump_id: 'Pump-01', component_id: 'Pump-01:pump', state: { evidence_summary: { has_significant_conflict: false, assessed_at: 100 } } },
      verification: { status: 'confirmed_part', confirmed_spare_part_id: 'SP-PGH-SEAL', confirmed_part_number: 'R901-SEAL' },
      compatibility: { part_number: 'R901-SEAL', verification_status: 'verified', sparePart: { part_number: 'R901-SEAL' } },
      stock: { found: true, part_id: 'SP-PGH-SEAL', stock: 4, available_stock: 4, sufficient: true },
    });

    const res = await tools.check_procurement_readiness({
      pump_id: 'Pump-01',
      component_id: 'Pump-01:pump',
      case_id: 'C-01',
      required_qty: 2,
    });
    expect(res.status).toBe('stock_sufficient');
    expect(res.blockers).toEqual([]);
  });

  it('3. check_procurement_readiness mengembalikan blocked dengan blockers jelas saat identitas unverified, verifikasi hilang, atau ada konflik', async () => {
    const tools = makeTools({
      component: { id: 'Pump-02:cooler', name: 'Pendingin', identity_status: 'unverified', pump: { is_demo: false } },
      kase: { id: 'C-02', pump_id: 'Pump-02', component_id: 'Pump-02:cooler', state: { evidence_summary: { has_significant_conflict: true, assessed_at: 200 } } },
      verification: null,
      compatibility: null,
    });

    const res = await tools.check_procurement_readiness({
      pump_id: 'Pump-02',
      component_id: 'Pump-02:cooler',
      case_id: 'C-02',
    });
    expect(res.status).toBe('blocked');
    expect(res.blockers).toContain('Identitas komponen belum terverifikasi.');
    expect(res.blockers).toContain('Konflik bukti signifikan belum diselesaikan.');
    expect(res.blockers).toContain('Verifikasi teknis teknisi belum tersedia.');
    expect(res.blockers).toContain('Kompatibilitas part belum terverifikasi.');
  });

  it('4. Approval lama ditolak create_work_order setelah perubahan bukti material (stale approval)', async () => {
    const tools = makeTools({
      kase: {
        id: 'C-STALE',
        pump_id: 'Pump-01',
        component_id: null,
        status: 'menunggu_persetujuan',
        risk: 'tinggi',
        state: {
          pump_id: 'Pump-01',
          risk: 'tinggi',
          approved_by: 'supervisor',
          approved_evidence_assessed_at: 100,
          plan: { fault: 'pump', confidence: 0.9, risk: 'tinggi', citation: 'M1', advice: 'cek' },
          evidence_summary: { has_significant_conflict: true, assessed_at: 250 },
        },
      },
    });
    jest.spyOn(tools, 'analyze').mockResolvedValue({
      label: 'pump',
      confidence: 0.9,
      is_anomaly: true,
      probs: { pump: 0.9, normal: 0.1 },
      flags: [],
      components: { pump: { level: 'kritis', severity: 2, confidence: 0.9, p_degraded: 0.9 } },
    } as any);
    jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });

    const res = await tools.create_work_order({
      pump_id: 'Pump-01',
      case_id: 'C-STALE',
      title: 'Perbaikan pompa',
      description: 'Coba pakai approval lama',
      priority: 'tinggi',
      risk: 'tinggi',
      approved: true,
    });
    expect(res.error).toBeDefined();
    expect((res as any).requires_approval).toBe(true);
  });

  it('5. Guardrail konflik signifikan tidak dapat dilewati melalui create_purchase_request atau draft_purchase_order', async () => {
    const tools = makeTools({
      order: { component_id: 'Pump-01:pump', case_id: 'C-CONF', part: 'SP-PGH-SEAL' },
      kase: {
        id: 'C-CONF',
        pump_id: 'Pump-01',
        state: { evidence_summary: { has_significant_conflict: true, assessed_at: 300 } },
      },
    });

    const pr = await tools.create_purchase_request({
      part_name: 'SP-PGH-SEAL',
      qty: 1,
      reason: 'Bypass test',
      work_order_id: 'WO-1',
    });
    expect(pr.error).toContain('konflik bukti signifikan');
    expect((pr as any).requires_approval).toBe(true);

    const po = await tools.draft_purchase_order({
      pump_id: 'Pump-01',
      component_id: 'Pump-01:pump',
      verification_id: 'VER-1',
      offer_id: 'OFF-1',
      qty: 1,
      recommendation_reason: 'Bypass test',
      case_id: 'C-CONF',
    });
    expect((po as any).error).toContain('konflik bukti signifikan');
    expect((po as any).requires_approval).toBe(true);
  });
});
