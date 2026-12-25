import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { demoSessionId, offerValidUntil, shelfStock } from '../demo-scope';
import { RagService } from '../rag/rag.service';
import { AuditService, type AuditInput } from './audit.service';
import { eligibleCompatibility } from './component-compatibility';
import { PdfBuilderService } from './pdf.builder';
import type {
  CompareProcurementDto,
  DraftPurchaseOrderDto,
  GoodsReceiptDto,
  RecordCompatibilityDto,
  ReserveStockDto,
  UpdatePurchaseOrderDraftDto,
} from './procurement.dto';
import {
  canonicalPoSnapshot,
  compareProcurementOptions,
  computeTaxIdr,
  formatIdr,
  type OfferForComparison,
} from './procurement.math';
import type { ActorContext } from './verification.service';

const isSupervisor = (actor: ActorContext) => actor.role === 'supervisor' || actor.role === 'owner';

@Injectable()
export class ProcurementService {
  private readonly log = new Logger('Procurement');

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly pdf: PdfBuilderService,
    private readonly rag: RagService,
  ) {}

  /**
   * Transaksi yang bisa menolak permintaan. Catatan penolakan ditulis SETELAH rollback;
   * bila ditulis di dalam transaksi, catatannya ikut hilang bersama perubahan yang dibatalkan.
   */
  private async auditedTransaction<T>(actor: ActorContext, work: (deny: (input: Pick<AuditInput, 'action' | 'entityType' | 'entityId' | 'reason' | 'version'>) => void) => Promise<T>): Promise<T> {
    let denied: AuditInput | null = null;
    try {
      return await this.db.transaction(() => work((input) => {
        denied = { ...input, actor: actor.username, actorRole: actor.role, demoSessionId: actor.demoSessionId, outcome: 'denied' };
      }));
    } catch (error: unknown) {
      if (denied) await this.audit.record(denied);
      throw error;
    }
  }

  /** Verifikasi part hanya berlaku selama belum dibantah pemeriksaan yang lebih baru pada komponen yang sama. */
  private async assertVerificationCurrent(verification: { component_id: string; demo_session_id: string | null; created_at: Date }) {
    const newer = await this.db.client.technicalVerification.findFirst({
      where: {
        component_id: verification.component_id, demo_session_id: verification.demo_session_id,
        status: { not: 'confirmed_part' }, created_at: { gt: verification.created_at },
      },
      orderBy: { created_at: 'desc' },
    });
    if (newer) throw new BadRequestException(`Verifikasi terbaru (${newer.id}) tidak lagi mengonfirmasi kebutuhan sparepart. Lakukan verifikasi ulang sebelum melanjutkan PO.`);
  }

  // ------------------------------------------------------------------ Inventory check & reservation
  async checkInventory(partIdOrName: string, requiredQty = 1, demoSessionId: string | null = null) {
    const query = (partIdOrName ?? '').trim();
    if (!query) return { found: false, error: 'nama atau ID part kosong' };
    const qty = Math.max(1, Math.floor(Number(requiredQty) || 1));

    const part = await this.db.client.inventory.findFirst({
      where: {
        OR: [
          { part_id: query },
          { part_number: { equals: query, mode: 'insensitive' } },
          { name: { contains: query, mode: 'insensitive' } },
        ],
      },
    });
    if (!part) return { found: false, part_name: query, required_qty: qty };

    await this.expireStaleReservations(part.part_id);
    const activeRes = await this.db.client.inventoryReservation.aggregate({
      where: { part_id: part.part_id, status: 'active', demo_session_id: demoSessionId },
      _sum: { qty: true },
    });

    // Demo sessions keep operational inventory untouched; demo goods receipts add to demo-scoped stock view.
    const demoReceived = demoSessionId
      ? await this.db.client.goodsReceiptLine.aggregate({
          where: { spare_part_id: part.part_id, goodsReceipt: { demo_session_id: demoSessionId } },
          _sum: { qty_received: true },
        })
      : { _sum: { qty_received: 0 } };

    // On-order quantity: lines on APPROVED or DISPATCHED POs minus already received quantities
    const openPoLines = await this.db.client.purchaseOrderLine.findMany({
      where: {
        spare_part_id: part.part_id,
        purchaseOrder: {
          status: { in: ['APPROVED', 'DISPATCHED'] },
          demo_session_id: demoSessionId,
        },
      },
      include: { receiptLines: true },
    });
    const onOrderQty = openPoLines.reduce((sum, line) => {
      const rec = line.receiptLines.reduce((s, r) => s + r.qty_received, 0);
      return sum + Math.max(0, line.qty - rec);
    }, 0);

    const physicalStock = shelfStock(part) + Number(demoReceived._sum.qty_received ?? 0);
    const reservedStock = Number(activeRes._sum.qty ?? 0);
    const availableStock = Math.max(0, physicalStock - reservedStock);
    const sufficient = availableStock >= qty;

    return {
      found: true,
      part_id: part.part_id,
      part_number: part.part_number,
      part_number_identified: !!part.part_number?.trim(),
      name: part.name,
      location: part.location,
      min_stock: part.min_stock ?? 0,
      stock: physicalStock,
      physical_stock: physicalStock,
      reserved_stock: reservedStock,
      available_stock: availableStock,
      required_qty: qty,
      on_order_qty: onOrderQty,
      available: availableStock > 0,
      sufficient,
      low_stock_note: physicalStock <= (part.min_stock ?? 0)
        ? 'Stok mendekati/di bawah batas minimum, tetapi pembelian untuk kasus ini tetap bergantung pada kecukupan stok tersedia.'
        : null,
    };
  }

  /** Reservations not tied to a work order lapse after RESERVATION_TTL_HOURS so stock does not stay locked forever. */
  private async expireStaleReservations(partId: string) {
    const cutoff = new Date(Date.now() - CONFIG.RESERVATION_TTL_HOURS * 3600_000);
    await this.db.client.inventoryReservation.updateMany({
      where: { part_id: partId, status: 'active', work_order_id: null, created_at: { lt: cutoff } },
      data: { status: 'released', released_at: new Date() }, // the status CHECK allows active|consumed|released
    });
  }

  async releaseReservation(id: string, actor: ActorContext, reason?: string) {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM inventory_reservations WHERE id=$1 FOR UPDATE', [id]);
      const res = await this.db.client.inventoryReservation.findUnique({ where: { id } });
      if (!res || res.demo_session_id !== actor.demoSessionId) throw new NotFoundException(`Reservasi ${id} tidak ditemukan.`);
      if (res.status !== 'active') throw new ConflictException(`Reservasi berstatus ${res.status}, tidak dapat dilepas.`);
      const privileged = actor.role === 'supervisor' || actor.role === 'owner';
      if (!privileged && res.actor !== actor.username) {
        throw new ForbiddenException('Hanya pembuat reservasi atau supervisor yang dapat melepas reservasi ini.');
      }
      const updated = await this.db.client.inventoryReservation.update({
        where: { id },
        data: { status: 'released', released_at: new Date() },
      });
      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'inventory_reservation_released',
        entityType: 'inventory_reservation',
        entityId: id,
        demoSessionId: actor.demoSessionId,
        changes: { part_id: res.part_id, qty: res.qty },
        outcome: 'success',
        reason: reason?.trim() || 'Reservasi dilepas manual.',
      });
      return { id: updated.id, part_id: updated.part_id, qty: updated.qty, status: updated.status };
    });
  }

  async reserveStockForCase(dto: ReserveStockDto, actor: ActorContext) {
    return this.db.transaction(async () => {
      // Urutan kunci sama dengan penutupan work order (WO lalu inventaris) agar keduanya tidak saling menunggu.
      if (dto.work_order_id) {
        await this.db.q('SELECT id FROM work_orders WHERE id=$1 FOR UPDATE', [dto.work_order_id]);
        const order = await this.db.client.workOrder.findUnique({ where: { id: dto.work_order_id } });
        if (!order || order.demo_session_id !== actor.demoSessionId) throw new NotFoundException(`Work order ${dto.work_order_id} tidak ditemukan pada sesi aktif.`);
        if (['selesai', 'dibatalkan'].includes(order.status ?? '')) throw new ConflictException(`Work order ${dto.work_order_id} sudah ${order.status}.`);
      }
      await this.db.q('SELECT part_id FROM inventory WHERE part_id=$1 FOR UPDATE', [dto.part_id]);
      const check = await this.checkInventory(dto.part_id, dto.qty, actor.demoSessionId);
      if (!check.found) throw new NotFoundException(`Part ${dto.part_id} tidak ditemukan.`);
      if (check.part_id !== dto.part_id || !check.part_number?.trim()) {
        throw new BadRequestException('Nomor part inventaris belum teridentifikasi.');
      }
      if (!check.sufficient) {
        throw new ConflictException(
          `Stok tersedia (${check.available_stock}) tidak mencukupi kebutuhan (${dto.qty}). Lanjutkan ke perbandingan supplier.`,
        );
      }

      const order = dto.work_order_id ? await this.db.client.workOrder.findUnique({ where: { id: dto.work_order_id } }) : null;
      const kase = dto.case_id ? await this.db.client.maintenanceCase.findUnique({ where: { id: dto.case_id } }) : null;
      if ((dto.work_order_id && (!order || order.demo_session_id !== actor.demoSessionId))
        || (dto.case_id && (!kase || kase.demo_session_id !== actor.demoSessionId))) {
        throw new ForbiddenException('Kasus atau work order tidak berada dalam sesi aktif.');
      }
      const instanceIds = [dto.component_id, order?.component_id, kase?.component_id].filter(Boolean);
      if (new Set(instanceIds).size > 1) throw new BadRequestException('Reservasi merujuk ke instance yang berbeda.');
      const componentId = dto.component_id ?? order?.component_id ?? kase?.component_id;
      if (componentId) {
        const component = await this.db.client.assetComponent.findUnique({ where: { id: componentId }, include: { pump: true } });
        const compatible = component && await this.db.client.componentPartCompatibility.findFirst({
          where: { ...eligibleCompatibility(component), spare_part_id: dto.part_id, part_number: check.part_number },
        });
        if (!component || !compatible || (order && order.pump_id !== component.pump_id) || (kase && kase.pump_id !== component.pump_id)) {
          throw new BadRequestException('Part belum disetujui untuk instance yang akan memakai stok.');
        }
      } else if (order || kase) {
        throw new BadRequestException('Reservasi untuk kasus atau work order memerlukan instance komponen.');
      }

      const id = await this.db.nextId('RES', 'inventory_reservations');
      const res = await this.db.client.inventoryReservation.create({
        data: {
          id,
          part_id: dto.part_id,
          case_id: dto.case_id ?? null,
          work_order_id: dto.work_order_id ?? null,
          component_id: componentId ?? null,
          demo_session_id: actor.demoSessionId,
          qty: dto.qty,
          status: 'active',
          actor: actor.username,
        },
      });

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'inventory_reserved_no_po',
        entityType: 'inventory_reservation',
        entityId: res.id,
        demoSessionId: actor.demoSessionId,
        changes: { part_id: dto.part_id, qty: dto.qty, case_id: dto.case_id ?? null, component_id: componentId ?? null },
        outcome: 'success',
        reason: 'Stok gudang mencukupi; diselesaikan tanpa pembelian PO.',
      });

      return {
        id: res.id,
        part_id: res.part_id,
        qty: res.qty,
        status: res.status,
        case_id: res.case_id,
        work_order_id: res.work_order_id,
        component_id: res.component_id,
        procurement_required: false,
        created_at: res.created_at.toISOString(),
      };
    });
  }

  // ------------------------------------------------------------------ Catalog & Deterministic Comparison
  async recordCompatibility(componentId: string, dto: RecordCompatibilityDto, actor: ActorContext) {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM asset_components WHERE id=$1 FOR UPDATE', [componentId]);
      const component = await this.db.client.assetComponent.findUnique({ where: { id: componentId }, include: { pump: true } });
      const part = await this.db.client.inventory.findUnique({ where: { part_id: dto.spare_part_id } });
      if (!component || !part) throw new NotFoundException('Instance komponen atau part inventaris tidak ditemukan.');
      if (component.pump.is_demo || actor.demoSessionId || !['owner', 'supervisor'].includes(actor.role)) {
        throw new ForbiddenException('Peninjauan kompatibilitas berlaku untuk aset operasional oleh supervisor atau owner.');
      }
      const decision = dto.decision ?? 'pending';
      const source = dto.source.trim();
      const note = dto.review_note?.trim() || null;
      if (!source || (decision !== 'pending' && !note)) throw new BadRequestException('Sumber bukti dan catatan untuk keputusan peninjauan wajib diisi.');
      if (!part.part_number?.trim() || (decision === 'verified' && (!component.installed_part_number?.trim() || component.identity_status !== 'verified'))) {
        throw new BadRequestException('Nomor part belum teridentifikasi atau identitas instance belum diverifikasi.');
      }
      const review = {
        installed_part_number: component.installed_part_number,
        part_number: part.part_number,
        source, verification_status: decision, approved: decision === 'verified',
        reviewed_by: decision === 'pending' ? null : actor.username,
        reviewed_at: decision === 'pending' ? null : new Date(),
        review_note: note,
      };
      const row = await this.db.client.componentPartCompatibility.upsert({
        where: { component_id_spare_part_id: { component_id: componentId, spare_part_id: part.part_id } },
        create: { id: randomUUID(), component_id: componentId, spare_part_id: part.part_id, compatibility_spec: {}, ...review },
        update: review,
      });
      await this.audit.record({
        actor: actor.username, actorRole: actor.role, action: 'component_compatibility_review',
        entityType: 'component_part_compatibility', entityId: row.id, outcome: 'success',
        changes: { component_id: componentId, spare_part_id: part.part_id, decision, source, note },
      });
      return row;
    });
  }

  async searchSupplierCatalog(sparePartId: string, requiredQty = 1, includeExpired = false, componentId?: string) {
    const part = await this.db.client.inventory.findUnique({ where: { part_id: sparePartId } });
    if (!part) throw new NotFoundException(`Sparepart ${sparePartId} tidak ditemukan.`);

    const component = componentId ? await this.db.client.assetComponent.findUnique({
      where: { id: componentId }, include: { pump: true },
    }) : null;
    // Siapa pun bisa membuka sesi demo, jadi harga dari supplier asli tidak boleh terlihat di sana.
    const realInDemo = !!demoSessionId() && component?.pump.is_demo === false;
    const compatibility = part.part_number?.trim() && !realInDemo && (component || !componentId)
      ? await this.db.client.componentPartCompatibility.findFirst({
        where: {
          ...(component ? eligibleCompatibility(component) : {
            verification_status: 'simulated', component: { identity_status: 'simulated', pump: { is_demo: true } },
          }),
          spare_part_id: sparePartId,
          part_number: part.part_number,
        },
      }) : null;
    if (!compatibility) {
      return {
        spare_part_id: sparePartId,
        part_name: part.name,
        part_number: part.part_number,
        catalog_label: 'Katalog Supplier Demo (Simulasi)',
        verified_compatibility: false,
        offers: [],
        message: 'Nomor part atau bukti kompatibilitas untuk instance ini belum tersedia. Penawaran ditahan.',
      };
    }

    const nowDate = new Date();
    const rawOffers = await this.db.client.supplierOffer.findMany({
      where: {
        spare_part_id: sparePartId,
        part_number: compatibility.part_number,
        is_demo: compatibility.verification_status === 'simulated',
        supplier: { active: true, is_demo: compatibility.verification_status === 'simulated' },
      },
      include: { supplier: true, sparePart: true },
      orderBy: [{ unit_price_idr: 'asc' }, { lead_time_days: 'asc' }],
    });

    const offers = rawOffers.filter((o) => includeExpired || offerValidUntil(o) > nowDate).map((o) => ({
      id: o.id,
      supplier_id: o.supplier_id,
      supplier_name: o.supplier.name,
      supplier_city: o.supplier.city,
      spare_part_id: o.spare_part_id,
      part_number: o.part_number,
      part_name: o.sparePart.name ?? o.spare_part_id,
      spec_match: o.spec_match,
      unit_price_idr: Number(o.unit_price_idr),
      shipping_cost_idr: Number(o.shipping_cost_idr),
      tax_rate_bps: o.tax_rate_bps ?? CONFIG.PROCUREMENT_TAX_RATE_BPS,
      currency: o.currency,
      available_qty: o.available_qty,
      sufficient_qty: o.available_qty >= requiredQty,
      lead_time_days: o.lead_time_days,
      warranty_months: o.warranty_months,
      is_demo: o.is_demo,
      expired: offerValidUntil(o) <= nowDate,
      updated_at: o.updated_at.toISOString(),
      valid_until: offerValidUntil(o).toISOString(),
    }));

    return {
      spare_part_id: sparePartId,
      part_name: part.name,
      part_number: part.part_number,
      catalog_label: compatibility.verification_status === 'simulated' ? 'Katalog Supplier Demo (Simulasi)' : 'Katalog Supplier',
      verified_compatibility: compatibility.verification_status === 'verified',
      required_qty: requiredQty,
      offers,
      message: offers.length ? null : 'Tidak ada supplier kompatibel dengan penawaran aktif untuk part ini.',
    };
  }

  async compareOptions(dto: CompareProcurementDto) {
    const catalog = await this.searchSupplierCatalog(dto.spare_part_id, dto.required_qty, dto.include_expired ?? false, dto.component_id);
    const forComp: OfferForComparison[] = catalog.offers.map((o) => ({
      id: o.id,
      supplier_id: o.supplier_id,
      supplier_name: o.supplier_name,
      supplier_city: o.supplier_city,
      spare_part_id: o.spare_part_id,
      part_number: o.part_number,
      part_name: o.part_name,
      unit_price_idr: o.unit_price_idr,
      shipping_cost_idr: o.shipping_cost_idr,
      tax_rate_bps: o.tax_rate_bps,
      currency: o.currency,
      available_qty: o.available_qty,
      lead_time_days: o.lead_time_days,
      warranty_months: o.warranty_months,
      is_demo: o.is_demo,
      updated_at: o.updated_at,
      valid_until: o.valid_until,
    }));

    return {
      catalog_label: catalog.catalog_label,
      spare_part_id: catalog.spare_part_id,
      part_name: catalog.part_name,
      part_number: catalog.part_number,
      verified_compatibility: catalog.verified_compatibility,
      message: catalog.message,
      ...compareProcurementOptions(forComp, dto.required_qty, {
        downtime_cost_per_hour_idr: dto.downtime_cost_per_hour_idr,
        operating_hours_per_day: dto.operating_hours_per_day,
        technician_wait_hours: dto.technician_wait_hours,
        installation_hours: dto.installation_hours,
        assumption_label: dto.assumption_label,
      }),
    };
  }

  // ------------------------------------------------------------------ Purchase Order Lifecycle
  async draftPurchaseOrder(dto: DraftPurchaseOrderDto, actor: ActorContext) {
    return this.auditedTransaction(actor, async (deny) => {
      if (dto.idempotency_key) {
        const existing = await this.db.client.purchaseOrder.findUnique({
          where: { idempotency_key: dto.idempotency_key },
          include: this.poInclude,
        });
        if (existing) {
          if (existing.demo_session_id !== actor.demoSessionId) {
            throw new ForbiddenException('Akses ditolak: sesi berbeda.');
          }
          return { ...this.serializePo(existing), duplicate: true };
        }
      }

      const verification = await this.db.client.technicalVerification.findUnique({
        where: { id: dto.verification_id },
        include: { component: { include: { pump: true } } },
      });
      if (!verification || verification.demo_session_id !== actor.demoSessionId) {
        throw new NotFoundException('Verifikasi teknis tidak ditemukan pada sesi ini.');
      }
      if (verification.status !== 'confirmed_part' || !verification.confirmed_spare_part_id) {
        deny({
          action: 'po_draft_blocked_unverified',
          entityType: 'technical_verification',
          entityId: verification.id,
          reason: `Status verifikasi '${verification.status}' belum mengonfirmasi sparepart untuk PO.`,
        });
        throw new BadRequestException('Penerbitan draf PO diblokir sampai kebutuhan sparepart terverifikasi oleh teknisi.');
      }
      if (verification.pump_id !== dto.pump_id || verification.component_id !== dto.component_id) {
        throw new BadRequestException('Unit atau komponen tidak sesuai dengan catatan verifikasi teknis.');
      }
      await this.assertVerificationCurrent(verification);

      const offer = await this.db.client.supplierOffer.findUnique({
        where: { id: dto.offer_id },
        include: { supplier: true, sparePart: true },
      });
      if (!offer) throw new NotFoundException(`Penawaran supplier ${dto.offer_id} tidak ditemukan.`);
      if (offer.spare_part_id !== verification.confirmed_spare_part_id) {
        throw new BadRequestException('Penawaran supplier tidak cocok dengan sparepart yang diverifikasi.');
      }
      if (offerValidUntil(offer).getTime() <= Date.now()) {
        deny({
          action: 'po_draft_blocked_expired_offer',
          entityType: 'supplier_offer',
          entityId: offer.id,
          reason: 'Penawaran supplier sudah kedaluwarsa.',
        });
        throw new BadRequestException('Penawaran supplier sudah kedaluwarsa. Pilih penawaran yang masih berlaku.');
      }
      if (offer.available_qty < dto.qty) {
        throw new BadRequestException(`Stok supplier (${offer.available_qty}) kurang dari jumlah diminta (${dto.qty}).`);
      }

      const compat = await this.db.client.componentPartCompatibility.findFirst({
        where: {
          ...eligibleCompatibility(verification.component),
          spare_part_id: offer.spare_part_id,
          part_number: offer.part_number,
        },
      });
      if (!compat || offer.part_number !== verification.confirmed_part_number
        || offer.part_number !== offer.sparePart.part_number || offer.is_demo !== verification.component.pump.is_demo
        || offer.supplier.is_demo !== offer.is_demo || (actor.demoSessionId && !offer.is_demo)
        || (compat.reviewed_at && compat.reviewed_at > verification.created_at)) {
        throw new BadRequestException('Sparepart belum memiliki kompatibilitas aktif untuk instance dan penawaran ini.');
      }
      if (dto.case_id && dto.case_id !== verification.case_id) {
        throw new BadRequestException('Kasus tidak sesuai dengan verifikasi teknis.');
      }
      if (dto.work_order_id) {
        const order = await this.db.client.workOrder.findUnique({ where: { id: dto.work_order_id } });
        if (!order || order.demo_session_id !== actor.demoSessionId || order.pump_id !== dto.pump_id
          || (order.component_id ?? (order.case_id === verification.case_id && order.case_id ? verification.component_id : null)) !== dto.component_id) {
          throw new BadRequestException('Work order tidak merujuk ke instance pada verifikasi teknis.');
        }
      }

      const lineTotal = offer.unit_price_idr * BigInt(dto.qty);
      const shipping = offer.shipping_cost_idr;
      const taxRateBps = offer.tax_rate_bps ?? CONFIG.PROCUREMENT_TAX_RATE_BPS;
      const tax = computeTaxIdr(lineTotal, taxRateBps);
      const total = lineTotal + shipping + tax;

      const snapshotHash = canonicalPoSnapshot({
        supplier_id: offer.supplier_id,
        currency: offer.currency,
        subtotal_idr: lineTotal,
        shipping_idr: shipping,
        tax_idr: tax,
        total_idr: total,
        lines: [
          {
            offer_id: offer.id,
            spare_part_id: offer.spare_part_id,
            part_number: offer.part_number,
            qty: dto.qty,
            unit_price_idr: offer.unit_price_idr,
            line_total_idr: lineTotal,
          },
        ],
      });

      const id = await this.db.nextId('PO', 'purchase_orders');
      const lineId = await this.db.nextId('POL', 'purchase_order_lines');
      const poNumber = `${id}-${new Date().getFullYear()}`;

      const created = await this.db.client.purchaseOrder.create({
        data: {
          id,
          po_number: poNumber,
          case_id: dto.case_id ?? verification.case_id ?? null,
          work_order_id: dto.work_order_id ?? null,
          pump_id: dto.pump_id,
          component_id: dto.component_id,
          verification_id: verification.id,
          supplier_id: offer.supplier_id,
          demo_session_id: actor.demoSessionId,
          status: 'DRAFT',
          version: 1,
          snapshot_hash: snapshotHash,
          currency: offer.currency,
          subtotal_idr: lineTotal,
          shipping_idr: shipping,
          tax_idr: tax,
          total_idr: total,
          estimated_delivery_days: offer.lead_time_days,
          offer_source: `${offer.supplier.name} (${offer.id}${offer.is_demo ? ' - Katalog Demo' : ''})`,
          recommendation_reason: dto.recommendation_reason.trim(),
          is_demo: offer.is_demo || !!actor.demoSessionId,
          idempotency_key: dto.idempotency_key ?? null,
          created_by: actor.username,
          lines: {
            create: {
              id: lineId,
              offer_id: offer.id,
              spare_part_id: offer.spare_part_id,
              part_number: offer.part_number,
              part_name: offer.sparePart.name ?? offer.spare_part_id,
              qty: dto.qty,
              unit_price_idr: offer.unit_price_idr,
              line_total_idr: lineTotal,
              offer_valid_until: offerValidUntil(offer),
              offer_updated_at: offer.updated_at,
            },
          },
        },
        include: this.poInclude,
      });

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'po_draft_created',
        entityType: 'purchase_order',
        entityId: created.id,
        demoSessionId: actor.demoSessionId,
        version: created.version,
        changes: {
          po_number: created.po_number,
          supplier_id: created.supplier_id,
          spare_part_id: offer.spare_part_id,
          qty: dto.qty,
          total_idr: Number(total),
          snapshot_hash: snapshotHash,
        },
        outcome: 'success',
      });

      return this.serializePo(created);
    });
  }

  async updateDraftPurchaseOrder(poId: string, dto: UpdatePurchaseOrderDraftDto, actor: ActorContext) {
    return this.auditedTransaction(actor, async (deny) => {
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);
      if (!['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(po.status)) {
        throw new ConflictException(`PO berstatus ${po.status} tidak dapat diubah.`);
      }
      if (po.status === 'APPROVED' && !isSupervisor(actor) && actor.role !== 'procurement') {
        deny({ action: 'po_update_denied', entityType: 'purchase_order', entityId: po.id, version: po.version, reason: `Peran '${actor.role}' tidak berwenang mengubah PO yang sudah disetujui.` });
        throw new ForbiddenException('PO yang sudah disetujui hanya dapat diubah oleh supervisor, owner, atau procurement.');
      }

      const line = po.lines[0];
      if (!line) throw new BadRequestException('PO tidak memiliki baris item.');
      const nextOfferId = dto.offer_id ?? line.offer_id;
      const nextQty = dto.qty ?? line.qty;

      const offer = await this.db.client.supplierOffer.findUnique({
        where: { id: nextOfferId },
        include: { supplier: true, sparePart: true },
      });
      if (!offer) throw new NotFoundException(`Penawaran ${nextOfferId} tidak ditemukan.`);
      if (offer.spare_part_id !== line.spare_part_id) {
        throw new BadRequestException('Penawaran pengganti harus untuk sparepart terverifikasi yang sama.');
      }
      if (offer.part_number !== line.part_number || offer.part_number !== offer.sparePart.part_number
        || offer.is_demo !== po.pump.is_demo || offer.supplier.is_demo !== offer.is_demo) {
        throw new BadRequestException('Nomor part atau cakupan penawaran tidak sesuai dengan instance PO.');
      }
      if (offerValidUntil(offer).getTime() <= Date.now()) {
        throw new BadRequestException('Penawaran baru sudah kedaluwarsa.');
      }
      if (offer.available_qty < nextQty) {
        throw new BadRequestException(`Stok supplier (${offer.available_qty}) kurang dari jumlah (${nextQty}).`);
      }

      const subtotal = offer.unit_price_idr * BigInt(nextQty);
      const shipping = offer.shipping_cost_idr;
      const tax = computeTaxIdr(subtotal, offer.tax_rate_bps ?? CONFIG.PROCUREMENT_TAX_RATE_BPS);
      const total = subtotal + shipping + tax;
      const nextVersion = po.version + 1;
      const nextHash = canonicalPoSnapshot({
        supplier_id: offer.supplier_id,
        currency: offer.currency,
        subtotal_idr: subtotal,
        shipping_idr: shipping,
        tax_idr: tax,
        total_idr: total,
        lines: [
          {
            offer_id: offer.id,
            spare_part_id: offer.spare_part_id,
            part_number: offer.part_number,
            qty: nextQty,
            unit_price_idr: offer.unit_price_idr,
            line_total_idr: subtotal,
          },
        ],
      });

      const approvalInvalidated = po.status === 'APPROVED' || !!po.approved_by;

      await this.db.client.purchaseOrderLine.update({
        where: { id: line.id },
        data: {
          offer_id: offer.id,
          part_number: offer.part_number,
          part_name: offer.sparePart.name ?? offer.spare_part_id,
          qty: nextQty,
          unit_price_idr: offer.unit_price_idr,
          line_total_idr: subtotal,
          offer_valid_until: offerValidUntil(offer),
          offer_updated_at: offer.updated_at,
        },
      });

      const updated = await this.db.client.purchaseOrder.update({
        where: { id: po.id },
        data: {
          supplier_id: offer.supplier_id,
          status: 'DRAFT',
          version: nextVersion,
          snapshot_hash: nextHash,
          subtotal_idr: subtotal,
          shipping_idr: shipping,
          tax_idr: tax,
          total_idr: total,
          estimated_delivery_days: offer.lead_time_days,
          offer_source: `${offer.supplier.name} (${offer.id}${offer.is_demo ? ' - Katalog Demo' : ''})`,
          recommendation_reason: dto.recommendation_reason?.trim() || po.recommendation_reason,
          // Changing any financial/supplier/qty detail MUST invalidate prior approval
          approved_by: null,
          approved_at: null,
          approved_version: null,
          approved_snapshot_hash: null,
        },
        include: this.poInclude,
      });

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: approvalInvalidated ? 'po_approval_invalidated' : 'po_draft_updated',
        entityType: 'purchase_order',
        entityId: updated.id,
        demoSessionId: actor.demoSessionId,
        version: updated.version,
        changes: {
          previous_status: po.status,
          previous_version: po.version,
          previous_total_idr: Number(po.total_idr),
          new_total_idr: Number(total),
          previous_snapshot_hash: po.snapshot_hash,
          new_snapshot_hash: nextHash,
          approval_invalidated: approvalInvalidated,
        },
        outcome: 'success',
        reason: approvalInvalidated
          ? 'Perubahan draf PO membatalkan approval sebelumnya; memerlukan persetujuan ulang.'
          : 'Draf PO diperbarui.',
      });

      return { ...this.serializePo(updated), approval_invalidated: approvalInvalidated };
    });
  }

  async submitPurchaseOrder(poId: string, actor: ActorContext) {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);
      if (po.status !== 'DRAFT') {
        throw new ConflictException(`Hanya PO berstatus DRAFT yang dapat diajukan approval (status saat ini: ${po.status}).`);
      }
      await this.assertOrderCompatibility(po);
      await this.assertOffersNotWithdrawn(po);
      for (const line of po.lines) {
        if (line.offer_valid_until.getTime() <= Date.now()) {
          throw new BadRequestException(`Penawaran pada baris ${line.part_number} sudah kedaluwarsa. Perbarui draf terlebih dahulu.`);
        }
      }
      const updated = await this.db.client.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'PENDING_APPROVAL' },
        include: this.poInclude,
      });
      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'po_submitted_for_approval',
        entityType: 'purchase_order',
        entityId: po.id,
        demoSessionId: actor.demoSessionId,
        version: po.version,
        outcome: 'success',
      });
      return this.serializePo(updated);
    });
  }

  async decidePurchaseOrder(poId: string, decision: 'APPROVED' | 'REJECTED', note: string | undefined, actor: ActorContext) {
    // Strictly enforce RBAC at backend service layer (never trust frontend approved flag)
    if (actor.role !== 'supervisor' && actor.role !== 'owner') {
      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: `po_${decision.toLowerCase()}_denied`,
        entityType: 'purchase_order',
        entityId: poId,
        demoSessionId: actor.demoSessionId,
        outcome: 'denied',
        reason: `Peran '${actor.role}' tidak berwenang menyetujui atau menolak PO.`,
      });
      throw new ForbiddenException('Hanya supervisor atau owner yang berwenang menyetujui atau menolak PO.');
    }

    return this.auditedTransaction(actor, async (deny) => {
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);

      if (po.status !== 'PENDING_APPROVAL') {
        throw new ConflictException(`PO berstatus ${po.status}, tidak sedang menunggu persetujuan.`);
      }
      if (decision === 'REJECTED' && !note?.trim()) {
        throw new BadRequestException('Alasan penolakan wajib diisi.');
      }

      if (decision === 'APPROVED') {
        // Separation of duties: whoever drafted OR edited the PO cannot be the one who approves it.
        const edited = po.created_by === actor.username ? null : await this.db.client.auditEvent.findFirst({
          where: { entity_type: 'purchase_order', entity_id: po.id, actor: actor.username, action: { in: ['po_draft_updated', 'po_approval_invalidated'] } },
          select: { id: true },
        });
        if (po.created_by === actor.username || edited) {
          const who = edited ? 'orang yang mengubah isinya' : 'pembuatnya sendiri';
          deny({ action: 'po_approved_denied', entityType: 'purchase_order', entityId: po.id, version: po.version, reason: `PO tidak dapat disetujui oleh ${who}.` });
          throw new ForbiddenException(`PO tidak dapat disetujui oleh ${who}. Minta supervisor lain untuk meninjau.`);
        }
        // Harga penawaran asli diketik manual, jadi pengetiknya tidak boleh sekaligus menyetujui pembeliannya.
        const offers = await this.db.client.supplierOffer.findMany({ where: { id: { in: po.lines.map((l) => l.offer_id) } }, select: { spec_match: true } });
        if (offers.some((o) => (o.spec_match as { entered_by?: unknown } | null)?.entered_by === actor.username)) {
          deny({ action: 'po_approved_denied', entityType: 'purchase_order', entityId: po.id, version: po.version, reason: 'PO tidak dapat disetujui oleh orang yang mencatat harganya.' });
          throw new ForbiddenException('PO tidak dapat disetujui oleh orang yang mencatat harganya. Minta supervisor lain untuk meninjau.');
        }
        if (!po.verification || po.verification.status !== 'confirmed_part') {
          throw new BadRequestException('Verifikasi teknis sparepart tidak valid.');
        }
        await this.assertOrderCompatibility(po);
        await this.assertOffersNotWithdrawn(po);
        await this.assertVerificationCurrent(po.verification);
        for (const line of po.lines) {
          if (line.offer_valid_until.getTime() <= Date.now()) {
            throw new BadRequestException(`Penawaran pada baris ${line.part_number} sudah kedaluwarsa; PO tidak dapat disetujui.`);
          }
        }
        const expectedHash = canonicalPoSnapshot({
          supplier_id: po.supplier_id,
          currency: po.currency,
          subtotal_idr: po.subtotal_idr,
          shipping_idr: po.shipping_idr,
          tax_idr: po.tax_idr,
          total_idr: po.total_idr,
          lines: po.lines.map((l) => ({
            offer_id: l.offer_id,
            spare_part_id: l.spare_part_id,
            part_number: l.part_number,
            qty: l.qty,
            unit_price_idr: l.unit_price_idr,
            line_total_idr: l.line_total_idr,
          })),
        });
        if (expectedHash !== po.snapshot_hash) {
          throw new ConflictException('Snapshot draf PO tidak konsisten; ajukan ulang draf sebelum menyetujui.');
        }
      }

      const approvalId = await this.db.nextId('APR', 'po_approvals');
      await this.db.client.poApproval.create({
        data: {
          id: approvalId,
          purchase_order_id: po.id,
          version: po.version,
          snapshot_hash: po.snapshot_hash,
          decision,
          actor: actor.username,
          actor_role: actor.role,
          note: note?.trim() || null,
        },
      });

      const updated = await this.db.client.purchaseOrder.update({
        where: { id: po.id },
        data: decision === 'APPROVED'
          ? {
              status: 'APPROVED',
              approved_by: actor.username,
              approved_at: new Date(),
              approved_version: po.version,
              approved_snapshot_hash: po.snapshot_hash,
            }
          : {
              status: 'REJECTED',
              approved_by: null,
              approved_at: null,
              approved_version: null,
              approved_snapshot_hash: null,
            },
        include: this.poInclude,
      });

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: decision === 'APPROVED' ? 'po_approved' : 'po_rejected',
        entityType: 'purchase_order',
        entityId: po.id,
        demoSessionId: actor.demoSessionId,
        version: po.version,
        changes: { snapshot_hash: po.snapshot_hash, decision, note: note?.trim() || null },
        outcome: 'success',
      });

      return this.serializePo(updated);
    });
  }

  async cancelPurchaseOrder(poId: string, reason: string | undefined, actor: ActorContext) {
    return this.auditedTransaction(actor, async (deny) => {
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);
      if (po.status === 'DISPATCHED') {
        throw new ConflictException('PO yang sudah dikirim (DISPATCHED) tidak dapat dibatalkan.');
      }
      if (['REJECTED', 'CANCELLED'].includes(po.status)) throw new ConflictException(`PO berstatus ${po.status} tidak perlu dibatalkan.`);
      if (!isSupervisor(actor) && (po.status === 'APPROVED' || po.created_by !== actor.username)) {
        deny({ action: 'po_cancel_denied', entityType: 'purchase_order', entityId: po.id, version: po.version, reason: `Peran '${actor.role}' tidak berwenang membatalkan PO berstatus ${po.status} ini.` });
        throw new ForbiddenException('Hanya supervisor atau owner yang dapat membatalkan PO ini. Pembuat dapat membatalkan drafnya sebelum disetujui.');
      }
      const updated = await this.db.client.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'CANCELLED' },
        include: this.poInclude,
      });
      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'po_cancelled',
        entityType: 'purchase_order',
        entityId: po.id,
        demoSessionId: actor.demoSessionId,
        version: po.version,
        outcome: 'success',
        reason: reason?.trim() || 'Dibatalkan pengguna.',
      });
      return this.serializePo(updated);
    });
  }

  async dispatchPurchaseOrder(poId: string, idempotencyKey: string | undefined, actor: ActorContext) {
    if (!['supervisor', 'owner', 'procurement'].includes(actor.role)) {
      throw new ForbiddenException('Peran Anda tidak berwenang mengirim PO.');
    }

    const txResult = await this.auditedTransaction(actor, async (deny) => {
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);

      // Idempotent guard: double click or retry returns existing DISPATCHED PO without creating duplicate dispatch/notification
      if (po.status === 'DISPATCHED' || (idempotencyKey && po.dispatch_idempotency_key === idempotencyKey)) {
        const delivery = await this.db.client.notificationDelivery.findUnique({
          where: { idempotency_key: `po-dispatch:${po.id}` },
        });
        return { po, delivery, duplicate: true as const };
      }

      if (po.status !== 'APPROVED' || !po.approved_by || !po.approved_snapshot_hash) {
        deny({
          action: 'po_dispatch_denied_unapproved',
          entityType: 'purchase_order',
          entityId: po.id,
          version: po.version,
          reason: 'PO belum memiliki approval backend yang valid.',
        });
        throw new ForbiddenException('Pengiriman PO ditolak: memerlukan approval backend yang valid.');
      }

      if (po.approved_version !== po.version || po.approved_snapshot_hash !== po.snapshot_hash) {
        throw new ConflictException('Draf PO telah berubah setelah disetujui. Diperlukan approval ulang.');
      }
      await this.assertOrderCompatibility(po);
      await this.assertOffersNotWithdrawn(po);

      for (const line of po.lines) {
        if (line.offer_valid_until.getTime() <= Date.now()) {
          throw new BadRequestException(`Penawaran pada baris ${line.part_number} sudah kedaluwarsa sebelum pengiriman.`);
        }
      }

      const dispatchKey = idempotencyKey?.trim() || `dispatch:${po.id}:v${po.version}`;
      const dispatched = await this.db.client.purchaseOrder.update({
        where: { id: po.id },
        data: {
          status: 'DISPATCHED',
          dispatched_at: new Date(),
          dispatch_idempotency_key: dispatchKey,
          dispatch_status: 'queued',
        },
        include: this.poInclude,
      });

      const lineSummary = dispatched.lines.map((l) => `${l.part_name} (${l.part_number}) x${l.qty}`).join(', ');
      const payloadSummary = `${dispatched.is_demo ? '[DEMO] ' : ''}PO ${dispatched.po_number} (v${dispatched.version}) untuk ${dispatched.pump_id} -> ${dispatched.supplier.name}: ${lineSummary}. Total ${formatIdr(dispatched.total_idr)}. Disetujui oleh ${dispatched.approved_by}.`;

      const deliveryId = await this.db.nextId('NTF', 'notification_deliveries');
      const delivery = await this.db.client.notificationDelivery.create({
        data: {
          id: deliveryId,
          entity_type: 'purchase_order',
          entity_id: dispatched.id,
          demo_session_id: actor.demoSessionId,
          channel: 'telegram',
          destination_label: CONFIG.TELEGRAM_DEMO_LABEL,
          payload_summary: payloadSummary,
          status: 'queued',
          idempotency_key: `po-dispatch:${dispatched.id}`,
        },
      });

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'po_dispatched',
        entityType: 'purchase_order',
        entityId: dispatched.id,
        demoSessionId: actor.demoSessionId,
        version: dispatched.version,
        changes: {
          dispatch_idempotency_key: dispatchKey,
          total_idr: Number(dispatched.total_idr),
          note: 'Status DISPATCHED tidak menambah stok gudang sampai Goods Receipt dicatat.',
        },
        outcome: 'success',
      });

      return { po: dispatched, delivery, duplicate: false as const };
    });

    if (txResult.duplicate) {
      return {
        ...this.serializePo(txResult.po),
        duplicate: true,
        notification: txResult.delivery ? this.serializeDelivery(txResult.delivery) : null,
      };
    }

    // Deliver Telegram outside DB transaction: failure NEVER rolls back PO or approval!
    const deliveryResult = await this.deliverTelegramNotification(txResult.delivery.id, txResult.po.id);
    const freshPo = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });

    return {
      ...this.serializePo(freshPo!),
      duplicate: false,
      notification: deliveryResult,
    };
  }

  async retryPoNotification(poId: string, actor: ActorContext) {
    const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
    this.assertPoAccess(po, actor.demoSessionId);
    if (po.status !== 'DISPATCHED') {
      throw new ConflictException('Pengiriman ulang notifikasi hanya berlaku untuk PO berstatus DISPATCHED.');
    }
    const delivery = await this.db.client.notificationDelivery.findUnique({
      where: { idempotency_key: `po-dispatch:${po.id}` },
    });
    if (!delivery) throw new NotFoundException('Catatan pengiriman notifikasi PO tidak ditemukan.');
    if (delivery.status === 'sent' || delivery.status === 'simulated') {
      return {
        po: this.serializePo(po),
        notification: this.serializeDelivery(delivery),
        already_delivered: true,
      };
    }

    const updatedDelivery = await this.deliverTelegramNotification(delivery.id, po.id);
    await this.audit.record({
      actor: actor.username,
      actorRole: actor.role,
      action: 'po_notification_retried',
      entityType: 'purchase_order',
      entityId: po.id,
      demoSessionId: actor.demoSessionId,
      outcome: updatedDelivery.status === 'failed' ? 'failed' : 'success',
      reason: updatedDelivery.last_error,
    });
    const freshPo = await this.db.client.purchaseOrder.findUnique({ where: { id: po.id }, include: this.poInclude });
    return {
      po: this.serializePo(freshPo!),
      notification: updatedDelivery,
      already_delivered: false,
    };
  }

  private async deliverTelegramNotification(deliveryId: string, poId: string) {
    const delivery = await this.db.client.notificationDelivery.findUnique({ where: { id: deliveryId } });
    if (!delivery) throw new NotFoundException('NotificationDelivery tidak ditemukan.');

    // Skenario demo "kegagalan Telegram": percobaan pertama selalu gagal tanpa menghubungi Telegram, percobaan ulang berjalan normal.
    const scenario = delivery.demo_session_id && delivery.attempts === 0
      ? (await this.db.client.demoSession.findUnique({ where: { id: delivery.demo_session_id }, select: { scenario: true } }))?.scenario
      : null;
    const simulateFailure = scenario === 'telegram_failure';
    // Sesi demo dibuka siapa saja, jadi tidak boleh mengirim pesan ke grup asli.
    const configured = !delivery.demo_session_id && !!CONFIG.TELEGRAM_BOT_TOKEN && !!CONFIG.TELEGRAM_CHAT_ID;
    if (!configured && !simulateFailure) {
      const simulated = await this.db.client.notificationDelivery.update({
        where: { id: deliveryId },
        data: {
          status: 'simulated',
          attempts: { increment: 1 },
          last_error: null,
          sent_at: new Date(),
        },
      });
      await this.db.client.purchaseOrder.update({
        where: { id: poId },
        data: { dispatch_status: 'simulated' },
      });
      return this.serializeDelivery(simulated);
    }

    try {
      if (simulateFailure) throw new Error('Simulasi kegagalan Telegram (skenario demo)');
      const response = await fetch(`https://api.telegram.org/bot${CONFIG.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: CONFIG.TELEGRAM_CHAT_ID,
          text: delivery.payload_summary,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Telegram HTTP ${response.status}`);
      const sent = await this.db.client.notificationDelivery.update({
        where: { id: deliveryId },
        data: {
          status: 'sent',
          attempts: { increment: 1 },
          last_error: null,
          sent_at: new Date(),
        },
      });
      await this.db.client.purchaseOrder.update({
        where: { id: poId },
        data: { dispatch_status: 'sent' },
      });
      return this.serializeDelivery(sent);
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Pengiriman Telegram gagal';
      this.log.warn(`Telegram delivery failed for ${poId}: ${errMsg}`);
      const failed = await this.db.client.notificationDelivery.update({
        where: { id: deliveryId },
        data: {
          status: 'failed',
          attempts: { increment: 1 },
          last_error: errMsg,
        },
      });
      await this.db.client.purchaseOrder.update({
        where: { id: poId },
        data: { dispatch_status: 'failed' },
      });
      return this.serializeDelivery(failed);
    }
  }

  // ------------------------------------------------------------------ Goods Receipt (Only place PO adds stock)
  async recordGoodsReceipt(poId: string, dto: GoodsReceiptDto, actor: ActorContext) {
    return this.db.transaction(async () => {
      // Kunci PO sebelum memeriksa kunci idempotensi, agar dua permintaan bersamaan tidak sama-sama mengira belum tercatat.
      await this.db.q('SELECT id FROM purchase_orders WHERE id=$1 FOR UPDATE', [poId]);
      const existingGr = await this.db.client.goodsReceipt.findUnique({
        where: { idempotency_key: dto.idempotency_key },
        include: { lines: true },
      });
      if (existingGr) {
        if (existingGr.demo_session_id !== actor.demoSessionId) {
          throw new ForbiddenException('Akses ditolak: sesi berbeda.');
        }
        return { ...this.serializeGoodsReceipt(existingGr), duplicate: true };
      }

      const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
      this.assertPoAccess(po, actor.demoSessionId);

      if (po.status !== 'DISPATCHED') {
        throw new ConflictException(`Penerimaan barang hanya dapat dicatat untuk PO berstatus DISPATCHED (status saat ini: ${po.status}).`);
      }

      const poLine = po.lines.find((l) => l.id === dto.po_line_id);
      if (!poLine) throw new NotFoundException(`Baris PO ${dto.po_line_id} tidak ditemukan pada PO ${poId}.`);

      const prevAgg = await this.db.client.goodsReceiptLine.aggregate({
        where: { po_line_id: poLine.id },
        _sum: { qty_received: true },
      });
      const alreadyReceived = Number(prevAgg._sum.qty_received ?? 0);
      if (alreadyReceived + dto.qty_received > poLine.qty) {
        throw new ConflictException(
          `Jumlah penerimaan melebihi pesanan PO (sudah diterima: ${alreadyReceived}, diminta tambah: ${dto.qty_received}, dipesan: ${poLine.qty}).`,
        );
      }

      await this.db.q('SELECT part_id FROM inventory WHERE part_id=$1 FOR UPDATE', [poLine.spare_part_id]);
      const inv = await this.db.client.inventory.findUnique({ where: { part_id: poLine.spare_part_id } });
      if (!inv) throw new NotFoundException(`Part ${poLine.spare_part_id} tidak ditemukan di inventaris.`);

      const grId = await this.db.nextId('GR', 'goods_receipts');
      const grLineId = await this.db.nextId('GRL', 'goods_receipt_lines');

      const gr = await this.db.client.goodsReceipt.create({
        data: {
          id: grId,
          purchase_order_id: po.id,
          demo_session_id: actor.demoSessionId,
          idempotency_key: dto.idempotency_key,
          received_by: actor.username,
          notes: dto.notes?.trim() || null,
          lines: {
            create: {
              id: grLineId,
              po_line_id: poLine.id,
              spare_part_id: poLine.spare_part_id,
              qty_received: dto.qty_received,
            },
          },
        },
        include: { lines: true },
      });

      // Only mutate operational inventory.stock outside isolated demo sessions
      const newBalance = actor.demoSessionId
        ? Number((await this.checkInventory(poLine.spare_part_id, 1, actor.demoSessionId)).physical_stock)
        : Number(inv.stock ?? 0) + dto.qty_received;
      if (!actor.demoSessionId) {
        await this.db.client.inventory.update({
          where: { part_id: poLine.spare_part_id },
          data: { stock: newBalance },
        });
        await this.db.client.stockMovement.create({
          data: {
            id: `gr:${gr.id}:${poLine.spare_part_id}`,
            partId: poLine.spare_part_id,
            delta: dto.qty_received,
            balance: newBalance,
            reason: `Penerimaan barang ${gr.id} dari ${po.po_number}`,
            actor: actor.username,
          },
        });
      }

      await this.audit.record({
        actor: actor.username,
        actorRole: actor.role,
        action: 'goods_receipt_recorded',
        entityType: 'goods_receipt',
        entityId: gr.id,
        demoSessionId: actor.demoSessionId,
        changes: {
          purchase_order_id: po.id,
          spare_part_id: poLine.spare_part_id,
          qty_received: dto.qty_received,
          total_received_for_line: alreadyReceived + dto.qty_received,
          ordered_qty: poLine.qty,
        },
        outcome: 'success',
      });

      return { ...this.serializeGoodsReceipt(gr), duplicate: false, new_stock_balance: newBalance };
    });
  }

  // ------------------------------------------------------------------ Queries & PDFs
  async listPurchaseOrders(demoSessionId: string | null) {
    const rows = await this.db.client.purchaseOrder.findMany({
      where: { demo_session_id: demoSessionId },
      include: this.poInclude,
      orderBy: { created_at: 'desc' },
      take: 50,
    });
    return rows.map((r) => this.serializePo(r));
  }

  async getPurchaseOrder(poId: string, demoSessionId: string | null) {
    const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
    this.assertPoAccess(po, demoSessionId);
    const deliveries = await this.db.client.notificationDelivery.findMany({
      where: { entity_type: 'purchase_order', entity_id: po.id, demo_session_id: demoSessionId },
      orderBy: { created_at: 'desc' },
    });
    const audits = await this.audit.list({ entityType: 'purchase_order', entityId: po.id, demoSessionId, limit: 30 });
    return {
      ...this.serializePo(po),
      notifications: deliveries.map((d) => this.serializeDelivery(d)),
      audit_events: audits,
    };
  }

  async buildPoPdf(poId: string, demoSessionId: string | null) {
    const po = await this.db.client.purchaseOrder.findUnique({ where: { id: poId }, include: this.poInclude });
    this.assertPoAccess(po, demoSessionId);
    const buffer = this.pdf.buildPurchaseOrderPdf({
      po_number: po.po_number,
      version: po.version,
      status: po.status,
      is_demo: po.is_demo,
      issued_at: po.updated_at.toISOString(),
      pump_id: po.pump_id,
      pump_name: po.pump.name ?? po.pump_id,
      component_id: po.component_id,
      case_id: po.case_id,
      supplier_name: po.supplier.name,
      supplier_city: po.supplier.city,
      offer_source: po.offer_source,
      estimated_delivery_days: po.estimated_delivery_days,
      currency: po.currency,
      subtotal_idr: Number(po.subtotal_idr),
      shipping_idr: Number(po.shipping_idr),
      tax_idr: Number(po.tax_idr),
      total_idr: Number(po.total_idr),
      approved_by: po.approved_by,
      approved_at: po.approved_at ? po.approved_at.toISOString() : null,
      snapshot_hash: po.snapshot_hash,
      recommendation_reason: po.recommendation_reason,
      lines: po.lines.map((l) => ({
        spare_part_id: l.spare_part_id,
        part_number: l.part_number,
        part_name: l.part_name,
        qty: l.qty,
        unit_price_idr: Number(l.unit_price_idr),
        line_total_idr: Number(l.line_total_idr),
      })),
    });
    return { filename: `${po.po_number}.pdf`, buffer };
  }

  async buildWoPdf(woId: string, demoSessionId: string | null) {
    const wo = await this.db.client.workOrder.findUnique({
      where: { id: woId },
      include: { pump: true, technician: true },
    });
    if (!wo || wo.demo_session_id !== demoSessionId) {
      throw new NotFoundException(`Work Order ${woId} tidak ditemukan.`);
    }
    const buffer = this.pdf.buildWorkOrderPdf({
      id: wo.id,
      case_id: wo.case_id,
      pump_id: wo.pump_id ?? '-',
      pump_name: wo.pump?.name ?? wo.pump_id ?? '-',
      component_id: wo.component_id,
      title: wo.title ?? '-',
      description: wo.description ?? '-',
      priority: wo.priority ?? 'sedang',
      status: wo.status ?? 'terbuka',
      technician_name: wo.technician?.name ?? null,
      scheduled_at: wo.scheduled_at,
      part: wo.part,
      created_at: wo.created_at ? new Date(wo.created_at * 1000).toISOString() : new Date().toISOString(),
      closed_at: wo.closed_at ? new Date(wo.closed_at * 1000).toISOString() : null,
      is_demo: !!demoSessionId || CONFIG.DEMO_SCENARIO,
    });
    return { filename: `${wo.id}.pdf`, buffer };
  }

  // ------------------------------------------------------------------ Verified RAG Ingestion
  async verifyCaseHistoryForRag(historyId: string, actor: ActorContext) {
    if (!isSupervisor(actor)) throw new ForbiddenException('Hanya supervisor atau owner yang dapat mengesahkan catatan ini sebagai acuan Asisten.');
    const row = await this.db.client.caseHistory.findUnique({ where: { id: historyId }, include: { pump: true } });
    if (!row || row.demo_session_id !== actor.demoSessionId) {
      throw new NotFoundException(`Catatan penyelesaian ${historyId} tidak ditemukan.`);
    }
    const updated = await this.db.client.caseHistory.update({
      where: { id: historyId },
      data: {
        verified: true,
        verified_by: actor.username,
        verified_at: new Date(),
      },
    });
    await this.audit.record({
      actor: actor.username,
      actorRole: actor.role,
      action: 'case_history_verified_for_rag',
      entityType: 'case_history',
      entityId: historyId,
      demoSessionId: actor.demoSessionId,
      outcome: 'success',
      reason: 'Catatan penyelesaian diverifikasi untuk basis pengetahuan RAG (bukan retraining model ML).',
    });
    const indexed = !actor.demoSessionId && !row.pump?.is_demo;
    if (indexed) {
      await this.rag.build();
    }
    return {
      id: updated.id,
      verified: updated.verified,
      verified_by: updated.verified_by,
      verified_at: updated.verified_at?.toISOString() ?? null,
      note: indexed ? 'Catatan diverifikasi dan ditambahkan ke pencarian RAG.' : 'Catatan diverifikasi untuk riwayat simulasi.',
    };
  }

  // ------------------------------------------------------------------ Helpers
  private async assertOrderCompatibility(po: {
    component_id: string | null;
    lines: { spare_part_id: string; part_number: string }[];
  }) {
    const component = po.component_id && await this.db.client.assetComponent.findUnique({
      where: { id: po.component_id }, include: { pump: true },
    });
    if (!component) throw new BadRequestException('PO belum terhubung ke instance komponen.');
    const compatible = await this.db.client.componentPartCompatibility.findMany({
      where: eligibleCompatibility(component), include: { sparePart: true },
    });
    if (po.lines.some((line) => !compatible.some((part) => part.spare_part_id === line.spare_part_id
      && part.part_number === line.part_number && part.sparePart.part_number === line.part_number))) {
      throw new BadRequestException('Kompatibilitas salah satu part PO belum disetujui untuk instance ini.');
    }
  }

  /** Baris PO menyimpan masa berlaku saat dibuat, jadi penawaran yang ditarik sesudahnya harus dicek ke sumbernya. */
  private async assertOffersNotWithdrawn(po: { lines: { offer_id: string; part_number: string }[] }) {
    const offers = await this.db.client.supplierOffer.findMany({ where: { id: { in: po.lines.map((l) => l.offer_id) } } });
    const ended = offers.find((offer) => offerValidUntil(offer).getTime() <= Date.now());
    if (ended) throw new BadRequestException(`Penawaran untuk ${ended.part_number} sudah ditarik atau kedaluwarsa. Batalkan PO ini, lalu ajukan ulang dengan penawaran lain.`);
  }

  private readonly poInclude = {
    pump: true,
    supplier: true,
    verification: true,
    lines: { include: { receiptLines: true } },
    approvals: { orderBy: { created_at: 'desc' as const } },
    receipts: { include: { lines: true }, orderBy: { received_at: 'desc' as const } },
  };

  private assertPoAccess<T extends { demo_session_id: string | null }>(po: T | null, demoSessionId: string | null): asserts po is T {
    if (!po) throw new NotFoundException('Purchase Order tidak ditemukan.');
    if (po.demo_session_id !== demoSessionId) {
      throw new ForbiddenException('Akses ditolak: Purchase Order berada pada sesi berbeda.');
    }
  }

  private serializePo(po: any) {
    return {
      id: po.id,
      po_number: po.po_number,
      case_id: po.case_id,
      work_order_id: po.work_order_id,
      pump_id: po.pump_id,
      pump_name: po.pump?.name ?? po.pump_id,
      component_id: po.component_id,
      verification_id: po.verification_id,
      supplier_id: po.supplier_id,
      supplier_name: po.supplier?.name ?? po.supplier_id,
      supplier_city: po.supplier?.city ?? '',
      status: po.status,
      version: po.version,
      snapshot_hash: po.snapshot_hash,
      currency: po.currency,
      subtotal_idr: Number(po.subtotal_idr),
      shipping_idr: Number(po.shipping_idr),
      tax_idr: Number(po.tax_idr),
      total_idr: Number(po.total_idr),
      estimated_delivery_days: po.estimated_delivery_days,
      offer_source: po.offer_source,
      recommendation_reason: po.recommendation_reason,
      is_demo: po.is_demo,
      approved_by: po.approved_by,
      approved_at: po.approved_at ? po.approved_at.toISOString() : null,
      approved_version: po.approved_version,
      dispatched_at: po.dispatched_at ? po.dispatched_at.toISOString() : null,
      dispatch_status: po.dispatch_status,
      created_by: po.created_by,
      created_at: po.created_at.toISOString(),
      updated_at: po.updated_at.toISOString(),
      lines: (po.lines ?? []).map((l: any) => {
        const receivedQty = (l.receiptLines ?? []).reduce((s: number, r: any) => s + r.qty_received, 0);
        return {
          id: l.id,
          offer_id: l.offer_id,
          spare_part_id: l.spare_part_id,
          part_number: l.part_number,
          part_name: l.part_name,
          qty: l.qty,
          received_qty: receivedQty,
          remaining_qty: Math.max(0, l.qty - receivedQty),
          unit_price_idr: Number(l.unit_price_idr),
          line_total_idr: Number(l.line_total_idr),
          offer_valid_until: l.offer_valid_until.toISOString(),
          offer_updated_at: l.offer_updated_at.toISOString(),
        };
      }),
      approvals: (po.approvals ?? []).map((a: any) => ({
        id: a.id,
        version: a.version,
        snapshot_hash: a.snapshot_hash,
        decision: a.decision,
        actor: a.actor,
        actor_role: a.actor_role,
        note: a.note,
        created_at: a.created_at.toISOString(),
      })),
      receipts: (po.receipts ?? []).map((r: any) => this.serializeGoodsReceipt(r)),
    };
  }

  private serializeGoodsReceipt(gr: any) {
    return {
      id: gr.id,
      purchase_order_id: gr.purchase_order_id,
      idempotency_key: gr.idempotency_key,
      received_by: gr.received_by,
      notes: gr.notes,
      received_at: gr.received_at.toISOString(),
      lines: (gr.lines ?? []).map((l: any) => ({
        id: l.id,
        po_line_id: l.po_line_id,
        spare_part_id: l.spare_part_id,
        qty_received: l.qty_received,
      })),
    };
  }

  private serializeDelivery(d: any) {
    return {
      id: d.id,
      entity_type: d.entity_type,
      entity_id: d.entity_id,
      channel: d.channel,
      destination_label: d.destination_label,
      payload_summary: d.payload_summary,
      status: d.status,
      attempts: d.attempts,
      last_error: d.last_error,
      created_at: d.created_at.toISOString(),
      sent_at: d.sent_at ? d.sent_at.toISOString() : null,
    };
  }
}
