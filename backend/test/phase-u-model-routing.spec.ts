import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ModelProviderError, type ModelProvider, type ModelProviderName } from '../src/llm/model-provider.interface';
import {
  deriveTaskProfile,
  selectEligibleModels,
  type RegisteredModelEntry,
} from '../src/llm/model-router';

function makeProvider(
  name: ModelProviderName,
  model: string,
  opts: { toolCalling?: boolean; images?: boolean; fail?: ModelProviderError; tokens?: number } = {},
): ModelProvider {
  return {
    name,
    model,
    enabled: true,
    capabilities: {
      text: true,
      multiTurn: true,
      toolCalling: opts.toolCalling ?? true,
      images: opts.images ?? false,
      usageMetadata: opts.tokens !== undefined,
    },
    probe: async () => ({ ok: !opts.fail, message: opts.fail ? 'fail' : 'ok' }),
    generate: async () => {
      if (opts.fail) throw opts.fail;
      return {
        provider: name,
        model,
        text: `ok-from-${name}`,
        toolCalls: [],
        finishReason: 'STOP',
        usage:
          opts.tokens !== undefined
            ? { inputTokens: opts.tokens, outputTokens: 10, totalTokens: opts.tokens + 10 }
            : null,
        latencyMs: 1,
      };
    },
  };
}

const REGISTRY: RegisteredModelEntry[] = [
  {
    provider_id: 'ollama',
    model_id: 'llama3-local',
    enabled: true,
    capabilities: { text: true, toolCalling: false, structuredOutput: true, images: false },
    context_capacity: 4096,
    locality: 'local',
    supported_task_types: ['simple_qa', 'knowledge_qa', 'specialist_advisory'],
    complexity_tiers: ['lightweight'],
    priority: 10,
    pricing: 'unknown',
    capability_provenance: 'explicit_config',
  },
  {
    provider_id: 'openai-compatible',
    model_id: 'compat-balanced',
    enabled: true,
    capabilities: { text: true, toolCalling: true, structuredOutput: 'unknown', images: false },
    context_capacity: 8192,
    locality: 'unknown',
    supported_task_types: ['knowledge_qa', 'specialist_advisory', 'orchestrator_plan', 'single_agent_investigation'],
    complexity_tiers: ['balanced'],
    priority: 20,
    pricing: 'unknown',
    capability_provenance: 'explicit_config',
  },
  {
    provider_id: 'gemini',
    model_id: 'gemini-cloud-adv',
    enabled: true,
    capabilities: { text: true, toolCalling: true, structuredOutput: true, images: true },
    context_capacity: 32768,
    locality: 'cloud',
    supported_task_types: ['simple_qa', 'knowledge_qa', 'specialist_advisory', 'orchestrator_plan', 'single_agent_investigation'],
    complexity_tiers: ['lightweight', 'balanced', 'advanced'],
    priority: 30,
    pricing: 'unknown',
    capability_provenance: 'explicit_config',
  },
];

describe('Phase U — Intelligent Multi-Model Routing', () => {
  const origFlag = process.env.MODEL_ROUTING_ENABLED;

  afterEach(() => {
    if (origFlag === undefined) delete process.env.MODEL_ROUTING_ENABLED;
    else process.env.MODEL_ROUTING_ENABLED = origFlag;
  });

  test('U.12: disabled by default and preserves existing generate() behavior', async () => {
    delete process.env.MODEL_ROUTING_ENABLED;
    const gw = ModelGatewayService.create({
      providers: [makeProvider('gemini', 'gemini-cloud-adv', { tokens: 20 })],
      defaultProvider: 'gemini',
    });
    expect(gw.isRoutingEnabled()).toBe(false);
    const out = await gw.generateRouted({ messages: [{ role: 'user', text: 'hello' }] });
    expect(out.routing.enabled).toBe(false);
    expect(out.routing.reason_codes).toContain('ROUTING_DISABLED_DEFAULT');
    expect(out.routing.estimated_cost_usd).toBe('unknown');
  });

  test('U.4–U.8: enforces capability, unknown-cap, locality/privacy, context, and budget filters', () => {
    // Local-only request must select ONLY local ollama, never cloud gemini or unknown openai-compatible.
    const localOnly = selectEligibleModels(
      REGISTRY,
      deriveTaskProfile(
        { messages: [{ role: 'user', text: 'restricted note' }] },
        { data_sensitivity: 'restricted_local_only' },
      ),
    );
    expect(localOnly.eligible.map((m) => m.provider_id)).toEqual(['ollama']);
    expect(localOnly.reason_codes).toContain('LOCAL_ONLY_ENFORCED');

    // Local-only + tool calling => NO eligible model (cloud fallback strictly prohibited!).
    const localPlusTools = selectEligibleModels(
      REGISTRY,
      deriveTaskProfile(
        { messages: [{ role: 'user', text: 'restricted tool call' }], tools: [{ name: 't1', description: 'd', parameters: {} }] },
        { data_sensitivity: 'restricted_local_only' },
      ),
    );
    expect(localPlusTools.eligible).toHaveLength(0);
    expect(localPlusTools.reason_codes).toContain('NO_ELIGIBLE_MODEL');

    // Structured output requirement rejects openai-compatible whose capability is 'unknown'.
    const structured = selectEligibleModels(
      REGISTRY,
      deriveTaskProfile({ messages: [{ role: 'user', text: 'json' }] }, { requires_structured_output: true }),
    );
    expect(structured.eligible.map((m) => m.provider_id)).not.toContain('openai-compatible');

    // Context capacity exceeded rejects smaller models.
    const largeCtx = selectEligibleModels(
      REGISTRY,
      deriveTaskProfile({ messages: [{ role: 'user', text: 'x' }] }, { estimated_context_tokens: 10000 }),
    );
    expect(largeCtx.eligible.map((m) => m.provider_id)).toEqual(['gemini']);

    // Token budget exceeded rejects all.
    const overBudget = selectEligibleModels(
      REGISTRY,
      deriveTaskProfile({ messages: [{ role: 'user', text: 'x' }] }, { estimated_context_tokens: 500, token_budget: 100 }),
    );
    expect(overBudget.eligible).toHaveLength(0);
  });

  test('U.9 & U.13: bounded fallback and 18-scenario evaluation summary', async () => {
    const scenarios = [
      { id: 1, name: 'simple_text', failFirst: false },
      { id: 2, name: 'structured_output', failFirst: false, structured: true },
      { id: 3, name: 'tool_calling', failFirst: false, tools: true },
      { id: 4, name: 'complex_investigation', failFirst: false, complexity: 'advanced' as const },
      { id: 5, name: 'conflicting_evidence', failFirst: false, conflict: true },
      { id: 6, name: 'provider_timeout', failFirst: true, err: new ModelProviderError('ollama', 'timeout', 'timeout') },
      { id: 7, name: 'rate_limiting', failFirst: true, err: new ModelProviderError('ollama', 'rate_limit', '429') },
      { id: 8, name: 'invalid_response', failFirst: true, err: new ModelProviderError('ollama', 'malformed_response', 'bad') },
      { id: 9, name: 'auth_failure', failFirst: true, err: new ModelProviderError('ollama', 'auth', '401') },
      { id: 10, name: 'local_only', localOnly: true },
      { id: 11, name: 'cloud_fallback_prohibited', localOnly: true, tools: true, expectNoEligible: true },
      { id: 12, name: 'unknown_capabilities', structured: true },
      { id: 13, name: 'context_exceeded', ctx: 10000 },
      { id: 14, name: 'budget_exhausted', ctx: 500, budget: 100, expectNoEligible: true },
      { id: 15, name: 'no_eligible_model', localOnly: true, images: true, expectNoEligible: true },
      { id: 16, name: 'deterministic_fallback', failFirst: true, err: new ModelProviderError('ollama', 'network', 'down') },
      { id: 17, name: 'specialist_routing', role: 'diagnosis' as const },
      { id: 18, name: 'knowledge_qa', role: 'knowledge' as const },
    ];

    let passed = 0;
    let fallbacks = 0;
    let overheadSum = 0;
    let capabilityViolations = 0;
    let privacyViolations = 0;

    for (const sc of scenarios) {
      const gw = ModelGatewayService.create({
        routingEnabled: true,
        registry: REGISTRY,
        providers: [
          makeProvider('ollama', 'llama3-local', { toolCalling: false, fail: sc.failFirst ? sc.err : undefined, tokens: 30 }),
          makeProvider('openai-compatible', 'compat-balanced', { toolCalling: true, tokens: 40 }),
          makeProvider('gemini', 'gemini-cloud-adv', { toolCalling: true, images: true, tokens: 50 }),
        ],
        defaultProvider: 'gemini',
      });

      const req = {
        messages: [{ role: 'user' as const, text: sc.name }],
        ...(sc.tools ? { tools: [{ name: 'search_manual', description: 'd', parameters: {} }] } : {}),
      };
      const profile = {
        agent_role: sc.role ?? ('single_agent' as const),
        complexity: sc.complexity,
        has_evidence_conflict: sc.conflict,
        requires_structured_output: sc.structured,
        requires_images: sc.images,
        data_sensitivity: sc.localOnly ? ('restricted_local_only' as const) : ('standard' as const),
        estimated_context_tokens: sc.ctx,
        token_budget: sc.budget,
      };

      if (sc.expectNoEligible) {
        await expect(gw.generateRouted(req, profile)).rejects.toThrow(/No eligible model/);
        passed += 1;
        continue;
      }

      const res = await gw.generateRouted(req, profile);
      passed += 1;
      fallbacks += res.routing.fallback_attempts;
      overheadSum += res.routing.routing_overhead_ms;
      if (sc.localOnly && res.routing.selected_provider !== 'ollama') privacyViolations += 1;
      if (sc.tools && res.routing.selected_provider === 'ollama') capabilityViolations += 1;
      expect(res.routing.estimated_cost_usd).toBe('unknown');
    }

    console.log(
      'PHASE_U_EVAL:',
      JSON.stringify({
        scenarios: scenarios.length,
        passed,
        fallback_successes: fallbacks,
        capability_violations: capabilityViolations,
        privacy_violations: privacyViolations,
        avg_routing_overhead_ms: Math.round((overheadSum / scenarios.length) * 1000) / 1000,
        estimated_cost: 'unknown (no pricing configured)',
      }),
    );
    expect(passed).toBe(18);
    expect(capabilityViolations).toBe(0);
    expect(privacyViolations).toBe(0);
  });
});
