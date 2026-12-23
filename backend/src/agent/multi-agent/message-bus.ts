import { now } from '../../domain';
import type { AgentId } from './types';

export type InternalMessageType =
  | 'TASK_REQUEST'
  | 'TASK_RESULT'
  | 'EVIDENCE_UPDATE'
  | 'CLARIFICATION_REQUEST'
  | 'CLARIFICATION_RESPONSE'
  | 'PLAN_REVISION_REQUEST'
  | 'CONFLICT_DETECTED'
  | 'ESCALATION'
  | 'TASK_CANCELLED'
  | 'TASK_FAILED';

export type TaskLifecycleState =
  | 'pending'
  | 'running'
  | 'completed'
  | 'blocked'
  | 'failed'
  | 'cancelled';

export interface InternalAgentMessage {
  message_id: string;
  case_id: string;
  investigation_id: string;
  correlation_id: string;
  causation_id: string | null;
  task_id: string;
  sender_agent: AgentId;
  recipient_agent: AgentId;
  message_type: InternalMessageType;
  schema_version: '1.0';
  payload: Record<string, any>;
  evidence_refs: string[];
  created_at: number;
  status: TaskLifecycleState;
}

export interface CommunicationSummary {
  investigation_id: string;
  delivered_count: number;
  rejected_count: number;
  rejection_codes: string[];
  task_count: number;
  transition_count: number;
  message_types: Partial<Record<InternalMessageType, number>>;
  task_states: Record<string, TaskLifecycleState>;
}

export type DispatchErrorCode =
  | 'SPOOFED_SENDER'
  | 'UNAUTHORIZED_ROUTE'
  | 'INVALID_MESSAGE_TYPE'
  | 'MALFORMED_PAYLOAD'
  | 'CROSS_CASE_VIOLATION'
  | 'CROSS_INVESTIGATION_VIOLATION'
  | 'DUPLICATE_MESSAGE'
  | 'OVERSIZED_PAYLOAD'
  | 'PRIVILEGE_ESCALATION_BLOCKED'
  | 'INVALID_TRANSITION'
  | 'DUPLICATE_COMPLETION'
  | 'TASK_CANCELLED'
  | 'BUDGET_EXCEEDED';

export interface DispatchResult {
  ok: boolean;
  code?: DispatchErrorCode;
  error?: string;
}

export const MAX_MESSAGES_PER_INVESTIGATION = 40;
export const MAX_TASKS_PER_INVESTIGATION = 12;
export const MAX_DELEGATION_DEPTH = 3;
export const MAX_MESSAGE_PAYLOAD_BYTES = 4096;

const VALID_AGENTS: ReadonlySet<string> = new Set([
  'orchestrator',
  'diagnosis',
  'maintenance',
  'procurement',
  'verification',
]);

const ORCH_TO_SPEC_TYPES: ReadonlySet<InternalMessageType> = new Set([
  'TASK_REQUEST',
  'CLARIFICATION_RESPONSE',
  'TASK_CANCELLED',
]);

const SPEC_TO_ORCH_TYPES: ReadonlySet<InternalMessageType> = new Set([
  'TASK_RESULT',
  'EVIDENCE_UPDATE',
  'CLARIFICATION_REQUEST',
  'PLAN_REVISION_REQUEST',
  'CONFLICT_DETECTED',
  'ESCALATION',
  'TASK_FAILED',
]);

const FORBIDDEN_PAYLOAD_KEYS: ReadonlySet<string> = new Set([
  'grant_tools',
  'grant_permissions',
  'bypass_approval',
  'override_verification',
  'approve_po',
  'authorize_dispatch',
]);

export const LEGAL_TASK_TRANSITIONS: Record<TaskLifecycleState, ReadonlySet<TaskLifecycleState>> = {
  pending: new Set(['running', 'cancelled']),
  running: new Set(['completed', 'blocked', 'failed', 'cancelled']),
  completed: new Set(),
  blocked: new Set(),
  failed: new Set(),
  cancelled: new Set(),
};

const TERMINAL_STATES: ReadonlySet<TaskLifecycleState> = new Set([
  'completed',
  'blocked',
  'failed',
  'cancelled',
]);

/**
 * In-process hub-and-spoke internal message dispatcher with runtime validation,
 * task lifecycle enforcement, execution budgets, and privilege-escalation guards.
 * Internal messages are treated as untrusted data and never grant permissions.
 */
export class InternalMessageDispatcher {
  private readonly seenMessages = new Set<string>();
  private readonly taskStates = new Map<string, TaskLifecycleState>();
  private readonly messageTypes: Partial<Record<InternalMessageType, number>> = {};
  private readonly rejectionCodes = new Set<string>();
  private deliveredCount = 0;
  private rejectedCount = 0;
  private transitionCount = 0;

  constructor(
    readonly caseId: string,
    readonly investigationId: string,
    private readonly limits = {
      maxMessages: MAX_MESSAGES_PER_INVESTIGATION,
      maxTasks: MAX_TASKS_PER_INVESTIGATION,
      maxPayloadBytes: MAX_MESSAGE_PAYLOAD_BYTES,
    },
  ) {}

  transitionTask(taskId: string, nextState: TaskLifecycleState): DispatchResult {
    const current = this.taskStates.get(taskId);
    if (!current) {
      if (!this.taskStates.has(taskId) && this.taskStates.size >= this.limits.maxTasks) {
        return this.reject('BUDGET_EXCEEDED', `Task budget (${this.limits.maxTasks}) exceeded`);
      }
      if (nextState !== 'pending') {
        return this.reject('INVALID_TRANSITION', `Task ${taskId} must start in 'pending', got '${nextState}'`);
      }
      this.taskStates.set(taskId, 'pending');
      this.transitionCount += 1;
      return { ok: true };
    }

    if (current === 'cancelled') {
      return this.reject('TASK_CANCELLED', `Task ${taskId} is already cancelled`);
    }
    if (TERMINAL_STATES.has(current)) {
      return this.reject('DUPLICATE_COMPLETION', `Task ${taskId} already in terminal state '${current}'`);
    }
    if (!LEGAL_TASK_TRANSITIONS[current].has(nextState)) {
      return this.reject('INVALID_TRANSITION', `Illegal transition ${current} -> ${nextState} for ${taskId}`);
    }

    this.taskStates.set(taskId, nextState);
    this.transitionCount += 1;
    return { ok: true };
  }

  dispatch(msg: InternalAgentMessage, depth = 1): DispatchResult {
    if (!msg || typeof msg !== 'object') {
      return this.reject('MALFORMED_PAYLOAD', 'Message must be an object');
    }
    if (this.deliveredCount >= this.limits.maxMessages) {
      return this.reject('BUDGET_EXCEEDED', `Message budget (${this.limits.maxMessages}) exceeded`);
    }
    if (depth > MAX_DELEGATION_DEPTH) {
      return this.reject('BUDGET_EXCEEDED', `Delegation depth (${MAX_DELEGATION_DEPTH}) exceeded`);
    }
    if (!msg.message_id || typeof msg.message_id !== 'string') {
      return this.reject('MALFORMED_PAYLOAD', 'Missing message_id');
    }
    if (this.seenMessages.has(msg.message_id)) {
      return this.reject('DUPLICATE_MESSAGE', `Duplicate message_id '${msg.message_id}'`);
    }
    if (!VALID_AGENTS.has(msg.sender_agent)) {
      return this.reject('SPOOFED_SENDER', `Unknown sender '${String(msg.sender_agent)}'`);
    }
    if (!VALID_AGENTS.has(msg.recipient_agent)) {
      return this.reject('UNAUTHORIZED_ROUTE', `Unknown recipient '${String(msg.recipient_agent)}'`);
    }
    if (msg.case_id !== this.caseId) {
      return this.reject('CROSS_CASE_VIOLATION', `Expected case ${this.caseId}, got ${msg.case_id}`);
    }
    if (msg.investigation_id !== this.investigationId) {
      return this.reject('CROSS_INVESTIGATION_VIOLATION', `Expected investigation ${this.investigationId}, got ${msg.investigation_id}`);
    }

    const fromOrch = msg.sender_agent === 'orchestrator' && msg.recipient_agent !== 'orchestrator';
    const toOrch = msg.sender_agent !== 'orchestrator' && msg.recipient_agent === 'orchestrator';
    if (!fromOrch && !toOrch) {
      return this.reject('UNAUTHORIZED_ROUTE', `Direct route ${msg.sender_agent} -> ${msg.recipient_agent} is forbidden`);
    }

    const validType = fromOrch
      ? ORCH_TO_SPEC_TYPES.has(msg.message_type)
      : SPEC_TO_ORCH_TYPES.has(msg.message_type);
    if (!validType) {
      const known = ORCH_TO_SPEC_TYPES.has(msg.message_type) || SPEC_TO_ORCH_TYPES.has(msg.message_type);
      return known
        ? this.reject('UNAUTHORIZED_ROUTE', `Message type '${msg.message_type}' not permitted on ${msg.sender_agent} -> ${msg.recipient_agent}`)
        : this.reject('INVALID_MESSAGE_TYPE', `Invalid message_type '${String(msg.message_type)}'`);
    }

    if (msg.schema_version !== '1.0' || !msg.payload || typeof msg.payload !== 'object' || Array.isArray(msg.payload)) {
      return this.reject('MALFORMED_PAYLOAD', 'Invalid schema_version or non-object payload');
    }

    for (const key of Object.keys(msg.payload)) {
      if (FORBIDDEN_PAYLOAD_KEYS.has(key)) {
        return this.reject('PRIVILEGE_ESCALATION_BLOCKED', `Forbidden privilege key '${key}' in message payload`);
      }
    }

    let serializedBytes = 0;
    try {
      serializedBytes = Buffer.byteLength(JSON.stringify(msg.payload), 'utf8');
    } catch {
      return this.reject('MALFORMED_PAYLOAD', 'Payload is not JSON-serializable');
    }
    if (serializedBytes > this.limits.maxPayloadBytes) {
      return this.reject('OVERSIZED_PAYLOAD', `Payload (${serializedBytes} B) exceeds limit (${this.limits.maxPayloadBytes} B)`);
    }

    const taskState = this.taskStates.get(msg.task_id);
    if (taskState === 'cancelled' && msg.message_type !== 'TASK_CANCELLED') {
      return this.reject('TASK_CANCELLED', `Cannot deliver ${msg.message_type} to cancelled task ${msg.task_id}`);
    }

    this.seenMessages.add(msg.message_id);
    this.deliveredCount += 1;
    this.messageTypes[msg.message_type] = (this.messageTypes[msg.message_type] ?? 0) + 1;
    return { ok: true };
  }

  summary(): CommunicationSummary {
    const statesObj: Record<string, TaskLifecycleState> = {};
    for (const [k, v] of this.taskStates.entries()) statesObj[k] = v;
    return {
      investigation_id: this.investigationId,
      delivered_count: this.deliveredCount,
      rejected_count: this.rejectedCount,
      rejection_codes: Array.from(this.rejectionCodes),
      task_count: this.taskStates.size,
      transition_count: this.transitionCount,
      message_types: { ...this.messageTypes },
      task_states: statesObj,
    };
  }

  buildEnvelope(
    seq: number,
    taskId: string,
    sender: AgentId,
    recipient: AgentId,
    messageType: InternalMessageType,
    status: TaskLifecycleState,
    payload: Record<string, any>,
    evidenceRefs: string[] = [],
    causationId: string | null = null,
  ): InternalAgentMessage {
    return {
      message_id: `${this.investigationId}-M${String(seq).padStart(2, '0')}`,
      case_id: this.caseId,
      investigation_id: this.investigationId,
      correlation_id: this.investigationId,
      causation_id: causationId,
      task_id: taskId,
      sender_agent: sender,
      recipient_agent: recipient,
      message_type: messageType,
      schema_version: '1.0',
      payload,
      evidence_refs: evidenceRefs,
      created_at: now(),
      status,
    };
  }

  private reject(code: DispatchErrorCode, error: string): DispatchResult {
    this.rejectedCount += 1;
    this.rejectionCodes.add(code);
    return { ok: false, code, error };
  }
}
