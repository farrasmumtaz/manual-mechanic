import { Injectable, Optional } from '@nestjs/common';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { CaseStore } from '../agent/case.store';
import type { TaskLifecycleState } from '../agent/multi-agent/message-bus';
import { ToolsService } from '../tools/tools.service';

export const A2A_PROTOCOL_VERSION = '1.0' as const;
export const MAX_A2A_PAYLOAD_BYTES = 4096;
export const MAX_A2A_TASKS_IN_MEMORY = 100;

export type A2aSkillId = 'hydraulic-knowledge-search' | 'case-diagnosis-summary';

export type A2aTaskState =
  | 'submitted'
  | 'working'
  | 'completed'
  | 'failed'
  | 'canceled'
  | 'input-required';

export const A2A_TO_INTERNAL_STATE: Record<A2aTaskState, TaskLifecycleState> = {
  submitted: 'pending',
  working: 'running',
  completed: 'completed',
  failed: 'failed',
  canceled: 'cancelled',
  'input-required': 'blocked',
};

export interface A2aExternalCaller {
  token: string;
  callerId: string;
  scopes: A2aSkillId[];
  allowedCaseIds?: string[];
  expiresAt?: number; // unix seconds
}

export interface A2aTaskRecord {
  id: string;
  contextId: string;
  callerId: string;
  skillId: A2aSkillId;
  state: A2aTaskState;
  internalState: TaskLifecycleState;
  artifact?: Record<string, any>;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

const ALLOWED_SKILLS: ReadonlySet<string> = new Set<A2aSkillId>([
  'hydraulic-knowledge-search',
  'case-diagnosis-summary',
]);

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  'grant_tools',
  'grant_permissions',
  'bypass_approval',
  'override_verification',
  'draft_purchase_order',
  'create_work_order',
  'dispatch_supplier_po',
  'approve_po',
]);

function safeTokenEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function rpcError(id: string | number | null, code: number, message: string, data?: Record<string, any>) {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } };
}

/**
 * Minimal A2A v1.0 compatible JSON-RPC 2.0 adapter (synchronous read-only subset).
 * Disabled by default (A2A_ENABLED=true required).
 * In-process task cache only — does not claim durable/distributed async task persistence.
 */
@Injectable()
export class A2aAdapterService {
  private readonly tasks = new Map<string, A2aTaskRecord>();
  private readonly seenMessageIds = new Set<string>();
  private callerRegistry: A2aExternalCaller[] | null = null;

  constructor(
    private readonly tools: ToolsService,
    @Optional() private readonly cases?: CaseStore,
  ) {}

  isEnabled(): boolean {
    return process.env.A2A_ENABLED === 'true';
  }

  /** Test/config helper for injecting explicit external caller credentials. */
  setCallerRegistry(callers: A2aExternalCaller[]): void {
    this.callerRegistry = callers;
  }

  private getCallers(): A2aExternalCaller[] {
    if (this.callerRegistry) return this.callerRegistry;
    const raw = process.env.A2A_EXTERNAL_TOKENS;
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  getAgentCard(baseUrl: string) {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    return {
      name: 'ManualMechanic',
      description: 'Read-only hydraulic knowledge and authorized case diagnosis summary adapter (A2A v1.0 compatible subset).',
      version: '1.0.0',
      supportedInterfaces: [
        {
          url: `${cleanBase}/api/a2a/v1`,
          protocolBinding: 'JSONRPC',
          protocolVersion: A2A_PROTOCOL_VERSION,
        },
      ],
      defaultInputModes: ['application/json', 'text/plain'],
      defaultOutputModes: ['application/json'],
      capabilities: {
        streaming: false,
        pushNotifications: false,
      },
      authentication: {
        schemes: ['Bearer'],
      },
      skills: [
        {
          id: 'hydraulic-knowledge-search',
          name: 'Hydraulic Knowledge Search',
          description: 'Read-only search across general and manufacturer hydraulic reference manuals (RAG C3).',
          tags: ['hydraulic', 'knowledge', 'manual', 'read-only'],
          examples: ['Search cooling efficiency troubleshooting references'],
        },
        {
          id: 'case-diagnosis-summary',
          name: 'Authorized Case Diagnosis Summary',
          description: 'Returns a sanitized diagnosis summary for an explicitly authorized case ID (no internal state or secrets).',
          tags: ['maintenance', 'diagnosis', 'summary', 'read-only'],
          examples: ['Get diagnosis summary for authorized case C-0001'],
        },
      ],
    };
  }

  authenticate(authHeader?: string, callerIdHeader?: string): { ok: true; caller: A2aExternalCaller } | { ok: false; code: number; message: string } {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { ok: false, code: -32001, message: 'Missing or invalid Bearer authentication header' };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return { ok: false, code: -32001, message: 'Empty Bearer token' };
    }
    const callers = this.getCallers();
    const matched = callers.find((c) => typeof c.token === 'string' && safeTokenEqual(c.token, token));
    if (!matched) {
      return { ok: false, code: -32001, message: 'Invalid external agent credentials' };
    }
    if (matched.expiresAt && matched.expiresAt < Math.floor(Date.now() / 1000)) {
      return { ok: false, code: -32001, message: 'External agent credential expired' };
    }
    if (callerIdHeader && callerIdHeader !== matched.callerId) {
      return { ok: false, code: -32003, message: 'Spoofed external caller identity rejected' };
    }
    return { ok: true, caller: matched };
  }

  async handleJsonRpc(body: any, authHeader?: string, callerIdHeader?: string) {
    const id = body?.id ?? null;
    if (!body || typeof body !== 'object' || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
      return rpcError(id, -32600, 'Invalid JSON-RPC 2.0 request');
    }

    const auth = this.authenticate(authHeader, callerIdHeader);
    if (!auth.ok) return rpcError(id, auth.code, auth.message);
    const caller = auth.caller;

    const params = body.params ?? {};
    if (params.protocolVersion && params.protocolVersion !== A2A_PROTOCOL_VERSION) {
      return rpcError(id, -32602, `Unsupported protocolVersion '${params.protocolVersion}'; expected '${A2A_PROTOCOL_VERSION}'`);
    }

    let payloadBytes = 0;
    try {
      payloadBytes = Buffer.byteLength(JSON.stringify(params), 'utf8');
    } catch {
      return rpcError(id, -32602, 'Request params are not JSON-serializable');
    }
    if (payloadBytes > MAX_A2A_PAYLOAD_BYTES) {
      return rpcError(id, -32602, `Payload exceeds maximum limit (${MAX_A2A_PAYLOAD_BYTES} bytes)`);
    }

    if (body.method === 'SendMessage' || body.method === 'message/send') {
      return this.handleSendMessage(id, params, caller);
    }
    if (body.method === 'GetTask' || body.method === 'tasks/get') {
      return this.handleGetTask(id, params, caller);
    }
    if (body.method === 'CancelTask' || body.method === 'tasks/cancel') {
      return this.handleCancelTask(id, params, caller);
    }
    return rpcError(id, -32601, `Unsupported method '${body.method}'`);
  }

  private async handleSendMessage(id: string | number | null, params: any, caller: A2aExternalCaller) {
    const msg = params?.message;
    if (!msg || typeof msg !== 'object' || !Array.isArray(msg.parts) || msg.parts.length === 0) {
      return rpcError(id, -32602, 'Missing valid message.parts array');
    }

    const messageId = typeof msg.messageId === 'string' && msg.messageId.trim() ? msg.messageId.trim() : null;
    if (messageId) {
      if (this.seenMessageIds.has(messageId)) {
        return rpcError(id, -32004, `Duplicate or replayed messageId '${messageId}'`);
      }
      this.seenMessageIds.add(messageId);
    }

    // Reject privilege-escalation keys anywhere in top-level params or message metadata.
    const checkKeys = [...Object.keys(params), ...Object.keys(msg), ...Object.keys(params?.metadata ?? {})];
    for (const k of checkKeys) {
      if (FORBIDDEN_KEYS.has(k)) {
        return rpcError(id, -32003, `Forbidden privilege-escalation key '${k}'`);
      }
    }

    const skillId = (params.skillId ?? msg.metadata?.skillId ?? 'hydraulic-knowledge-search') as string;
    if (!ALLOWED_SKILLS.has(skillId)) {
      return rpcError(id, -32003, `Skill '${skillId}' is not allowed for external callers`);
    }
    if (!caller.scopes.includes(skillId as A2aSkillId)) {
      return rpcError(id, -32003, `Caller '${caller.callerId}' lacks scope for skill '${skillId}'`);
    }

    if (this.tasks.size >= MAX_A2A_TASKS_IN_MEMORY) {
      const oldestKey = this.tasks.keys().next().value;
      if (oldestKey) this.tasks.delete(oldestKey);
    }

    const taskId = `A2A-${randomUUID().slice(0, 12)}`;
    const contextId = typeof msg.contextId === 'string' && msg.contextId ? msg.contextId : taskId;
    const nowSec = Math.floor(Date.now() / 1000);
    const task: A2aTaskRecord = {
      id: taskId,
      contextId,
      callerId: caller.callerId,
      skillId: skillId as A2aSkillId,
      state: 'working',
      internalState: A2A_TO_INTERNAL_STATE.working,
      createdAt: nowSec,
      updatedAt: nowSec,
    };

    try {
      if (skillId === 'hydraulic-knowledge-search') {
        const queryPart = msg.parts.find((p: any) => typeof p?.text === 'string');
        const query = (queryPart?.text ?? '').trim().slice(0, 300);
        if (!query) {
          task.state = 'failed';
          task.internalState = A2A_TO_INTERNAL_STATE.failed;
          task.error = 'Query text is required';
          this.tasks.set(taskId, task);
          return rpcError(id, -32602, 'Query text is required for hydraulic-knowledge-search');
        }
        const res = await this.tools.call('search_manual', { query, k: 3 }, true);
        const hits = Array.isArray(res?.results)
          ? res.results.slice(0, 3).map((h: any) => ({
              citation: h?.citation ?? null,
              source: h?.source ?? null,
              score: h?.score ?? null,
            }))
          : [];
        task.state = 'completed';
        task.internalState = A2A_TO_INTERNAL_STATE.completed;
        task.artifact = { skillId, citations: hits, readOnly: true };
      } else {
        const caseId = String(params.caseId ?? msg.metadata?.caseId ?? '').trim();
        if (!caseId) {
          return rpcError(id, -32602, 'caseId is required for case-diagnosis-summary');
        }
        if (!caller.allowedCaseIds || !caller.allowedCaseIds.includes(caseId)) {
          return rpcError(id, -32003, `Caller '${caller.callerId}' is not authorized to access case '${caseId}'`);
        }
        const c = this.cases ? await this.cases.get(caseId) : null;
        if (!c) {
          return rpcError(id, -32002, `Case '${caseId}' not found`);
        }
        task.state = 'completed';
        task.internalState = A2A_TO_INTERNAL_STATE.completed;
        task.artifact = {
          skillId,
          caseId: c.id,
          pumpId: c.pump_id ?? null,
          status: c.status,
          investigationMode: c.state?.investigation_mode ?? 'sensor_based',
          fault: c.fault ?? null,
          summary: typeof c.summary === 'string' ? c.summary.slice(0, 400) : null,
          readOnly: true,
        };
      }
    } catch {
      task.state = 'failed';
      task.internalState = A2A_TO_INTERNAL_STATE.failed;
      task.error = 'Internal capability execution failed';
      task.updatedAt = Math.floor(Date.now() / 1000);
      this.tasks.set(taskId, task);
      return rpcError(id, -32000, 'Internal capability execution failed', { taskId, state: task.state });
    }

    task.updatedAt = Math.floor(Date.now() / 1000);
    this.tasks.set(taskId, task);
    return {
      jsonrpc: '2.0',
      id,
      result: {
        task: {
          id: task.id,
          contextId: task.contextId,
          status: { state: task.state, timestamp: task.updatedAt },
          artifacts: task.artifact ? [{ name: task.skillId, parts: [{ data: task.artifact }] }] : [],
        },
      },
    };
  }

  private handleGetTask(id: string | number | null, params: any, caller: A2aExternalCaller) {
    const taskId = String(params?.id ?? params?.taskId ?? '');
    const task = this.tasks.get(taskId);
    if (!task || task.callerId !== caller.callerId) {
      return rpcError(id, -32002, `Task '${taskId}' not found`);
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        task: {
          id: task.id,
          contextId: task.contextId,
          status: { state: task.state, timestamp: task.updatedAt },
          artifacts: task.artifact ? [{ name: task.skillId, parts: [{ data: task.artifact }] }] : [],
        },
      },
    };
  }

  private handleCancelTask(id: string | number | null, params: any, caller: A2aExternalCaller) {
    const taskId = String(params?.id ?? params?.taskId ?? '');
    const task = this.tasks.get(taskId);
    if (!task || task.callerId !== caller.callerId) {
      return rpcError(id, -32002, `Task '${taskId}' not found`);
    }
    if (task.state === 'completed' || task.state === 'failed' || task.state === 'canceled') {
      return rpcError(id, -32005, `Task '${taskId}' is already in terminal state '${task.state}'`);
    }
    task.state = 'canceled';
    task.internalState = A2A_TO_INTERNAL_STATE.canceled;
    task.updatedAt = Math.floor(Date.now() / 1000);
    return {
      jsonrpc: '2.0',
      id,
      result: {
        task: {
          id: task.id,
          contextId: task.contextId,
          status: { state: task.state, timestamp: task.updatedAt },
        },
      },
    };
  }
}
