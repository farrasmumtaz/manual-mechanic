import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

export interface AuditInput {
  actor: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  demoSessionId?: string | null;
  version?: number | null;
  changes?: Record<string, unknown> | null;
  outcome: 'success' | 'denied' | 'failed';
  reason?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: DbService) {}

  async record(input: AuditInput) {
    const row = await this.db.client.auditEvent.create({
      data: {
        actor: input.actor,
        actor_role: input.actorRole,
        action: input.action,
        entity_type: input.entityType,
        entity_id: input.entityId,
        demo_session_id: input.demoSessionId ?? null,
        version: input.version ?? null,
        changes: (input.changes ?? undefined) as any,
        outcome: input.outcome,
        reason: input.reason ?? null,
      },
    });
    return this.serialize(row);
  }

  async list(filter: { entityType?: string; entityId?: string; demoSessionId?: string | null; limit?: number }) {
    const take = Math.max(1, Math.min(filter.limit ?? 50, 200));
    const where: Record<string, unknown> = {
      demo_session_id: filter.demoSessionId ?? null,
    };
    if (filter.entityType) where.entity_type = filter.entityType;
    if (filter.entityId) where.entity_id = filter.entityId;
    const rows = await this.db.client.auditEvent.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take,
    });
    return rows.map((r) => this.serialize(r));
  }

  private serialize(row: {
    id: bigint; actor: string; actor_role: string; action: string; entity_type: string;
    entity_id: string; demo_session_id: string | null; version: number | null;
    changes: unknown; outcome: string; reason: string | null; created_at: Date;
  }) {
    return {
      id: Number(row.id),
      actor: row.actor,
      actor_role: row.actor_role,
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      demo_session_id: row.demo_session_id,
      version: row.version,
      changes: row.changes ?? null,
      outcome: row.outcome,
      reason: row.reason,
      created_at: row.created_at.toISOString(),
    };
  }
}
