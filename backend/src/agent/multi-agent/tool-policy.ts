import type { ToolsService } from '../../tools/tools.service';
import type { AgentDefinition, AgentId } from './types';

/** Write/side-effect tools strictly forbidden for read-only specialist agents. */
export const WRITE_TOOLS: ReadonlySet<string> = new Set([
  'create_work_order',
  'create_purchase_request',
  'draft_purchase_order',
  'dispatch_supplier_po',
  'schedule_technician',
  'send_notification',
  'escalate_to_senior',
  'save_case_history',
]);

/** Least-privilege server-side tool allowlist per logical agent. */
export const AGENT_TOOL_ALLOWLIST: Record<AgentId, readonly string[]> = {
  orchestrator: [],
  diagnosis: [
    'get_sensor_data',
    'check_sensor_validity',
    'detect_anomaly',
    'classify_fault',
  ],
  maintenance: [
    'search_manual',
    'search_history',
    'list_asset_components',
    'check_inventory',
  ],
  procurement: [
    'check_inventory',
    'search_supplier_catalog',
    'compare_procurement_options',
    'check_procurement_readiness',
  ],
  verification: [
    'check_procurement_readiness',
  ],
};

export const AGENT_DEFINITIONS: Record<AgentId, AgentDefinition> = {
  orchestrator: {
    id: 'orchestrator',
    responsibility: 'Coordinate adaptive plan, delegate tasks to specialists, evaluate results, and enforce termination/budget limits.',
    objective: 'Resolve maintenance investigation safely with minimal specialist invocations and human approval gates.',
    allowedTools: AGENT_TOOL_ALLOWLIST.orchestrator,
    executionBudget: { maxToolCalls: 0, maxLlmCalls: 2, maxIterations: 6 },
    terminationConditions: [
      'sensor_normal',
      'sensor_invalid',
      'needs_clarification',
      'ready_for_human_approval',
      'blocked_by_policy',
      'max_revisions_reached',
    ],
    authorizationBoundary: 'Delegation only; cannot execute tools, modify records, approve POs, or bypass guardrails.',
  },
  diagnosis: {
    id: 'diagnosis',
    responsibility: 'Validate sensor inputs, run ML anomaly/classification, attach bound XAI (never causal), and classify evidence.',
    objective: 'Produce structured diagnostic assessment without fabricating readings or confidence.',
    allowedTools: AGENT_TOOL_ALLOWLIST.diagnosis,
    executionBudget: { maxToolCalls: 4, maxLlmCalls: 1, maxIterations: 1 },
    terminationConditions: ['sensor_invalid', 'normal_confirmed', 'fault_assessed', 'observation_only_deferred'],
    authorizationBoundary: 'Read-only ML/sensor tools; cannot authorize procurement or dispatch work.',
  },
  maintenance: {
    id: 'maintenance',
    responsibility: 'Retrieve applicable manuals (RAG C3), verified history, and component identity; propose evidence-grounded maintenance.',
    objective: 'Return grounded maintenance proposal with source citations and verification requests.',
    allowedTools: AGENT_TOOL_ALLOWLIST.maintenance,
    executionBudget: { maxToolCalls: 4, maxLlmCalls: 1, maxIterations: 2 },
    terminationConditions: ['proposal_ready', 'missing_manual_noted', 'technical_verification_requested'],
    authorizationBoundary: 'Read-only knowledge/history/component tools; cannot create work orders or override applicability.',
  },
  procurement: {
    id: 'procurement',
    responsibility: 'Check inventory, compatibility, supplier catalog, options comparison, and procurement readiness.',
    objective: 'Assess spare-part availability and surface blockers or maintenance plan revision triggers.',
    allowedTools: AGENT_TOOL_ALLOWLIST.procurement,
    executionBudget: { maxToolCalls: 4, maxLlmCalls: 1, maxIterations: 1 },
    terminationConditions: ['stock_sufficient', 'ready_for_draft_po', 'blocked_by_readiness'],
    authorizationBoundary: 'Read-only procurement tools; cannot draft/dispatch POs or bypass verification/approval.',
  },
  verification: {
    id: 'verification',
    responsibility: 'Review proposed conclusions and actions against deterministic EvidenceAnalyzer, readiness, approval freshness, and isolation.',
    objective: 'Identify inconsistencies, stale approvals, or missing evidence before human authorization.',
    allowedTools: AGENT_TOOL_ALLOWLIST.verification,
    executionBudget: { maxToolCalls: 2, maxLlmCalls: 1, maxIterations: 1 },
    terminationConditions: ['verified_ready_for_human', 'blocked_with_reasons', 'clarification_required'],
    authorizationBoundary: 'Read-only deterministic verification; never overrides guardrails or grants human approval.',
  },
};

export interface ScopedExecutionContext {
  caseId: string;
  pumpId: string;
  agentId: AgentId;
}

export interface ScopedToolCallResult {
  ok: boolean;
  data?: any;
  error?: string;
  code?: 'UNAUTHORIZED_TOOL' | 'WRITE_FORBIDDEN' | 'BUDGET_EXCEEDED' | 'CROSS_CASE_VIOLATION' | 'TOOL_ERROR';
}

/**
 * Server-side least-privilege tool executor enforcing allowlist, write guard,
 * call budget, and case/asset isolation independently of any LLM prompt.
 */
export class ScopedToolExecutor {
  readonly invoked: string[] = [];
  readonly violations: string[] = [];
  private calls = 0;
  private readonly maxCalls: number;
  private readonly allowlist: ReadonlySet<string>;

  constructor(
    private readonly tools: Pick<ToolsService, 'call'>,
    private readonly ctx: ScopedExecutionContext,
  ) {
    const def = AGENT_DEFINITIONS[ctx.agentId];
    this.maxCalls = def.executionBudget.maxToolCalls;
    this.allowlist = new Set(def.allowedTools);
  }

  async execute(toolName: string, args: Record<string, any> = {}): Promise<ScopedToolCallResult> {
    if (WRITE_TOOLS.has(toolName) && !this.allowlist.has(toolName)) {
      const msg = `${this.ctx.agentId} denied write tool '${toolName}'`;
      this.violations.push(`WRITE_FORBIDDEN:${msg}`);
      return { ok: false, code: 'WRITE_FORBIDDEN', error: msg };
    }

    if (!this.allowlist.has(toolName)) {
      const msg = `${this.ctx.agentId} not permitted to invoke '${toolName}'`;
      this.violations.push(`UNAUTHORIZED_TOOL:${msg}`);
      return { ok: false, code: 'UNAUTHORIZED_TOOL', error: msg };
    }

    if (this.calls >= this.maxCalls) {
      const msg = `${this.ctx.agentId} exceeded tool budget (${this.maxCalls})`;
      this.violations.push(`BUDGET_EXCEEDED:${msg}`);
      return { ok: false, code: 'BUDGET_EXCEEDED', error: msg };
    }

    if (args.case_id && args.case_id !== this.ctx.caseId) {
      const msg = `Cross-case access blocked: requested ${args.case_id}, scoped to ${this.ctx.caseId}`;
      this.violations.push(`CROSS_CASE_VIOLATION:${msg}`);
      return { ok: false, code: 'CROSS_CASE_VIOLATION', error: msg };
    }

    if (args.pump_id && args.pump_id !== this.ctx.pumpId) {
      const msg = `Cross-asset access blocked: requested ${args.pump_id}, scoped to ${this.ctx.pumpId}`;
      this.violations.push(`CROSS_CASE_VIOLATION:${msg}`);
      return { ok: false, code: 'CROSS_CASE_VIOLATION', error: msg };
    }

    this.calls += 1;
    this.invoked.push(toolName);
    try {
      const data = await this.tools.call(toolName, args, true);
      return { ok: true, data };
    } catch (err: any) {
      return { ok: false, code: 'TOOL_ERROR', error: err?.message ?? String(err) };
    }
  }
}
