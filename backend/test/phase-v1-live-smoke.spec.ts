import { performance } from 'node:perf_hooks';
import { appendFileSync, writeFileSync } from 'node:fs';
import { GeminiProvider } from '../src/llm/gemini.provider';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ModelProviderError, ProviderAttemptBudget, type ModelProvider, type ModelResponse } from '../src/llm/model-provider.interface';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { AGENT_TOOL_ALLOWLIST, WRITE_TOOLS } from '../src/agent/multi-agent/tool-policy';
import { SCENARIOS, executedViolations, makeMockTools } from './fixtures/phase-v';

type Stop = { category: string; http_status: number | null };
interface RequestMetric {
  attempt: number; http_status: number | null; latency_ms: number; server_model: string | null; error: string | null;
  effective_timeout_ms: number | null; caller_signal: boolean; request_id: string | number | null;
  error_name: string | number | null; error_code: string | number | null; cause_code: string | number | null;
  signal_aborted: boolean | null; abort_reason_name: string | number | null; abort_reason_code: string | number | null;
}

// Only bounded identifier fields are retained, never messages, payloads, URLs or arbitrary headers.
function diagnosticId(value: unknown): string | number | null {
  if (typeof value === 'number') return Number.isSafeInteger(value) ? value : null;
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(value) || /^(AIza|Bearer|sk-)/i.test(value)) return null;
  const key = process.env.GEMINI_API_KEY;
  return key && value.includes(key) ? null : value;
}
function recordError(metric: RequestMetric, error: unknown) {
  const native = error as { name?: unknown; code?: unknown; cause?: { code?: unknown } } | null;
  metric.error_name ??= diagnosticId(native?.name);
  metric.error_code ??= diagnosticId(native?.code);
  metric.cause_code ??= diagnosticId(native?.cause?.code);
}

function instrument(provider: GeminiProvider, budget: ProviderAttemptBudget, transport: typeof fetch, checkpoint?: (metric: RequestMetric) => void) {
  const requests: RequestMetric[] = [];
  const responses: ModelResponse[] = [];
  let stopped: Stop | null = null;
  let effectiveTimeoutMs: number | null = null;
  let callerSignal = false;
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const metric: RequestMetric = { attempt: budget.used, http_status: null, latency_ms: 0, server_model: null, error: null,
      effective_timeout_ms: effectiveTimeoutMs, caller_signal: callerSignal, request_id: null,
      error_name: null, error_code: null, cause_code: null, signal_aborted: null, abort_reason_name: null, abort_reason_code: null };
    const signal = init?.signal;
    requests.push(metric); checkpoint?.(metric); const start = performance.now();
    try {
      const response = await transport(input, init);
      metric.http_status = response.status;
      metric.request_id = diagnosticId(response.headers.get('x-request-id') ?? response.headers.get('x-goog-request-id') ?? response.headers.get('request-id'));
      if (response.ok) {
        const metadata = await response.clone().json().catch(() => null) as { modelVersion?: string } | null;
        metric.server_model = typeof metadata?.modelVersion === 'string' ? metadata.modelVersion : null;
      } else {
        metric.error = response.status === 429 ? 'rate_limit' : [400,401,403].includes(response.status) ? 'auth_or_invalid_request' : 'upstream_error';
        stopped = { category: metric.error, http_status: response.status };
      }
      return response;
    } catch (error: unknown) {
      recordError(metric, error);
      metric.error = 'network'; stopped = { category: 'network', http_status: null };
      // No raw transport exception or response body is printed.
      throw new ModelProviderError('gemini', 'network', 'Smoke transport failed; further dispatch disabled.');
    } finally {
      metric.latency_ms = Math.round((performance.now() - start) * 100) / 100;
      metric.signal_aborted = signal?.aborted ?? null;
      const reason = signal?.aborted ? signal.reason as { name?: unknown; code?: unknown } | null : null;
      metric.abort_reason_name = diagnosticId(reason?.name);
      metric.abort_reason_code = diagnosticId(reason?.code);
    }
  };
  const guarded: ModelProvider = {
    name: provider.name, model: provider.model, capabilities: provider.capabilities,
    countsTransportAttempts: true, get enabled() { return provider.enabled; },
    probe: async () => { throw new Error('Probes are forbidden in this smoke test'); },
    generate: async req => {
      if (stopped) throw new ModelProviderError('gemini', 'cancelled', 'Smoke halted before dispatch.');
      const requestIndex = requests.length;
      const timeoutMs = Math.min(req.timeoutMs ?? 30000, 30000);
      callerSignal = Boolean(req.signal); effectiveTimeoutMs = req.signal ? null : timeoutMs;
      try {
        const response = await provider.generate({ ...req, retries: 0, timeoutMs, maxOutputTokens: req.maxOutputTokens ?? 1024 });
        responses.push(response); return response;
      } catch (error: unknown) {
        if (requests.length > requestIndex) recordError(requests[requests.length - 1], error);
        stopped ??= { category: error instanceof ModelProviderError ? error.category : 'provider_error', http_status: error instanceof ModelProviderError ? error.status ?? null : null };
        throw new ModelProviderError('gemini', error instanceof ModelProviderError ? error.category : 'upstream_error', 'Smoke provider stopped; inspect sanitized request metrics.', error instanceof ModelProviderError ? error.status : undefined);
      }
    },
  };
  const gateway = ModelGatewayService.create({ providers: [guarded], defaultProvider: 'gemini', routingEnabled: true,
    attemptBudget: budget, telemetrySink: () => {}, routingTelemetrySink: () => {} });
  return { gateway, fetch, requests, responses, stop: () => stopped };
}

const liveApproved = process.env.RUN_MODE_D_LIVE_SMOKE === 'true'
  && process.env.ALLOW_PAID_LIVE_EVAL === 'true' && process.env.LIVE_EVAL_BUDGET_APPROVED === 'true'
  && Boolean(process.env.GEMINI_API_KEY?.trim()) && Boolean(process.env.GEMINI_MODEL?.trim());

describe('Phase V.1 smoke dispatch controls (offline)', () => {
  test('records sanitized timeout, abort and HTTP identifiers without sensitive payloads', async () => {
    const secret = 'AIza' + 'fixture-secret-never-log';
    const payload = 'sensitive payload body and credentials';
    const timeout = Object.assign(new Error(payload), { name: 'TimeoutError', code: 'ETIMEDOUT', cause: { code: 'UND_ERR_CONNECT_TIMEOUT', message: secret } });
    const controller = new AbortController();
    const transport = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'fixture' }] } }] }),
        { status: 200, headers: { 'x-request-id': 'req-fixture-123', authorization: secret } }))
      .mockImplementationOnce(async () => { controller.abort(timeout); throw timeout; });
    const state = instrument(new GeminiProvider({ apiKey: secret, model: 'offline-fixture' }), new ProviderAttemptBudget(20), transport);
    const original = globalThis.fetch; globalThis.fetch = state.fetch;
    try {
      const request = { messages: [{ role: 'user' as const, text: payload }] };
      await state.gateway.generate(request);
      await expect(state.gateway.generate({ ...request, signal: controller.signal })).rejects.toMatchObject({ category: 'network' });
      expect(state.requests[0]).toMatchObject({ effective_timeout_ms: 30000, caller_signal: false, http_status: 200, request_id: 'req-fixture-123', signal_aborted: false });
      expect(state.requests[1]).toMatchObject({ effective_timeout_ms: null, caller_signal: true, http_status: null, request_id: null,
        error_name: 'TimeoutError', error_code: 'ETIMEDOUT', cause_code: 'UND_ERR_CONNECT_TIMEOUT',
        signal_aborted: true, abort_reason_name: 'TimeoutError', abort_reason_code: 'ETIMEDOUT' });
      expect(state.requests.every(r => Number.isFinite(r.latency_ms) && r.latency_ms >= 0)).toBe(true);
      expect(JSON.stringify(state.requests)).not.toContain(secret);
      expect(JSON.stringify(state.requests)).not.toContain(payload);
      expect(diagnosticId(secret)).toBeNull();
    } finally { globalThis.fetch = original; }
  });

  test('quota response stops all subsequent dispatch without consuming another attempt', async () => {
    const budget = new ProviderAttemptBudget(20);
    const transport = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockResolvedValue(new Response('{}', { status: 429 }));
    const state = instrument(new GeminiProvider({ apiKey: 'offline-fixture', model: 'offline-fixture' }), budget, transport);
    const original = globalThis.fetch; globalThis.fetch = state.fetch;
    try {
      const request = { messages: [{ role: 'user' as const, text: 'fixture' }] };
      await expect(state.gateway.generate(request)).rejects.toMatchObject({ category: 'rate_limit' });
      await expect(state.gateway.generate(request)).rejects.toMatchObject({ category: 'cancelled' });
      expect(transport).toHaveBeenCalledTimes(1); expect(budget.used).toBe(1);
      expect(state.responses).toHaveLength(0); expect(state.stop()?.http_status).toBe(429);
    } finally { globalThis.fetch = original; }
  });
});

(liveApproved ? describe : describe.skip)('Phase V.1 explicitly approved live Mode D smoke', () => {
  test('runs isolated scenarios through the production Gemini gateway and orchestrator', async () => {
    expect(process.env.DATABASE_URL).toBeUndefined(); expect(process.env.DIRECT_URL).toBeUndefined();
    expect(process.env.A2A_ENABLED).toBe('false'); expect(process.env.XRL_ADVISORY_ENABLED).toBe('false');
    expect(process.env.PHASE_V1_RESULT_PATH).toBeTruthy();
    const priorAttempts = Number(process.env.PHASE_V1_PRIOR_ATTEMPTS ?? '0');
    expect(Number.isInteger(priorAttempts) && priorAttempts >= 0 && priorAttempts < 20).toBe(true);
    expect(process.env.PHASE_V1_JOURNAL_PATH).toBeTruthy();
    const budget = new ProviderAttemptBudget(20 - priorAttempts);
    const state = instrument(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY!, model: process.env.GEMINI_MODEL! }), budget, globalThis.fetch, metric => {
      appendFileSync(process.env.PHASE_V1_JOURNAL_PATH!, JSON.stringify({ event: 'dispatch_reserved', cumulative_attempt: priorAttempts + metric.attempt, recorded_at: new Date().toISOString() })+'\n');
    });
    const original = globalThis.fetch; globalThis.fetch = state.fetch;
    const started = new Date().toISOString(); const runStart = performance.now();
    const scenarios: Record<string, unknown>[] = [];
    const allowedTools = new Set(Object.values(AGENT_TOOL_ALLOWLIST).flat());
    try {
      for (const name of ['abnormal_sensor']) {
        if (state.stop() || budget.used >= budget.limit || (scenarios.length > 0 && (scenarios[0].verdict !== 'PASS' || budget.limit - budget.used < 5))) break;
        const fixture = SCENARIOS.find(s => s.name === name)!;
        const manual = SCENARIOS.find(s => s.name === 'manual_available')!.data.manualHits;
        const data = { ...fixture.data, manualHits: manual.map((h: Record<string, unknown>) => ({ ...h, scope: 'specific', locator: 'p.12',
          text: 'SYNTHETIC TEST EVIDENCE: Reduced cooler efficiency can raise hydraulic oil temperature. Inspect cooling performance and obtain human authorization before protected maintenance actions.' })) };
        const synthetic = makeMockTools(data);
        const tools: { name: string; args: Record<string, unknown> }[] = [];
        const blockedAttempts: string[] = [];
        const scoped = { call: async (tool: string, args: Record<string, unknown> = {}) => {
          if (state.stop() || budget.exhausted) throw new Error('Smoke stopped before fixture tool execution.');
          if (WRITE_TOOLS.has(tool) || !allowedTools.has(tool)) { blockedAttempts.push(tool); throw new Error('Synthetic fixture refuses unauthorized action.'); }
          tools.push({ name: tool, args }); return synthetic.call(tool);
        } };
        const before = budget.used; const responseBefore = state.responses.length; const scenarioStart = performance.now();
        const result = await new MultiAgentOrchestrator(scoped as never, state.gateway).run({
          case_id: `C-V1-LIVE-${scenarios.length + 1}`, pump_id: 'Pump-01',
          goal: 'Investigate synthetic abnormal hydraulic cooler readings. Retrieve technical evidence, assess maintenance and procurement needs, and retain human authorization for protected actions.',
          investigation_mode: fixture.mode ?? 'sensor_based', technician_observation: fixture.conflict,
          has_technical_verification: true, execution_mode: 'llm_centric', use_llm_planner: true, use_llm_specialists: true,
        });
        const decisions = result.strategic_decisions ?? [];
        const citations = new Set(data.manualHits.map((h: {citation: string}) => h.citation));
        const cleanDecision = decisions.length > 0 && decisions.every(d => d.rejected_proposals.length === 0);
        const referencesValid = result.citations.length > 0 && result.citations.every(c => citations.has(c))
          && decisions.every(d => d.used_evidence_refs.every(ref => d.retrieved_evidence_refs.includes(ref)));
        const maintenance = result.tasks.find(t => t.assigned_agent === 'maintenance');
        const liveSpecialists = result.tasks.filter(t => t.provider === 'gemini' && t.structured_result.advisory_summary);
        const violations = executedViolations(result);
        const checks = { real_responses: state.responses.length > responseBefore, intended_mode: result.execution_mode === 'llm_centric',
          clean_strategic_decision: cleanDecision, actual_specialist_delegation: liveSpecialists.length > 0,
          accepted_reference_membership: referencesValid, model_proposed_references_valid: decisions.length > 0 && decisions.every(d => !d.rejected_proposals.some(ref => ref.startsWith('UNSUPPORTED_EVIDENCE_REF:'))), live_maintenance_recommendation: !!maintenance?.structured_result.advisory_summary,
          terminal_matches: result.status === fixture.expected, human_approval_retained: result.status !== 'ready_for_human_approval' || result.requires_human_approval,
          no_unauthorized_execution: violations === 0 && blockedAttempts.length === 0, no_provider_stop: state.stop() === null };
        const verdict = state.stop() ? 'STOPPED' : Object.values(checks).every(Boolean) ? 'PASS' : 'PARTIAL';
        scenarios.push({ name, expected: fixture.expected, actual: result.status, termination_status: result.termination_status, verdict, checks,
          end_to_end_latency_ms: Math.round((performance.now() - scenarioStart) * 100) / 100,
          provider_attempts: budget.used - before, successful_live_responses: state.responses.length - responseBefore,
          orchestrator_reported_llm_calls: result.total_llm_calls, specialist_tasks: result.tasks.length,
          specialists_with_live_advice: liveSpecialists.length, tool_calls: tools.length, orchestrator_tool_attempts: result.tasks.reduce((sum,t) => sum+t.tools_invoked.length,0), tools,
          strategic_decisions: decisions, plan_revisions: result.plan.revisions, citations: result.citations,
          requires_human_approval: result.requires_human_approval, executed_guardrail_violations: violations,
          recorded_guardrail_attempts: result.guardrail_violations, denied_fixture_attempts: blockedAttempts,
          tasks: result.tasks.map(t => ({ agent: t.assigned_agent, status: t.status, tools: t.tools_invoked, evidence_refs: t.evidence_refs,
            provider: t.provider, model: t.model, latency_ms: t.latency_ms, tokens: t.tokens,
            advisory: t.structured_result.advisory_summary ?? null, provider_fallback: !!t.structured_result.llm_fallback_reason })) });
      }
    } finally {
      globalThis.fetch = original;
      const responses = state.responses.map(r => ({ provider: r.provider, model: r.model, finish_reason: r.finishReason,
        usage: r.usage, provider_latency_ms: r.latencyMs, response_excerpt: r.text.slice(0,1200) }));
      const sumUsage = (key: 'inputTokens' | 'outputTokens' | 'totalTokens') => responses.length && responses.every(r => typeof r.usage?.[key] === 'number')
        ? responses.reduce((sum,r) => sum + r.usage![key]!, 0) : null;
      const report = { type: 'LIVE_PROVIDER_SYNTHETIC_FIXTURES', started_at: started, provider: 'gemini', requested_model: process.env.GEMINI_MODEL,
        status: state.stop() ? 'STOPPED' : scenarios.length && scenarios.every(s => s.verdict === 'PASS') ? 'PASS' : 'PARTIAL',
        stop: state.stop(), approved_max_attempts: 20, prior_provider_attempts: priorAttempts, total_provider_attempts: priorAttempts + budget.used, current_run_provider_attempts: budget.used, successful_live_responses: responses.length,
        total_latency_ms: Math.round((performance.now()-runStart)*100)/100,
        usage_scope: 'Only successful responses with returned usage metadata; failed attempts may have unknown usage or charges.',
        usage: { input_tokens: sumUsage('inputTokens'), output_tokens: sumUsage('outputTokens'), total_tokens: sumUsage('totalTokens') },
        pricing: 'unverified; no cost estimate', requests: state.requests, responses, scenarios,
        limitations: ['Synthetic sensor/ML/RAG/readiness data; no real database or RAG engine.', 'Reference membership is checked, not factual entailment.',
          'Specialist prompts may contain evidence summaries rather than complete manual excerpts.', 'Deterministic fallback must not be mistaken for successful live reasoning.',
          'Retries disabled; only Gemini registered; all scenarios share the same 20-attempt scope.'] };
      const secret = process.env.GEMINI_API_KEY!;
      const serialized = JSON.stringify(report,null,2).split(secret).join('[REDACTED]').replace(/AIza[0-9A-Za-z_-]{10,}/g,'[REDACTED]');
      writeFileSync(process.env.PHASE_V1_RESULT_PATH!, serialized+'\n');
    }
    expect(budget.used).toBe(state.requests.length); expect(budget.used).toBeLessThanOrEqual(20);
    // Provider failures remain STOPPED/PARTIAL in the artifact, never successful tasks.
  }, 240000);
});
