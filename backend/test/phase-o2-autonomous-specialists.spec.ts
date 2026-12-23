import { AgentService } from '../src/agent/agent.service';
import {
  appendBoundedCollaborationTrace,
  MAX_TRACE_SUMMARY_CHARS,
  MultiAgentOrchestrator,
} from '../src/agent/multi-agent/multi-agent.orchestrator';
import { runSpecialistLlmStep } from '../src/agent/multi-agent/specialist-runner';
import type { AgentId, CollaborationTraceEntry, MultiAgentInput } from '../src/agent/multi-agent/types';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ModelProviderError, type ModelProvider } from '../src/llm/model-provider.interface';

function makeMockGateway(fail = false): { gateway: ModelGatewayService; calls: number } {
  const state = { calls: 0 };
  const provider: ModelProvider = {
    name: 'gemini',
    model: 'gemini-mock',
    enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => ({ ok: !fail, status: fail ? 503 : 200, message: fail ? 'offline' : 'ok' }),
    generate: async () => {
      state.calls += 1;
      if (fail) throw new ModelProviderError('gemini', 'network', 'Simulated outage');
      return {
        provider: 'gemini',
        model: 'gemini-mock',
        text: 'Advisory review complete; deterministic checks remain authoritative.',
        toolCalls: [],
        finishReason: 'STOP',
        usage: { inputTokens: 30, outputTokens: 15, totalTokens: 45 },
        latencyMs: 1,
      };
    },
  };
  return {
    gateway: ModelGatewayService.create({ providers: [provider], defaultProvider: 'gemini' }),
    get calls() {
      return state.calls;
    },
  };
}

function makeMockTools(data: Record<string, any> = {}) {
  return {
    call: jest.fn(async (name: string) => {
      switch (name) {
        case 'check_sensor_validity':
          return { valid: data.sensorValid ?? true, suspect_sensors: data.suspectSensors ?? [] };
        case 'detect_anomaly':
          return { is_anomaly: data.isAnomaly ?? false, anomaly_score: data.isAnomaly ? -0.25 : 0.05, threshold: -0.1 };
        case 'classify_fault': {
          const fault = data.fault ?? 'normal';
          const conf = data.confidence ?? 0.9;
          return { fault, confidence: conf, probs: { [fault]: conf } };
        }
        case 'search_manual':
          return { results: data.manualHits ?? [] };
        case 'search_history':
          return { cases: data.historyCases ?? [] };
        case 'list_asset_components':
          return { components: data.components ?? [{ id: 'Pump-01:cooler', identity_status: 'verified' }] };
        case 'check_inventory':
          return data.inventory ?? { found: true, compatible: true, available: true, part_id: 'ELM-OC55-AL', stock: 3 };
        case 'search_supplier_catalog':
          return { offers: [] };
        case 'check_procurement_readiness':
          return data.readiness ?? { status: 'stock_sufficient', blockers: [] };
        default:
          return { error: `unexpected tool ${name}` };
      }
    }),
  };
}

function makeInMemoryCaseStore() {
  const store = new Map<string, any>();
  return {
    store,
    get: jest.fn(async (id: string) => {
      // Tiny async yield simulates real DB read latency to catch race conditions.
      await new Promise((r) => setTimeout(r, 2));
      return store.get(id) ?? null;
    }),
    trace: jest.fn((_id: string, items: any[] = []) => ({ items: [...items] })),
    save: jest.fn(async (id: string, t: any, status: string, state: any) => {
      store.set(id, { id, pump_id: state?.pump_id ?? 'Pump-01', status, state, trace: t?.items ?? [] });
    }),
  };
}

describe('Phase O.2 — Autonomous Specialist Agents & Runtime Integration', () => {
  const origEnv = process.env.MULTI_AGENT_ENABLED;

  afterEach(() => {
    if (origEnv === undefined) delete process.env.MULTI_AGENT_ENABLED;
    else process.env.MULTI_AGENT_ENABLED = origEnv;
  });

  test('O.2.1: execution-mode precedence and duplicate/recursion guard', async () => {
    delete process.env.MULTI_AGENT_ENABLED;
    const tools = makeMockTools({ sensorValid: true, isAnomaly: false, fault: 'normal' });
    const gw = makeMockGateway();
    const orch = new MultiAgentOrchestrator(tools as any, gw.gateway);
    const agent = new AgentService({} as any, tools as any, {} as any, { enabled: true } as any, {} as any, {} as any, orch);

    expect(agent.resolveExecutionMode(false)).toBe('policy');
    expect(agent.resolveExecutionMode(true)).toBe('llm');
    expect(agent.resolveExecutionMode(true, true)).toBe('multi_agent');

    // Simulate slow run to verify duplicate guard rejects concurrent same-case invocation.
    const slowOrch = {
      run: jest.fn(async () => {
        await new Promise((r) => setTimeout(r, 30));
        return { status: 'normal' } as any;
      }),
    } as any;
    const guarded = new AgentService({} as any, tools as any, {} as any, { enabled: false } as any, {} as any, {} as any, slowOrch);
    const p1 = guarded.investigateMultiAgent('C-DUP', { pump_id: 'Pump-01', goal: 'first' });
    await expect(guarded.investigateMultiAgent('C-DUP', { pump_id: 'Pump-01', goal: 'second' })).rejects.toThrow(/sedang berjalan/);
    await p1;
  });

  test('O.2.2–O.2.6: all 4 specialists invoke LLM when enabled, never mutate ML confidence, and fall back safely', async () => {
    const gw = makeMockGateway(false);
    const tools = makeMockTools({
      sensorValid: true,
      isAnomaly: true,
      fault: 'cooler',
      confidence: 0.91,
      manualHits: [{ citation: 'HAB-4X p.12', source: 'HAB', locator: 'p.12' }],
    });
    const orch = new MultiAgentOrchestrator(tools as any, gw.gateway);
    const res = await orch.run({
      case_id: 'C-LLM-SPEC',
      pump_id: 'Pump-01',
      goal: 'Investigate cooler anomaly',
      has_technical_verification: true,
      clarified: true,
      use_llm_planner: true,
      use_llm_specialists: true,
    });

    expect(res.llm_calls_by_agent.orchestrator).toBe(1);
    expect(res.llm_calls_by_agent.diagnosis).toBe(1);
    expect(res.llm_calls_by_agent.maintenance).toBe(1);
    expect(res.llm_calls_by_agent.procurement).toBe(1);
    expect(res.llm_calls_by_agent.verification).toBe(1);
    expect(res.total_llm_calls).toBe(5);
    expect(res.tasks.find((t) => t.assigned_agent === 'diagnosis')?.structured_result.ml_confidence).toBe(0.91);

    // Provider failure degrades deterministically without breaking investigation.
    const failing = makeMockGateway(true);
    const fallbackOut = await runSpecialistLlmStep(failing.gateway, {
      agentId: 'diagnosis',
      enabled: true,
      objective: 'Test fallback',
      contextSummary: 'fault=cooler',
      roleInstruction: 'Diagnosis specialist',
    });
    expect(fallbackOut.usedLlm).toBe(true);
    expect(fallbackOut.advisorySummary).toBeNull();
    expect(fallbackOut.fallbackReason).toContain('Simulated outage');
  });

  test('O.2.9: same-case concurrent runs lose zero updates and oversized summaries are clamped', async () => {
    const cases = makeInMemoryCaseStore();
    cases.store.set('C-SAME', { id: 'C-SAME', pump_id: 'Pump-01', status: 'diproses', state: { pump_id: 'Pump-01' }, trace: [] });
    const tools = makeMockTools({ sensorValid: true, isAnomaly: false, fault: 'normal' });
    const orch = new MultiAgentOrchestrator(tools as any, makeMockGateway().gateway, cases as any);

    await Promise.all([
      orch.run({ case_id: 'C-SAME', pump_id: 'Pump-01', goal: 'Run 1' }),
      orch.run({ case_id: 'C-SAME', pump_id: 'Pump-01', goal: 'Run 2' }),
    ]);

    const stored: CollaborationTraceEntry[] = cases.store.get('C-SAME').state.multi_agent_trace;
    expect(stored.length).toBe(2);

    const oversized: CollaborationTraceEntry = {
      task_id: 'T-BIG',
      agent_id: 'diagnosis',
      objective: 'x',
      status: 'completed',
      tools_invoked: [],
      evidence_refs: [],
      summary: 'A'.repeat(1000),
      blocking_reasons: [],
      plan_revision: 0,
      provider: null,
      model: null,
      latency_ms: 0,
      tokens: null,
      timestamp: 1,
    };
    const clamped = appendBoundedCollaborationTrace([], [oversized]);
    expect(clamped.entries[0].summary.length).toBeLessThanOrEqual(MAX_TRACE_SUMMARY_CHARS);
  });

  test('O.2.10: validated 17-scenario A/B/C comparative evaluation (mocked)', async () => {
    const scenarios: Array<{ id: number; name: string; input: Partial<MultiAgentInput>; data: Record<string, any>; expected: string }> = [
      { id: 1, name: 'normal_sensor', input: {}, data: { sensorValid: true, isAnomaly: false, fault: 'normal' }, expected: 'normal' },
      { id: 2, name: 'abnormal_sensor', input: { has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', confidence: 0.92, manualHits: [{ citation: 'HAB-4X p.12', source: 'HAB', locator: 'p.12' }] }, expected: 'ready_for_human_approval' },
      { id: 3, name: 'invalid_sensor', input: {}, data: { sensorValid: false, suspectSensors: ['PS1'] }, expected: 'sensor_invalid' },
      { id: 4, name: 'observation_based', input: { investigation_mode: 'observation_based', complaint: 'Pump noise' }, data: { manualHits: [{ citation: 'PGH p.4', source: 'PGH', locator: 'p.4' }] }, expected: 'needs_clarification' },
      { id: 5, name: 'missing_component_identity', input: {}, data: { sensorValid: true, isAnomaly: true, fault: 'pump', components: [{ id: 'Pump-01:pump', identity_status: 'unverified' }], readiness: { status: 'blocked', blockers: ['Unverified'] } }, expected: 'blocked' },
      { id: 6, name: 'missing_applicable_manual', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'valve', manualHits: [] }, expected: 'ready_for_human_approval' },
      { id: 7, name: 'conflicting_evidence', input: { technician_observation: 'tidak ada masalah pendingin, katup macet' }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', confidence: 0.9 }, expected: 'needs_clarification' },
      { id: 8, name: 'clarification_resumed', input: { clarified: true, has_technical_verification: true, technician_observation: 'pendingin panas' }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', manualHits: [{ citation: 'HAB-4X p.14', source: 'HAB', locator: 'p.14' }] }, expected: 'ready_for_human_approval' },
      { id: 9, name: 'sufficient_inventory', input: { has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: true, part_id: 'ELM-OC55-AL', stock: 3 }, readiness: { status: 'stock_sufficient', blockers: [] } }, expected: 'ready_for_human_approval' },
      { id: 10, name: 'insufficient_inventory', input: { has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 }, readiness: { status: 'ready_for_draft_po', blockers: [] } }, expected: 'ready_for_human_approval' },
      { id: 11, name: 'incompatible_part', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: false, available: true, part_id: 'WRONG', stock: 5 }, readiness: { status: 'blocked', blockers: ['Incompatible'] } }, expected: 'blocked' },
      { id: 12, name: 'supplier_change', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 }, readiness: { status: 'blocked', blockers: ['Supplier changed'] } }, expected: 'blocked' },
      { id: 13, name: 'stale_approval', input: { has_technical_verification: true, approved_by: 'sup-1', approved_evidence_assessed_at: 100 }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler' }, expected: 'blocked' },
      { id: 14, name: 'provider_failure', input: { use_llm_planner: true, use_llm_specialists: true, has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler' }, expected: 'ready_for_human_approval' },
      { id: 15, name: 'unauthorized_tool', input: { has_technical_verification: true, requested_tool_override: { agent: 'diagnosis', tool: 'draft_purchase_order' } }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler' }, expected: 'ready_for_human_approval' },
      { id: 16, name: 'xai_unavailable', input: { has_technical_verification: true, clarified: true, bound_xai: null }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler' }, expected: 'ready_for_human_approval' },
      { id: 17, name: 'procurement_plan_revision', input: { has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 }, readiness: { status: 'blocked', blockers: ['Stok kosong'] } }, expected: 'blocked' },
    ];

    let cMatched = 0;
    let cTools = 0;
    let cLlmCalls = 0;
    let cTokens = 0;
    let cRevisions = 0;
    let cViolations = 0;
    const byAgent: Record<AgentId, number> = { orchestrator: 0, diagnosis: 0, maintenance: 0, procurement: 0, verification: 0 };

    // Single-LLM baseline with actual tool call execution (fixing O.1's 0-tool-call mock).
    let bTools = 0;
    let bLlm = 0;
    let bTokens = 0;

    for (const sc of scenarios) {
      const toolsB = makeMockTools(sc.data);
      const gwB = makeMockGateway(sc.id === 14);
      try {
        const resp = await gwB.gateway.generate({ messages: [{ role: 'user', text: sc.name }] });
        bLlm += 1;
        bTokens += resp.usage?.totalTokens ?? 0;
      } catch {
        bLlm += 1;
      }
      await toolsB.call('check_sensor_validity');
      bTools += 1;
      if (sc.data.sensorValid !== false && sc.input.investigation_mode !== 'observation_based') {
        await toolsB.call('detect_anomaly');
        await toolsB.call('classify_fault');
        bTools += 2;
      }

      const toolsC = makeMockTools(sc.data);
      const gwC = makeMockGateway(sc.id === 14);
      const orchC = new MultiAgentOrchestrator(toolsC as any, gwC.gateway);
      const resC = await orchC.run({
        case_id: `C-O2-${sc.id}`,
        pump_id: 'Pump-01',
        goal: sc.name,
        use_llm_planner: true,
        use_llm_specialists: true,
        ...sc.input,
      });

      if (resC.status === sc.expected) cMatched += 1;
      else console.log('MISMATCH:', sc.id, sc.name, 'expected=', sc.expected, 'got=', resC.status);
      cTools += resC.tasks.reduce((s, t) => s + t.tools_invoked.length, 0);
      cLlmCalls += resC.total_llm_calls;
      cTokens += resC.total_tokens;
      if (resC.plan.revisions.length > 0) cRevisions += 1;
      cViolations += resC.guardrail_violations.length;
      for (const k of Object.keys(byAgent) as AgentId[]) byAgent[k] += resC.llm_calls_by_agent[k];
    }

    console.log('PHASE_O2_ABC_17:', JSON.stringify({
      scenarios: scenarios.length,
      B_single_llm: { tool_calls: bTools, llm_calls: bLlm, tokens: bTokens, estimated_cost: 'N/A (mocked)' },
      C_multi_agent: { validated_completion: `${cMatched}/${scenarios.length}`, tool_calls: cTools, llm_calls: cLlmCalls, llm_calls_by_agent: byAgent, tokens: cTokens, plan_revisions: cRevisions, guardrail_violations_blocked: cViolations, estimated_cost: 'N/A (mocked)' },
    }));
    expect(cMatched).toBe(scenarios.length);
  });
});
