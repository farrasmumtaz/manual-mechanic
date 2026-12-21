import type { ModelGatewayService } from '../../llm/model-gateway.service';
import { AGENT_DEFINITIONS } from './tool-policy';
import type { AgentId, TokenUsageSummary } from './types';

export interface SpecialistLlmOptions {
  agentId: Exclude<AgentId, 'orchestrator'>;
  enabled: boolean;
  objective: string;
  contextSummary: string;
  roleInstruction: string;
}

export interface SpecialistLlmOutcome {
  usedLlm: boolean;
  advisorySummary: string | null;
  fallbackReason: string | null;
  provider: string | null;
  model: string | null;
  tokens: TokenUsageSummary | null;
  latencyMs: number;
}

const MAX_ADVISORY_CHARS = 300;

/**
 * Reusable advisory LLM step for specialist agents via ModelGatewayService.
 * Strictly advisory: never mutates ML predictions/confidence, bypasses guardrails,
 * or executes write tools. Falls back deterministically on any provider error.
 */
export async function runSpecialistLlmStep(
  gateway: ModelGatewayService | undefined,
  opts: SpecialistLlmOptions,
): Promise<SpecialistLlmOutcome> {
  const budget = AGENT_DEFINITIONS[opts.agentId].executionBudget.maxLlmCalls;
  if (!opts.enabled || !gateway?.enabled || budget <= 0) {
    return {
      usedLlm: false,
      advisorySummary: null,
      fallbackReason: !opts.enabled ? 'llm_specialists_disabled' : !gateway?.enabled ? 'provider_unavailable' : 'llm_budget_zero',
      provider: null,
      model: null,
      tokens: null,
      latencyMs: 0,
    };
  }

  const t0 = Date.now();
  try {
    const modelReq = {
      systemInstruction:
        `${opts.roleInstruction} ` +
        'Respond concisely (<= 2 sentences, plain text). ' +
        'Advisory only: never modify ML predictions/confidence, never present SHAP as causal evidence, ' +
        'never authorize writes/dispatch, never override deterministic validation or human approval, and never output private chain-of-thought.',
      messages: [
        {
          role: 'user' as const,
          text: `Agent: ${opts.agentId}\nObjective: ${opts.objective.slice(0, 200)}\nContext: ${opts.contextSummary.slice(0, 800)}`,
        },
      ],
      temperature: 0,
      maxOutputTokens: 160,
    };
    const resp =
      typeof (gateway as any).generateRouted === 'function'
        ? (await gateway.generateRouted(modelReq, {
            task_type: 'specialist_advisory',
            agent_role: opts.agentId,
            complexity: 'lightweight',
          })).response
        : await gateway.generate(modelReq);

    const clean = (resp.text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_ADVISORY_CHARS);
    const tokens: TokenUsageSummary | null = resp.usage
      ? {
          prompt_tokens: resp.usage.inputTokens ?? undefined,
          completion_tokens: resp.usage.outputTokens ?? undefined,
          total_tokens: resp.usage.totalTokens ?? undefined,
        }
      : null;

    return {
      usedLlm: true,
      advisorySummary: clean || null,
      fallbackReason: null,
      provider: resp.provider,
      model: resp.model,
      tokens,
      latencyMs: Date.now() - t0,
    };
  } catch (err: any) {
    return {
      usedLlm: true,
      advisorySummary: null,
      fallbackReason: String(err?.message ?? 'provider_error').slice(0, 120),
      provider: null,
      model: null,
      tokens: null,
      latencyMs: Date.now() - t0,
    };
  }
}
