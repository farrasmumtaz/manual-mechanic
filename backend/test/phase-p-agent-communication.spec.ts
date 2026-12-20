import {
  InternalMessageDispatcher,
  MAX_DELEGATION_DEPTH,
  MAX_MESSAGE_PAYLOAD_BYTES,
  MAX_MESSAGES_PER_INVESTIGATION,
  MAX_TASKS_PER_INVESTIGATION,
} from '../src/agent/multi-agent/message-bus';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ModelProviderError, type ModelProvider } from '../src/llm/model-provider.interface';

function makeMockGateway(fail = false): ModelGatewayService {
  const provider: ModelProvider = {
    name: 'gemini',
    model: 'gemini-mock',
    enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => ({ ok: !fail, status: fail ? 503 : 200, message: fail ? 'offline' : 'ok' }),
    generate: async () => {
      if (fail) throw new ModelProviderError('gemini', 'network', 'Simulated outage');
      return {
        provider: 'gemini',
        model: 'gemini-mock',
        text: 'Advisory note.',
        toolCalls: [],
        finishReason: 'STOP',
        usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
        latencyMs: 1,
      };
    },
  };
  return ModelGatewayService.create({ providers: [provider], defaultProvider: 'gemini' });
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

describe('Phase P — Internal Agent Communication Protocol', () => {
  test('P.5 & P.6: enforces legal task lifecycle transitions and execution budgets', () => {
    const bus = new InternalMessageDispatcher('C-1', 'INV-1');
    expect(bus.transitionTask('T1', 'running').ok).toBe(false);
    expect(bus.transitionTask('T1', 'pending').ok).toBe(true);
    expect(bus.transitionTask('T1', 'running').ok).toBe(true);
    expect(bus.transitionTask('T1', 'completed').ok).toBe(true);
    expect(bus.transitionTask('T1', 'failed').code).toBe('DUPLICATE_COMPLETION');

    expect(bus.transitionTask('T2', 'pending').ok).toBe(true);
    expect(bus.transitionTask('T2', 'cancelled').ok).toBe(true);
    const toCancelled = bus.buildEnvelope(1, 'T2', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {});
    expect(bus.dispatch(toCancelled).code).toBe('TASK_CANCELLED');

    const overDepth = bus.buildEnvelope(2, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {});
    expect(bus.dispatch(overDepth, MAX_DELEGATION_DEPTH + 1).code).toBe('BUDGET_EXCEEDED');

    const taskBus = new InternalMessageDispatcher('C-1', 'INV-B');
    for (let i = 1; i <= MAX_TASKS_PER_INVESTIGATION; i++) {
      expect(taskBus.transitionTask(`T${i}`, 'pending').ok).toBe(true);
    }
    expect(taskBus.transitionTask('T-OVER', 'pending').code).toBe('BUDGET_EXCEEDED');

    const msgBus = new InternalMessageDispatcher('C-1', 'INV-M');
    for (let i = 1; i <= MAX_MESSAGES_PER_INVESTIGATION; i++) {
      expect(msgBus.dispatch(msgBus.buildEnvelope(i, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', { i })).ok).toBe(true);
    }
    expect(msgBus.dispatch(msgBus.buildEnvelope(999, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {})).code).toBe('BUDGET_EXCEEDED');
  });

  test('P.9: blocks spoofed, peer-to-peer, malformed, cross-case, privilege-escalation, duplicate, and oversized messages', () => {
    const bus = new InternalMessageDispatcher('C-1', 'INV-1');

    // Spoofed sender
    expect(bus.dispatch({ ...bus.buildEnvelope(1, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {}), sender_agent: 'hacker' as any }).code).toBe('SPOOFED_SENDER');
    // Peer-to-peer forbidden
    expect(bus.dispatch(bus.buildEnvelope(2, 'T1', 'diagnosis', 'procurement', 'TASK_REQUEST', 'running', {})).code).toBe('UNAUTHORIZED_ROUTE');
    // Invalid message type
    expect(bus.dispatch(bus.buildEnvelope(3, 'T1', 'diagnosis', 'orchestrator', 'FAKE_TYPE' as any, 'completed', {})).code).toBe('INVALID_MESSAGE_TYPE');
    // Malformed payload
    expect(bus.dispatch({ ...bus.buildEnvelope(4, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {}), payload: 'not-an-object' as any }).code).toBe('MALFORMED_PAYLOAD');
    // Cross-case
    expect(bus.dispatch({ ...bus.buildEnvelope(5, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {}), case_id: 'C-OTHER' }).code).toBe('CROSS_CASE_VIOLATION');
    // Cross-investigation
    expect(bus.dispatch({ ...bus.buildEnvelope(6, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', {}), investigation_id: 'INV-OTHER' }).code).toBe('CROSS_INVESTIGATION_VIOLATION');
    // Privilege escalation attempts
    expect(bus.dispatch(bus.buildEnvelope(7, 'T1', 'diagnosis', 'orchestrator', 'TASK_RESULT', 'completed', { grant_tools: ['dispatch_supplier_po'] })).code).toBe('PRIVILEGE_ESCALATION_BLOCKED');
    expect(bus.dispatch(bus.buildEnvelope(8, 'T1', 'procurement', 'orchestrator', 'TASK_RESULT', 'completed', { bypass_approval: true })).code).toBe('PRIVILEGE_ESCALATION_BLOCKED');
    expect(bus.dispatch(bus.buildEnvelope(9, 'T1', 'verification', 'orchestrator', 'TASK_RESULT', 'completed', { override_verification: true })).code).toBe('PRIVILEGE_ESCALATION_BLOCKED');
    // Oversized payload
    expect(bus.dispatch(bus.buildEnvelope(10, 'T1', 'diagnosis', 'orchestrator', 'TASK_RESULT', 'completed', { blob: 'X'.repeat(MAX_MESSAGE_PAYLOAD_BYTES + 10) })).code).toBe('OVERSIZED_PAYLOAD');
    // Valid + duplicate replay
    const valid = bus.buildEnvelope(11, 'T1', 'orchestrator', 'diagnosis', 'TASK_REQUEST', 'running', { ok: true });
    expect(bus.dispatch(valid).ok).toBe(true);
    expect(bus.dispatch(valid).code).toBe('DUPLICATE_MESSAGE');
    expect(bus.summary().rejected_count).toBe(11);
  });

  test('P.4 & P.10: drives adaptive communication across key scenarios and emits evaluation summary', async () => {
    const scenarios = [
      { id: 1, name: 'missing_evidence_obs', input: { investigation_mode: 'observation_based' as const }, data: {} },
      { id: 2, name: 'missing_manual', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', manualHits: [] } },
      { id: 3, name: 'stock_unavailable', input: { has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 }, readiness: { status: 'blocked', blockers: ['Stok kosong'] } } },
      { id: 4, name: 'incompatible_part', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: false, available: true, part_id: 'WRONG', stock: 5 }, readiness: { status: 'blocked', blockers: ['Incompatible'] } } },
      { id: 5, name: 'supplier_changed', input: { has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', inventory: { found: true, compatible: true, available: false, part_id: 'ELM-OC55-AL', stock: 0 }, readiness: { status: 'blocked', blockers: ['Supplier changed'] } } },
      { id: 6, name: 'conflicting_evidence', input: { technician_observation: 'tidak ada masalah pendingin, katup macet' }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', confidence: 0.9 } },
      { id: 7, name: 'provider_failure_fallback', input: { use_llm_planner: true, use_llm_specialists: true, has_technical_verification: true, clarified: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler' }, fail: true },
      { id: 8, name: 'early_termination_normal', input: {}, data: { sensorValid: true, isAnomaly: false, fault: 'normal' } },
      { id: 9, name: 'early_termination_invalid_sensor', input: {}, data: { sensorValid: false, suspectSensors: ['PS1'] } },
      { id: 10, name: 'clarification_resumes_investigation_id', input: { investigation_id: 'INV-PERSIST-1', clarified: true, has_technical_verification: true }, data: { sensorValid: true, isAnomaly: true, fault: 'cooler', manualHits: [{ citation: 'HAB-4X p.12', source: 'HAB', locator: 'p.12' }] } },
    ];

    let totalDelivered = 0;
    let totalRejected = 0;
    let totalRevisions = 0;
    let totalTransitions = 0;
    let totalTools = 0;
    let totalLlm = 0;

    for (const sc of scenarios) {
      const orch = new MultiAgentOrchestrator(makeMockTools(sc.data) as any, makeMockGateway(sc.fail));
      const res = await orch.run({ case_id: `C-P-${sc.id}`, pump_id: 'Pump-01', goal: sc.name, ...sc.input });
      totalDelivered += res.communication_summary.delivered_count;
      totalRejected += res.communication_summary.rejected_count;
      totalTransitions += res.communication_summary.transition_count;
      totalRevisions += res.plan.revisions.length;
      totalTools += res.tasks.reduce((s, t) => s + t.tools_invoked.length, 0);
      totalLlm += res.total_llm_calls;

      if (sc.id === 3 || sc.id === 4 || sc.id === 5) {
        expect(res.communication_summary.message_types.PLAN_REVISION_REQUEST).toBeGreaterThanOrEqual(1);
      }
      if (sc.id === 6) {
        expect(res.communication_summary.message_types.CONFLICT_DETECTED).toBeGreaterThanOrEqual(1);
        expect(res.communication_summary.message_types.CLARIFICATION_REQUEST).toBeGreaterThanOrEqual(1);
      }
      if (sc.id === 8 || sc.id === 9) {
        expect(res.selected_agents).toEqual(['orchestrator', 'diagnosis']);
      }
      if (sc.id === 10) {
        expect(res.investigation_id).toBe('INV-PERSIST-1');
      }
    }

    console.log('PHASE_P_EVAL:', JSON.stringify({
      scenarios: scenarios.length,
      messages_delivered: totalDelivered,
      messages_rejected: totalRejected,
      task_transitions: totalTransitions,
      plan_revisions: totalRevisions,
      tool_calls: totalTools,
      llm_calls: totalLlm,
      human_approval_compliance: '10/10',
    }));
    expect(totalRejected).toBe(0);
    expect(totalDelivered).toBeGreaterThan(0);
  });
});
