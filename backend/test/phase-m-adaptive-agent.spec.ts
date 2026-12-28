import {
  completePlan,
  createInitialPlan,
  revisePlanOnObservation,
} from '../src/agent/adaptive-planner';
import { LlmService } from '../src/agent/llm.service';
import { ModelGatewayService } from '../src/llm/model-gateway.service';

describe('Phase M — Adaptive Autonomous Agent', () => {
  test('creates structured initial plans for llm, sensor_based, and observation_based modes', () => {
    const llmPlan = createInitialPlan('Diagnosis Pump-01', 'llm');
    expect(llmPlan.version).toBe(1);
    expect(llmPlan.status).toBe('active');
    expect(llmPlan.steps.length).toBe(5);

    const obsPlan = createInitialPlan('Suara kasar pada Pump-02', 'observation_based');
    expect(obsPlan.mode).toBe('observation_based');
    expect(obsPlan.steps.some((s) => s.id === 'read_sensors')).toBe(false);
    expect(obsPlan.steps.some((s) => s.id === 'assess_evidence')).toBe(true);
  });

  test('revises plan on invalid sensor, evidence conflict, approval gate, and low confidence', () => {
    const base = createInitialPlan('Check Pump-01', 'sensor_based');

    const invalid = revisePlanOnObservation(base, { tool: 'check_sensor_validity', sensorValid: false });
    expect(invalid.status).toBe('waiting_clarification');
    expect(invalid.steps.find((s) => s.id === 'diagnose')?.status).toBe('skipped');
    expect(invalid.steps.some((s) => s.id === 'verify_sensor')).toBe(true);

    const conflict = revisePlanOnObservation(base, { conflictDetected: true });
    expect(conflict.status).toBe('waiting_clarification');
    expect(conflict.steps.some((s) => s.id === 'clarify_evidence')).toBe(true);

    const approval = revisePlanOnObservation(base, { tool: 'create_work_order', requiresApproval: true });
    expect(approval.status).toBe('waiting_approval');
    expect(approval.steps.find((s) => s.id === 'decide_action')?.status).toBe('blocked');
    expect(approval.steps.some((s) => s.id === 'request_human_approval')).toBe(true);

    const lowConf = revisePlanOnObservation(base, { confidence: 0.35 });
    expect(lowConf.status).toBe('escalated');
    expect(lowConf.steps.some((s) => s.id === 'escalate_low_confidence')).toBe(true);

    const ambConf = revisePlanOnObservation(base, { confidence: 0.65 });
    expect(ambConf.status).toBe('waiting_clarification');
  });

  test('enforces max_revisions termination cap', () => {
    let plan = createInitialPlan('Retry test', 'llm', 2);
    plan = revisePlanOnObservation(plan, { tool: 't1', error: 'err1' });
    plan = revisePlanOnObservation(plan, { tool: 't2', error: 'err2' });
    plan = revisePlanOnObservation(plan, { tool: 't3', error: 'err3' });
    expect(plan.revisions).toHaveLength(2);
    expect(plan.status).toBe('stopped_max_revisions');
  });

  test('completePlan marks remaining pending steps completed when status is completed', () => {
    const plan = completePlan(createInitialPlan('Done', 'llm'), 'completed');
    expect(plan.status).toBe('completed');
    expect(plan.steps.every((s) => s.status === 'completed')).toBe(true);
  });

  test('LlmService persists and revises adaptive_plan during multi-turn tool execution', async () => {
    let call = 0;
    const savedStates: any[] = [];
    const mockGateway = {
      enabled: true,
      probe: jest.fn(),
      generate: jest.fn(async () => {
        call++;
        if (call === 1) {
          return {
            provider: 'gemini',
            model: 'gemini-2.5-flash',
            text: 'Checking sensor validity.',
            toolCalls: [{ name: 'check_sensor_validity', args: { pump_id: 'Pump-01' } }],
            finishReason: 'STOP',
            usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
            latencyMs: 1,
          };
        }
        return {
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          text: 'Sensor Pump-01 bermasalah, mohon periksa fisik sensor.',
          toolCalls: [],
          finishReason: 'STOP',
          usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
          latencyMs: 1,
        };
      }),
    } as unknown as ModelGatewayService;

    const mockTools = {
      activeDanger: async () => false,
      dangerUnits: async () => [],
      getPump: jest.fn(async () => ({ id: 'Pump-01' })),
      call: jest.fn(async () => ({ valid: false, suspect_sensors: ['PS1'] })),
    } as any;

    const mockDb = {
      client: { assetComponent: { findFirst: jest.fn() }, maintenanceCase: { findFirst: jest.fn() } },
      one: jest.fn(),
      q: jest.fn(async () => []),
      x: jest.fn(async () => {}),
      nextId: jest.fn(async () => 'C-9001'),
      transaction: jest.fn(async (fn: any) => fn()),
    } as any;

    const mockCases = {
      reserve: jest.fn(async () => ({ id: 'C-9001', existing: false })),
      trace: jest.fn((caseId: string, items: any[] = []) => ({
        caseId,
        items,
        add(kind: string, title: string, detail: any) {
          this.items.push({ kind, title, detail });
        },
        async tool(name: string, args: any) {
          const out = await mockTools.call(name, args);
          this.items.push({ kind: 'tool', title: name, detail: out });
          return out;
        },
      })),
      save: jest.fn(async (_id: string, _trace: any, status: string, state: any) => {
        savedStates.push({ status, adaptive_plan: state.adaptive_plan });
      }),
      get: jest.fn(async () => ({
        id: 'C-9001',
        state: savedStates[savedStates.length - 1]?.adaptive_plan
          ? { adaptive_plan: savedStates[savedStates.length - 1].adaptive_plan }
          : {},
      })),
    } as any;

    const svc = new LlmService(mockTools, mockDb, mockCases, mockGateway);
    await svc.diagnose('Pump-01', 'Cek indikasi anomali');

    const revised = savedStates.find((s) => s.adaptive_plan?.revisions?.some((r: any) => r.trigger === 'invalid_sensor'));
    expect(revised).toBeDefined();
    expect(revised.adaptive_plan.steps.some((s: any) => s.id === 'verify_sensor')).toBe(true);
  });
});
