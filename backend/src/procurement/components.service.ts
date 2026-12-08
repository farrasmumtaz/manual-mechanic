import { Injectable, NotFoundException } from '@nestjs/common';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { seedV2Catalog } from '../db/v2-seed';
import { FAULT_LABEL, FAULT_QUERY, now } from '../domain';
import { StatusStore } from '../monitor/status.store';
import { RagService } from '../rag/rag.service';
import { SimService } from '../sim/sim.service';

export type DisplayState = 'abu-abu' | 'hijau' | 'kuning' | 'merah';
export type DataQuality = 'fresh' | 'stale' | 'invalid' | 'missing';

@Injectable()
export class ComponentsService {
  constructor(
    private readonly db: DbService,
    private readonly sim: SimService,
    private readonly status: StatusStore,
    private readonly rag: RagService,
  ) {}

  async listForPump(pumpId: string, demoSessionId: string | null = null) {
    const pump = await this.db.client.pump.findUnique({ where: { id: pumpId } });
    if (!pump) throw new NotFoundException(`Unit ${pumpId} tidak ditemukan.`);
    let components = await this.db.client.assetComponent.findMany({
      where: { pump_id: pumpId },
      orderBy: { id: 'asc' },
    });
    // Ensure v2 component & supplier catalog exists even when SEED_DEMO_DATA=false on an existing DB.
    if (!components.length) {
      await this.db.transaction(() => seedV2Catalog(this.db));
      components = await this.db.client.assetComponent.findMany({
        where: { pump_id: pumpId },
        orderBy: { id: 'asc' },
      });
    }
    return Promise.all(components.map((c) => this.buildSummary(pump, c, demoSessionId)));
  }

  async getComponentDetail(componentId: string, actorRole: string, demoSessionId: string | null = null) {
    let component = await this.db.client.assetComponent.findUnique({
      where: { id: componentId },
      include: { pump: true },
    });
    if (!component && componentId.includes(':')) {
      const pumpId = componentId.split(':')[0];
      const pumpExists = await this.db.client.pump.findUnique({ where: { id: pumpId }, select: { id: true } });
      if (pumpExists) {
        await this.db.transaction(() => seedV2Catalog(this.db));
        component = await this.db.client.assetComponent.findUnique({
          where: { id: componentId },
          include: { pump: true },
        });
      }
    }
    if (!component) throw new NotFoundException(`Komponen ${componentId} tidak ditemukan.`);

    const summary = await this.buildSummary(component.pump, component, demoSessionId);
    const pumpModel = component.pump.model || 'HPU-55';

    const compatibilities = await this.db.client.componentPartCompatibility.findMany({
      where: { pump_model: pumpModel, component_key: component.component_key },
      include: { sparePart: true },
      orderBy: { id: 'asc' },
    });

    const primaryCompat = compatibilities.find((c) => c.approved && c.verification_status === 'verified') ?? null;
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

    const manualRefs = await this.rag.search(FAULT_QUERY[component.component_key] ?? component.name, 3, 'manual');

    const historyRows = await this.db.client.caseHistory.findMany({
      where: {
        pump_id: component.pump_id,
        fault: component.component_key,
        OR: demoSessionId ? [{ demo_session_id: null }, { demo_session_id: demoSessionId }] : [{ demo_session_id: null }],
      },
      orderBy: { ts: 'desc' },
      take: 5,
    });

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
        excerpt: h.text.slice(0, 260),
        score: h.score,
      })),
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
        source: c.source,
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
    pump: { id: string; name: string | null; model: string | null; location: string | null },
    component: {
      id: string; pump_id: string; component_key: string; name: string;
      installed_part_number: string; spec_summary: string | null;
      status_override: string | null; status_source: string; last_inspected_at: Date | null;
    },
    demoSessionId: string | null,
  ) {
    const latest = await this.sim.recent(pump.id, 1);
    const currentSec = now();
    const pumpStatus = this.status.map[pump.id];

    let dataQuality: DataQuality = 'missing';
    let dataAgeSec: number | null = null;
    let lastCheckedAt: string | null = null;

    if (latest.length) {
      dataAgeSec = Math.max(0, Math.round(currentSec - Number(latest[0].ts)));
      lastCheckedAt = new Date(Number(latest[0].ts) * 1000).toISOString();
      if (pumpStatus?.state === 'sensor') {
        dataQuality = 'invalid';
      } else if (dataAgeSec > CONFIG.DATA_STALE_SECONDS) {
        dataQuality = 'stale';
      } else {
        dataQuality = 'fresh';
      }
    }

    const demoVerification = await this.db.client.technicalVerification.findFirst({
      where: { component_id: component.id, demo_session_id: demoSessionId },
      orderBy: { created_at: 'desc' },
    });

    const compMl = pumpStatus?.components?.[component.component_key];
    const faultType = compMl && compMl.severity > 0 ? FAULT_LABEL[component.component_key] ?? component.component_key : 'Tidak ada indikasi gangguan';
    const modelConfidence = compMl?.confidence ?? null;
    const mlSeverity = compMl?.severity ?? null;

    let technicianConfirmation: 'unconfirmed' | 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm' = 'unconfirmed';
    let statusSource: 'model' | 'rule' | 'technician' = 'model';
    let displayState: DisplayState = 'abu-abu';
    let severityLabel = 'Belum dievaluasi';
    let statusText = 'Data belum tersedia atau kedaluwarsa';

    if (demoVerification) {
      technicianConfirmation = demoVerification.status as any;
      statusSource = 'technician';
      if (demoVerification.status === 'rejected_false_alarm') {
        displayState = 'hijau';
        severityLabel = 'Normal (terverifikasi teknisi)';
        statusText = 'Dinyatakan normal setelah pemeriksaan teknisi';
      } else if (demoVerification.severity_override === 'kritis') {
        displayState = 'merah';
        severityLabel = 'Kritis (dikonfirmasi teknisi)';
        statusText = 'Kondisi kritis terkonfirmasi teknisi';
      } else {
        displayState = 'kuning';
        severityLabel = 'Perlu tindak lanjut (terverifikasi teknisi)';
        statusText = demoVerification.status === 'confirmed_part' ? 'Kebutuhan sparepart terkonfirmasi teknisi' : 'Memerlukan investigasi lanjutan';
      }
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
      if (compMl.severity >= 1 && compMl.confidence >= 0.6) {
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
    } else if (pumpStatus?.state === 'normal') {
      displayState = 'hijau';
      statusSource = 'model';
      severityLabel = 'Normal pada pemeriksaan terakhir';
      statusText = 'Tidak ada indikasi gangguan pada pemeriksaan terakhir.';
    }

    return {
      id: component.id,
      pump_id: pump.id,
      pump_name: pump.name,
      pump_model: pump.model || 'HPU-55',
      pump_location: pump.location,
      component_key: component.component_key,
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
      last_checked_at: demoVerification?.created_at?.toISOString() ?? component.last_inspected_at?.toISOString() ?? lastCheckedAt,
    };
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
    const physical = Number(inv.stock ?? 0) + Number(demoReceived._sum.qty_received ?? 0);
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
