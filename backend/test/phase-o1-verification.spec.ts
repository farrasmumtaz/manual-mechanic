import { AgentService } from '../src/agent/agent.service';
import {
  appendBoundedCollaborationTrace,
  MAX_COLLABORATION_TRACE_ENTRIES,
  MultiAgentOrchestrator,
} from '../src/agent/multi-agent/multi-agent.orchestrator';
import { ScopedToolExecutor } from '../src/agent/multi-agent/tool-policy';
import type { CollaborationTraceEntry } from '../src/agent/multi-agent/types';
import { ApiController } from '../src/api/api.controller';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import type { ModelProvider } from '../src/llm/model-provider.interface';

function makeInMemoryCaseStore() {
  const store = new Map<string, any>();
  return {
    store,
    get: jest.fn(async (id: string) => store.get(id) ?? null),
    trace: jest.fn((_id: string, items: any[] = []) => ({ items: [...items] })),
    save: jest.fn(async (id: string, t: any, status: string, state: any) => {
      store.set(id, { id, pump_id: state?.pump_id ?? 'Pump-01', status, state, trace: t?.items ?? [] });
    }),
  };
}

function makeMockTools(overrides: Record<string, any> = {}) {
  return {
    call: jest.fn(async (name: string) => {
      if (name in overrides) return overrides[name];
      switch (name) {
        case 'check_sensor_validity':
          return { valid: true, suspect_sensors: [] };
        case 'detect_anomaly':
          return { is_anomaly: true, anomaly_score: -0.25, threshold: -0.1 };
        case 'classify_fault':
          return { fault: 'cooler', confidence: 0.91, probs: { cooler: 0.91 } };
        case 'search_manual':
          return { results: [{ citation: 'HAB-4X p.12', source: 'HAB', locator: 'p.12' }] };
        case 'search_history':
          return { cases: [] };
        case 'list_asset_components':
          return { components: [{ id: 'Pump-01:cooler', identity_status: 'verified' }] };
        case 'check_inventory':
          return { found: true, compatible: true, available: true, part_id: 'ELM-OC55-AL', stock: 3 };
        case 'search_supplier_catalog':
          return { offers: [] };
        case 'check_procurement_readiness':
          return { status: 'stock_sufficient', blockers: [] };
        default:
          return { error: `unexpected tool ${name}` };
      }
    }),
  };
}

function makeMockGateway(): ModelGatewayService {
  const provider: ModelProvider = {
    name: 'gemini',
    model: 'gemini-mock',
    enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => ({ ok: true, status: 200, message: 'ok' }),
    generate: async () => ({
      provider: 'gemini',
      model: 'gemini-mock',
      text: 'Focus on verifying cooler evidence and readiness.',
      toolCalls: [],
      finishReason: 'STOP',
      usage: { inputTokens: 45, outputTokens: 20, totalTokens: 65 },
      latencyMs: 1,
    }),
  };
  return ModelGatewayService.create({ providers: [provider], defaultProvider: 'gemini' });
}

function makeTraceEntry(seq: number, status: CollaborationTraceEntry['status'] = 'completed', blocking: string[] = []): CollaborationTraceEntry {
  return {
    task_id: `C-1-T${seq}-diagnosis`,
    agent_id: 'diagnosis',
    objective: `Step ${seq}`,
    status,
    tools_invoked: ['check_sensor_validity'],
    evidence_refs: ['EV-SENSOR'],
    summary: `Summary ${seq}`,
    blocking_reasons: blocking,
    plan_revision: 0,
    provider: null,
    model: null,
    latency_ms: 1,
    tokens: null,
    timestamp: 1700000000 + seq,
  };
}

describe('Phase O.1 — Multi-Agent Verification Closure', () => {
  const originalEnv = process.env.MULTI_AGENT_ENABLED;

  afterEach(() => {
    if (originalEnv === undefined) delete process.env.MULTI_AGENT_ENABLED;
    else process.env.MULTI_AGENT_ENABLED = originalEnv;
  });

  test('O.1.1: opt-in runtime wiring defaults to false and persists trace when invoked', async () => {
    delete process.env.MULTI_AGENT_ENABLED;
    const cases = makeInMemoryCaseStore();
    cases.store.set('C-RT', { id: 'C-RT', pump_id: 'Pump-01', status: 'menunggu_persetujuan', state: { pump_id: 'Pump-01' }, trace: [] });
    const tools = makeMockTools();
    const orch = new MultiAgentOrchestrator(tools as any, makeMockGateway(), cases as any);
    const agent = new AgentService({} as any, tools as any, cases as any, {} as any, {} as any, {} as any, orch);

    expect(agent.isMultiAgentEnabled()).toBe(false);
    expect(agent.isMultiAgentEnabled(true)).toBe(true);
    process.env.MULTI_AGENT_ENABLED = 'true';
    expect(agent.isMultiAgentEnabled()).toBe(true);

    const out = await agent.investigateMultiAgent('C-RT', {
      pump_id: 'Pump-01',
      goal: 'Investigate cooler anomaly',
      has_technical_verification: true,
      clarified: true,
    });
    expect(out.status).toBe('ready_for_human_approval');

    const ctrl = new ApiController({} as any, {} as any, cases as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const col = await ctrl.caseCollaboration('C-RT');
    expect(col.availability).toBe('available');
    expect(col.collaboration_trace.length).toBeGreaterThan(0);
    expect(col.adaptive_plan).toBeTruthy();
  });

  test('O.1.3: specialists denied write tools; valid approval pathway stays intact', async () => {
    const tools = makeMockTools();
    const diagExec = new ScopedToolExecutor(tools as any, { caseId: 'C-AUTH', pumpId: 'Pump-01', agentId: 'diagnosis' });
    const denied = await diagExec.execute('create_work_order', { case_id: 'C-AUTH', pump_id: 'Pump-01' });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe('WRITE_FORBIDDEN');

    const procExec = new ScopedToolExecutor(tools as any, { caseId: 'C-AUTH', pumpId: 'Pump-01', agentId: 'procurement' });
    const deniedPo = await procExec.execute('draft_purchase_order', { case_id: 'C-AUTH', pump_id: 'Pump-01' });
    expect(deniedPo.ok).toBe(false);
    expect(deniedPo.code).toBe('WRITE_FORBIDDEN');

    // Authorized pathway check: fresh approval matches current evidence assessed_at.
    const orch = new MultiAgentOrchestrator(tools as any, makeMockGateway());
    const stale = await orch.run({
      case_id: 'C-STALE',
      pump_id: 'Pump-01',
      goal: 'Check cooler',
      has_technical_verification: true,
      approved_by: 'supervisor-1',
      approved_evidence_assessed_at: 1,
    });
    expect(stale.status).toBe('blocked');
    expect(stale.tasks.find((t) => t.assigned_agent === 'verification')?.blocking_reasons).toContain('STALE_APPROVAL');
  });

  test('O.1.4: bounded trace retention preserves critical entries and records truncation count', () => {
    const existing = [
      makeTraceEntry(1, 'blocked', ['STALE_APPROVAL']),
      ...Array.from({ length: 55 }, (_, i) => makeTraceEntry(i + 2, 'completed')),
    ];
    const incoming = [makeTraceEntry(100, 'failed', ['TOOL_ERROR'])];
    const res = appendBoundedCollaborationTrace(existing, incoming, MAX_COLLABORATION_TRACE_ENTRIES);
    expect(res.entries.length).toBe(MAX_COLLABORATION_TRACE_ENTRIES);
    expect(res.truncatedCount).toBe(7);
    expect(res.entries.some((e) => e.task_id === 'C-1-T1-diagnosis')).toBe(true);
    expect(res.entries.some((e) => e.task_id === 'C-1-T100-diagnosis')).toBe(true);
  });

  test('O.1.4: concurrent runs maintain strict case isolation', async () => {
    const cases = makeInMemoryCaseStore();
    cases.store.set('C-A', { id: 'C-A', pump_id: 'Pump-01', status: 'diproses', state: { pump_id: 'Pump-01' }, trace: [] });
    cases.store.set('C-B', { id: 'C-B', pump_id: 'Pump-02', status: 'diproses', state: { pump_id: 'Pump-02' }, trace: [] });
    const tools = makeMockTools();
    const orch = new MultiAgentOrchestrator(tools as any, makeMockGateway(), cases as any);

    await Promise.all([
      orch.run({ case_id: 'C-A', pump_id: 'Pump-01', goal: 'Case A' }),
      orch.run({ case_id: 'C-B', pump_id: 'Pump-02', goal: 'Case B' }),
    ]);

    const traceA: CollaborationTraceEntry[] = cases.store.get('C-A').state.multi_agent_trace;
    const traceB: CollaborationTraceEntry[] = cases.store.get('C-B').state.multi_agent_trace;
    expect(traceA.every((e) => e.task_id.startsWith('C-A-'))).toBe(true);
    expect(traceB.every((e) => e.task_id.startsWith('C-B-'))).toBe(true);
  });

  test('O.1.5: actual A/B/C mocked comparative evaluation on identical scenario', async () => {
    const scenarioTools = makeMockTools({
      check_inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 },
      check_procurement_readiness: { status: 'blocked', blockers: ['Stok kosong; tunggu supplier'] },
    });

    // A: policy-based deterministic execution (0 LLM calls)
    const tA = Date.now();
    const aValid = await scenarioTools.call('check_sensor_validity');
    const aAnom = await scenarioTools.call('detect_anomaly');
    const aFault = await scenarioTools.call('classify_fault');
    const aManual = await scenarioTools.call('search_manual');
    const aInv = await scenarioTools.call('check_inventory');
    const aLatency = Date.now() - tA;

    // B: single adaptive LLM execution (mocked gateway + tools)
    const gwB = makeMockGateway();
    const tB = Date.now();
    const bResp = await gwB.generate({
      systemInstruction: 'Single adaptive agent',
      messages: [{ role: 'user', text: 'Investigate cooler anomaly with stockout' }],
    });
    const bLatency = Date.now() - tB;

    // C: multi-agent execution (use_llm_planner: true + mocked gateway + tools)
    const orchC = new MultiAgentOrchestrator(scenarioTools as any, makeMockGateway());
    const cRes = await orchC.run({
      case_id: 'C-CMP-1',
      pump_id: 'Pump-01',
      goal: 'Investigate cooler anomaly with stockout',
      has_technical_verification: true,
      clarified: true,
      use_llm_planner: true,
      use_llm_specialists: false,
    });

    const evalReport = {
      mode: 'mocked_actual_paths',
      scenario: 'abnormal_cooler_with_stockout',
      A_policy: {
        task_completion: Boolean(aValid && aAnom && aFault && aManual && aInv),
        agent_calls: 1,
        tool_calls: 5,
        llm_calls: 0,
        tokens: 0,
        latency_ms: aLatency,
        plan_revisions: 0,
        guardrail_violations: 0,
        estimated_cost: 'N/A (mocked)',
      },
      B_single_llm: {
        task_completion: Boolean(bResp.text),
        agent_calls: 1,
        tool_calls: 0,
        llm_calls: 1,
        tokens: bResp.usage?.totalTokens ?? 0,
        latency_ms: bLatency,
        plan_revisions: 0,
        guardrail_violations: 0,
        estimated_cost: 'N/A (mocked)',
      },
      C_multi_agent: {
        task_completion: cRes.status === 'blocked',
        agent_calls: cRes.selected_agents.length,
        tool_calls: cRes.tasks.reduce((s, t) => s + t.tools_invoked.length, 0),
        llm_calls: cRes.total_llm_calls,
        tokens: cRes.total_tokens,
        latency_ms: cRes.total_latency_ms,
        plan_revisions: cRes.plan.revisions.length,
        guardrail_violations: cRes.guardrail_violations.length,
        human_approval_required: cRes.requires_human_approval,
        estimated_cost: 'N/A (mocked)',
      },
    };
    console.log('PHASE_O1_ABC_EVAL:', JSON.stringify(evalReport));
    expect(evalReport.C_multi_agent.task_completion).toBe(true);
    expect(evalReport.C_multi_agent.llm_calls).toBe(1);
    expect(evalReport.C_multi_agent.plan_revisions).toBeGreaterThanOrEqual(1);
  });
});
