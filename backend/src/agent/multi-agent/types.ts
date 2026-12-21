import type { AdaptivePlan } from '../adaptive-planner';
import type { EvidenceSummary, InvestigationMode } from '../evidence.analyzer';
import type { MlExplanationBundle } from '../../ml/xai.contract';
import type { CommunicationSummary } from './message-bus';
import type { CbrCaseRecord, CbrResult } from '../cbr/cbr.engine';
import type { StrategicDecision, StrategicTerminationStatus } from './strategic-decision';

export type AgentId =
  | 'orchestrator'
  | 'diagnosis'
  | 'maintenance'
  | 'procurement'
  | 'verification';

export type AgentTaskStatus =
  | 'completed'
  | 'blocked'
  | 'needs_clarification'
  | 'failed';

export interface ExecutionBudget {
  maxToolCalls: number;
  maxLlmCalls: number;
  maxIterations: number;
}

export interface AgentDefinition {
  id: AgentId;
  responsibility: string;
  objective: string;
  allowedTools: readonly string[];
  executionBudget: ExecutionBudget;
  terminationConditions: readonly string[];
  authorizationBoundary: string;
}

export interface AgentTask {
  case_id: string;
  task_id: string;
  requesting_agent: AgentId;
  assigned_agent: AgentId;
  objective: string;
  evidence_refs: string[];
  created_at: number;
}

export interface TokenUsageSummary {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface AgentTaskResult {
  case_id: string;
  task_id: string;
  requesting_agent: AgentId;
  assigned_agent: AgentId;
  status: AgentTaskStatus;
  summary: string;
  structured_result: Record<string, any>;
  evidence_refs: string[];
  blocking_reasons: string[];
  tools_invoked: string[];
  provider: string | null;
  model: string | null;
  latency_ms: number;
  tokens: TokenUsageSummary | null;
  started_at: number;
  completed_at: number;
}

/** Structured observable collaboration trace (never stores chain-of-thought or secrets). */
export interface CollaborationTraceEntry {
  task_id: string;
  agent_id: AgentId;
  objective: string;
  status: AgentTaskStatus;
  tools_invoked: string[];
  evidence_refs: string[];
  summary: string;
  blocking_reasons: string[];
  plan_revision: number;
  provider: string | null;
  model: string | null;
  latency_ms: number;
  tokens: TokenUsageSummary | null;
  timestamp: number;
}

export interface PersistedXaiBinding {
  sensor_ts?: number | null;
  prediction_fault?: string | null;
  explanations?: MlExplanationBundle | null;
}

export interface MultiAgentInput {
  case_id: string;
  /** Preserves investigation identity across clarification and resumption. */
  investigation_id?: string;
  pump_id: string;
  component_id?: string | null;
  goal: string;
  investigation_mode?: InvestigationMode;
  complaint?: string;
  technician_observation?: string;
  clarified?: boolean;
  actor_role?: string;
  is_demo?: boolean;
  /** Only passed when already persisted and bound to this exact case/sensor snapshot. */
  bound_xai?: PersistedXaiBinding | null;
  expected_sensor_ts?: number | null;
  approved_by?: string | null;
  approved_evidence_assessed_at?: number | null;
  has_technical_verification?: boolean;
  use_llm_planner?: boolean;
  /** Enables advisory LLM reasoning steps for specialist agents (bounded by maxLlmCalls). */
  use_llm_specialists?: boolean;
  max_revisions?: number;
  /** Explicitly replace a persisted plan after evidence invalidation; historical tasks remain auditable. */
  replan?: boolean;
  /** Optional explicit candidate part name if already known from case context. */
  candidate_part_name?: string | null;
  required_qty?: number;
  /** Explicit execution mode (llm_centric is disabled by default unless opted in). */
  execution_mode?: 'multi_agent' | 'llm_centric';
  max_planning_rounds?: number;
  /** Optional pre-authorized CBR candidate records for advisory historical retrieval (0 extra LLM calls). */
  cbr_candidates?: CbrCaseRecord[];
  /** Optional test/simulation hook to verify unauthorized tool blocking. */
  requested_tool_override?: { agent: AgentId; tool: string; args?: Record<string, any> };
}

export interface MultiAgentRunResult {
  case_id: string;
  investigation_id: string;
  pump_id: string;
  communication_summary: CommunicationSummary;
  investigation_mode: InvestigationMode;
  status:
    | 'normal'
    | 'sensor_invalid'
    | 'needs_clarification'
    | 'ready_for_human_approval'
    | 'blocked'
    | 'escalated'
    | 'failed';
  summary: string;
  selected_agents: AgentId[];
  plan: AdaptivePlan;
  evidence_summary: EvidenceSummary | null;
  citations: string[];
  procurement_readiness: Record<string, any> | null;
  cbr_evidence?: CbrResult | null;
  execution_mode?: 'multi_agent' | 'llm_centric';
  strategic_decisions?: StrategicDecision[];
  termination_status?: StrategicTerminationStatus;
  tasks: AgentTaskResult[];
  collaboration_trace: CollaborationTraceEntry[];
  guardrail_violations: string[];
  total_llm_calls: number;
  llm_calls_by_agent: Record<AgentId, number>;
  total_tokens: number;
  total_latency_ms: number;
  requires_human_approval: boolean;
  /** Deterministic disclaimer: LLM outputs never override validation or authorization. */
  authority_notice: string;
}
