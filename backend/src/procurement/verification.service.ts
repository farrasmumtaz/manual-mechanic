import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { AuditService } from './audit.service';
import { eligibleCompatibility } from './component-compatibility';
import type { CreateVerificationDto } from './procurement.dto';

export interface ActorContext {
  username: string;
  role: string;
  demoSessionId: string | null;
}

@Injectable()
export class VerificationService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
  ) {}

  async createOrUpdate(dto: CreateVerificationDto, actor: ActorContext) {
    const component = await this.db.client.assetComponent.findUnique({
      where: { id: dto.component_id },
      include: { pump: true },
    });
    if (!component || component.pump_id !== dto.pump_id) {
      throw new NotFoundException(`Komponen ${dto.component_id} pada unit ${dto.pump_id} tidak ditemukan.`);
    }

    if (dto.case_id) {
      const kase = await this.db.client.maintenanceCase.findUnique({ where: { id: dto.case_id } });
      if (!kase || kase.demo_session_id !== actor.demoSessionId || kase.pump_id !== component.pump_id) {
        throw new NotFoundException(`Kasus ${dto.case_id} tidak ditemukan pada sesi aktif.`);
      }
      if (kase.component_id && kase.component_id !== component.id) {
        throw new BadRequestException('Kasus merujuk ke instance komponen lain.');
      }
    }

    let confirmedPartId: string | null = null;
    let confirmedPartNumber: string | null = null;
    const pumpModel = component.pump.model;

    if (dto.status === 'confirmed_part') {
      if (!dto.confirmed_spare_part_id) {
        await this.audit.record({
          actor: actor.username,
          actorRole: actor.role,
          action: 'verification_rejected',
          entityType: 'component',
          entityId: component.id,
          demoSessionId: actor.demoSessionId,
          outcome: 'denied',
          reason: 'Sparepart wajib dipilih untuk konfirmasi kebutuhan part.',
        });
        throw new BadRequestException('Sparepart wajib dipilih saat mengonfirmasi kebutuhan part.');
      }

      const compat = await this.db.client.componentPartCompatibility.findFirst({
        where: {
          ...eligibleCompatibility(component),
          spare_part_id: dto.confirmed_spare_part_id,
        },
        include: { sparePart: true },
      });

      if (!compat || !compat.sparePart.part_number || compat.part_number !== compat.sparePart.part_number) {
        const reason = `Kompatibilitas part ${dto.confirmed_spare_part_id} belum disetujui untuk instance ${component.name} atau nomor part belum teridentifikasi.`;
        await this.audit.record({
          actor: actor.username,
          actorRole: actor.role,
          action: 'verification_incompatible_part',
          entityType: 'component',
          entityId: component.id,
          demoSessionId: actor.demoSessionId,
          changes: { spare_part_id: dto.confirmed_spare_part_id, pump_model: pumpModel },
          outcome: 'denied',
          reason,
        });
        throw new BadRequestException(reason);
      }
      confirmedPartId = compat.spare_part_id;
      confirmedPartNumber = compat.part_number;
    }

    return this.db.transaction(async () => {
      if (dto.case_id) {
        const linked = await this.db.client.maintenanceCase.updateMany({
          where: { id: dto.case_id, OR: [{ component_id: null }, { component_id: component.id }] },
          data: { component_id: component.id },
        });
        if (!linked.count) throw new BadRequestException('Kasus merujuk ke instance komponen lain.');
      }
      const id = await this.db.nextId('TV', 'technical_verifications');
      const row = await this.db.client.technicalVerification.create({
        data: {
          id,
          case_id: dto.case_id ?? null,
          pump_id: dto.pump_id,
          component_id: dto.component_id,
          demo_session_id: actor.demoSessionId,
          status: dto.status,
          severity_override: dto.severity_override ?? null,
          findings: dto.findings.trim(),
          confirmed_spare_part_id: confirmedPartId,
          confirmed_part_number: confirmedPartNumber,
          required_qty: dto.required_qty ?? 1,
          uncertainty_reason: dto.uncertainty_reason?.trim() || null,
          verified_by: actor.username,
          verified_role: actor.role,
        },
        include: { confirmedPart: true },
      });

      // Only update operational AssetComponent metadata outside demo sessions
      if (!actor.demoSessionId) {
        await this.db.client.assetComponent.update({
          where: { id: component.id },
          data: {
            last_inspected_at: new Date(),
            status_source: 'technician',
            status_override: dto.severity_override ?? (dto.status === 'rejected_false_alarm' ? 'normal' : null),
          },
        });
      }

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'technical_verification_recorded',
        entityType: 'technical_verification',
        entityId: row.id,
        demoSessionId: actor.demoSessionId,
        changes: {
          component_id: row.component_id,
          status: row.status,
          confirmed_spare_part_id: row.confirmed_spare_part_id,
          required_qty: row.required_qty,
        },
        outcome: 'success',
      });

      return this.serialize(row);
    });
  }

  async list(filter: { caseId?: string; componentId?: string; demoSessionId: string | null }) {
    const where: Record<string, unknown> = { demo_session_id: filter.demoSessionId };
    if (filter.caseId) where.case_id = filter.caseId;
    if (filter.componentId) where.component_id = filter.componentId;
    const rows = await this.db.client.technicalVerification.findMany({
      where,
      include: { confirmedPart: true },
      orderBy: { created_at: 'desc' },
      take: 30,
    });
    return rows.map((r) => this.serialize(r));
  }

  private serialize(row: any) {
    return {
      id: row.id,
      case_id: row.case_id,
      pump_id: row.pump_id,
      component_id: row.component_id,
      status: row.status,
      severity_override: row.severity_override,
      findings: row.findings,
      confirmed_spare_part_id: row.confirmed_spare_part_id,
      confirmed_part_number: row.confirmed_part_number,
      confirmed_part_name: row.confirmedPart?.name ?? null,
      required_qty: row.required_qty,
      uncertainty_reason: row.uncertainty_reason,
      verified_by: row.verified_by,
      verified_role: row.verified_role,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }
}
