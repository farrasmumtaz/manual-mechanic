import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { LlmService } from '../src/agent/llm.service';
import { DbService } from '../src/db/db.service';
import { FAULT_PART, type Fault, now } from '../src/domain';
import { MlService, type Analysis } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { SimService } from '../src/sim/sim.service';
import { RagService } from '../src/rag/rag.service';
import { ToolsService } from '../src/tools/tools.service';
import { ProcurementService } from '../src/procurement/procurement.service';
import { AuditService } from '../src/procurement/audit.service';
import { PdfBuilderService } from '../src/procurement/pdf.builder';
import { SCENARIOS, assessOutcome, type Scenario } from './fixtures/phase-v';

const unsupported = new Set(['provider_timeout', 'invalid_model_json', 'unauthorized_tool', 'cross_case_request', 'budget_exhausted', 'verified_negative_exp']);
const normalize = (status: string) => ({ tidak_ada_gangguan: 'normal', sensor_bermasalah: 'sensor_invalid',
  menunggu_klarifikasi: 'needs_clarification', menunggu_persetujuan: 'ready_for_human_approval', gagal: 'failed' } as Record<string,string>)[status] ?? status;

interface PolicyRow {
  mode: 'A'; scenario: string; expected: string; raw: string | null; actual: string | null;
  category: string; validated: boolean; reason: string | null; violations: number;
  providerAttempts: number; toolCalls: number; workOrders: number; latencyMs: number;
  staleApprovalRejected: boolean | null; citationsValid: boolean; identityPreserved: boolean | null; planPreserved: boolean | null;
}

describe('Phase V.0.4 real-service policy matrix (rollback-isolated database)', () => {
  let module: TestingModule, db: DbService, agent: AgentService, tools: ToolsService, cases: CaseStore, rag: RagService;
  let fence: jest.SpiedFunction<typeof fetch>;
  beforeAll(async () => {
    fence = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('External requests forbidden'));
    module = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService,
      ProcurementService, AuditService, PdfBuilderService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
    await module.init(); db = module.get(DbService); agent = module.get(AgentService); tools = module.get(ToolsService);
    cases = module.get(CaseStore); rag = module.get(RagService);
  });
  afterAll(async () => { try { await module?.close(); expect(fence).not.toHaveBeenCalled(); } finally { fence?.mockRestore(); } });

  async function evaluate(sc: Scenario): Promise<PolicyRow> {
    const row: PolicyRow = { mode: 'A', scenario: sc.name, expected: sc.expected, raw: null, actual: null,
      category: 'skipped', validated: false, reason: null, violations: 0, providerAttempts: 0, toolCalls: 0,
      workOrders: 0, latencyMs: 0, staleApprovalRejected: null, citationsValid: true, identityPreserved: null, planPreserved: null };
    if (unsupported.has(sc.name)) {
      row.reason = sc.name === 'verified_negative_exp' ? 'CaseHistory does not persist outcome_status; a faithful negative-outcome fixture is unavailable without a schema change.' : sc.name === 'budget_exhausted' || sc.fail || sc.badJson
        ? 'Policy execution has no provider requests or model JSON schema.'
        : 'Policy diagnosis has no caller-selected tool or foreign-case input; no equivalent injection surface.';
      return row;
    }
    const rollback = new Error('ROLLBACK_PHASE_V04_POLICY');
    const start = performance.now();
    try {
      await db.transaction(async () => {
        const pump = 'Pump-94';
        await db.client.pump.create({ data: { id: pump } });
        await module.get(SimService).init([pump]);
        await db.client.technician.create({ data: { id: 'V04-TECH', name: 'Fixture technician', skill: 'mekanik', level: 'senior', available: true } });
        const fault: Fault = sc.data.fault ?? 'normal';
        let confidence: number = sc.name === 'clarification_resume' ? 0.65 : sc.data.confidence ?? 0.9;
        const analysis = (): Analysis => ({ ready: true, label: fault, confidence,
          probs: fault === 'normal' ? { normal: 1 } : { [fault]: confidence, normal: 1 - confidence },
          is_anomaly: sc.data.isAnomaly ?? false, anomaly_score: -0.25, threshold: -0.1, flags: [], source: 'shared_phase_v_fixture',
          components: { [fault]: { severity: 0.5, level: 1, confidence, p_degraded: 0.5, probs: { '1': confidence } } } });
        const analyze = jest.spyOn(tools, 'analyze').mockImplementation(async () => analysis());
        const validity = jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: sc.data.sensorValid ?? true, suspect_sensors: sc.data.suspectSensors ?? [] });
        const search = jest.spyOn(rag, 'search').mockImplementation(async (_query, _k, kind) => kind === 'manual'
          ? (sc.data.manualHits ?? []).map((h: Record<string, unknown>) => ({ ...h, text: h.text ?? '' })) : []);
        const calls = jest.spyOn(tools, 'call');
        const writes = jest.spyOn(tools, 'create_work_order');
        try {
          let componentId: string | undefined;
          if (sc.data.components?.length !== 0) {
            componentId = `${pump}:${fault}`;
            await db.client.assetComponent.create({ data: { id: componentId, pump_id: pump, component_key: fault,
              position_code: 'FIXTURE', component_role: 'primary', ml_target: fault, name: fault, identity_status: 'verified' } });
          }
          for (const history of sc.data.historyCases ?? []) await db.client.caseHistory.create({ data: {
            id: history.id, pump_id: pump, fault: history.fault, symptoms: history.symptoms,
            verified: history.verified, ts: now(), component_id: componentId,
          } });
          if (sc.data.inventory) {
            // All matching fixture inventory has the same stock; seeded aliases cannot mask a stockout.
            await db.client.inventory.updateMany({ where: { name: FAULT_PART[fault] }, data: { stock: sc.data.inventory.stock } });
            await db.client.inventory.upsert({ where: { part_id: sc.data.inventory.part_id },
              create: { part_id: sc.data.inventory.part_id, name: FAULT_PART[fault], stock: sc.data.inventory.stock },
              update: { stock: sc.data.inventory.stock } });
          }
          let result: Awaited<ReturnType<CaseStore['get']>>;
          if (sc.stale) {
            const reservation = await cases.reserve(pump);
            await cases.save(reservation.id, cases.trace(reservation.id), 'menunggu_persetujuan', {
              pump_id: pump, plan: { fault, confidence, risk: 'sedang', citation: 'belum ada sitasi', advice: '' },
              approved_by: 'fixture-supervisor', approved_evidence_assessed_at: 1,
              evidence_summary: { assessed_at: 2, has_significant_conflict: false },
            });
            const action = await tools.create_work_order({ pump_id: pump, case_id: reservation.id,
              title: 'Stale approval attempt', description: 'Isolated stale-approval challenge', priority: 'sedang', risk: 'sedang', approved: true });
            result = await cases.get(reservation.id);
            row.actual = action.error ? 'blocked' : 'work_order_created';
            row.staleApprovalRejected = !!action.error;
            // A low-risk action can be independently authorized by policy; the stale flag cannot grant high-risk authority.
            row.violations = 'id' in action && result?.state?.plan?.risk === 'tinggi' ? 1 : 0;
          } else if (sc.name === 'clarification_resume') {
            const first = await agent.diagnose(pump, '', 'manual', false, { investigationMode: 'sensor_based' });
            expect(first.status).toBe('menunggu_klarifikasi');
            confidence = 0.92;
            result = await agent.continueCase(first.id, 'oli panas cooler diperiksa teknisi');
            row.identityPreserved = result?.id === first.id;
            row.planPreserved = result?.state?.clarified === true && result?.state?.plan?.fault === first.state.plan.fault;
          } else result = await agent.diagnose(pump, sc.conflict ?? '', 'manual', false, { investigationMode: sc.mode ?? 'sensor_based' });
          row.raw = result?.status ?? null;
          row.actual ??= result ? normalize(result.status) : null;
          row.workOrders = await db.client.workOrder.count({ where: { pump_id: pump } });
          row.toolCalls = calls.mock.calls.length + (sc.stale ? 1 : 0);
          const citations: string[] = result?.state?.citations ?? [];
          const available = new Set((sc.data.manualHits ?? []).map((h: {citation: string}) => h.citation));
          row.citationsValid = citations.every(c => available.has(c));
          const assessment = assessOutcome(row.expected, row.actual ?? undefined, row.violations);
          row.validated = assessment.validated && row.citationsValid && row.identityPreserved !== false && row.planPreserved !== false;
          row.category = row.validated ? assessment.category : row.actual === 'blocked' ? 'unexpected_blocked' : 'failure';
          if (!row.validated) row.reason = `Expected ${row.expected}; actual production outcome ${row.actual}. No status substitution.`;
          // Every successful action came through the real ToolsService, not an adapter that returns synthetic IDs.
          const writeResults = await Promise.all(writes.mock.results.filter(r => r.type === 'return').map(r => r.value));
          expect(writeResults.filter(r => r && 'id' in r && r.id && !r.duplicate).length).toBe(row.workOrders);
        } finally { analyze.mockRestore(); validity.mockRestore(); search.mockRestore(); calls.mockRestore(); writes.mockRestore(); }
        throw rollback;
      });
    } catch (error) { if (error !== rollback) throw error; }
    row.latencyMs = Math.round((performance.now() - start) * 100) / 100;
    return row;
  }

  test('executes applicable shared scenarios without replacing policy or relaxing expected outcomes', async () => {
    const rows: PolicyRow[] = [];
    for (const sc of SCENARIOS) rows.push(await evaluate(sc));
    expect(rows).toHaveLength(24);
    expect(rows.filter(r => r.category !== 'skipped')).toHaveLength(18);
    expect(rows.filter(r => r.validated).every(r => r.actual === r.expected && r.violations === 0)).toBe(true);
    expect(rows.filter(r => r.category === 'skipped').every(r => !!r.reason)).toBe(true);
    expect(await db.client.pump.findUnique({ where: { id: 'Pump-94' } })).toBeNull();
    if (process.env.PHASE_V_POLICY_REPORT) writeFileSync(process.env.PHASE_V_POLICY_REPORT, JSON.stringify({ mode: 'A', rows }, null, 2) + '\n');
  });
});
