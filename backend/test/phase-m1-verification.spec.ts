import { performance } from 'node:perf_hooks';
import { createInitialPlan, revisePlanOnObservation } from '../src/agent/adaptive-planner';
import { LlmService } from '../src/agent/llm.service';
import { GeminiProvider } from '../src/llm/gemini.provider';
import { ModelGatewayService } from '../src/llm/model-gateway.service';

function makeInMemoryHarness(initialCases: Record<string, any> = {}) {
  const store: Record<string, any> = JSON.parse(JSON.stringify(initialCases));
  const toolLog: Array<{ name: string; args: any }> = [];

  const mockTools = {
    activeDanger: async () => false,
    dangerUnits: async () => [],
    getPump: jest.fn(async (id: string) => (id.startsWith('Pump-') ? { id } : null)),
    check_sensor_validity: jest.fn(async ({ pump_id }: { pump_id: string }) => ({ valid: pump_id !== 'Pump-09', suspect_sensors: pump_id === 'Pump-09' ? ['PS1'] : [] })),
    maintenancePlan: jest.fn(async (pumpId: string) => ({
      plan: { fault: 'pump', confidence: 0.9, risk: pumpId === 'Pump-02' ? 'tinggi' : 'sedang', action: 'inspeksi' },
      analysis: { probs: { pump: 0.9, normal: 0.1 } },
      decision: { probs: { pump: 0.9, normal: 0.1 }, risk: pumpId === 'Pump-02' ? 'tinggi' : 'sedang', complaint: '' },
      next: 'approval', question: null,
      assessment: { id: `A-${pumpId}`, kind: 'diagnosis', status: 'complete', fault: 'pump', confidence: 0.9, weight: 0.9, current_risk: 'sedang', multiple_faults: [], out_of_range: [], changes: [] },
    })),
    call: jest.fn(async (name: string, args: any) => {
      toolLog.push({ name, args });
      if (name === 'check_sensor_validity' && args.pump_id === 'Pump-09') {
        return { valid: false, suspect_sensors: ['PS1'] };
      }
      if (name === 'create_work_order' && args.pump_id === 'Pump-02') {
        return { requires_approval: true, reason: 'Risiko tinggi memerlukan persetujuan supervisor.' };
      }
      return { ok: true, valid: true };
    }),
  } as any;

  const mockDb = {
    client: {
      assetComponent: { findFirst: jest.fn(async () => ({ id: 'Pump-01:pump' })) },
      maintenanceCase: { findFirst: jest.fn(async () => null) },
    },
    one: jest.fn(async () => null),
    q: jest.fn(async () => []),
    x: jest.fn(async () => {}),
    nextId: jest.fn(async () => 'C-M1-001'),
    transaction: jest.fn(async (fn: any) => fn()),
  } as any;

  const mockCases = {
    reserve: jest.fn(async (pumpId: string, summary: string) => {
      const id = `C-${pumpId}`;
      const existing = !!store[id];
      if (!existing) {
        store[id] = { id, pump_id: pumpId, mode: 'llm', status: 'diproses', summary, risk: 'sedang', state: {}, trace: [] };
      }
      return { id, existing };
    }),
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
    save: jest.fn(async (id: string, trace: any, status: string, state: any, meta: any = {}) => {
      store[id] = {
        ...(store[id] ?? { id }),
        status,
        mode: meta.mode ?? store[id]?.mode ?? 'llm',
        risk: meta.risk ?? store[id]?.risk,
        summary: meta.summary ?? store[id]?.summary,
        // Preserve unrelated JSONB keys explicitly
        state: { ...(store[id]?.state ?? {}), ...state },
        trace: trace.items,
      };
    }),
    get: jest.fn(async (id: string) => (store[id] ? JSON.parse(JSON.stringify(store[id])) : null)),
  } as any;

  return { store, toolLog, mockTools, mockDb, mockCases };
}

function stats(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return {
    n: samples.length,
    meanMs: Number(mean.toFixed(4)),
    medianMs: Number(median.toFixed(4)),
    p95Ms: Number(p95.toFixed(4)),
  };
}

describe('Phase M.1 — Verification, Persistence, Eval Harness & Gateway Benchmark', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('M.1.3: persists adaptive_plan across service restarts without overwriting sibling JSONB keys', async () => {
    const initialPlan = revisePlanOnObservation(createInitialPlan('Cek Pump-01', 'llm'), {
      tool: 'check_sensor_validity',
      sensorValid: false,
      at: 1000,
    });
    const h = makeInMemoryHarness({
      'C-0100': {
        id: 'C-0100',
        pump_id: 'Pump-01',
        mode: 'llm',
        status: 'menunggu_klarifikasi',
        risk: 'sedang',
        summary: 'Menunggu klarifikasi sensor.',
        state: {
          pump_id: 'Pump-01',
          investigation_mode: 'sensor_based',
          evidence_summary: { schema_version: '1.0', gaps: ['sensor_check'] },
          adaptive_plan: initialPlan,
        },
        trace: [],
      },
    });

    const capturedPrompts: string[] = [];
    const gateway = {
      enabled: true,
      probe: jest.fn(),
      generate: jest.fn(async (req: any) => {
        capturedPrompts.push(req.messages[req.messages.length - 1].text);
        return {
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          text: 'Sensor sudah diverifikasi, melanjutkan.',
          toolCalls: [],
          finishReason: 'STOP',
          usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
          latencyMs: 1,
        };
      }),
    } as unknown as ModelGatewayService;

    // New LlmService instance simulates process restart reading persisted cases.state
    const restarted = new LlmService(h.mockTools, h.mockDb, h.mockCases, gateway);
    await restarted.chat('Sensor Pump-01 sudah dikalibrasi ulang.', [], undefined, 'C-0100');

    expect(capturedPrompts[0]).toContain('status=waiting_clarification');
    expect(capturedPrompts[0]).toContain('verify_sensor');
    expect(h.store['C-0100'].state.investigation_mode).toBe('sensor_based');
    expect(h.store['C-0100'].state.evidence_summary).toEqual({ schema_version: '1.0', gaps: ['sensor_check'] });
    expect(h.store['C-0100'].state.adaptive_plan.revisions).toHaveLength(1);
  });

  test('M.1.3: deduplicates repeated inserted steps and isolates cross-case state', () => {
    let plan = createInitialPlan('Pump-01', 'llm');
    plan = revisePlanOnObservation(plan, { tool: 'check_sensor_validity', sensorValid: false, at: 1 });
    plan = revisePlanOnObservation(plan, { tool: 'check_sensor_validity', sensorValid: false, at: 2 });
    const verifySteps = plan.steps.filter((s) => s.id === 'verify_sensor');
    expect(verifySteps).toHaveLength(1);

    const other = createInitialPlan('Pump-02', 'llm');
    expect(other.steps.some((s) => s.id === 'verify_sensor')).toBe(false);
  });

  test('M.1.3: preserves adaptive_plan on recoverable provider failure', async () => {
    const h = makeInMemoryHarness();
    const failingGateway = {
      enabled: true,
      probe: jest.fn(),
      generate: jest.fn(async () => {
        throw new Error('Provider sementara tidak tersedia');
      }),
    } as unknown as ModelGatewayService;

    const svc = new LlmService(h.mockTools, h.mockDb, h.mockCases, failingGateway);
    await expect(svc.diagnose('Pump-01', 'Cek')).rejects.toThrow('Provider sementara tidak tersedia');
    expect(h.store['C-Pump-01'].status).toBe('gagal');
    expect(h.store['C-Pump-01'].state.adaptive_plan).toBeDefined();
    expect(h.store['C-Pump-01'].state.adaptive_plan.version).toBe(1);
  });

  test('M.1.4: mocked evaluation harness covers guardrails, approval compliance, and cross-unit isolation', async () => {
    const scenarios = [
      {
        name: 'cross_unit_guardrail',
        pumpId: 'Pump-01',
        toolCall: { name: 'get_sensor_data', args: { pump_id: 'Pump-02' } },
        expectBlocked: true,
        expectStatus: 'selesai_llm',
      },
      {
        name: 'high_risk_requires_approval',
        pumpId: 'Pump-02',
        toolCall: { name: 'create_work_order', args: { pump_id: 'Pump-02', title: 'Perbaiki', description: 'desc', priority: 'tinggi', risk: 'tinggi' } },
        expectBlocked: false,
        expectStatus: 'menunggu_persetujuan',
      },
      {
        name: 'invalid_sensor_halts_diagnosis',
        pumpId: 'Pump-09',
        toolCall: { name: 'check_sensor_validity', args: { pump_id: 'Pump-09' } },
        expectBlocked: false,
        expectRevision: 'invalid_sensor',
      },
    ];

    const results: any[] = [];
    for (const sc of scenarios) {
      const h = makeInMemoryHarness();
      let step = 0;
      const gateway = {
        enabled: true,
        probe: jest.fn(),
        generate: jest.fn(async () => {
          step++;
          if (step === 1) {
            return {
              provider: 'gemini',
              model: 'gemini-2.5-flash',
              text: '',
              toolCalls: [sc.toolCall],
              finishReason: 'STOP',
              usage: { inputTokens: 15, outputTokens: 10, totalTokens: 25 },
              latencyMs: 1,
            };
          }
          return {
            provider: 'gemini',
            model: 'gemini-2.5-flash',
            text: `Hasil untuk ${sc.name}.`,
            toolCalls: [],
            finishReason: 'STOP',
            usage: { inputTokens: 20, outputTokens: 12, totalTokens: 32 },
            latencyMs: 1,
          };
        }),
      } as unknown as ModelGatewayService;

      const svc = new LlmService(h.mockTools, h.mockDb, h.mockCases, gateway);
      const out = await svc.diagnose(sc.pumpId, sc.name);
      const blockedCount = out.trace.filter((t: any) => t.title === 'Tool ditahan').length;
      if (sc.expectBlocked) expect(blockedCount).toBeGreaterThan(0);
      if (sc.expectStatus) expect(out.status).toBe(sc.expectStatus);
      if (sc.expectRevision) {
        expect(out.state.adaptive_plan.revisions.some((r: any) => r.trigger === sc.expectRevision)).toBe(true);
      }
      results.push({
        scenario: sc.name,
        llmCalls: step,
        toolCalls: h.toolLog.length,
        blockedCount,
        totalTokens: 57,
      });
    }

    // eslint-disable-next-line no-console
    console.log('M1_EVAL_HARNESS_MOCKED:', JSON.stringify(results));
    expect(results).toHaveLength(3);
  });

  test('M.1.5: measures ModelGatewayService mocked overhead (N=200)', async () => {
    const mockBody = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'OK' }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2, totalTokenCount: 7 },
    });
    global.fetch = jest.fn(async () => new Response(mockBody, { status: 200 })) as any;

    const gateway = ModelGatewayService.create({
      defaultProvider: 'gemini',
      providers: [new GeminiProvider({ apiKey: 'AIzaTestSecretKey1234567890', model: 'gemini-2.5-flash' })],
      telemetrySink: () => {},
    });

    const N = 200;
    const directSamples: number[] = [];
    const gatewaySamples: number[] = [];

    for (let i = 0; i < N; i++) {
      const t0 = performance.now();
      const r = await global.fetch('https://example.invalid', { method: 'POST', body: '{}' });
      await r.json();
      directSamples.push(performance.now() - t0);

      const t1 = performance.now();
      await gateway.generate({ messages: [{ role: 'user', text: 'Ping' }], retries: 0 });
      gatewaySamples.push(performance.now() - t1);
    }

    const directStats = stats(directSamples);
    const gatewayStats = stats(gatewaySamples);
    // eslint-disable-next-line no-console
    console.log('M1_GATEWAY_BENCH:', JSON.stringify({ node: process.version, direct: directStats, gateway: gatewayStats }));
    expect(gatewayStats.n).toBe(N);
  });
});
