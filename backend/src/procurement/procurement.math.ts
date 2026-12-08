import { createHash } from 'crypto';

export interface OfferForComparison {
  id: string;
  supplier_id: string;
  supplier_name: string;
  supplier_city: string;
  spare_part_id: string;
  part_number: string;
  part_name: string;
  unit_price_idr: bigint | number;
  shipping_cost_idr: bigint | number;
  tax_rate_bps: number;
  currency: string;
  available_qty: number;
  lead_time_days: number;
  warranty_months: number | null;
  is_demo: boolean;
  updated_at: Date | string;
  valid_until: Date | string;
}

export interface DowntimeAssumptionInput {
  downtime_cost_per_hour_idr?: number | null;
  operating_hours_per_day?: number | null;
  technician_wait_hours?: number | null;
  installation_hours?: number | null;
  assumption_label?: string | null;
}

export interface ComparedOfferItem {
  offer_id: string;
  supplier_id: string;
  supplier_name: string;
  supplier_city: string;
  spare_part_id: string;
  part_number: string;
  required_qty: number;
  available_qty: number;
  sufficient_qty: boolean;
  expired: boolean;
  is_demo: boolean;
  currency: string;
  unit_price_idr: number;
  purchase_cost_idr: number;
  shipping_cost_idr: number;
  tax_idr: number;
  direct_total_idr: number;
  lead_time_days: number;
  estimated_wait_hours: number | null;
  estimated_downtime_loss_idr: number | null;
  estimated_total_idr: number;
  warranty_months: number | null;
  updated_at: string;
  valid_until: string;
  completeness_note: string;
}

export interface ComparisonSummary {
  deterministic: true;
  currency: string;
  required_qty: number;
  downtime_included: boolean;
  assumptions: string[];
  limitations: string[];
  recommended_offer_id: string | null;
  recommendation_basis: string;
  options: ComparedOfferItem[];
}

export function formatIdr(amount: bigint | number): string {
  const n = typeof amount === 'bigint' ? Number(amount) : Math.round(amount);
  const abs = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp ${abs}`;
}

export function computeTaxIdr(subtotal: bigint, taxRateBps: number): bigint {
  if (taxRateBps <= 0) return 0n;
  // Integer half-up rounding in basis points (10000 bps = 100%)
  return (subtotal * BigInt(taxRateBps) + 5000n) / 10000n;
}

/** Deterministic SHA-256 hash over canonical PO financial & item fields. */
export function canonicalPoSnapshot(input: {
  supplier_id: string;
  currency: string;
  subtotal_idr: bigint;
  shipping_idr: bigint;
  tax_idr: bigint;
  total_idr: bigint;
  lines: Array<{
    offer_id: string;
    spare_part_id: string;
    part_number: string;
    qty: number;
    unit_price_idr: bigint;
    line_total_idr: bigint;
  }>;
}): string {
  const canonical = {
    supplier_id: input.supplier_id,
    currency: input.currency,
    subtotal_idr: input.subtotal_idr.toString(),
    shipping_idr: input.shipping_idr.toString(),
    tax_idr: input.tax_idr.toString(),
    total_idr: input.total_idr.toString(),
    lines: [...input.lines]
      .sort((a, b) => a.spare_part_id.localeCompare(b.spare_part_id) || a.offer_id.localeCompare(b.offer_id))
      .map((l) => ({
        offer_id: l.offer_id,
        spare_part_id: l.spare_part_id,
        part_number: l.part_number,
        qty: l.qty,
        unit_price_idr: l.unit_price_idr.toString(),
        line_total_idr: l.line_total_idr.toString(),
      })),
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

/** Pure deterministic procurement comparator using integer BigInt arithmetic (never LLM-computed). */
export function compareProcurementOptions(
  offers: OfferForComparison[],
  requiredQty: number,
  downtime?: DowntimeAssumptionInput | null,
  referenceNow = new Date(),
): ComparisonSummary {
  const qty = Math.max(1, Math.floor(requiredQty));
  const downtimeRateRaw = downtime?.downtime_cost_per_hour_idr;
  const downtimeIncluded = typeof downtimeRateRaw === 'number' && Number.isFinite(downtimeRateRaw) && downtimeRateRaw > 0;
  const downtimeRate = downtimeIncluded ? BigInt(Math.round(downtimeRateRaw)) : 0n;
  const opHoursPerDay = Math.max(1, Math.min(24, Math.round(downtime?.operating_hours_per_day ?? 8)));
  const techWaitHours = Math.max(0, Math.round(downtime?.technician_wait_hours ?? 0));
  const installHours = Math.max(0, Math.round(downtime?.installation_hours ?? 0));

  const assumptions: string[] = [
    'Perhitungan menggunakan aritmetika bilangan bulat (IDR) secara deterministik tanpa biaya platform fiktif.',
  ];
  if (downtimeIncluded) {
    assumptions.push(
      `Estimasi kerugian downtime memakai tarif ${formatIdr(downtimeRate)}/jam (${downtime?.assumption_label?.trim() || 'asumsi pengguna/demo'}).`,
      `Jam tunggu dihitung = (lead_time_hari × ${opHoursPerDay} jam operasi/hari) + ${techWaitHours} jam tunggu teknisi + ${installHours} jam pemasangan.`,
    );
  } else {
    assumptions.push('Input biaya downtime tidak diisi; perbandingan dilakukan murni berdasarkan biaya pembelian + ongkir (+ pajak jika aktif) dan lead time.');
  }

  const limitations: string[] = [
    'Lead time pengiriman tidak otomatis sama dengan total downtime aktual mesin.',
    'Perhitungan tidak mengasumsikan mesin berhenti penuh 100% selama menunggu part atau bahwa penggantian part pasti menyelesaikan seluruh gangguan.',
    'Ketersediaan teknisi di lapangan dan antrean bengkel dapat memengaruhi waktu perbaikan aktual.',
  ];

  const options: ComparedOfferItem[] = offers.map((offer) => {
    const unitPrice = typeof offer.unit_price_idr === 'bigint' ? offer.unit_price_idr : BigInt(Math.round(offer.unit_price_idr));
    const shipping = typeof offer.shipping_cost_idr === 'bigint' ? offer.shipping_cost_idr : BigInt(Math.round(offer.shipping_cost_idr));
    const purchaseCost = unitPrice * BigInt(qty);
    const tax = computeTaxIdr(purchaseCost, offer.tax_rate_bps ?? 0);
    const directTotal = purchaseCost + shipping + tax;

    const validUntil = offer.valid_until instanceof Date ? offer.valid_until : new Date(offer.valid_until);
    const updatedAt = offer.updated_at instanceof Date ? offer.updated_at : new Date(offer.updated_at);
    const expired = validUntil.getTime() <= referenceNow.getTime();
    const sufficientQty = offer.available_qty >= qty;

    let waitHours: number | null = null;
    let downtimeLoss: bigint | null = null;
    if (downtimeIncluded) {
      waitHours = offer.lead_time_days * opHoursPerDay + techWaitHours + installHours;
      downtimeLoss = BigInt(waitHours) * downtimeRate;
    }
    const estimatedTotal = directTotal + (downtimeLoss ?? 0n);

    const completenessNotes: string[] = [];
    if (offer.is_demo) completenessNotes.push('Katalog simulasi/demo');
    if (expired) completenessNotes.push('Penawaran kedaluwarsa');
    if (!sufficientQty) completenessNotes.push(`Stok supplier (${offer.available_qty}) kurang dari kebutuhan (${qty})`);
    if (offer.warranty_months == null) completenessNotes.push('Garansi tidak tercantum');

    return {
      offer_id: offer.id,
      supplier_id: offer.supplier_id,
      supplier_name: offer.supplier_name,
      supplier_city: offer.supplier_city,
      spare_part_id: offer.spare_part_id,
      part_number: offer.part_number,
      required_qty: qty,
      available_qty: offer.available_qty,
      sufficient_qty: sufficientQty,
      expired,
      is_demo: offer.is_demo,
      currency: offer.currency,
      unit_price_idr: Number(unitPrice),
      purchase_cost_idr: Number(purchaseCost),
      shipping_cost_idr: Number(shipping),
      tax_idr: Number(tax),
      direct_total_idr: Number(directTotal),
      lead_time_days: offer.lead_time_days,
      estimated_wait_hours: waitHours,
      estimated_downtime_loss_idr: downtimeLoss != null ? Number(downtimeLoss) : null,
      estimated_total_idr: Number(estimatedTotal),
      warranty_months: offer.warranty_months,
      updated_at: updatedAt.toISOString(),
      valid_until: validUntil.toISOString(),
      completeness_note: completenessNotes.join('; ') || 'Lengkap',
    };
  });

  // Sort eligible (non-expired & sufficient_qty) first, then by estimated_total_idr ascending, then lead_time_days ascending
  options.sort((a, b) => {
    const aOk = !a.expired && a.sufficient_qty ? 0 : 1;
    const bOk = !b.expired && b.sufficient_qty ? 0 : 1;
    if (aOk !== bOk) return aOk - bOk;
    if (a.estimated_total_idr !== b.estimated_total_idr) return a.estimated_total_idr - b.estimated_total_idr;
    return a.lead_time_days - b.lead_time_days;
  });

  const best = options.find((o) => !o.expired && o.sufficient_qty) ?? null;
  const recommendationBasis = best
    ? downtimeIncluded
      ? `${best.supplier_name} memiliki estimasi total terendah (${formatIdr(best.estimated_total_idr)}) termasuk asumsi kerugian menunggu (${best.lead_time_days} hari).`
      : `${best.supplier_name} memiliki biaya langsung terendah (${formatIdr(best.direct_total_idr)}) dengan estimasi pengiriman ${best.lead_time_days} hari.`
    : 'Tidak ada penawaran aktif yang memenuhi kebutuhan jumlah dan masa berlaku.';

  return {
    deterministic: true,
    currency: 'IDR',
    required_qty: qty,
    downtime_included: downtimeIncluded,
    assumptions,
    limitations,
    recommended_offer_id: best?.offer_id ?? null,
    recommendation_basis: recommendationBasis,
    options,
  };
}
