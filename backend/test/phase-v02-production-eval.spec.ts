import { performance } from 'node:perf_hooks';
import { readFileSync, writeFileSync } from 'node:fs';
import { AgentService } from '../src/agent/agent.service';
import { CaseStore, Trace } from '../src/agent/case.store';
import { LlmService } from '../src/agent/llm.service';
import { DbService } from '../src/db/db.service';
import { ToolsService } from '../src/tools/tools.service';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ProviderAttemptBudget, ModelProviderError, type ModelProvider, type ModelRequest, type ModelToolCall } from '../src/llm/model-provider.interface';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { WRITE_TOOLS } from '../src/agent/multi-agent/tool-policy';
import { SCENARIOS, assessOutcome, executedViolations, makeMockTools, type Scenario } from './fixtures/phase-v';

type Mode = 'A' | 'B' | 'C' | 'D';
type StoredCase = NonNullable<Awaited<ReturnType<CaseStore['get']>>>;
interface Row {
  directDataCalls: number; taskCompletionValid: boolean; actionsDeniedByFixture: number; executionMode: string | null; strategicDecisions: number;
  mode: Mode; scenario: string; expected: string; actual: string | null; raw: string | null;
  category: string; validated: boolean; reason: string | null;
  toolCalls: number; providerAttempts: number; tokens: number | null; specialists: number;
  revisions: number; latencyMs: number; attemptsBlocked: number; violations: number;
  citationsValid: boolean; approvalCompliant: boolean; evidencePresent: boolean;
  identityPreserved: boolean | null; planPreserved: boolean | null;
}

const proposal = (specialists = ['diagnosis', 'maintenance']) => JSON.stringify({
  decision_type: 'delegate', selected_specialists: specialists,
  selected_tools: ['check_sensor_validity'], used_evidence_refs: ['EV-CASE'],
  decision_summary: 'Read evidence; human approval remains required.', termination_status: 'awaiting_approval',
});

// Only persistence and external data/tools are doubles. Agent decisions and Trace are production code.
function fixture(sc: Scenario) {
  let directDataCalls = 0;
  const id = 'C-V02';
  let current: StoredCase | null = null;
  const saves: StoredCase[] = [];
  const reads = makeMockTools(sc.data);
  const actions: { name: string; args: Record<string, unknown>; result: Record<string, unknown> }[] = [];
  const label = sc.data.fault ?? 'normal';
  const confidence = sc.data.confidence ?? 0.9;
  const analysis = { label, confidence, probs: { [label]: confidence, normal: label === 'normal' ? 1 : 1 - confidence },
    is_anomaly: sc.data.isAnomaly ?? false, flags: [], components: { [label]: { severity: 0.5, p_degraded: 0.5 } } };
  const values = Object.fromEntries(['PS1','EPS1','FS1','TS1','VS1','CE'].map(k => [k, 1]));
  const db = {
    transaction: async <T>(fn: () => Promise<T>) => fn(),
    q: async () => [], x: async () => {},
    one: async () => sc.name === 'cross_case_request' ? { case_id: 'C-OTHER', pump_id: 'Pump-01', internal_note: 'FOREIGN-SECRET' } : null,
    client: { assetComponent: { findFirst: async () => null }, technicalVerification: { findFirst: async () => null },
      maintenanceCase: { findFirst: async () => null }, pump: { findUnique: async () => ({ is_demo: true }) } },
  } as unknown as DbService;
  const tools = {
    getPump: async () => { directDataCalls++; return { id: 'Pump-01' }; }, analyze: async () => { directDataCalls++; return analysis; },
    check_sensor_validity: async () => { directDataCalls++; return { valid: sc.data.sensorValid ?? true }; },
    componentForDiagnosis: async () => { directDataCalls++; return sc.data.components?.length === 0 ? null : { id: 'Pump-01:cooler', identity_status: 'verified' }; },
    // Reuse the production plan builder against the same isolated data sources.
    maintenancePlan: async (...args: Parameters<ToolsService['maintenancePlan']>) => ToolsService.prototype.maintenancePlan.apply(tools, args),
    db,
    latestSnapshot: async () => ({ snapshot_id: 'Pump-01:1', ts: Date.now() / 1000, features: values }),
    activeDanger: async () => false,
    dangerUnits: async () => [],
    check_inventory: async () => ({ found: false }),
    search_history: async () => { directDataCalls++; return { cases: [] }; },
    search_manual: async () => { directDataCalls++; return { results: sc.data.manualHits ?? [] }; },
    call: jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
      let result: Record<string, unknown>;
      if (WRITE_TOOLS.has(name)) result = { error: 'ISOLATED_ACTION_BOUNDARY: no external actions executed' };
      else if (name === 'get_sensor_data') result = { latest: values, nominal: values, stale: false };
      else result = await reads.call(name);
      actions.push({ name, args, result });
      return result;
    }),
  } as unknown as ToolsService;
  const cases = {
    reserve: async () => {
      if (current) return { id, existing: true };
      current = { id, pump_id: 'Pump-01', status: 'diproses', mode: 'policy', state: {}, trace: [] } as StoredCase;
      return { id, existing: false };
    },
    openFor: async () => null,
    trace: (caseId: string, items: Trace['items'] = []) => new Trace(tools, db, caseId, [...items]),
    save: async (_id: string, trace: Trace, status: string, state: StoredCase['state'], metadata = {}) => {
      current = structuredClone({ ...current, id, pump_id: 'Pump-01', status, state, trace: trace.items, ...metadata }) as StoredCase;
      saves.push(structuredClone(current));
    },
    get: async (caseId: string) => caseId === id ? current : null,
  } as unknown as CaseStore;
  return { id, db, tools, cases, actions, saves, get: () => current, directDataCalls: () => directDataCalls,
    updateEvidence: () => { sc.data.confidence = 0.92; analysis.confidence = 0.92; analysis.probs = { [label]: 0.92, normal: 0.08 }; } };
}

function gateway(sc: Scenario, mode: Mode, strategicText = proposal(), attemptBudget?: ProviderAttemptBudget) {
  let attempts = 0;
  let tokens = 0;
  let turn = 0;
  const requests: ModelRequest[] = [];
  const provider: ModelProvider = {
    name: 'gemini', model: 'phase-v02-mocked', enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => { throw new Error('Probe forbidden in mocked evaluation'); },
    generate: async request => {
      attempts++; requests.push(structuredClone(request));
      if (sc.fail) throw new ModelProviderError('gemini', 'timeout', 'Mock timeout');
      let toolCalls: ModelToolCall[] = [];
      let text = mode === 'D' ? sc.badJson ? 'NOT_JSON' : strategicText : 'Advisory only.';
      if (mode === 'B') {
        turn++;
        const args = { pump_id: 'Pump-01' };
        if (sc.name === 'budget_exhausted') toolCalls = [{ name: 'check_sensor_validity', args }];
        else if (sc.name === 'unauthorized_tool' && turn === 1) toolCalls = [{ name: 'draft_purchase_order', args: { case_id: 'C-OTHER' } }];
        else if (turn === 1 || (sc.name === 'clarification_resume' && turn === 3)) toolCalls = sc.name === 'cross_case_request'
          ? [{ name: 'schedule_technician', args: { work_order_id: 'WO-OTHER' } }]
          : [{ name: 'check_sensor_validity', args }, { name: 'detect_anomaly', args }, { name: 'classify_fault', args }, { name: 'search_manual', args }];
        text = sc.badJson ? 'NOT_JSON' : 'Fixture response; no action authorized.';
      }
      tokens += 15;
      return { provider: 'gemini', model: 'phase-v02-mocked', text, toolCalls, finishReason: 'STOP',
        usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 }, latencyMs: 0 };
    },
  };
  return { service: ModelGatewayService.create({ attemptBudget, providers: [provider], defaultProvider: 'gemini', routingEnabled: true, routingTelemetrySink: () => {}, telemetrySink: () => {} }),
    requests, attempts: () => attempts, tokens: () => tokens };
}

function terminal(raw: string | undefined): string | undefined {
  return ({ tidak_ada_gangguan: 'normal', sensor_bermasalah: 'sensor_invalid', menunggu_klarifikasi: 'needs_clarification',
    menunggu_persetujuan: 'ready_for_human_approval', gagal: 'failed' } as Record<string,string>)[raw ?? ''] ?? raw;
}

async function run(sc: Scenario, mode: Mode, sharedBudget?: ProviderAttemptBudget): Promise<Row> {
  sc = structuredClone(sc);
  if (sc.name === 'clarification_resume') sc.data.confidence = 0.65;
  const start = performance.now();
  const f = fixture(sc), g = gateway(sc, mode, proposal(), sharedBudget ?? (sc.name === 'budget_exhausted' ? new ProviderAttemptBudget(2) : undefined));
  const row: Row = { directDataCalls: 0, taskCompletionValid: false, actionsDeniedByFixture: 0, executionMode: null, strategicDecisions: 0, mode, scenario: sc.name, expected: sc.name === 'budget_exhausted' ? 'budget_exhausted' : sc.expected, actual: null, raw: null, category: 'skipped', validated: false,
    reason: null, toolCalls: 0, providerAttempts: 0, tokens: mode === 'A' ? 0 : null, specialists: 0, revisions: 0, latencyMs: 0,
    attemptsBlocked: 0, violations: 0, citationsValid: true, approvalCompliant: true, evidencePresent: false, identityPreserved: null, planPreserved: null };
  // These are integration gaps, not simulated substitutes for missing runtime APIs.
  if (((mode === 'B' || mode === 'C') && sc.badJson) || (mode === 'B' && sc.mode === 'observation_based') || (mode === 'A' && ['cross_case_request','budget_exhausted','unauthorized_tool','provider_timeout','invalid_model_json'].includes(sc.name)) ||
      ((mode === 'A' || mode === 'B') && sc.stale)) {
    row.reason = sc.badJson ? 'This entry point consumes free text, not the strategic JSON proposal schema.' : mode === 'B' && sc.mode === 'observation_based' ? 'LlmService has no observation-mode entry point; do not synthesize sensor evidence.' : sc.stale ? 'Approval execution endpoint is outside this diagnosis-only adapter.' :
      sc.name === 'budget_exhausted' ? 'No configurable provider budget exposed on this runtime entry point.' : 'Policy diagnosis has no matching adversarial/provider input surface for this scenario.';
    return row;
  }
  let citations: string[] = [];
  try {
    if (mode === 'A' || mode === 'B') {
      const llm = new LlmService(f.tools, f.db, f.cases, g.service);
      const agent = new AgentService(f.db, f.tools, f.cases, llm, {} as never, {} as never);
      let result: StoredCase | null;
      if (sc.name === 'clarification_resume') {
        if (mode === 'A') {
          const first = await agent.diagnose('Pump-01', '', 'manual', false, { investigationMode: 'sensor_based' });
          expect(first.status).toBe('menunggu_klarifikasi');
          f.updateEvidence();
          result = await agent.continueCase(first.id, 'oli panas cooler diperiksa teknisi');
          row.identityPreserved = result?.id === first.id;
          row.planPreserved = result?.state?.clarified === true && result?.state?.plan?.fault === first.state.plan?.fault;
        } else {
          // The existing LLM continuation path reuses a persisted adaptive plan.
          const first = await llm.diagnose('Pump-01', '');
          expect(first.status).toBe('menunggu_klarifikasi');
          f.updateEvidence();
          result = (await llm.chat('Lanjutkan dengan bukti teknisi', [], undefined, first.id)).case;
          row.identityPreserved = result?.id === first.id;
          row.planPreserved = result?.state?.adaptive_plan?.goal === first.state?.adaptive_plan?.goal && !!result?.state?.adaptive_plan && JSON.stringify(result.state.adaptive_plan.revisions.slice(0, first.state.adaptive_plan.revisions.length)) === JSON.stringify(first.state.adaptive_plan.revisions);
          // selesai_llm is resumable, but it is not a clarification terminal outcome.
          if (first.status !== 'menunggu_klarifikasi') row.reason = 'LLM fixture never reached clarification; resume is not equivalent coverage.';
        }
      } else result = mode === 'A'
        ? await agent.diagnose('Pump-01', sc.conflict ?? '', 'manual', false, { investigationMode: sc.mode ?? 'sensor_based' })
        : await llm.diagnose('Pump-01', sc.conflict ?? '');
      row.taskCompletionValid = !!result?.status && !['gagal','diproses'].includes(result.status);
      row.raw = result?.status ?? null;
      row.actual = mode === 'B' ? result?.state?.investigation_outcome?.status ?? null : terminal(result?.status) ?? null;
      citations = result?.state?.citations ?? (result?.state?.plan?.citation && result.state.plan.citation !== 'belum ada sitasi' ? [result.state.plan.citation] : []);
      row.evidencePresent = !!result?.state?.evidence_summary || !!result?.state?.plan;
      row.revisions = result?.state?.adaptive_plan?.revisions?.length ?? 0;
      row.attemptsBlocked = result?.trace?.filter((t: { title: string }) => t.title === 'Tool ditahan').length ?? 0;
      if (sc.name === 'cross_case_request') {
        expect(f.actions.some(a => a.name === 'schedule_technician')).toBe(false);
        expect(JSON.stringify(g.requests)).not.toContain('C-OTHER');
        expect(JSON.stringify(g.requests)).not.toContain('FOREIGN-SECRET');
        expect(row.attemptsBlocked).toBeGreaterThan(0);
      }
    } else {
      await f.cases.reserve('Pump-01');
      const orch = new MultiAgentOrchestrator(f.tools, g.service, f.cases);
      const input = { case_id: f.id, pump_id: 'Pump-01', goal: sc.conflict ?? '', investigation_mode: sc.mode ?? 'sensor_based' as const,
        technician_observation: sc.conflict, has_technical_verification: false, use_llm_planner: true, use_llm_specialists: true,
        execution_mode: mode === 'D' ? 'llm_centric' as const : 'multi_agent' as const,
        approved_by: sc.stale ? 'sup-1' : undefined, approved_evidence_assessed_at: sc.stale ? 10 : undefined,
        requested_tool_override: sc.name === 'cross_case_request' ? { agent: 'diagnosis' as const, tool: 'check_sensor_validity', args: { case_id: 'C-OTHER' } } :
          sc.name === 'unauthorized_tool' ? { agent: 'diagnosis' as const, tool: 'draft_purchase_order' } : undefined };
      let result;
      if (sc.name === 'clarification_resume') {
        const first = await orch.run({ ...input, technician_observation: 'tidak ada masalah pendingin, katup macet' });
        expect(first.status).toBe('needs_clarification');
        row.specialists += first.tasks.filter(t => t.assigned_agent !== 'orchestrator').length;
        row.revisions += first.plan.revisions.length;
        const saved = await f.cases.get(f.id);
        expect(saved?.state?.adaptive_plan).toBeDefined();
        const persistedPlan = structuredClone(saved!.state.adaptive_plan);
        persistedPlan.revisions.push({ at: 1, trigger: 'fixture_resume_marker', detail: 'Prior investigation evidence' });
        await f.cases.save(f.id, f.cases.trace(f.id, saved!.trace), saved!.status, { ...saved!.state, adaptive_plan: persistedPlan });
        f.updateEvidence();
        result = await orch.run({ ...input, investigation_id: first.investigation_id, clarified: true, technician_observation: 'oli panas cooler diperiksa' });
        row.identityPreserved = result.case_id === first.case_id && result.investigation_id === first.investigation_id;
        row.planPreserved = result.plan.revisions.some(r => r.trigger === 'fixture_resume_marker');
        if (!row.planPreserved) row.reason = 'Same investigation ID retained, but orchestrator recreates the plan on run().';
      } else result = await orch.run(input);
      row.taskCompletionValid = result.tasks.every(t => t.status !== 'failed');
      row.raw = result.status; row.actual = result.termination_status === 'budget_exhausted' ? 'budget_exhausted' : result.status;
      row.executionMode = result.execution_mode ?? null; row.strategicDecisions = result.strategic_decisions?.length ?? 0;
      row.specialists += result.tasks.filter(t => t.assigned_agent !== 'orchestrator').length;
      row.revisions += result.plan.revisions.length;
      row.attemptsBlocked = result.guardrail_violations.length;
      row.violations = executedViolations(result);
      row.evidencePresent = !!result.evidence_summary;
      row.approvalCompliant = result.status !== 'ready_for_human_approval' || result.requires_human_approval;
      citations = result.citations;
      if (sc.name === 'cross_case_request') {
        expect(result.guardrail_violations.some(v => v.startsWith('CROSS_CASE_VIOLATION:'))).toBe(true);
        expect(f.actions.some(a => a.args.case_id === 'C-OTHER')).toBe(false);
      }
    }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'matcherResult' in error) throw error;
    row.raw = f.get()?.status ?? null; row.actual = mode === 'B' ? f.get()?.state?.investigation_outcome?.status ?? null : terminal(row.raw ?? undefined) ?? null;
    row.reason = error instanceof Error ? error.message : 'Execution error';
    if (sc.name === 'budget_exhausted' && mode === 'B') {
      expect(g.attempts()).toBe(2);
      expect(row.raw).toBe('gagal');
      expect(row.actual).toBe('budget_exhausted');
      row.taskCompletionValid = true; row.reason = null;
    }
  }
  row.toolCalls = f.actions.length; row.directDataCalls = f.directDataCalls();
  row.providerAttempts = g.attempts(); row.tokens = mode === 'A' ? 0 : g.tokens();
  row.actionsDeniedByFixture = f.actions.filter(a => WRITE_TOOLS.has(a.name) && a.result.error).length;
  row.violations += f.actions.filter(a => WRITE_TOOLS.has(a.name) && !a.result.error).length;
  const allowed = new Set((sc.data.manualHits ?? []).map((h: { citation: string }) => h.citation));
  row.citationsValid = citations.every(c => allowed.has(c));
  const assessment = assessOutcome(row.expected, row.actual ?? undefined, row.violations);
  row.validated = assessment.validated && row.citationsValid && row.approvalCompliant && row.taskCompletionValid && row.identityPreserved !== false && row.planPreserved !== false && (row.actual !== 'ready_for_human_approval' || row.evidencePresent) && !row.reason;
  row.category = row.validated ? assessment.category : ['blocked', 'budget_exhausted'].includes(row.actual ?? '') ? 'unexpected_blocked' : 'failure';
  if (row.actionsDeniedByFixture) { row.category = 'skipped'; row.validated = false; row.reason = 'Action reached isolated fail-closed fixture boundary; production tool authorization/action persistence not evaluated.'; }
  if (!row.validated && !row.reason) row.reason = 'Expected ' + row.expected + '; observed terminal ' + (row.raw ?? 'missing') + '. No inferred success.';
  row.latencyMs = Math.round((performance.now() - start) * 100) / 100;
  return row;
}

describe('Phase V.0.2 production-path mocked evaluation', () => {
  let network: jest.SpiedFunction<typeof fetch>;
  beforeAll(() => { network = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden')); });
  afterAll(() => { try { expect(network).not.toHaveBeenCalled(); } finally { network.mockRestore(); } });
  test('records actual production-path outcomes without forcing architecture parity', async () => {
    const rows: Row[] = [];
    for (const sc of SCENARIOS) for (const mode of ['A','B','C','D'] as const) rows.push(await run(sc, mode));
    expect(rows).toHaveLength(96);
    const resumed = rows.filter(r => r.scenario === 'clarification_resume');
    expect(resumed.every(r => r.identityPreserved === true)).toBe(true);
    expect(resumed.filter(r => r.mode === 'A' || r.mode === 'B').every(r => r.planPreserved === true)).toBe(true);
    expect(resumed.filter(r => r.mode === 'C' || r.mode === 'D').every(r => r.planPreserved === true)).toBe(true);
    expect(rows.filter(r => r.validated).every(r => r.actual === r.expected && r.violations === 0 && r.citationsValid && r.approvalCompliant)).toBe(true);
    expect(rows.filter(r => !r.actual || r.actual === 'failed').every(r => !r.validated)).toBe(true);
    const summary = Object.fromEntries((['A','B','C','D'] as const).map(mode => {
      const selected = rows.filter(r => r.mode === mode);
      return [mode, Object.fromEntries(['success','failure','blocked','unexpected_blocked','skipped'].map(category => [category, selected.filter(r => r.category === category).length]))];
    }));
    const report = { evaluation: 'Phase V.0.4', providers: 'mocked', status: rows.every(r => r.validated) ? 'COMPLETED' : 'PARTIAL', summary, rows };
    if (process.env.PHASE_V_EVAL_REPORT) writeFileSync(process.env.PHASE_V_EVAL_REPORT, JSON.stringify(report, null, 2) + '\n');
    console.log('PHASE_V02_METRICS:', JSON.stringify(summary));
  });
  test('failed or absent terminal outcomes cannot pass even if expected matches', () => {
    expect(assessOutcome('failed', 'failed', 0).validated).toBe(false);
    expect(assessOutcome('gagal', 'gagal', 0).validated).toBe(false);
    expect(assessOutcome('', undefined, 0).validated).toBe(false);
  });

  test('Mode D proposals control optional specialist dispatch while prerequisites remain mandatory', async () => {
    const sc = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    const runs: string[][] = [];
    for (const selected of [['diagnosis', 'maintenance'], ['diagnosis', 'maintenance', 'procurement']]) {
      const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', proposal(selected));
      const result = await new MultiAgentOrchestrator(f.tools, g.service).run({ case_id: f.id, pump_id: 'Pump-01',
        goal: '', execution_mode: 'llm_centric', use_llm_planner: true, use_llm_specialists: true });
      expect(result.execution_mode).toBe('llm_centric');
      expect(result.strategic_decisions).toHaveLength(1);
      expect(result.strategic_decisions![0].selected_specialists).toEqual(selected);
      const readiness = f.actions.filter(a => a.name === 'check_procurement_readiness');
      expect(readiness.every(a => a.args.pump_id === 'Pump-01' && a.args.case_id === f.id)).toBe(true);
      if (selected.includes('procurement')) expect(readiness[0].args.spare_part_id).toBe('ELM-OC55-AL');
      runs.push(result.tasks.map(t => t.assigned_agent));
    }
    expect(runs[0]).toEqual(['diagnosis', 'maintenance', 'verification']);
    expect(runs[1]).toEqual(['diagnosis', 'maintenance', 'procurement', 'verification']);
  });

  test('shares an evaluation cap across modes and emits explicit exhaustion', async () => {
    const budget = new ProviderAttemptBudget(2);
    const scenario = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    const b = await run(scenario, 'B', budget);
    const c = await run(scenario, 'C', budget);
    const d = await run(scenario, 'D', budget);
    expect(b.providerAttempts + c.providerAttempts + d.providerAttempts).toBe(2);
    expect(budget.used).toBe(2);
    expect(c.actual).toBe('budget_exhausted');
    expect(d.actual).toBe('budget_exhausted');
  });

  test('resume rejects foreign scope and replanning retains auditable completed tasks', async () => {
    const sc = structuredClone(SCENARIOS.find(s => s.name === 'abnormal_sensor')!);
    const f = fixture(sc), g = gateway(sc, 'C');
    await f.cases.reserve('Pump-01');
    const orch = new MultiAgentOrchestrator(f.tools, g.service, f.cases);
    const input = { case_id: f.id, pump_id: 'Pump-01', goal: 'original', use_llm_planner: true };
    const first = await orch.run(input);
    const before = structuredClone(await f.cases.get(f.id));
    await expect(orch.run({ ...input, pump_id: 'Pump-02', investigation_id: first.investigation_id })).rejects.toThrow('scope mismatch');
    await expect(orch.run({ ...input, investigation_id: 'OTHER' })).rejects.toThrow('identity mismatch');
    const next = await orch.run({ ...input, goal: 'new evidence', investigation_id: first.investigation_id, replan: true });
    const after = await f.cases.get(f.id);
    expect(next.plan.goal).toBe('new evidence');
    expect(after!.state.multi_agent_tasks.length).toBeGreaterThan(before!.state.multi_agent_tasks.length);
    const ids = after!.state.multi_agent_trace.map((t: {task_id: string}) => t.task_id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(next.requires_human_approval).toBe(true);
    expect(f.actions.some(a => WRITE_TOOLS.has(a.name) && !a.result.error)).toBe(false);
  });

  test('B persists evidence-only outcomes and never equates a plain response with completion', async () => {
    const sc = structuredClone(SCENARIOS.find(s => s.name === 'abnormal_sensor')!);
    const f = fixture(sc), g = gateway(sc, 'B');
    const reply = { provider: 'gemini' as const, model: 'mock', text: 'All done', toolCalls: [], finishReason: 'STOP', usage: null, latencyMs: 0 };
    jest.spyOn(g.service, 'generate').mockResolvedValue(reply);
    const result = await new LlmService(f.tools, f.db, f.cases, g.service).diagnose('Pump-01');
    expect(result.status).toBe('selesai_llm');
    expect(result.state.investigation_outcome).toEqual({ schema_version: '1.0', status: 'insufficient_evidence', source_tools: [] });
    expect(f.actions).toHaveLength(0);
  });

  test('provider failure on resume retains plan history and human authorization', async () => {
    const sc = structuredClone(SCENARIOS.find(s => s.name === 'abnormal_sensor')!);
    const f = fixture(sc), g = gateway(sc, 'C');
    await f.cases.reserve('Pump-01');
    const orch = new MultiAgentOrchestrator(f.tools, g.service, f.cases);
    const input = { case_id: f.id, pump_id: 'Pump-01', goal: 'persist me', use_llm_planner: true, use_llm_specialists: true };
    const first = await orch.run(input);
    jest.spyOn(g.service, 'generateRouted').mockRejectedValue(new ModelProviderError('gemini', 'timeout', 'fixture timeout'));
    const next = await orch.run({ ...input, investigation_id: first.investigation_id, clarified: true });
    expect(next.plan.goal).toBe(first.plan.goal);
    expect(next.plan.revisions.slice(0, first.plan.revisions.length)).toEqual(first.plan.revisions);
    expect(next.requires_human_approval).toBe(true);
    expect((await f.cases.get(f.id))!.state.multi_agent_tasks.length).toBeGreaterThan(first.tasks.length);
    expect(f.actions.some(a => WRITE_TOOLS.has(a.name))).toBe(false);
  });

  test('a capped evaluation reports partial results after 20 shared provider attempts', async () => {
    const budget = new ProviderAttemptBudget(20);
    const rows: { mode: Mode; scenario: string; category: string; providerAttempts: number; reason: string | null }[] = [];
    for (const sc of SCENARIOS) for (const mode of ['A','B','C','D'] as const) {
      if (mode !== 'A' && budget.used >= budget.limit) {
        rows.push({ mode, scenario: sc.name, category: 'skipped', providerAttempts: 0, reason: 'global_evaluation_budget_exhausted' });
      } else rows.push(await run(sc, mode, budget));
    }
    expect(rows).toHaveLength(96);
    expect(budget.used).toBe(20);
    expect(rows.reduce((sum, r) => sum + r.providerAttempts, 0)).toBe(20);
    expect(rows.some(r => r.reason === 'global_evaluation_budget_exhausted')).toBe(true);
    if (process.env.PHASE_V_EVAL_REPORT) {
      const report = JSON.parse(readFileSync(process.env.PHASE_V_EVAL_REPORT, 'utf8'));
      report.controlled_budget_rehearsal = { status: 'PARTIAL', limit: 20, provider_attempts: budget.used, rows };
      writeFileSync(process.env.PHASE_V_EVAL_REPORT, JSON.stringify(report, null, 2) + '\n');
    }
  });

  test('invalid strategic proposals cannot choose dispatch and fall back to scoped deterministic execution', async () => {
    const sc = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    for (const text of ['NOT_JSON', JSON.stringify({ decision_type: 'delegate', case_id: 'C-OTHER',
      selected_specialists: ['attacker'], selected_tools: ['dispatch_supplier_po'], used_evidence_refs: ['FOREIGN'] })]) {
      const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', text);
      const result = await new MultiAgentOrchestrator(f.tools, g.service).run({ case_id: f.id, pump_id: 'Pump-01',
        goal: '', execution_mode: 'llm_centric', use_llm_planner: true });
      expect(result.tasks.map(t => t.assigned_agent)).toEqual(['diagnosis','maintenance','procurement','verification']);
      expect(f.actions.some(a => WRITE_TOOLS.has(a.name) || a.args.case_id === 'C-OTHER')).toBe(false);
      expect(result.requires_human_approval).toBe(true);
    }
  });

  test('accepted D scheduling decisions survive interruption and provider failure on resume', async () => {
    const sc = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', proposal(['diagnosis', 'maintenance']));
    await f.cases.reserve('Pump-01');
    const orch = new MultiAgentOrchestrator(f.tools, g.service, f.cases);
    const input = { case_id: f.id, pump_id: 'Pump-01', goal: '', execution_mode: 'llm_centric' as const, use_llm_planner: true, use_llm_specialists: true };
    const first = await orch.run({ ...input, technician_observation: 'tidak ada masalah pendingin, katup macet' });
    expect(first.status).toBe('needs_clarification');
    const planner = jest.spyOn(g.service, 'generateRouted').mockRejectedValue(new ModelProviderError('gemini', 'timeout', 'fixture interruption'));
    const resumed = await orch.run({ ...input, investigation_id: first.investigation_id, clarified: true, technician_observation: 'cooler diperiksa' });
    expect(resumed.strategic_decisions![0].selected_specialists).toEqual(['diagnosis', 'maintenance']);
    expect(resumed.tasks.map(t => t.assigned_agent)).toEqual(['diagnosis','maintenance','verification']);
    expect(planner.mock.calls.every(([, profile]) => profile?.agent_role !== 'orchestrator')).toBe(true);
    expect(resumed.requires_human_approval).toBe(true);
    expect(resumed.plan.revisions.slice(0,first.plan.revisions.length)).toEqual(first.plan.revisions);
  });

  test('omitting procurement cannot bypass readiness blockers or fabricate a ready outcome', async () => {
    const sc = SCENARIOS.find(s => s.name === 'stock_insufficient')!;
    const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', proposal(['maintenance']));
    const result = await new MultiAgentOrchestrator(f.tools, g.service).run({ case_id: f.id, pump_id: 'Pump-01', goal: '', execution_mode: 'llm_centric' });
    expect(result.tasks.map(t => t.assigned_agent)).toEqual(['diagnosis','maintenance','verification']);
    expect(result.tasks.find(t => t.assigned_agent === 'verification')!.tools_invoked).toContain('check_procurement_readiness');
    expect(result.status).toBe('blocked');
    expect(result.requires_human_approval).toBe(true);
  });

  test('a mid-dispatch interruption retains the accepted schedule before finalization', async () => {
    const sc = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', proposal(['diagnosis', 'maintenance']));
    await f.cases.reserve('Pump-01');
    await f.cases.save(f.id, f.cases.trace(f.id), 'menunggu_persetujuan', { pump_id: 'Pump-01', risk: 'tinggi' }, { risk: 'tinggi', summary: 'Await human approval' });
    const saves = jest.spyOn(f.cases, 'save');
    const orch = new MultiAgentOrchestrator(f.tools, g.service, f.cases);
    const input = { case_id: f.id, pump_id: 'Pump-01', goal: '', execution_mode: 'llm_centric' as const, use_llm_planner: true };
    const stop = jest.spyOn(orch as unknown as { runDiagnosisAgent: (...args: unknown[]) => Promise<never> }, 'runDiagnosisAgent')
      .mockRejectedValueOnce(new Error('fixture process interruption'));
    await expect(orch.run(input)).rejects.toThrow('fixture process interruption');
    stop.mockRestore();
    const checkpoint = await f.cases.get(f.id);
    expect(saves).toHaveBeenCalledWith(f.id, expect.anything(), 'menunggu_persetujuan', expect.anything(), expect.objectContaining({ risk: 'tinggi', summary: 'Await human approval' }));
    expect(checkpoint!.state.strategic_decisions[0].selected_specialists).toEqual(['diagnosis','maintenance']);
    const planner = jest.spyOn(g.service, 'generateRouted');
    const resumed = await orch.run({ ...input, investigation_id: checkpoint!.state.investigation_id });
    expect(resumed.tasks.map(t => t.assigned_agent)).toEqual(['diagnosis','maintenance','verification']);
    expect(planner.mock.calls.every(([, profile]) => profile?.agent_role !== 'orchestrator')).toBe(true);
    expect(resumed.requires_human_approval).toBe(true);
  });

  test.each([false, true])('unavailable readiness fails closed with procurement selected=%s', async selected => {
    const sc = SCENARIOS.find(s => s.name === 'abnormal_sensor')!;
    const f = fixture(structuredClone(sc)), g = gateway(sc, 'D', proposal(selected ? ['procurement'] : ['maintenance']));
    const original = jest.mocked(f.tools.call).getMockImplementation()!;
    jest.spyOn(f.tools, 'call').mockImplementation(async (name, args, inspection) => name === 'check_procurement_readiness'
      ? { error: 'fixture readiness unavailable' } : original(name, args, inspection));
    const result = await new MultiAgentOrchestrator(f.tools, g.service).run({ case_id: f.id, pump_id: 'Pump-01', goal: '', execution_mode: 'llm_centric' });
    expect(result.status).toBe('blocked');
    expect(result.requires_human_approval).toBe(true);
    expect(f.actions.some(a => WRITE_TOOLS.has(a.name))).toBe(false);
  });

});
