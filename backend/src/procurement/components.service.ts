import { publicHit } from '../agent/material';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { withHistoryTrust } from '../agent/history-trust';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { shelfStock } from '../demo-scope';
import { seedV2Catalog } from '../db/v2-seed';
import { FAULT_LABEL, FAULT_QUERY, now, readingTimeValid, staleReading } from '../domain';
import { StatusStore } from '../monitor/status.store';
import { RagService } from '../rag/rag.service';
import { SimService } from '../sim/sim.service';
import type { AssetComponent, Prisma, Pump } from '../generated/prisma/client';
import { eligibleCompatibility } from './component-compatibility';
import type { ComponentIdentityDto, CreateComponentDto, HpuIdentityDto, IdentityEvidenceDto } from './procurement.dto';
import { AuditService } from './audit.service';
import type { ActorContext } from './verification.service';

export type DisplayState = 'abu-abu' | 'hijau' | 'kuning' | 'merah';
export type DataQuality = 'fresh' | 'stale' | 'invalid' | 'missing';

@Injectable()
export class ComponentsService {
  constructor(
    private readonly db: DbService,
    private readonly sim: SimService,
    private readonly status: StatusStore,
    private readonly rag: RagService,
    private readonly audit: AuditService,
  ) {}

  async listForPump(pumpId: string, demoSessionId: string | null = null) {
    const pump = await this.db.client.pump.findUnique({ where: { id: pumpId } });
    if (!pump) throw new NotFoundException(`Unit ${pumpId} tidak ditemukan.`);
    let components = await this.db.client.assetComponent.findMany({
      where: { pump_id: pumpId },
      orderBy: { id: 'asc' },
    });
    // Ensure v2 component & supplier catalog exists even when SEED_DEMO_DATA=false on an existing DB.
    if (!components.length && pump.is_demo) {
      await this.db.transaction(() => seedV2Catalog(this.db));
      components = await this.db.client.assetComponent.findMany({
        where: { pump_id: pumpId },
        orderBy: { id: 'asc' },
      });
    }
    return Promise.all(components.map((c) => this.buildSummary(pump, c, demoSessionId)));
  }

  private evidenceData(dto: IdentityEvidenceDto, pump: Pump, actor: ActorContext) {
    if (!dto.evidence_kind) {
      if ([dto.evidence_document, dto.evidence_revision, dto.evidence_url, dto.evidence_location, dto.evidence_review].some(Boolean)) {
        throw new BadRequestException('Pilih jenis bukti terlebih dahulu.');
      }
      return undefined;
    }
    const document = dto.evidence_document?.trim();
    const review = dto.evidence_review?.trim();
    const location = dto.evidence_location?.trim();
    const revision = dto.evidence_revision?.trim() || null;
    const url = dto.evidence_url || null;
    if (!document || !review || !location || (dto.evidence_kind === 'public_product' && !url)) {
      throw new BadRequestException('Isi dokumen, halaman atau bagian, catatan peninjauan, dan URL untuk sumber publik.');
    }
    if (pump.is_demo && dto.evidence_kind === 'installed_unit') {
      throw new BadRequestException('Unit simulator hanya menerima dokumentasi publik sebagai referensi.');
    }
    return { kind: dto.evidence_kind, document, revision, url, location, review, reviewer: actor.username };
  }

  private identityData(dto: ComponentIdentityDto, pump: Pump, actor: ActorContext) {
    const identity = {
      manufacturer: dto.manufacturer?.trim() || null,
      model: dto.model?.trim() || null,
      series: dto.series?.trim() || null,
      identity_source: dto.identity_source?.trim() || dto.evidence_document?.trim() || null,
      installed_part_number: dto.installed_part_number?.trim() || null,
    };
    const identity_evidence = this.evidenceData(dto, pump, actor);
    const identified = identity.manufacturer || identity.model || identity.series || identity.installed_part_number;
    if (identified && identity_evidence?.kind !== 'installed_unit') {
      throw new BadRequestException('Identitas terpasang memerlukan bukti dari unit yang sama.');
    }
    if (dto.identity_verified && (pump.is_demo || !identity.manufacturer || !identity.model || !identity.series || !identity.identity_source)) {
      throw new BadRequestException('Verifikasi identitas memerlukan unit operasional, produsen, model, seri, dan sumber bukti.');
    }
    return {
      ...identity,
      identity_evidence: identity_evidence?.kind === 'installed_unit' ? identity_evidence : undefined,
      public_evidence: identity_evidence?.kind === 'public_product' ? identity_evidence : undefined,
      identity_status: pump.is_demo ? 'simulated' : dto.identity_verified ? 'verified' : identity.identity_source ? 'pending' : 'unknown',
    };
  }

  async createComponent(dto: CreateComponentDto, actor: ActorContext) {
    const pump = await this.db.client.pump.findUnique({ where: { id: dto.pump_id } });
    if (!pump) throw new NotFoundException('Unit HPU tidak ditemukan.');
    const identity = this.identityData(dto, pump, actor);
    const position_code = dto.position_code.trim().toLowerCase();
    const component_key = dto.component_key.trim().toLowerCase();
    const component_role = dto.component_role.trim().toLowerCase();
    const name = dto.name.trim();
    if (!position_code || !component_key || !component_role || !name) {
      throw new BadRequestException('Kode posisi, jenis, peran, dan nama komponen wajib diisi.');
    }
    try {
      const component = await this.db.transaction(async () => {
        const row = await this.db.client.assetComponent.create({
          data: { ...identity, id: randomUUID(), pump_id: pump.id, position_code, component_key, component_role, name },
        });
        await this.audit.record({
          actor: actor.username, actorRole: actor.role, action: 'component_identity_recorded',
          entityType: 'component', entityId: row.id, outcome: 'success', changes: identity,
        });
        return row;
      });
      return this.buildSummary(pump, component, null);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Kode posisi sudah digunakan pada unit ini.');
      throw error;
    }
  }

  async updateIdentity(componentId: string, dto: ComponentIdentityDto, actor: ActorContext) {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM asset_components WHERE id=$1 FOR UPDATE', [componentId]);
      const row = await this.db.client.assetComponent.findUnique({ where: { id: componentId }, include: { pump: true } });
      if (!row) throw new NotFoundException('Instance komponen tidak ditemukan.');
      const identity = this.identityData(dto, row.pump, actor);
      const previous = row.public_evidence as { document?: string; revision?: string | null; product?: Prisma.JsonObject } | null;
      const sameDocument = previous?.document === identity.public_evidence?.document && previous?.revision === identity.public_evidence?.revision;
      const data = identity.public_evidence
        ? { public_evidence: { ...identity.public_evidence, ...(sameDocument && previous?.product ? { product: previous.product } : {}) } } : identity;
      const changed = !identity.public_evidence && ((identity.identity_evidence && Object.entries(identity.identity_evidence).some(([key, value]) => (row.identity_evidence as Record<string, unknown> | null)?.[key] !== value)) || row.manufacturer !== identity.manufacturer || row.model !== identity.model
        || row.series !== identity.series || row.installed_part_number !== identity.installed_part_number
        || row.identity_status !== identity.identity_status);
      if (changed && !row.pump.is_demo) {
        await this.db.client.componentPartCompatibility.updateMany({
          where: { component_id: row.id, approved: true },
          data: { approved: false, verification_status: 'pending', review_note: 'Identitas instance berubah. Diperlukan tinjauan ulang.' },
        });
      }
      const component = await this.db.client.assetComponent.update({ where: { id: row.id }, data });
      await this.audit.record({
        actor: actor.username, actorRole: actor.role, action: 'component_identity_updated',
        entityType: 'component', entityId: row.id, outcome: 'success', changes: identity,
      });
      return this.buildSummary(row.pump, component, null);
    });
  }

  async updateHpuIdentity(pumpId: string, dto: HpuIdentityDto, actor: ActorContext) {
    const source = dto.identity_source.trim();
    if (!source) throw new BadRequestException('Sumber identitas unit wajib diisi.');
    return this.db.transaction(async () => {
      const pump = await this.db.client.pump.findUnique({ where: { id: pumpId } });
      if (!pump) throw new NotFoundException('Unit HPU tidak ditemukan.');
      const identity_evidence = this.evidenceData(dto, pump, actor);
      if ([dto.manufacturer, dto.model, dto.configuration_code].some((value) => value?.trim()) && identity_evidence?.kind !== 'installed_unit') {
        throw new BadRequestException('Identitas unit memerlukan bukti konfigurasi unit yang sama.');
      }
      const identity = {
        manufacturer: dto.manufacturer?.trim() || null, model: dto.model?.trim() || null,
        configuration_code: dto.configuration_code?.trim() || null, identity_source: source,
      };
      const publicOnly = pump.is_demo || identity_evidence?.kind === 'public_product';
      const data = publicOnly ? { public_evidence: identity_evidence } : { ...identity, identity_evidence };
      const updated = await this.db.client.pump.update({ where: { id: pump.id }, data });
      if (!publicOnly && (pump.model !== identity.model || pump.manufacturer !== identity.manufacturer
        || pump.configuration_code !== identity.configuration_code || (identity_evidence && Object.entries(identity_evidence)
          .some(([key, value]) => (pump.identity_evidence as Record<string, unknown> | null)?.[key] !== value)))) {
        await this.db.client.componentPartCompatibility.updateMany({
          where: { component: { pump_id: pump.id }, approved: true },
          data: { approved: false, verification_status: 'pending', review_note: 'Konfigurasi HPU berubah. Diperlukan tinjauan ulang.' },
        });
      }
      await this.audit.record({
        actor: actor.username, actorRole: actor.role, action: 'hpu_identity_updated',
        entityType: 'pump', entityId: pump.id, outcome: 'success', changes: data,
      });
      return updated;
    });
  }

  async getComponentDetail(componentId: string, actorRole: string, demoSessionId: string | null = null) {
    let component = await this.db.client.assetComponent.findUnique({
      where: { id: componentId },
      include: { pump: true },
    });
    if (!component && componentId.includes(':')) {
      const pumpId = componentId.split(':')[0];
      const pump = await this.db.client.pump.findUnique({ where: { id: pumpId }, select: { is_demo: true } });
      if (pump?.is_demo) {
        await this.db.transaction(() => seedV2Catalog(this.db));
        component = await this.db.client.assetComponent.findUnique({
          where: { id: componentId },
          include: { pump: true },
        });
      }
    }
    if (!component) throw new NotFoundException(`Komponen ${componentId} tidak ditemukan.`);

    const summary = await this.buildSummary(component.pump, component, demoSessionId);
    const compatibilities = await this.db.client.componentPartCompatibility.findMany({
      where: { component_id: component.id },
      include: { sparePart: true },
      orderBy: { id: 'asc' },
    });

    const eligibleRows = await this.db.client.componentPartCompatibility.findMany({
      where: eligibleCompatibility(component),
      include: { sparePart: true },
      orderBy: { id: 'asc' },
    });
    const eligibleIds = new Set(eligibleRows.filter((row) =>
      row.sparePart.part_number && row.part_number === row.sparePart.part_number).map((row) => row.id));
    const primaryCompat = compatibilities.find((row) => eligibleIds.has(row.id));
    const stockSummary = primaryCompat
      ? await this.stockSnapshot(primaryCompat.spare_part_id, demoSessionId)
      : null;

    const latestReadings = await this.sim.recent(component.pump_id, 1);
    const sensorEvidence = latestReadings.length
      ? {
          timestamp: new Date(latestReadings[0].ts * 1000).toISOString(),
          readings: this.sim.display(latestReadings[0].features),
          nominal: this.sim.nominalDisplay(),
        }
      : null;

    const manualRefs = await this.rag.search(FAULT_QUERY[component.component_key] ?? component.name, 3, 'manual', component);

    const simulationReference = await this.rag.simulationReference(FAULT_QUERY[component.component_key] ?? component.name, component);

    const historyRows = await withHistoryTrust(this.db, await this.db.client.caseHistory.findMany({
      where: {
        pump_id: component.pump_id,
        component_id: component.id,
        OR: demoSessionId ? [{ demo_session_id: null }, { demo_session_id: demoSessionId }] : [{ demo_session_id: null }],
      },
      orderBy: { ts: 'desc' },
      take: 5,
    }));

    const latestVerification = await this.db.client.technicalVerification.findFirst({
      where: { component_id: component.id, demo_session_id: demoSessionId },
      orderBy: { created_at: 'desc' },
      include: { confirmedPart: true },
    });

    const canSupervise = actorRole === 'supervisor' || actorRole === 'owner';
    const actions = [
      { id: 'verify', label: 'Catat pemeriksaan teknis', allowed: true },
      { id: 'procurement', label: 'Buka perbandingan pengadaan', allowed: true },
      { id: 'approve_po', label: 'Setujui PO', allowed: canSupervise },
    ];

    return {
      ...summary,
      representative_visual_notice: 'Visualisasi representatif (bukan model CAD internal detail).',
      sensor_evidence: sensorEvidence,
      manual_references: manualRefs.map((h) => ({
        citation: h.citation,
        heading: h.heading,
        excerpt: publicHit(h).text.slice(0, 260),
        score: h.score,
        scope: h.scope,
        provenance: h.provenance,
        document: h.document,
        location: h.location,
      })),
      simulation_reference: simulationReference,
      maintenance_history: historyRows.map((h) => ({
        id: h.id,
        ts: h.ts ? new Date(h.ts * 1000).toISOString() : null,
        fault: h.fault,
        root_cause: h.root_cause,
        action: h.action,
        part_used: h.part_used,
        verified: h.verified,
      })),
      compatible_parts: compatibilities.map((c) => ({
        id: c.id,
        spare_part_id: c.spare_part_id,
        part_number: c.part_number,
        part_name: c.sparePart.name,
        verification_status: c.verification_status,
        approved: c.approved,
        eligible: eligibleIds.has(c.id),
        source: c.source,
        reviewed_by: c.reviewed_by,
        reviewed_at: c.reviewed_at?.toISOString() ?? null,
        review_note: c.review_note,
        spec: c.compatibility_spec,
      })),
      stock_availability: stockSummary,
      latest_verification: latestVerification
        ? {
            id: latestVerification.id,
            case_id: latestVerification.case_id,
            status: latestVerification.status,
            severity_override: latestVerification.severity_override,
            findings: latestVerification.findings,
            confirmed_spare_part_id: latestVerification.confirmed_spare_part_id,
            confirmed_part_number: latestVerification.confirmed_part_number,
            confirmed_part_name: latestVerification.confirmedPart?.name ?? null,
            required_qty: latestVerification.required_qty,
            uncertainty_reason: latestVerification.uncertainty_reason,
            verified_by: latestVerification.verified_by,
            created_at: latestVerification.created_at.toISOString(),
          }
        : null,
      allowed_actions: actions,
    };
  }

  private async buildSummary(
    pump: Pump,
    component: AssetComponent,
    demoSessionId: string | null,
  ) {
    const latest = await this.sim.recent(pump.id, 1);
    const currentSec = now();
    const pumpStatus = this.status.map[pump.id];

    let dataQuality: DataQuality = 'missing';
    let dataAgeSec: number | null = null;
    let lastCheckedAt: string | null = null;

    if (latest.length) {
      const validTime = readingTimeValid(latest[0].ts);
      if (validTime) {
        dataAgeSec = Math.max(0, Math.round(currentSec - Number(latest[0].ts)));
        lastCheckedAt = new Date(Number(latest[0].ts) * 1000).toISOString();
      }
      if (!validTime || pumpStatus?.state === 'sensor') {
        dataQuality = 'invalid';
      } else if (staleReading(latest[0].ts)) {
        dataQuality = 'stale';
      } else {
        dataQuality = 'fresh';
      }
    }

    const latestVerification = await this.db.client.technicalVerification.findFirst({
      where: { component_id: component.id, demo_session_id: demoSessionId },
      orderBy: { created_at: 'desc' },
    });

    const demoVerification = latestVerification && await this.verificationApplies(latestVerification, component, demoSessionId) ? latestVerification : null;

    const compMl = component.ml_target ? pumpStatus?.components?.[component.ml_target] : null;
    const modelCritical = dataQuality === 'fresh' && !!compMl && compMl.severity >= 1 && compMl.confidence >= 0.6;
    const faultType = compMl
      ? compMl.severity > 0 ? FAULT_LABEL[component.ml_target!] ?? component.component_key : 'Tidak ada indikasi gangguan'
      : 'Belum ada diagnosis ML untuk instance ini';
    const modelConfidence = compMl?.confidence ?? null;
    const mlSeverity = compMl?.severity ?? null;

    let technicianConfirmation: 'unconfirmed' | 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm' = 'unconfirmed';
    let statusSource: 'model' | 'rule' | 'technician' | 'unknown' = 'unknown';
    let displayState: DisplayState = 'abu-abu';
    let severityLabel = 'Belum dievaluasi';
    let statusText = 'Data belum tersedia atau kedaluwarsa';

    if (demoVerification) {
      technicianConfirmation = demoVerification.status as any;
      statusSource = 'technician';
      if (demoVerification.status === 'rejected_false_alarm' && modelCritical) {
        displayState = 'kuning';
        severityLabel = 'Perlu pemeriksaan ulang';
        statusText = 'Teknisi menyatakan normal, tetapi model masih menunjukkan indikasi kritis pada data terbaru.';
      } else if (demoVerification.status === 'rejected_false_alarm') {
        displayState = 'hijau';
        severityLabel = 'Normal (terverifikasi teknisi)';
        statusText = 'Dinyatakan normal setelah pemeriksaan teknisi';
      } else if (demoVerification.severity_override === 'kritis') {
        displayState = 'merah';
        severityLabel = 'Kritis (dikonfirmasi teknisi)';
        statusText = 'Kondisi kritis terkonfirmasi teknisi';
      } else if (modelCritical) {
        displayState = 'merah';
        severityLabel = 'Kritis (aturan ambang model; pemeriksaan teknisi masih berjalan)';
        statusText = 'Model menunjukkan indikasi kritis pada data terbaru; tindak lanjut teknisi belum selesai.';
      } else {
        displayState = 'kuning';
        severityLabel = 'Perlu tindak lanjut (terverifikasi teknisi)';
        statusText = demoVerification.status === 'confirmed_part' ? 'Kebutuhan sparepart terkonfirmasi teknisi' : 'Memerlukan investigasi lanjutan';
      }
    } else if (!component.ml_target) {
      statusText = 'Instance ini belum memiliki cakupan diagnosis ML.';
    } else if (dataQuality === 'missing' || dataQuality === 'stale' || dataQuality === 'invalid') {
      displayState = 'abu-abu';
      statusSource = 'rule';
      severityLabel = dataQuality === 'stale' ? 'Data kedaluwarsa' : dataQuality === 'invalid' ? 'Sensor tidak valid' : 'Belum ada data';
      statusText = dataQuality === 'stale'
        ? `Data sensor kedaluwarsa (${dataAgeSec} dtk lalu); tidak dapat dinyatakan normal.`
        : dataQuality === 'invalid'
          ? 'Pembacaan sensor tidak valid; periksa sensor terlebih dahulu.'
          : 'Belum ada data sensor untuk komponen ini.';
    } else if (compMl) {
      // Explicit rule: model never marks "merah" unless explicit critical rule (severity >= 1 && confidence >= 0.6)
      if (modelCritical) {
        displayState = 'merah';
        statusSource = 'rule';
        severityLabel = 'Kritis (aturan ambang model — belum dikonfirmasi teknisi)';
        statusText = 'Indikasi kritis berdasarkan aturan ambang; memerlukan pemeriksaan teknisi.';
      } else if (compMl.severity > 0 && compMl.p_degraded >= 0.5) {
        displayState = 'kuning';
        statusSource = 'model';
        severityLabel = 'Indikasi gangguan (belum terkonfirmasi)';
        statusText = 'Indikasi awal gangguan oleh model ML; belum terkonfirmasi sebagai kerusakan pasti.';
      } else {
        displayState = 'hijau';
        statusSource = 'model';
        severityLabel = 'Normal pada pemeriksaan terakhir';
        statusText = 'Tidak ada indikasi gangguan pada pemeriksaan terakhir.';
      }
    }

    return {
      id: component.id,
      pump_id: pump.id,
      pump_name: pump.name,
      pump_model: pump.model,
      pump_manufacturer: pump.manufacturer,
      pump_configuration_code: pump.configuration_code,
      pump_identity_source: pump.identity_source,
      pump_identity_evidence: pump.identity_evidence,
      pump_public_evidence: pump.public_evidence,
      is_demo: pump.is_demo,
      pump_location: pump.location,
      component_key: component.component_key,
      position_code: component.position_code,
      component_role: component.component_role,
      ml_target: component.ml_target,
      manufacturer: component.manufacturer,
      model: component.model,
      series: component.series,
      identity_source: component.identity_source,
      identity_evidence: component.identity_evidence,
      public_evidence: component.public_evidence,
      identity_status: component.identity_status,
      name: component.name,
      installed_part_number: component.installed_part_number,
      spec_summary: component.spec_summary,
      confirmed_part_number: demoVerification?.confirmed_part_number ?? null,
      display_state: displayState,
      status_icon: displayState === 'hijau' ? '●' : displayState === 'kuning' ? '▲' : displayState === 'merah' ? '✖' : '◆',
      status_text: statusText,
      status_source: statusSource,
      fault_type: faultType,
      severity: mlSeverity,
      severity_label: severityLabel,
      model_confidence: modelConfidence,
      confidence_disclaimer: 'Keyakinan prediksi model ML — bukan persentase kerusakan fisik komponen.',
      technician_confirmation: technicianConfirmation,
      data_quality: dataQuality,
      data_age_sec: dataAgeSec,
      last_checked_at: latestVerification?.created_at?.toISOString() ?? component.last_inspected_at?.toISOString()
        ?? (component.ml_target ? lastCheckedAt : null),
    };
  }

  /** Verifikasi berhenti menentukan status bila pekerjaannya sudah selesai, atau bila "alarm palsu"-nya sudah terlalu lama. */
  private async verificationApplies(verification: { status: string; created_at: Date }, component: { id: string; pump_id: string; component_key: string; ml_target: string | null }, demoSessionId: string | null) {
    if (verification.status === 'rejected_false_alarm') {
      return Date.now() - verification.created_at.getTime() <= CONFIG.VERIFICATION_VALID_HOURS * 3600_000;
    }
    const repaired = await this.db.client.caseHistory.findFirst({
      where: { OR: [{ component_id: component.id }, { component_id: null, pump_id: component.pump_id, fault: component.ml_target ?? component.component_key }], demo_session_id: demoSessionId, ts: { gt: verification.created_at.getTime() / 1000 } },
      select: { id: true },
    });
    return !repaired;
  }

  private async stockSnapshot(partId: string, demoSessionId: string | null) {
    const inv = await this.db.client.inventory.findUnique({ where: { part_id: partId } });
    if (!inv) return null;
    const activeRes = await this.db.client.inventoryReservation.aggregate({
      where: { part_id: partId, status: 'active', demo_session_id: demoSessionId },
      _sum: { qty: true },
    });
    const demoReceived = demoSessionId
      ? await this.db.client.goodsReceiptLine.aggregate({
          where: { spare_part_id: partId, goodsReceipt: { demo_session_id: demoSessionId } },
          _sum: { qty_received: true },
        })
      : { _sum: { qty_received: 0 } };
    const physical = shelfStock(inv) + Number(demoReceived._sum.qty_received ?? 0);
    const reserved = Number(activeRes._sum.qty ?? 0);
    const available = Math.max(0, physical - reserved);
    return {
      part_id: inv.part_id,
      part_number: inv.part_number,
      name: inv.name,
      location: inv.location,
      physical_stock: physical,
      reserved_stock: reserved,
      available_stock: available,
      min_stock: inv.min_stock ?? 0,
    };
  }
}
