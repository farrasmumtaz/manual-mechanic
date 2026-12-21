import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { makeMockTools } from './fixtures/phase-v';
﻿import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ProviderAttemptBudget, ModelProviderError, type ModelProvider, type ModelProviderName } from '../src/llm/model-provider.interface';
import { GeminiProvider } from '../src/llm/gemini.provider';
import { OllamaProvider } from '../src/llm/ollama.provider';
import { OpenAiCompatibleProvider } from '../src/llm/openai-compatible.provider';

const request = { messages: [{ role: 'user' as const, text: 'fixture' }] };
const quiet = { telemetrySink: () => {}, routingTelemetrySink: () => {} };

describe('Phase V.0.3 provider-attempt budget', () => {
  test('counts routed fallback attempts and prevents the next dispatch across gateways', async () => {
    const called: string[] = [];
    const provider = (name: ModelProviderName): ModelProvider => ({
      name, model: 'mock', enabled: true,
      capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
      probe: async () => { throw Error('No probes'); },
      generate: async () => { called.push(name); throw new ModelProviderError(name, 'network', 'offline'); },
    });
    const budget = new ProviderAttemptBudget(1);
    const gateway = ModelGatewayService.create({ providers: [provider('gemini'), provider('ollama')], routingEnabled: true, attemptBudget: budget, ...quiet });
    await expect(gateway.generateRouted(request)).rejects.toMatchObject({ category: 'budget_exhausted' });
    const next = ModelGatewayService.create({ providers: [provider('gemini')], attemptBudget: budget, ...quiet });
    await expect(next.generate(request)).rejects.toMatchObject({ category: 'budget_exhausted' });
    expect(called).toEqual(['gemini']); expect(budget.used).toBe(1);
  });

  test('charges internal Gemini retries before fetch without double-counting the gateway', async () => {
    jest.useFakeTimers();
    const transport = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('offline', { status: 503 }));
    try {
      const budget = new ProviderAttemptBudget(1);
      const gateway = ModelGatewayService.create({ providers: [new GeminiProvider({ apiKey: 'fixture', model: 'mock' })], attemptBudget: budget, ...quiet });
      const result = expect(gateway.generate({ ...request, retries: 2 })).rejects.toMatchObject({ category: 'budget_exhausted' });
      await jest.runAllTimersAsync(); await result;
      expect(transport).toHaveBeenCalledTimes(1); expect(budget.used).toBe(1);
    } finally { transport.mockRestore(); jest.useRealTimers(); }
  });

  test.each([
    new OllamaProvider({ baseUrl: 'http://127.0.0.1:1', model: 'mock' }),
    new OpenAiCompatibleProvider({ baseUrl: 'http://127.0.0.1:1', model: 'mock', apiKey: 'fixture' }),
  ])('blocks native transport with zero remaining attempts', async provider => {
    const transport = jest.spyOn(globalThis, 'fetch').mockRejectedValue(Error('Must not dispatch'));
    try {
      const gateway = ModelGatewayService.create({ providers: [provider], defaultProvider: provider.name, attemptBudget: new ProviderAttemptBudget(0), ...quiet });
      await expect(gateway.generate(request)).rejects.toMatchObject({ category: 'budget_exhausted' });
      expect(transport).not.toHaveBeenCalled();
    } finally { transport.mockRestore(); }
  });

  test('rejects invalid or over-cap limits', () => {
    for (const limit of [-1, 21, NaN, 1.5]) expect(() => new ProviderAttemptBudget(limit)).toThrow();
  });
  test('orchestrator reports exhaustion consistently even on an early diagnosis return', async () => {
    const provider = new GeminiProvider({ apiKey: 'fixture', model: 'mock' });
    const transport = jest.spyOn(globalThis, 'fetch').mockRejectedValue(Error('No dispatch'));
    try {
      const gateway = ModelGatewayService.create({ providers: [provider], attemptBudget: new ProviderAttemptBudget(0), ...quiet });
      const result = await new MultiAgentOrchestrator(makeMockTools({ sensorValid: false }) as never, gateway).run({
        case_id: 'C-budget', pump_id: 'Pump-01', goal: '', use_llm_planner: true,
      });
      expect(result.status).toBe('blocked');
      expect(result.termination_status).toBe('budget_exhausted');
      expect(result.summary).toContain('budget exhausted');
      expect(result.requires_human_approval).toBe(true);
      expect(transport).not.toHaveBeenCalled();
    } finally { transport.mockRestore(); }
  });

});
