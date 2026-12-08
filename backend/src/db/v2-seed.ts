import type { DbService } from './db.service';

const PART_METADATA: Record<string, { part_number: string; unit: string; spec_summary: string }> = {
  'SP-001': { part_number: 'SK-AX55-VTON', unit: 'set', spec_summary: 'Viton shaft & piston seal kit, 250 bar, max 120°C' },
  'SP-002': { part_number: 'COIL-PR24-55', unit: 'pcs', spec_summary: 'Kumparan katup proporsional 24VDC, 1.2A, IP65, DIN 43650' },
  'SP-003': { part_number: 'ELM-OC55-AL', unit: 'pcs', spec_summary: 'Core pendingin oli plate-fin aluminium, 60 L/min, 16 bar' },
  'SP-004': { part_number: 'BLD-20L-NBR', unit: 'pcs', spec_summary: 'Bladder akumulator NBR 20L, pre-charge 90-130 bar' },
  'SP-005': { part_number: 'N2K-CHG-01', unit: 'set', spec_summary: 'Kit pengisi nitrogen dengan regulator 250 bar' },
  'SP-006': { part_number: 'FLT-HYD-10M', unit: 'pcs', spec_summary: 'Elemen filter oli hidrolik 10 mikron beta 200' },
  'SP-007': { part_number: 'SNS-VS1-01', unit: 'pcs', spec_summary: 'Sensor getaran piezoelektrik 4-20mA, 0-25 mm/s' },
};

export const COMPONENT_META: Record<string, { name: string; partPrefix: string; spec: string }> = {
  pump: { name: 'Pompa Hidrolik Utama', partPrefix: 'PMP-AX', spec: 'Axial piston variable displacement pump, 210 bar' },
  valve: { name: 'Katup Proporsional 4/3', partPrefix: 'VLV-PR', spec: 'Proportional directional control valve 24VDC' },
  cooler: { name: 'Pendingin Oli Hidrolik', partPrefix: 'CLR-OC', spec: 'Air/water oil cooler core, target < 55°C' },
  accumulator: { name: 'Akumulator Hidrolik', partPrefix: 'ACC-BL', spec: 'Bladder hydraulic accumulator, N2 pre-charge 110 bar' },
};

const COMP_PART_MAP: Record<string, string> = {
  pump: 'SP-001',
  valve: 'SP-002',
  cooler: 'SP-003',
  accumulator: 'SP-004',
};

/** Idempotent v2 catalog seed: enriches inventory part numbers, asset components, compatibility matrix, and 3 demo suppliers/offers. */
export async function seedV2Catalog(db: DbService): Promise<void> {
  // 1. Enrich inventory part numbers & specs (non-destructive)
  for (const [partId, meta] of Object.entries(PART_METADATA)) {
    await db.x(
      `UPDATE inventory SET part_number = COALESCE(part_number, $2), unit = COALESCE(NULLIF(unit, ''), $3), spec_summary = COALESCE(spec_summary, $4) WHERE part_id = $1`,
      [partId, meta.part_number, meta.unit, meta.spec_summary],
    );
  }

  // 2. Ensure 4 stable AssetComponent rows for every existing pump
  const pumps = await db.q<{ id: string; model: string | null }>('SELECT id, model FROM pumps ORDER BY id');
  const models = new Set<string>(['HPU-75', 'HPU-55', 'HPU-37']);
  for (const pump of pumps) {
    const model = pump.model || 'HPU-55';
    models.add(model);
    const modelNum = model.replace(/[^0-9]/g, '') || '55';
    for (const key of ['pump', 'valve', 'cooler', 'accumulator'] as const) {
      const meta = COMPONENT_META[key];
      const compId = `${pump.id}:${key}`;
      const installedPartNo = `${meta.partPrefix}${modelNum}-${key === 'pump' ? '01' : key === 'valve' ? '02' : key === 'cooler' ? '03' : '04'}`;
      await db.client.assetComponent.upsert({
        where: { id: compId },
        create: {
          id: compId,
          pump_id: pump.id,
          component_key: key,
          name: meta.name,
          installed_part_number: installedPartNo,
          spec_summary: `${meta.spec} (${model})`,
          status_source: 'model',
        },
        update: {},
      });
    }
  }

  // 3. Curated ComponentPartCompatibility matrix (verified mappings + 1 unverified provisional mapping for testing)
  const existingInv = new Set((await db.q<{ part_id: string }>('SELECT part_id FROM inventory')).map((r) => r.part_id));
  for (const model of models) {
    const modelNum = model.replace(/[^0-9]/g, '') || '55';
    for (const [compKey, sparePartId] of Object.entries(COMP_PART_MAP)) {
      if (!existingInv.has(sparePartId)) continue;
      const compMeta = COMPONENT_META[compKey];
      const partMeta = PART_METADATA[sparePartId];
      const installedPartNo = `${compMeta.partPrefix}${modelNum}-${compKey === 'pump' ? '01' : compKey === 'valve' ? '02' : compKey === 'cooler' ? '03' : '04'}`;
      const compatId = `COMPAT-${model}-${compKey}-${sparePartId}`;
      await db.client.componentPartCompatibility.upsert({
        where: { id: compatId },
        create: {
          id: compatId,
          pump_model: model,
          component_key: compKey,
          installed_part_number: installedPartNo,
          spare_part_id: sparePartId,
          part_number: partMeta.part_number,
          compatibility_spec: {
            pump_model: model,
            component_key: compKey,
            spec: partMeta.spec_summary,
            curated_demo: true,
          },
          verification_status: 'verified',
          source: 'BOM Internal HPU (Kurasi Demo v2)',
          approved: true,
        },
        update: {},
      });
    }
    // Add an explicitly unverified mapping (SP-006 Filter oli on pump) to test blocking unverified/ambiguous parts
    if (existingInv.has('SP-006')) {
      const unverifiedId = `COMPAT-${model}-pump-SP-006`;
      await db.client.componentPartCompatibility.upsert({
        where: { id: unverifiedId },
        create: {
          id: unverifiedId,
          pump_model: model,
          component_key: 'pump',
          installed_part_number: `PMP-AX${modelNum}-01`,
          spare_part_id: 'SP-006',
          part_number: PART_METADATA['SP-006'].part_number,
          compatibility_spec: { note: 'Belum diverifikasi kesesuaian mikron untuk seri pompa ini.' },
          verification_status: 'unverified',
          source: 'Catatan lapangan belum diverifikasi',
          approved: false,
        },
        update: {},
      });
    }
  }

  // 4. Three Demo Suppliers
  const suppliers = [
    { id: 'SUP-01', code: 'HIDROLIK-NUSANTARA-DEMO', name: 'PT Hidrolik Nusantara (Demo)', city: 'Bekasi', contact_label: 'Sales Demo Bekasi' },
    { id: 'SUP-02', code: 'PRESISI-FLUIDA-DEMO', name: 'CV Presisi Fluida (Demo)', city: 'Tangerang', contact_label: 'Procurement Desk Demo' },
    { id: 'SUP-03', code: 'MEGA-SEAL-DEMO', name: 'PT Mega Seal Industri (Demo)', city: 'Surabaya', contact_label: 'Express Sparepart Demo' },
  ];
  for (const sup of suppliers) {
    await db.client.supplier.upsert({
      where: { id: sup.id },
      create: { ...sup, currency: 'IDR', is_demo: true, active: true },
      update: {},
    });
  }

  // 5. Demo Supplier Offers (valid offers across 3 suppliers + 1 expired offer fixture)
  const nowDate = new Date();
  const in30Days = new Date(Date.now() + 30 * 86400 * 1000);
  const in14Days = new Date(Date.now() + 14 * 86400 * 1000);
  const expiredDate = new Date(Date.now() - 3 * 86400 * 1000);

  const offers: Array<{
    id: string; supplier_id: string; spare_part_id: string; unit_price_idr: bigint;
    shipping_cost_idr: bigint; available_qty: number; lead_time_days: number;
    warranty_months: number; valid_until: Date; note: string;
  }> = [
    // SP-002 Kumparan katup proporsional (stock 0 -> primary procurement scenario)
    { id: 'OFF-SP002-01', supplier_id: 'SUP-01', spare_part_id: 'SP-002', unit_price_idr: 3450000n, shipping_cost_idr: 150000n, available_qty: 4, lead_time_days: 1, warranty_months: 12, valid_until: in30Days, note: 'Stok lokal Bekasi, kirim cepat 1 hari' },
    { id: 'OFF-SP002-02', supplier_id: 'SUP-02', spare_part_id: 'SP-002', unit_price_idr: 3100000n, shipping_cost_idr: 120000n, available_qty: 6, lead_time_days: 3, warranty_months: 12, valid_until: in30Days, note: 'Harga kompetitif, estimasi 3 hari kerja' },
    { id: 'OFF-SP002-03', supplier_id: 'SUP-03', spare_part_id: 'SP-002', unit_price_idr: 2850000n, shipping_cost_idr: 220000n, available_qty: 10, lead_time_days: 6, warranty_months: 6, valid_until: in14Days, note: 'Harga satuan terendah, kirim dari Surabaya 6 hari' },
    { id: 'OFF-SP002-EXP', supplier_id: 'SUP-03', spare_part_id: 'SP-002', unit_price_idr: 2600000n, shipping_cost_idr: 180000n, available_qty: 5, lead_time_days: 5, warranty_months: 6, valid_until: expiredDate, note: 'Penawaran promo kedaluwarsa (fixture uji)' },

    // SP-001 Seal kit pompa hidrolik
    { id: 'OFF-SP001-01', supplier_id: 'SUP-01', spare_part_id: 'SP-001', unit_price_idr: 1850000n, shipping_cost_idr: 100000n, available_qty: 8, lead_time_days: 1, warranty_months: 6, valid_until: in30Days, note: 'Seal kit Viton OEM-equivalent, siap kirim' },
    { id: 'OFF-SP001-02', supplier_id: 'SUP-02', spare_part_id: 'SP-001', unit_price_idr: 1650000n, shipping_cost_idr: 90000n, available_qty: 5, lead_time_days: 3, warranty_months: 6, valid_until: in30Days, note: 'Lead time standar 3 hari' },
    { id: 'OFF-SP001-03', supplier_id: 'SUP-03', spare_part_id: 'SP-001', unit_price_idr: 1520000n, shipping_cost_idr: 160000n, available_qty: 12, lead_time_days: 5, warranty_months: 3, valid_until: in14Days, note: 'Kirim antarkota 5 hari' },

    // SP-003 Elemen pendingin oli
    { id: 'OFF-SP003-01', supplier_id: 'SUP-01', spare_part_id: 'SP-003', unit_price_idr: 4800000n, shipping_cost_idr: 250000n, available_qty: 2, lead_time_days: 2, warranty_months: 12, valid_until: in30Days, note: 'Ready stock Bekasi' },
    { id: 'OFF-SP003-02', supplier_id: 'SUP-02', spare_part_id: 'SP-003', unit_price_idr: 4450000n, shipping_cost_idr: 200000n, available_qty: 3, lead_time_days: 4, warranty_months: 12, valid_until: in30Days, note: 'Estimasi 4 hari kerja' },
    { id: 'OFF-SP003-03', supplier_id: 'SUP-03', spare_part_id: 'SP-003', unit_price_idr: 4200000n, shipping_cost_idr: 320000n, available_qty: 4, lead_time_days: 7, warranty_months: 6, valid_until: in14Days, note: 'Pengiriman kargo Surabaya' },

    // SP-004 Bladder akumulator
    { id: 'OFF-SP004-01', supplier_id: 'SUP-01', spare_part_id: 'SP-004', unit_price_idr: 2750000n, shipping_cost_idr: 140000n, available_qty: 3, lead_time_days: 2, warranty_months: 12, valid_until: in30Days, note: 'Bladder NBR 20L siap kirim' },
    { id: 'OFF-SP004-02', supplier_id: 'SUP-02', spare_part_id: 'SP-004', unit_price_idr: 2500000n, shipping_cost_idr: 110000n, available_qty: 5, lead_time_days: 4, warranty_months: 12, valid_until: in30Days, note: 'Estimasi 4 hari kerja' },
    { id: 'OFF-SP004-03', supplier_id: 'SUP-03', spare_part_id: 'SP-004', unit_price_idr: 2350000n, shipping_cost_idr: 190000n, available_qty: 6, lead_time_days: 6, warranty_months: 6, valid_until: in14Days, note: 'Ekonomis 6 hari kerja' },
  ];

  for (const off of offers) {
    if (!existingInv.has(off.spare_part_id)) continue;
    const partMeta = PART_METADATA[off.spare_part_id];
    await db.client.supplierOffer.upsert({
      where: { id: off.id },
      create: {
        id: off.id,
        supplier_id: off.supplier_id,
        spare_part_id: off.spare_part_id,
        part_number: partMeta?.part_number ?? off.spare_part_id,
        spec_match: { spec: partMeta?.spec_summary ?? '', note: off.note, catalog: 'DEMO_SIMULATED' },
        unit_price_idr: off.unit_price_idr,
        shipping_cost_idr: off.shipping_cost_idr,
        tax_rate_bps: 0,
        currency: 'IDR',
        available_qty: off.available_qty,
        lead_time_days: off.lead_time_days,
        warranty_months: off.warranty_months,
        is_demo: true,
        updated_at: nowDate,
        valid_until: off.valid_until,
      },
      update: {},
    });
  }
}
