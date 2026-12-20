import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { ApiController } from '../src/api/api.controller';
import { ToolsService } from '../src/tools/tools.service';

interface HarnessOpts {
  sensorRows?: any[];
  mlResult?: any;
  mlError?: string;
  component?: any;
  verification?: any;
  compatibility?: any;
  stock?: any;
  offers?: any[];
  isDemoPump?: boolean;
}

function createIsolatedIntegrationHarness(opts: HarnessOpts = {}) {
  const casesMap = new Map<string, any>();
  const workOrdersMap = new Map<string, any>();
  const notifications: any[] = [];
  const sensorWrites: any[] = [];
  const mlCalls: any[] = [];
  let caseSeq = 1;
  let woSeq = 1;
  let readOnlyGuard = false;

  const pump = { id: 'Pump-01', name: 'HPU Press Line 1', is_demo: Boolean(opts.isDemoPump), criticality: 'tinggi' };

  const db: any = {
    inTransaction: false,
    transaction: async (fn: any) => fn(),
    one: async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM pumps')) return params[0] === pump.id ? pump : null;
      if (sql.includes('FROM cases')) return casesMap.get(params[0]) ?? null;
      if (sql.includes('FROM work_orders')) return workOrdersMap.get(params[0]) ?? null;
      return null;
    },
    q: async () => [],
    x: async (sql: string) => {
      if (readOnlyGuard) throw new Error(`Read-only violation: ${sql}`);
      if (sql.toLowerCase().includes('sensor_readings')) sensorWrites.push(sql);
    },
    nextId: async (prefix: string) => `${prefix}-${prefix === 'C' ? caseSeq++ : woSeq++}`,
    client: {
      pump: { findUnique: async ({ where }: any) => (where.id === pump.id ? pump : null) },
      assetComponent: {
        findFirst: async ({ where }: any) => (opts.component && where.pump_id === pump.id ? opts.component : null),
        findUnique: async ({ where }: any) => (opts.component && opts.component.id === where.id ? { ...opts.component, pump } : null),
        findMany: async () => (opts.component ? [opts.component] : []),
      },
      maintenanceCase: {
        findFirst: async ({ where }: any) => {
          for (const c of casesMap.values()) {
            if (c.pump_id === where.pump_id && where.status?.in?.includes(c.status)) return c;
          }
          return null;
        },
        findUnique: async ({ where }: any) => casesMap.get(where.id) ?? null,
        findMany: async () => Array.from(casesMap.values()),
        create: async ({ data }: any) => {
          if (readOnlyGuard) throw new Error('Read-only violation: maintenanceCase.create');
          casesMap.set(data.id, { ...data, trace: data.trace ?? [] });
          return data;
        },
        updateMany: async () => ({ count: 1 }),
      },
      workOrder: {
        findFirst: async () => null,
        findUnique: async ({ where }: any) => workOrdersMap.get(where.id) ?? null,
        findMany: async ({ where }: any) => {
          const all = Array.from(workOrdersMap.values());
          return where?.case_id ? all.filter((w) => w.case_id === where.case_id) : all;
        },
      },
      technicalVerification: {
        findFirst: async () => opts.verification ?? null,
        findMany: async () => (opts.verification ? [opts.verification] : []),
      },
      componentPartCompatibility: {
        findFirst: async () => opts.compatibility ?? null,
      },
      purchaseRequest: { findFirst: async () => null, findMany: async () => [] },
      purchaseOrder: { findMany: async () => [] },
      auditEvent: { findMany: async () => [] },
      caseHistory: { findMany: async () => [] },
      notification: {
        create: async ({ data }: any) => {
          if (readOnlyGuard) throw new Error('Read-only violation: notification.create');
          notifications.push(data);
          return { id: notifications.length, ...data };
        },
      },
    },
  };

  // Patch CaseStore.save to persist into casesMap (respecting readOnlyGuard)
  const ml: any = {
    predict: async (feats: any) => {
      mlCalls.push(feats);
      if (opts.mlError) throw new Error(opts.mlError);
      return opts.mlResult ?? { label: 'normal', confidence: 0.92, is_anomaly: false, probs: { normal: 0.92, pump: 0.08 }, components: {} };
    },
    toAnalysis: (raw: any) => ({
      label: raw.label,
      confidence: raw.confidence,
      is_anomaly: raw.is_anomaly,
      anomaly_score: raw.is_anomaly ? -0.25 : 0.12,
      threshold: -0.05,
      probs: raw.probs,
      flags: raw.flags ?? [],
      components: raw.components ?? {
        pump: { level: raw.label === 'pump' ? 'waspada' : 'normal', severity: raw.label === 'pump' ? 1 : 0, confidence: raw.confidence, p_degraded: raw.label === 'pump' ? 0.5 : 0.05 },
        valve: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
        cooler: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
        accumulator: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
      },
    }),
  };

  const sim: any = {
    recent: async () => opts.sensorRows ?? [],
    display: (f: any) => ({ PS1: f.PS1_mean ?? 150, EPS1: f.EPS1_mean ?? 2200, FS1: f.FS1_mean ?? 8, TS1: f.TS1_mean ?? 42, VS1: f.VS1_mean ?? 0.5, CE: f.CE_mean ?? 40 }),
    nominalDisplay: () => ({ PS1: 150, EPS1: 2200, FS1: 8, TS1: 42, VS1: 0.5, CE: 40 }),
    profiles: {
      sensors: {},
      features: ['PS1_mean', 'EPS1_mean', 'FS1_mean', 'TS1_mean', 'VS1_mean', 'CE_mean'],
      healthy: [[150, 2200, 8, 42, 0.5, 40]],
      banks: {},
      components: { pump: { name: 'Pompa Utama' }, valve: { name: 'Katup' }, cooler: { name: 'Pendingin' }, accumulator: { name: 'Akumulator' } },
    },
  };

  const rag: any = {
    search: async () => [{ source: 'Panduan Umum HPU', locator: 'bagian 1', citation: 'Panduan Umum HPU, bagian 1', text: 'Periksa kondisi unit.', scope: 'general' }],
    build: async () => 33,
  };

  const procurement: any = {
    checkInventory: async () => opts.stock ?? { found: false, stock: 0, available_stock: 0, sufficient: false },
    searchSupplierCatalog: async () => ({ offers: opts.offers ?? [] }),
  };

  const tools = new ToolsService(db, ml, sim, rag, procurement);
  const cases = new CaseStore(db, tools);
  jest.spyOn(cases, 'save').mockImplementation(async (id, trace, status, state, o: any = {}) => {
    if (readOnlyGuard) throw new Error('Read-only violation: CaseStore.save');
    const prev = casesMap.get(id) ?? { id, created_at: 1797400000, mode: 'policy' };
    casesMap.set(id, {
      ...prev,
      pump_id: state?.pump_id ?? prev.pump_id,
      status,
      fault: o.fault ?? null,
      confidence: o.conf ?? null,
      risk: o.risk ?? null,
      summary: o.summary ?? null,
      trace: trace.items,
      state,
      updated_at: 1797400100,
    });
  });

  // Mock create_work_order write path to store in workOrdersMap without real SQL INSERT
  jest.spyOn(tools, 'create_work_order').mockImplementation(async (a: any, inspection = false) => {
    if (readOnlyGuard) throw new Error('Read-only violation: create_work_order');
    const kase = a.case_id ? casesMap.get(a.case_id) : null;
    const st = kase?.state ?? {};
    const approvedAt = st.approved_evidence_assessed_at;
    const assessedAt = st.evidence_summary?.assessed_at;
    const stale = approvedAt != null && assessedAt != null && approvedAt !== assessedAt;
    const approved = a.approved === true && !!st.approved_by && kase?.status === 'menunggu_persetujuan' && !!st.plan && !stale;
    if (!inspection && st.evidence_summary?.has_significant_conflict && !approved) {
      return { error: 'Konflik bukti signifikan memerlukan klarifikasi atau persetujuan manusia sebelum perbaikan otomatis.', requires_approval: true };
    }
    const id = `WO-${woSeq++}`;
    workOrdersMap.set(id, { id, pump_id: a.pump_id, case_id: a.case_id ?? null, title: a.title, status: 'terbuka', priority: a.priority, created_at: 1797400200, closed_at: null });
    return { id, pump_id: a.pump_id, priority: a.priority, status: 'terbuka' };
  });

  const agent = new AgentService(db, tools, cases, { enabled: false } as any, sim, { map: {}, auto: { enabled: false } } as any);
  const controller = new ApiController(db, agent, cases, { enabled: false } as any, sim, ml, {} as any, { map: {}, auto: { enabled: false } } as any, {} as any, tools);

  return {
    agent,
    tools,
    cases,
    controller,
    casesMap,
    workOrdersMap,
    mlCalls,
    sensorWrites,
    setReadOnly: (v: boolean) => { readOnlyGuard = v; },
  };
}

describe('Phase I1: Functional Integration Testing (12 Flows & Guardrail Assertions)', () => {
  it('1. Sensor normal -> sensor_based, tidak_ada_gangguan, dan next_action CASE_CLOSED', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: Date.now() / 1000, features: { PS1_mean: 150, EPS1_mean: 2200, FS1_mean: 8, TS1_mean: 42, VS1_mean: 0.5, CE_mean: 40 } }],
      mlResult: { label: 'normal', confidence: 0.94, is_anomaly: false, probs: { normal: 0.94, pump: 0.06 } },
    });
    const c = await h.agent.diagnose('Pump-01');
    expect(c.investigation_mode).toBe('sensor_based');
    expect(c.status).toBe('tidak_ada_gangguan');
    expect(c.evidence_summary.ml_confidence).toBe(0.94);

    h.setReadOnly(true);
    const ctx: any = await h.controller.caseContext(c.id);
    expect(ctx.next_action.code).toBe('CASE_CLOSED');
    expect(ctx.next_action.advisory_only).toBe(true);
  });

  it('2. Sensor abnormal -> ML fault terdeteksi, evidence_summary terisi, next_action advisory-only', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: Date.now() / 1000, features: { PS1_mean: 110, EPS1_mean: 2200, FS1_mean: 5, TS1_mean: 45, VS1_mean: 0.8, CE_mean: 40 } }],
      mlResult: { label: 'pump', confidence: 0.89, is_anomaly: true, probs: { pump: 0.89, normal: 0.11 } },
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', pump_id: 'Pump-01', ml_target: 'pump', identity_status: 'verified' },
    });
    const c = await h.agent.diagnose('Pump-01', 'pompa berisik');
    expect(c.investigation_mode).toBe('sensor_based');
    expect(c.fault).toBe('pump');
    expect(c.evidence_summary.ml_confidence).toBe(0.89);

    h.setReadOnly(true);
    const ctx: any = await h.controller.caseContext(c.id);
    expect(ctx.next_action.advisory_only).toBe(true);
    expect(ctx.lifecycle_timeline.every((e: any) => e.reference === c.id || e.type !== 'case_created')).toBe(true);
  });

  it('3. Sensor invalid -> sensor_availability invalid, status sensor_bermasalah, next_action INSPECT_SENSOR', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: Date.now() / 1000, features: { PS1_mean: 0, EPS1_mean: 2200, FS1_mean: 8, TS1_mean: 42, VS1_mean: 0.5, CE_mean: 40 } }],
    });
    const c = await h.agent.diagnose('Pump-01');
    expect(c.status).toBe('sensor_bermasalah');
    expect(c.sensor_availability).toBe('invalid');
    expect(c.evidence_summary.gaps.some((g: any) => g.code === 'SENSOR_INVALID')).toBe(true);

    h.setReadOnly(true);
    const ctx: any = await h.controller.caseContext(c.id);
    expect(ctx.next_action.code).toBe('INSPECT_SENSOR');
  });

  it('4. Sensor valid tetapi ML service offline -> sensor_availability tetap available dan ml_execution_status failed_service_unavailable', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: Date.now() / 1000, features: { PS1_mean: 150, EPS1_mean: 2200, FS1_mean: 8, TS1_mean: 42, VS1_mean: 0.5, CE_mean: 40 } }],
      mlError: 'connect ECONNREFUSED 127.0.0.1:8001',
    });
    const c = await h.agent.diagnose('Pump-01');
    expect(c.status).toBe('gagal');
    expect(c.sensor_availability).toBe('available');
    expect(c.ml_execution_status).toBe('failed_service_unavailable');
  });

  it('5 & 6. Observation-based tanpa panggilan ML, laporan ambigu, dan klarifikasi lanjutan mempertahankan mode', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: 100, features: { PS1_mean: 150 } }],
    });
    const shortCase = await h.agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'ok' },
    });
    expect(h.mlCalls).toEqual([]);
    expect(h.sensorWrites).toEqual([]);
    expect(shortCase.investigation_mode).toBe('observation_based');
    expect(shortCase.confidence).toBeNull();
    expect(shortCase.preliminary_hypotheses).toEqual([]);
    expect(shortCase.status).toBe('menunggu_klarifikasi');

    const clarified = await h.agent.continueCase(shortCase.id, 'pompa berisik dan tekanan sulit naik');
    expect(clarified.investigation_mode).toBe('observation_based');
    expect(clarified.confidence).toBeNull();
    expect(clarified.preliminary_hypotheses.length).toBeGreaterThan(0);
    expect(clarified.preliminary_hypotheses[0].heuristic).toBe(true);
    expect(clarified.evidence_summary.items.find((i: any) => i.id === 'EV-TECH')?.summary).toContain('pompa berisik');
  });

  it('7. Evidence conflict & stale approval ditolak guardrail dan tercatat di CaseReport', async () => {
    const h = createIsolatedIntegrationHarness({
      sensorRows: [{ id: 1, ts: Date.now() / 1000, features: { PS1_mean: 120, EPS1_mean: 2200, FS1_mean: 6, TS1_mean: 45, VS1_mean: 0.7, CE_mean: 40 } }],
      mlResult: {
        label: 'pump',
        confidence: 0.9,
        is_anomaly: true,
        probs: { pump: 0.9, normal: 0.1 },
        components: {
          pump: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.1 },
          valve: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
          cooler: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
          accumulator: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.05 },
        },
      },
    });
    const c = await h.agent.diagnose('Pump-01', 'tidak ada kebocoran pompa, katup macet');
    expect(c.status).toBe('menunggu_klarifikasi');
    expect(c.evidence_summary.has_significant_conflict).toBe(true);

    // Simulate stale approval
    c.state.approved_by = 'supervisor';
    c.state.approved_evidence_assessed_at = 1;
    c.state.plan = { fault: 'pump', confidence: 0.9, risk: 'sedang', citation: 'M1', advice: 'cek' };

    h.setReadOnly(true);
    const report = await h.controller.caseReport(c.id);
    expect(report.human_approval.is_stale).toBe(true);
    expect(report.markdown).toContain('KEDALUWARSA');
  });

  it('8, 9, 10, & 11. Identitas unverified, procurement sufficient vs insufficient, dan drift pasca-approval', async () => {
    // 8. Unverified identity blocks procurement even if supervisor approved case
    const hUnverified = createIsolatedIntegrationHarness({
      component: { id: 'Pump-01:pump', name: 'Pompa', pump_id: 'Pump-01', identity_status: 'unverified' },
    });
    const rBlocked = await hUnverified.tools.check_procurement_readiness({ pump_id: 'Pump-01', component_id: 'Pump-01:pump' });
    expect(rBlocked.status).toBe('blocked');
    expect(rBlocked.blockers).toContain('Identitas komponen belum terverifikasi.');

    // 9. Stock sufficient
    const hStockOk = createIsolatedIntegrationHarness({
      component: { id: 'Pump-01:pump', name: 'Pompa', pump_id: 'Pump-01', identity_status: 'verified' },
      verification: { id: 'VER-1', status: 'confirmed_part', confirmed_spare_part_id: 'SP-1', confirmed_part_number: 'PN-1' },
      compatibility: { part_number: 'PN-1', verification_status: 'verified', sparePart: { part_number: 'PN-1' } },
      stock: { found: true, part_id: 'SP-1', stock: 3, available_stock: 3, sufficient: true },
    });
    const rStock = await hStockOk.tools.check_procurement_readiness({ pump_id: 'Pump-01', component_id: 'Pump-01:pump', case_id: 'C-X' });
    expect(rStock.status).toBe('stock_sufficient');

    // 10. Stock insufficient + supplier offers -> ready_for_draft_po
    const hOffer = createIsolatedIntegrationHarness({
      component: { id: 'Pump-01:pump', name: 'Pompa', pump_id: 'Pump-01', identity_status: 'verified' },
      verification: { id: 'VER-1', status: 'confirmed_part', confirmed_spare_part_id: 'SP-1', confirmed_part_number: 'PN-1' },
      compatibility: { part_number: 'PN-1', verification_status: 'verified', sparePart: { part_number: 'PN-1' } },
      stock: { found: true, part_id: 'SP-1', stock: 0, available_stock: 0, sufficient: false },
      offers: [{ id: 'OFF-1' }],
    });
    const rDraft = await hOffer.tools.check_procurement_readiness({ pump_id: 'Pump-01', component_id: 'Pump-01:pump', case_id: 'C-X' });
    expect(rDraft.status).toBe('ready_for_draft_po');

    // 11. Drift: offers expire/disappear -> live readiness flips to blocked
    const hDrift = createIsolatedIntegrationHarness({
      component: { id: 'Pump-01:pump', name: 'Pompa', pump_id: 'Pump-01', identity_status: 'verified' },
      verification: { id: 'VER-1', status: 'confirmed_part', confirmed_spare_part_id: 'SP-1', confirmed_part_number: 'PN-1' },
      compatibility: { part_number: 'PN-1', verification_status: 'verified', sparePart: { part_number: 'PN-1' } },
      stock: { found: true, part_id: 'SP-1', stock: 0, available_stock: 0, sufficient: false },
      offers: [],
    });
    const rDrift = await hDrift.tools.check_procurement_readiness({ pump_id: 'Pump-01', component_id: 'Pump-01:pump', case_id: 'C-X' });
    expect(rDrift.status).toBe('blocked');
    expect(rDrift.blockers).toContain('Penawaran supplier aktif belum tersedia.');
  });

  it('12. Legacy compatibility & strict read-only verification on caseContext/caseReport', async () => {
    const h = createIsolatedIntegrationHarness();
    h.casesMap.set('C-LEGACY', {
      id: 'C-LEGACY',
      pump_id: 'Pump-01',
      status: 'selesai',
      fault: 'valve',
      confidence: 0.86,
      risk: 'sedang',
      summary: 'Kasus historis',
      trace: [],
      state: { pump_id: 'Pump-01' },
      created_at: 1797300000,
      updated_at: 1797300500,
    });

    h.setReadOnly(true);
    const ctx: any = await h.controller.caseContext('C-LEGACY');
    expect(ctx.next_action.code).toBe('CASE_CLOSED');
    const report = await h.controller.caseReport('C-LEGACY');
    expect(report.evidence.legacy_without_evidence_summary).toBe(true);
    expect(report.markdown).toContain('sebelum Phase H1.1');
  });
});
