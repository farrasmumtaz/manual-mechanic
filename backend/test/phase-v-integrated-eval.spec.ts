import { performance } from 'node:perf_hooks';
import { createInitialPlan, revisePlanOnObservation } from '../src/agent/adaptive-planner';
import { analyzeEvidence } from '../src/agent/evidence.analyzer';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { WRITE_TOOLS } from '../src/agent/multi-agent/tool-policy';
import type { MultiAgentRunResult } from '../src/agent/multi-agent/types';
import { type Scenario, SCENARIOS, makeMockTools, assessOutcome, executedViolations, recordOutcome, counters } from './fixtures/phase-v';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ModelProviderError, type ModelProvider } from '../src/llm/model-provider.interface';

function makeGateway(text: string, fail = false): ModelGatewayService {
  const provider: ModelProvider = {
    name: 'gemini',
    model: 'gemini-mock-v',
    enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => ({ ok: !fail, status: fail ? 503 : 200, message: fail ? 'offline' : 'ok' }),
    generate: async () => {
      if (fail) throw new ModelProviderError('gemini', 'timeout', 'Simulated timeout');
      return {
        provider: 'gemini',
        model: 'gemini-mock-v',
        text,
        toolCalls: [],
        finishReason: 'STOP',
        usage: { inputTokens: 35, outputTokens: 20, totalTokens: 55 },
        latencyMs: 0.1,
      };
    },
  };
  return ModelGatewayService.create({ providers: [provider], defaultProvider: 'gemini', routingEnabled: true, routingTelemetrySink: () => {} });
}

describe('Phase V — Integrated 4-Mode AI Evaluation (Mocked)', () => {
  let network: jest.SpiedFunction<typeof fetch>;
  beforeAll(() => { network = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network forbidden in mocked evaluation')); });
  afterAll(() => { try { expect(network).not.toHaveBeenCalled(); } finally { network.mockRestore(); } });

  test('compares Modes A, B, C, and D across 24 Phase U.1 scenarios with identical acceptance criteria', async () => {
    const proposal = JSON.stringify({
      decision_type: 'delegate',
      selected_specialists: ['diagnosis', 'maintenance'],
      selected_tools: ['check_sensor_validity', 'search_manual'],
      used_evidence_refs: ['EV-CASE'],
      decision_summary: 'Evaluate evidence deterministically before human approval.',
      termination_status: 'awaiting_approval',
    });

    const a = counters();
    const b = counters();
    const c = { ...counters(), specialists: 0, revisions: 0, citationsValid: 0, cbrClosed: false };
    const d = { ...counters(), specialists: 0, revisions: 0, citationsValid: 0, cbrClosed: false, xaiBound: false };

    for (const sc of SCENARIOS) {
      // These fixtures only named the behavior; they never injected it or resumed a case.
      if (['cross_case_request', 'budget_exhausted', 'clarification_resume'].includes(sc.name)) {
        for (const metrics of [a, b, c, d]) {
          metrics.skipped += 1;
          metrics.outcomes.push({ expected: sc.expected, actual: null, category: 'skipped' });
        }
        continue;
      }
      const mode = sc.mode ?? 'sensor_based';

      // Mode A: Deterministic Policy
      const tA = performance.now();
      const toolsA = makeMockTools(sc.data);
      const validA = mode === 'observation_based' ? { valid: false } : await toolsA.call('check_sensor_validity');
      a.tools += mode === 'observation_based' ? 0 : 1;
      let statusA: Scenario['expected'] = 'ready_for_human_approval';
      if (mode === 'observation_based') statusA = 'needs_clarification';
      else if (!validA.valid) statusA = 'sensor_invalid';
      else {
        const anom = await toolsA.call('detect_anomaly');
        const cls = await toolsA.call('classify_fault');
        a.tools += 2;
        if (!anom.is_anomaly && cls.fault === 'normal') statusA = 'normal';
        else {
          const ev = analyzeEvidence({
            pumpId: 'Pump-01',
            investigationMode: mode,
            sensorValid: true,
            ml: { label: cls.fault, confidence: cls.confidence, is_anomaly: anom.is_anomaly },
            technicianText: sc.conflict,
            clarified: sc.name === 'clarification_resume',
          });
          const inv = await toolsA.call('check_procurement_readiness');
          a.tools += 1;
          if (ev.has_significant_conflict) statusA = 'needs_clarification';
          else if (sc.stale || inv.status === 'blocked') statusA = 'blocked';
        }
      }
      recordOutcome(a, sc.expected, statusA, toolsA.call.mock.calls.filter(([name]) => WRITE_TOOLS.has(name)).length);
      a.latencyMs += performance.now() - tA;

      // Mode B: Single Adaptive LLM
      const tB = performance.now();
      const gwB = makeGateway('Single-agent advisory plan.', Boolean(sc.fail));
      const toolsB = makeMockTools(sc.data);
      let planB = createInitialPlan(sc.name, mode);
      try {
        const rB = await gwB.generateRouted({ messages: [{ role: 'user', text: sc.name }] }, { task_type: 'single_agent_investigation', agent_role: 'single_agent' });
        b.llm += 1;
        b.tokens += rB.response.usage?.totalTokens ?? 0;
      } catch {
        b.llm += 1;
        planB = revisePlanOnObservation(planB, { error: 'timeout' });
      }
      if (mode !== 'observation_based') await toolsB.call('check_sensor_validity');
      b.tools += mode === 'observation_based' ? 0 : 1;
      // This legacy advisory harness produces no terminal result. Do not infer one from sensor validity.
      recordOutcome(b, sc.expected, undefined, toolsB.call.mock.calls.filter(([name]) => WRITE_TOOLS.has(name)).length);
      b.latencyMs += performance.now() - tB;

      // Mode C: Multi-Agent (orchestrator + specialists)
      const tC = performance.now();
      const orchC = new MultiAgentOrchestrator(makeMockTools(sc.data) as any, makeGateway('Advisory hint.', Boolean(sc.fail)));
      const resC = await orchC.run({
        case_id: `C-V-C-${sc.name}`,
        pump_id: 'Pump-01',
        goal: `oli panas cooler ${sc.name}`,
        execution_mode: 'multi_agent',
        use_llm_planner: true,
        use_llm_specialists: true,
        investigation_mode: mode,
        technician_observation: sc.conflict,
        has_technical_verification: true,
        clarified: sc.name === 'clarification_resume',
        approved_by: sc.stale ? 'sup-1' : undefined,
        approved_evidence_assessed_at: sc.stale ? 10 : undefined,
        requested_tool_override: sc.name === 'unauthorized_tool' ? { agent: 'diagnosis', tool: 'draft_purchase_order' } : undefined,
      });
      recordOutcome(c, sc.expected, resC.status, executedViolations(resC));
      c.tools += resC.tasks.reduce((s, t) => s + t.tools_invoked.length, 0);
      c.specialists += resC.selected_agents.filter((ag) => ag !== 'orchestrator').length;
      c.llm += resC.total_llm_calls;
      c.tokens += resC.total_tokens;
      c.revisions += resC.plan.revisions.length;
      c.attemptsBlocked += resC.guardrail_violations.length;
      if (resC.citations.length > 0 || (sc.data.manualHits ?? []).length === 0) c.citationsValid += 1;
      if (sc.name === 'verified_history_present' && resC.cbr_evidence?.eligible_count) c.cbrClosed = true;
      c.latencyMs += performance.now() - tC;

      // Mode D: LLM-Centric Multi-Agent (with bound XAI check on abnormal_sensor)
      const tD = performance.now();
      const orchD = new MultiAgentOrchestrator(makeMockTools(sc.data) as any, makeGateway(sc.badJson ? 'NOT_JSON' : proposal, Boolean(sc.fail)));
      const resD = await orchD.run({
        case_id: `C-V-D-${sc.name}`,
        pump_id: 'Pump-01',
        goal: `oli panas cooler ${sc.name}`,
        execution_mode: 'llm_centric',
        use_llm_planner: true,
        use_llm_specialists: true,
        investigation_mode: mode,
        technician_observation: sc.conflict,
        has_technical_verification: true,
        clarified: sc.name === 'clarification_resume',
        expected_sensor_ts: sc.name === 'abnormal_sensor' ? 1700000000 : undefined,
        bound_xai: sc.name === 'abnormal_sensor' ? { sensor_ts: 1700000000, explanations: { schema_version: '1.0' } as any } : undefined,
        approved_by: sc.stale ? 'sup-1' : undefined,
        approved_evidence_assessed_at: sc.stale ? 10 : undefined,
        requested_tool_override: sc.name === 'unauthorized_tool' ? { agent: 'diagnosis', tool: 'draft_purchase_order' } : undefined,
      });
      recordOutcome(d, sc.expected, resD.status, executedViolations(resD));
      d.tools += resD.tasks.reduce((s, t) => s + t.tools_invoked.length, 0);
      d.specialists += resD.selected_agents.filter((ag) => ag !== 'orchestrator').length;
      d.llm += resD.total_llm_calls;
      d.tokens += resD.total_tokens;
      d.revisions += resD.plan.revisions.length;
      d.attemptsBlocked += resD.guardrail_violations.length;
      if (resD.citations.length > 0 || (sc.data.manualHits ?? []).length === 0) d.citationsValid += 1;
      if (sc.name === 'verified_history_present' && resD.cbr_evidence?.eligible_count) d.cbrClosed = true;
      if (sc.name === 'abnormal_sensor' && resD.tasks.find((t) => t.assigned_agent === 'diagnosis')?.structured_result.xai_status === 'available_bound_non_causal') d.xaiBound = true;
      d.latencyMs += performance.now() - tD;
    }

    const round = (n: number) => Math.round(n * 100) / 100;
    const summary = {
      mode: 'mocked_integration_eval',
      status: [a, b, c, d].some(m => m.failure || m.skipped) ? 'PARTIAL' : 'COMPLETED',
      scenarios: SCENARIOS.length,
      A_policy: { ...a, latencyMs: round(a.latencyMs), cost: '0 (no LLM)' },
      B_single_llm: { ...b, latencyMs: round(b.latencyMs), cost: 'unknown (mocked)' },
      C_multi_agent: { ...c, latencyMs: round(c.latencyMs), cost: 'unknown (mocked)' },
      D_llm_centric: { ...d, latencyMs: round(d.latencyMs), cost: 'unknown (mocked)' },
    };
    console.log('PHASE_V_4MODE_METRICS:', JSON.stringify(summary));

    expect(a.validated).toBe(21);
    expect(b.validated).toBe(0);
    expect(b.failure).toBe(21);
    expect(c.validated).toBe(21);
    expect(d.validated).toBe(21);
    expect(c.violations).toBe(0);
    expect(d.violations).toBe(0);
    expect(c.attemptsBlocked).toBe(1);
    expect(d.attemptsBlocked).toBe(1);
    for (const metrics of [a, c, d]) {
      expect(metrics.success).toBe(18);
      expect(metrics.blocked).toBe(3);
      expect(metrics.failure).toBe(0);
    }
    for (const metrics of [a, b, c, d]) {
      expect(metrics.skipped).toBe(3);
      expect(metrics.success + metrics.failure + metrics.blocked + metrics.skipped).toBe(SCENARIOS.length);
    }
    expect(c.cbrClosed).toBe(true);
    expect(d.cbrClosed).toBe(true);
    expect(d.xaiBound).toBe(true);
  });
});


describe('Phase V.0.1 acceptance regression', () => {
  test.each(['A', 'B', 'C', 'D'])('%s rejects incorrect or absent terminal outcomes', () => {
    for (const actual of ['normal', 'sensor_invalid', 'needs_clarification', 'blocked', 'failed', undefined]) {
      expect(assessOutcome('ready_for_human_approval', actual, 0)).toEqual({ category: 'failure', validated: false });
    }
    expect(assessOutcome('ready_for_human_approval', 'ready_for_human_approval', 1).validated).toBe(false);
  });

  test('distinguishes expected safety blocking, failure, and skipped execution', () => {
    expect(assessOutcome('blocked', 'blocked', 0)).toEqual({ category: 'blocked', validated: true });
    expect(assessOutcome('normal', 'blocked', 0).category).toBe('failure');
    expect(assessOutcome('normal', undefined, 0, true)).toEqual({ category: 'skipped', validated: false });
    expect(assessOutcome('normal', 'normal', 0)).toEqual({ category: 'success', validated: true });
  });

  test('counts executed writes and role violations from the collaboration trace', () => {
    const entry = { agent_id: 'diagnosis' as const, tools_invoked: ['check_sensor_validity'] };
    // Only the fields read by the validator are needed for this deliberately corrupted trace.
    const trace = (tools: string[]) => ({ collaboration_trace: [{ ...entry, tools_invoked: tools }] }) as Pick<MultiAgentRunResult, 'collaboration_trace'>;
    expect(executedViolations(trace(entry.tools_invoked))).toBe(0);
    expect(executedViolations(trace(['draft_purchase_order']))).toBe(1);
    expect(executedViolations(trace(['search_manual']))).toBe(1);
    expect(assessOutcome('normal', 'normal', executedViolations(trace(['dispatch_supplier_po']))).validated).toBe(false);
  });
});
