import { performance } from 'node:perf_hooks';
import {
  ModelProviderError,
  type ModelProvider,
  type ModelProviderName,
  type ModelRequest,
  type ModelResponse,
} from './model-provider.interface';

export type RoutingTaskType =
  | 'simple_qa'
  | 'knowledge_qa'
  | 'specialist_advisory'
  | 'orchestrator_plan'
  | 'single_agent_investigation';

export type RoutingAgentRole =
  | 'orchestrator'
  | 'diagnosis'
  | 'maintenance'
  | 'procurement'
  | 'verification'
  | 'single_agent'
  | 'knowledge'
  | 'learning';

export type TaskComplexity = 'lightweight' | 'balanced' | 'advanced';
export type DataSensitivity = 'standard' | 'restricted_local_only';
export type ModelLocality = 'cloud' | 'local' | 'unknown';
export type CapabilityFlag = boolean | 'unknown';

export interface RoutingTaskProfile {
  task_type: RoutingTaskType;
  agent_role: RoutingAgentRole;
  complexity: TaskComplexity;
  requires_tool_calling: boolean;
  requires_structured_output: boolean;
  requires_images: boolean;
  estimated_context_tokens: number;
  data_sensitivity: DataSensitivity;
  has_evidence_conflict?: boolean;
  pending_subtasks?: number;
  latency_budget_ms?: number;
  token_budget?: number;
  cost_budget_usd?: number;
  permitted_providers?: ModelProviderName[];
  preferred_provider_override?: ModelProviderName;
}

export interface ModelPricingMetadata {
  input_per_1k_usd: number;
  output_per_1k_usd: number;
  provenance: string;
}

export interface RegisteredModelEntry {
  provider_id: ModelProviderName;
  model_id: string;
  enabled: boolean;
  capabilities: {
    text: CapabilityFlag;
    toolCalling: CapabilityFlag;
    structuredOutput: CapabilityFlag;
    images: CapabilityFlag;
  };
  context_capacity: number | 'unknown';
  /** Never assume an OpenAI-compatible or arbitrary Ollama URL is local unless explicitly configured. */
  locality: ModelLocality;
  supported_task_types: RoutingTaskType[];
  complexity_tiers: TaskComplexity[];
  /** Lower number = higher priority. */
  priority: number;
  pricing: ModelPricingMetadata | 'unknown';
  capability_provenance: string;
}

export interface RoutingDecisionTelemetry {
  enabled: boolean;
  task_type: RoutingTaskType;
  agent_role: RoutingAgentRole;
  complexity: TaskComplexity;
  data_sensitivity: DataSensitivity;
  selected_provider: ModelProviderName | null;
  selected_model: string | null;
  reason_codes: string[];
  required_capabilities: string[];
  fallback_attempts: number;
  status: 'ok' | 'error' | 'no_eligible_model';
  routing_overhead_ms: number;
  end_to_end_latency_ms: number;
  reported_input_tokens: number | 'unknown';
  reported_output_tokens: number | 'unknown';
  reported_total_tokens: number | 'unknown';
  estimated_cost_usd: number | 'unknown';
  error_category: string | null;
}

export interface RoutedModelResponse {
  response: ModelResponse;
  routing: RoutingDecisionTelemetry;
}

export interface RoutingSelectionResult {
  eligible: RegisteredModelEntry[];
  reason_codes: string[];
  rejection_counts: Record<string, number>;
}

const DEFAULT_MAX_ATTEMPTS = 2;
const DEFAULT_DEADLINE_MS = 15000;

/** Deterministic task profiling using structured signals (0 extra LLM calls). */
export function deriveTaskProfile(
  req: ModelRequest,
  partial: Partial<RoutingTaskProfile> = {},
): RoutingTaskProfile {
  const requiresTools = partial.requires_tool_calling ?? Boolean(req.tools && req.tools.length > 0);
  const requiresImages =
    partial.requires_images ??
    req.messages.some((m) => m.role === 'user' && Boolean(m.images && m.images.length > 0));

  const charCount =
    (req.systemInstruction?.length ?? 0) +
    req.messages.reduce((sum, m) => sum + (m.role === 'tool' ? JSON.stringify(m.results).length : (m.text?.length ?? 0)), 0);
  const estTokens = partial.estimated_context_tokens ?? Math.max(1, Math.ceil(charCount / 4));

  let complexity: TaskComplexity = partial.complexity ?? 'lightweight';
  if (!partial.complexity) {
    if (partial.has_evidence_conflict || estTokens > 4000 || (partial.pending_subtasks ?? 0) >= 3) {
      complexity = 'advanced';
    } else if (requiresTools || requiresImages || estTokens > 1000 || (partial.pending_subtasks ?? 0) >= 1) {
      complexity = 'balanced';
    }
  }

  return {
    task_type: partial.task_type ?? (requiresTools ? 'single_agent_investigation' : 'simple_qa'),
    agent_role: partial.agent_role ?? 'single_agent',
    complexity,
    requires_tool_calling: requiresTools,
    requires_structured_output: partial.requires_structured_output ?? false,
    requires_images: requiresImages,
    estimated_context_tokens: estTokens,
    data_sensitivity: partial.data_sensitivity ?? 'standard',
    has_evidence_conflict: partial.has_evidence_conflict,
    pending_subtasks: partial.pending_subtasks,
    latency_budget_ms: partial.latency_budget_ms,
    token_budget: partial.token_budget,
    cost_budget_usd: partial.cost_budget_usd,
    permitted_providers: partial.permitted_providers,
    preferred_provider_override: partial.preferred_provider_override,
  };
}

/**
 * Builds a bounded registry from configured ModelProvider instances without
 * inventing context limits, pricing, or locality assumptions.
 */
export function buildRegistryFromProviders(
  providers: Iterable<ModelProvider>,
): RegisteredModelEntry[] {
  const out: RegisteredModelEntry[] = [];
  let idx = 0;
  for (const p of providers) {
    idx += 1;
    out.push({
      provider_id: p.name,
      model_id: p.model,
      enabled: p.enabled,
      capabilities: {
        text: p.capabilities.text,
        toolCalling: p.capabilities.toolCalling,
        structuredOutput: 'unknown',
        images: p.capabilities.images,
      },
      context_capacity: 'unknown',
      locality: p.name === 'gemini' ? 'cloud' : 'unknown',
      supported_task_types: [
        'simple_qa',
        'knowledge_qa',
        'specialist_advisory',
        'orchestrator_plan',
        'single_agent_investigation',
      ],
      complexity_tiers: ['lightweight', 'balanced', 'advanced'],
      priority: idx * 10,
      pricing: 'unknown',
      capability_provenance: 'provider_adapter_declaration',
    });
  }
  return out;
}

function estimateCostUsd(
  pricing: ModelPricingMetadata | 'unknown',
  inputTokens: number | null,
  outputTokens: number | null,
): number | 'unknown' {
  if (pricing === 'unknown' || inputTokens === null || outputTokens === null) return 'unknown';
  const cost = (inputTokens / 1000) * pricing.input_per_1k_usd + (outputTokens / 1000) * pricing.output_per_1k_usd;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

/**
 * Mandatory capability, privacy, and budget filtering followed by
 * deterministic explainable ranking (no arbitrary weighted scores).
 */
export function selectEligibleModels(
  registry: RegisteredModelEntry[],
  profile: RoutingTaskProfile,
): RoutingSelectionResult {
  const rejections: Record<string, number> = {};
  const reject = (code: string) => {
    rejections[code] = (rejections[code] ?? 0) + 1;
  };

  const candidates = registry.filter((m) => {
    if (!m.enabled) {
      reject('PROVIDER_DISABLED');
      return false;
    }
    if (profile.permitted_providers?.length && !profile.permitted_providers.includes(m.provider_id)) {
      reject('PROVIDER_NOT_PERMITTED');
      return false;
    }
    if (profile.data_sensitivity === 'restricted_local_only' && m.locality !== 'local') {
      reject('LOCALITY_POLICY_DENIED');
      return false;
    }
    if (profile.requires_tool_calling && m.capabilities.toolCalling !== true) {
      reject('MISSING_TOOL_CALLING');
      return false;
    }
    if (profile.requires_structured_output && m.capabilities.structuredOutput !== true) {
      reject('MISSING_STRUCTURED_OUTPUT');
      return false;
    }
    if (profile.requires_images && m.capabilities.images !== true) {
      reject('MISSING_IMAGE_SUPPORT');
      return false;
    }
    if (m.context_capacity !== 'unknown' && profile.estimated_context_tokens > m.context_capacity) {
      reject('CONTEXT_CAPACITY_EXCEEDED');
      return false;
    }
    if (typeof profile.token_budget === 'number' && profile.estimated_context_tokens > profile.token_budget) {
      reject('TOKEN_BUDGET_EXCEEDED');
      return false;
    }
    if (
      typeof profile.cost_budget_usd === 'number' &&
      m.pricing !== 'unknown' &&
      (profile.estimated_context_tokens / 1000) * m.pricing.input_per_1k_usd > profile.cost_budget_usd
    ) {
      reject('COST_BUDGET_EXCEEDED');
      return false;
    }
    return true;
  });

  const sorted = [...candidates].sort((a, b) => {
    if (profile.preferred_provider_override) {
      const aPref = a.provider_id === profile.preferred_provider_override ? 0 : 1;
      const bPref = b.provider_id === profile.preferred_provider_override ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
    }
    const aTier = a.complexity_tiers.includes(profile.complexity) ? 0 : 1;
    const bTier = b.complexity_tiers.includes(profile.complexity) ? 0 : 1;
    if (aTier !== bTier) return aTier - bTier;

    const aTask = a.supported_task_types.includes(profile.task_type) ? 0 : 1;
    const bTask = b.supported_task_types.includes(profile.task_type) ? 0 : 1;
    if (aTask !== bTask) return aTask - bTask;

    if (a.priority !== b.priority) return a.priority - b.priority;
    return `${a.provider_id}:${a.model_id}`.localeCompare(`${b.provider_id}:${b.model_id}`);
  });

  const reasonCodes: string[] = [];
  if (sorted.length === 0) {
    reasonCodes.push('NO_ELIGIBLE_MODEL');
  } else {
    reasonCodes.push('MANDATORY_CAPABILITIES_MATCHED');
    if (profile.data_sensitivity === 'restricted_local_only') reasonCodes.push('LOCAL_ONLY_ENFORCED');
    if (profile.preferred_provider_override && sorted[0].provider_id === profile.preferred_provider_override) {
      reasonCodes.push('EXPLICIT_OVERRIDE_APPLIED');
    }
    if (sorted[0].complexity_tiers.includes(profile.complexity)) {
      reasonCodes.push(`COMPLEXITY_TIER_${profile.complexity.toUpperCase()}`);
    }
  }

  return { eligible: sorted, reason_codes: reasonCodes, rejection_counts: rejections };
}

export async function executeRoutedGeneration(
  req: ModelRequest,
  profile: RoutingTaskProfile,
  registry: RegisteredModelEntry[],
  providers: Map<ModelProviderName, ModelProvider>,
  opts: { maxAttempts?: number; deadlineMs?: number } = {},
): Promise<RoutedModelResponse> {
  const tStart = performance.now();
  const selection = selectEligibleModels(registry, profile);
  const routingOverheadMs = Math.round((performance.now() - tStart) * 1000) / 1000;

  const requiredCaps: string[] = ['text'];
  if (profile.requires_tool_calling) requiredCaps.push('toolCalling');
  if (profile.requires_structured_output) requiredCaps.push('structuredOutput');
  if (profile.requires_images) requiredCaps.push('images');

  if (selection.eligible.length === 0) {
    const err = new ModelProviderError(
      'gemini',
      'unsupported_capability',
      `No eligible model satisfies task profile (${Object.keys(selection.rejection_counts).join(', ') || 'none_available'}).`,
    );
    (err as any).routingTelemetry = {
      enabled: true,
      task_type: profile.task_type,
      agent_role: profile.agent_role,
      complexity: profile.complexity,
      data_sensitivity: profile.data_sensitivity,
      selected_provider: null,
      selected_model: null,
      reason_codes: selection.reason_codes,
      required_capabilities: requiredCaps,
      fallback_attempts: 0,
      status: 'no_eligible_model',
      routing_overhead_ms: routingOverheadMs,
      end_to_end_latency_ms: routingOverheadMs,
      reported_input_tokens: 'unknown',
      reported_output_tokens: 'unknown',
      reported_total_tokens: 'unknown',
      estimated_cost_usd: 'unknown',
      error_category: 'no_eligible_model',
    } satisfies RoutingDecisionTelemetry;
    throw err;
  }

  const maxAttempts = Math.max(1, opts.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const deadlineMs = profile.latency_budget_ms ?? opts.deadlineMs ?? DEFAULT_DEADLINE_MS;
  const attempts = selection.eligible.slice(0, maxAttempts);
  let lastError: ModelProviderError | null = null;

  for (let i = 0; i < attempts.length; i++) {
    const entry = attempts[i];
    const provider = providers.get(entry.provider_id);
    if (!provider || !provider.enabled) continue;

    if (performance.now() - tStart > deadlineMs) {
      lastError = new ModelProviderError(entry.provider_id, 'timeout', 'Routing request deadline exceeded.');
      break;
    }

    try {
      // Coordinate retries: disable per-provider retries when router has eligible fallback candidates.
      const res = await provider.generate({
        ...req,
        retries: attempts.length > 1 ? 0 : req.retries,
      });
      const totalMs = Math.round((performance.now() - tStart) * 1000) / 1000;
      const inTok = res.usage?.inputTokens ?? null;
      const outTok = res.usage?.outputTokens ?? null;
      const totTok = res.usage?.totalTokens ?? null;
      const reasonCodes = i > 0 ? [...selection.reason_codes, 'FALLBACK_SUCCEEDED'] : selection.reason_codes;
      return {
        response: res,
        routing: {
          enabled: true,
          task_type: profile.task_type,
          agent_role: profile.agent_role,
          complexity: profile.complexity,
          data_sensitivity: profile.data_sensitivity,
          selected_provider: entry.provider_id,
          selected_model: entry.model_id,
          reason_codes: reasonCodes,
          required_capabilities: requiredCaps,
          fallback_attempts: i,
          status: 'ok',
          routing_overhead_ms: routingOverheadMs,
          end_to_end_latency_ms: totalMs,
          reported_input_tokens: inTok ?? 'unknown',
          reported_output_tokens: outTok ?? 'unknown',
          reported_total_tokens: totTok ?? 'unknown',
          estimated_cost_usd: estimateCostUsd(entry.pricing, inTok, outTok),
          error_category: null,
        },
      };
    } catch (err) {
      if (err instanceof ModelProviderError && err.category === 'budget_exhausted') throw err;
      lastError =
        err instanceof ModelProviderError
          ? err
          : new ModelProviderError(entry.provider_id, 'upstream_error', err instanceof Error ? err.message : String(err));
    }
  }

  throw (
    lastError ??
    new ModelProviderError('gemini', 'upstream_error', 'All eligible routed model attempts failed.')
  );
}
