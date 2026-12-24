import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DbService } from '../db/db.service';
import { AuditService } from './audit.service';
import type { CreateSupplierOfferDto } from './procurement.dto';
import type { ActorContext } from './verification.service';

const MAX_VALID_DAYS = 366;
/** "PT. Maju Jaya" dan "pt maju jaya" adalah supplier yang sama. Awalan ASLI- memisahkannya dari supplier contoh. */
const supplierCode = (name: string) => `ASLI-${name.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}`;

/** Penawaran asli yang diketik tim. Tidak pernah bercampur dengan katalog contoh: is_demo selalu false dan sesi demo ditolak. */
@Injectable()
export class SupplierOffersService {
  constructor(private readonly db: DbService, private readonly audit: AuditService) {}

  private assertAllowed(actor: ActorContext) {
    if (actor.demoSessionId) throw new ForbiddenException('Penawaran supplier asli tidak tersedia di sesi demo.');
    if (!['owner', 'supervisor', 'procurement'].includes(actor.role)) throw new ForbiddenException('Hanya owner, supervisor, atau bagian pembelian yang dapat mengelola penawaran supplier.');
  }

  async list(actor: ActorContext) {
    this.assertAllowed(actor);
    const rows = await this.db.client.supplierOffer.findMany({
      where: { is_demo: false }, include: { supplier: true, sparePart: true }, orderBy: { updated_at: 'desc' }, take: 200,
    });
    return rows.map((o) => ({
      id: o.id,
      supplier_name: o.supplier.name,
      supplier_city: o.supplier.city,
      supplier_contact: o.supplier.contact_label,
      spare_part_id: o.spare_part_id,
      part_name: o.sparePart.name ?? o.spare_part_id,
      part_number: o.part_number,
      unit_price_idr: Number(o.unit_price_idr),
      shipping_cost_idr: Number(o.shipping_cost_idr),
      tax_rate_bps: o.tax_rate_bps,
      available_qty: o.available_qty,
      lead_time_days: o.lead_time_days,
      warranty_months: o.warranty_months,
      source: String((o.spec_match as { source?: unknown } | null)?.source ?? ''),
      valid_until: o.valid_until.toISOString(),
      expired: o.valid_until.getTime() <= Date.now(),
    }));
  }

  async create(dto: CreateSupplierOfferDto, actor: ActorContext) {
    this.assertAllowed(actor);
    const name = dto.supplier_name.trim(), city = dto.supplier_city.trim(), source = dto.source.trim();
    const code = supplierCode(name);
    if (!name || !city || !source || code === 'ASLI-') throw new BadRequestException('Nama supplier, kota, dan sumber penawaran wajib diisi.');
    // Berlaku sampai akhir hari itu menurut waktu Jakarta.
    const validUntil = new Date(`${dto.valid_until}T23:59:59+07:00`);
    const days = (validUntil.getTime() - Date.now()) / 86400_000;
    if (!(days > 0 && days <= MAX_VALID_DAYS)) throw new BadRequestException('Tanggal berlaku harus hari ini atau setelahnya, paling lama satu tahun.');

    return this.db.transaction(async () => {
      const part = await this.db.client.inventory.findUnique({ where: { part_id: dto.spare_part_id } });
      if (!part) throw new NotFoundException('Suku cadang tidak ditemukan.');
      const partNumber = part.part_number?.trim();
      if (!partNumber) throw new BadRequestException('Suku cadang ini belum punya nomor barang, jadi penawarannya belum bisa dicatat.');
      const contact = dto.supplier_contact?.trim();
      const supplier = await this.db.client.supplier.upsert({
        where: { code },
        create: { id: `SUP-${randomUUID()}`, code, name, city, contact_label: contact || '-', is_demo: false },
        update: { city, ...(contact ? { contact_label: contact } : {}) },
      });
      if (supplier.is_demo || !supplier.active) throw new ConflictException('Supplier ini tidak aktif.');
      const offer = await this.db.client.supplierOffer.create({
        data: {
          id: `OFF-${randomUUID()}`, supplier_id: supplier.id, spare_part_id: part.part_id, part_number: part.part_number!,
          spec_match: { source, entered_by: actor.username },
          unit_price_idr: BigInt(dto.unit_price_idr), shipping_cost_idr: BigInt(dto.shipping_cost_idr), tax_rate_bps: dto.tax_rate_bps,
          available_qty: dto.available_qty, lead_time_days: dto.lead_time_days, warranty_months: dto.warranty_months ?? null,
          is_demo: false, updated_at: new Date(), valid_until: validUntil,
        },
      });
      await this.audit.record({
        actor: actor.username, actorRole: actor.role, action: 'supplier_offer_created', entityType: 'supplier_offer', entityId: offer.id, outcome: 'success',
        changes: { ...dto, supplier_id: supplier.id, part_number: offer.part_number },
      });
      return { id: offer.id };
    });
  }

  /** Harga tidak diedit di tempat supaya riwayatnya utuh: penawaran salah ditarik, lalu dicatat ulang. */
  async withdraw(id: string, actor: ActorContext) {
    this.assertAllowed(actor);
    return this.db.transaction(async () => {
      const now = new Date();
      const { count } = await this.db.client.supplierOffer.updateMany({
        where: { id, is_demo: false, valid_until: { gt: now } }, data: { valid_until: now, updated_at: now },
      });
      if (!count) throw new NotFoundException('Penawaran tidak ditemukan atau sudah tidak berlaku.');
      await this.audit.record({
        actor: actor.username, actorRole: actor.role, action: 'supplier_offer_withdrawn', entityType: 'supplier_offer', entityId: id, outcome: 'success',
      });
      return { id };
    });
  }
}
