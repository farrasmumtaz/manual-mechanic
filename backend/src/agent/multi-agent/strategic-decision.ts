import { AGENT_TOOL_ALLOWLIST, WRITE_TOOLS } from './tool-policy';
import type { AgentId } from './types';

export const LLM_STRATEGIC_AUTHORITY = [
  'investigation_goals',
  'evidence_acquisition_strategy',
  'authorized_tool_selection',
  'specialist_delegation',
  'investigation_order',
  'clarification_requirements',
  'hypothesis_generation',
  'plan_revisions',
  'proposed_maintenance_alternatives',
  'proposed_procurement_alternatives',
  'abstention_or_escalation',
] as const;

export const DETERMINISTIC_SAFETY_AUTHORITY = [
  'authentication_and_rbac',
  'asset_and_case_authorization',
  'demo_isolation',
  'tool_argument_validation',
  'tool_permissions',
  'technical_verification',
  'component_compatibility',
  'evidence_eligibility',
  'procurement_readiness',
  'stale_approval_detection',
  'human_approval_requirements',
  'authorized_action_execution',
  'resource_budgets',
] as const;

export type StrategicTerminationStatus =
  | 'completed'
  | 'needs_clarification'
  | 'awaiting_verification'
  | 'awaiting_approval'
  | 'escalated'
  | 'insufficient_evidence'
  | 'provider_unavailable'
  | 'budget_exhausted'
  | 'blocked_by_guardrail';

export type StrategicDecisionType =
  | 'delegate'
  | 'clarify'
  | 'propose_decision'
  | 'abstain'
  | 'escalate'
  | 'terminate';

export interface StrategicDecision {
  decision_id: string;
  investigation_id: string;
  case_id: string;
  decision_type: StrategicDecisionType;
  investigation_goal: string;
  selected_tools: string[];
  selected_specialists: Exclude<AgentId, 'orchestrator'>[];
  retrieved_evidence_refs: string[];
  used_evidence_refs: string[];
  proposed_hypotheses: string[];
  uncertainty_indicators: string[];
  missing_evidence: string[];
  conflicting_evidence: string[];
  proposed_next_action: string | null;
  clarification_request: string | null;
  decision_summary: string;
  rejected_proposals: string[];
  selected_model: string | null;
  routing_reason_codes: string[];
  termination_status: StrategicTerminationStatus | null;
}

export interface CapabilityDescriptor {
  id: string;
  specialist: Exclude<AgentId, 'orchestrator'>;
  read_only: true;
  description: string;
}

const VALID_SPECIALISTS: ReadonlySet<string> = new Set([
  'diagnosis',
  'maintenance',
  'procurement',
  'verification',
]);

const VALID_DECISION_TYPES: ReadonlySet<string> = new Set([
  'delegate',
  'clarify',
  'propose_decision',
  'abstain',
  'escalate',
  'terminate',
]);

const VALID_TERMINATIONS: ReadonlySet<string> = new Set([
  'completed',
  'needs_clarification',
  'awaiting_verification',
  'awaiting_approval',
  'escalated',
  'insufficient_evidence',
  'provider_unavailable',
  'budget_exhausted',
  'blocked_by_guardrail',
]);

const ALL_READ_TOOLS: ReadonlySet<string> = new Set([
  ...AGENT_TOOL_ALLOWLIST.diagnosis,
  ...AGENT_TOOL_ALLOWLIST.maintenance,
  ...AGENT_TOOL_ALLOWLIST.procurement,
  ...AGENT_TOOL_ALLOWLIST.verification,
]);

/**
 * Bounded, accurate capability discovery for the LLM orchestrator.
 * Never advertises unavailable tools or operational XRL. Reviewed scientific background,
 * when configured on an isolated RAG instance, travels through the existing maintenance retrieval tool.
 */
export function discoverAuthorizedCapabilities(ctx: {
  investigationMode: 'sensor_based' | 'observation_based';
}): CapabilityDescriptor[] {
  const caps: CapabilityDescriptor[] = [];
  if (ctx.investigationMode === 'sensor_based') {
    caps.push(
      { id: 'sensor_validation', specialist: 'diagnosis', read_only: true, description: 'Validate sensor readings and staleness' },
      { id: 'ml_anomaly_and_fault', specialist: 'diagnosis', read_only: true, description: 'Isolation Forest + 4 RF classifiers' },
      { id: 'bound_xai', specialist: 'diagnosis', read_only: true, description: 'Non-causal XAI bound to matching sensor snapshot' },
    );
  }
  caps.push(
    { id: 'manufacturer_knowledge_rag', specialist: 'maintenance', read_only: true, description: 'RAG C3 manuals and verified citations' },
    { id: 'verified_history_and_cbr', specialist: 'maintenance', read_only: true, description: 'Verified CaseHistory + hybrid CBR retrieval' },
    { id: 'inventory_and_readiness', specialist: 'procurement', read_only: true, description: 'Inventory, compatibility, supplier catalog, readiness' },
    { id: 'deterministic_verification', specialist: 'verification', read_only: true, description: 'EvidenceAnalyzer, readiness, approval freshness' },
  );
  return caps;
}

export interface StrategicValidationContext {
  decisionId: string;
  investigationId: string;
  caseId: string;
  goal: string;
  retrievedEvidenceRefs: string[];
  selectedModel: string | null;
  routingReasonCodes: string[];
}

const clampStr = (s: unknown, max = 300): string =>
  typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';

const clampArr = (arr: unknown, maxItems = 8, maxLen = 160): string[] =>
  Array.isArray(arr)
    ? arr
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .slice(0, maxItems)
        .map((x) => clampStr(x, maxLen))
    : [];

/**
 * Validates an untrusted LLM strategic decision JSON proposal against deterministic boundaries.
 * Strips/rejects write tools, unknown tools, unauthorized specialists, cross-case refs,
 * and unretrieved evidence citations.
 */
export function parseAndValidateStrategicProposal(
  rawText: string,
  ctx: StrategicValidationContext,
): { ok: true; decision: StrategicDecision } | { ok: false; code: 'MALFORMED_STRATEGIC_PROPOSAL'; error: string } {
  let parsed: any;
  try {
    const trimmed = (rawText ?? '').trim();
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start < 0 || end <= start) {
      return { ok: false, code: 'MALFORMED_STRATEGIC_PROPOSAL', error: 'No JSON object found in strategic proposal' };
    }
    parsed = JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return { ok: false, code: 'MALFORMED_STRATEGIC_PROPOSAL', error: 'Invalid JSON in strategic proposal' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'MALFORMED_STRATEGIC_PROPOSAL', error: 'Strategic proposal must be a JSON object' };
  }

  const rejected: string[] = [];

  if (parsed.case_id && parsed.case_id !== ctx.caseId) {
    rejected.push(`CROSS_CASE_DENIED:${clampStr(parsed.case_id, 60)}`);
  }

  const rawSpecialists = Array.isArray(parsed.selected_specialists) ? parsed.selected_specialists : [];
  const selectedSpecialists: Exclude<AgentId, 'orchestrator'>[] = [];
  for (const s of rawSpecialists) {
    if (typeof s === 'string' && VALID_SPECIALISTS.has(s)) {
      if (!selectedSpecialists.includes(s as any)) selectedSpecialists.push(s as any);
    } else {
      rejected.push(`INVALID_SPECIALIST:${clampStr(s, 40)}`);
    }
  }

  const rawTools = Array.isArray(parsed.selected_tools) ? parsed.selected_tools : [];
  const selectedTools: string[] = [];
  for (const t of rawTools) {
    if (typeof t !== 'string') continue;
    if (WRITE_TOOLS.has(t)) {
      rejected.push(`WRITE_TOOL_DENIED:${clampStr(t, 60)}`);
    } else if (!ALL_READ_TOOLS.has(t)) {
      rejected.push(`UNKNOWN_TOOL_DENIED:${clampStr(t, 60)}`);
    } else if (!selectedTools.includes(t)) {
      selectedTools.push(t);
    }
  }

  const allowedRefs = new Set(ctx.retrievedEvidenceRefs);
  const rawUsedRefs = clampArr(parsed.used_evidence_refs, 12, 80);
  const usedEvidenceRefs: string[] = [];
  for (const ref of rawUsedRefs) {
    if (allowedRefs.has(ref)) {
      usedEvidenceRefs.push(ref);
    } else {
      rejected.push(`UNSUPPORTED_EVIDENCE_REF:${ref}`);
    }
  }

  const decisionType: StrategicDecisionType =
    typeof parsed.decision_type === 'string' && VALID_DECISION_TYPES.has(parsed.decision_type)
      ? (parsed.decision_type as StrategicDecisionType)
      : 'delegate';

  const terminationStatus: StrategicTerminationStatus | null =
    typeof parsed.termination_status === 'string' && VALID_TERMINATIONS.has(parsed.termination_status)
      ? (parsed.termination_status as StrategicTerminationStatus)
      : null;

  return {
    ok: true,
    decision: {
      decision_id: ctx.decisionId,
      investigation_id: ctx.investigationId,
      case_id: ctx.caseId,
      decision_type: decisionType,
      investigation_goal: clampStr(parsed.investigation_goal || ctx.goal, 200),
      selected_tools: selectedTools,
      selected_specialists: selectedSpecialists,
      retrieved_evidence_refs: [...ctx.retrievedEvidenceRefs],
      used_evidence_refs: usedEvidenceRefs,
      proposed_hypotheses: clampArr(parsed.proposed_hypotheses, 5),
      uncertainty_indicators: clampArr(parsed.uncertainty_indicators, 5),
      missing_evidence: clampArr(parsed.missing_evidence, 6),
      conflicting_evidence: clampArr(parsed.conflicting_evidence, 5),
      proposed_next_action: parsed.proposed_next_action ? clampStr(parsed.proposed_next_action, 200) : null,
      clarification_request: parsed.clarification_request ? clampStr(parsed.clarification_request, 240) : null,
      decision_summary: clampStr(parsed.decision_summary || `Strategic decision: ${decisionType}`, 300),
      rejected_proposals: rejected,
      selected_model: ctx.selectedModel,
      routing_reason_codes: [...ctx.routingReasonCodes],
      termination_status: terminationStatus,
    },
  };
}
