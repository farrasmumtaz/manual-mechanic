import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Procurement from '../src/components/Procurement';
import AssetIdentityForm from '../src/components/AssetIdentityForm';
import { queryClient } from '../src/queryClient';
import type { Overview } from '../src/types';

it('submits public configuration evidence with a new simulator component and omits real identity fields', async () => {
  const saved = vi.spyOn(api, 'saveComponentIdentity').mockResolvedValue({ id: 'cooling-fixture' } as Awaited<ReturnType<typeof api.saveComponentIdentity>>);
  const onSaved = vi.fn().mockResolvedValue(undefined);
  render(<AssetIdentityForm pumpId="Pump-03" simulator onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText('Data yang dikelola'), { target: { value: 'new' } });
  for (const [label, value] of Object.entries({
    'Nama komponen': 'Pompa pendingin', 'Kode posisi': 'cooling-1', Jenis: 'pump', Peran: 'cooling_pump',
    'Jenis bukti': 'public_product', Dokumen: 'Catatan produk', Revisi: 'A',
    URL: 'https://example.com/manual', 'Halaman atau bagian': '2', 'Catatan peninjauan': 'Konteks publik',
  })) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Simpan identitas' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith('cooling-fixture'));
  expect(saved).toHaveBeenCalledWith(null, {
    pump_id: 'Pump-03', name: 'Pompa pendingin', position_code: 'cooling-1', component_key: 'pump',
    component_role: 'cooling_pump', evidence_kind: 'public_product', evidence_document: 'Catatan produk',
    evidence_revision: 'A', evidence_url: 'https://example.com/manual', evidence_location: '2', evidence_review: 'Konteks publik',
  });
  saved.mockRestore();
});

const ov: Overview = {
  pumps: [
    {
      id: 'Pump-03',
      name: 'HPU Pengepres Logam',
      location: 'Fabrikasi, Area B',
      model: 'HPU-55',
      criticality: 'sedang',
      status: { state: 'waspada', label: 'valve', confidence: 0.8 },
      open_work_orders: 0,
      open_case: null,
    },
  ],
  auto: false,
  llm_available: false,
  llm_model: null,
  db: 'postgres/prisma',
  tick_seconds: 3,
  simulator: true,
  ml: { ok: true, source: 'uci_real' },
  fault_labels: { valve: 'Katup proporsional' },
};

describe('v2 Procurement Workbench UI (AC-5, AC-6, AC-7, AC-8)', () => {
  it('shows stock-sufficient non-purchase path and blocks non-supervisor from approving pending PO', async () => {
    vi.spyOn(api, 'components').mockResolvedValue([
      {
        id: 'Pump-03:pump', pump_id: 'Pump-03', pump_name: 'HPU', pump_model: 'HPU-55', pump_location: 'Area B',
        component_key: 'pump', position_code: 'pump', component_role: 'main_pump', ml_target: 'pump',
      pump_manufacturer: null, pump_configuration_code: null, pump_identity_source: 'Simulasi', is_demo: true,
      manufacturer: null, model: null, series: null, identity_source: 'Simulasi', identity_status: 'simulated', name: 'Pompa Hidrolik Utama', installed_part_number: null,
        spec_summary: null, confirmed_part_number: null, display_state: 'kuning', status_icon: '▲',
        status_text: 'Indikasi gangguan', status_source: 'model', fault_type: 'Kebocoran', severity: 0.5,
        severity_label: 'Waspada', model_confidence: 0.8, confidence_disclaimer: 'Bukan % kerusakan',
        technician_confirmation: 'unconfirmed', data_quality: 'fresh', data_age_sec: 2, last_checked_at: null,
      },
    ]);
    vi.spyOn(api, 'componentDetail').mockResolvedValue({
      id: 'Pump-03:pump', pump_id: 'Pump-03', pump_name: 'HPU', pump_model: 'HPU-55', pump_location: 'Area B',
      component_key: 'pump', position_code: 'pump', component_role: 'main_pump', ml_target: 'pump',
      pump_manufacturer: null, pump_configuration_code: null, pump_identity_source: 'Simulasi', is_demo: true,
      manufacturer: null, model: null, series: null, identity_source: 'Simulasi', identity_status: 'simulated', name: 'Pompa Hidrolik Utama', installed_part_number: null,
      spec_summary: null, confirmed_part_number: null, display_state: 'kuning', status_icon: '▲',
      status_text: 'Indikasi gangguan', status_source: 'model', fault_type: 'Kebocoran', severity: 0.5,
      severity_label: 'Waspada', model_confidence: 0.8, confidence_disclaimer: 'Bukan % kerusakan',
      technician_confirmation: 'unconfirmed', data_quality: 'fresh', data_age_sec: 2, last_checked_at: null,
      representative_visual_notice: 'Visualisasi representatif',
      sensor_evidence: null, manual_references: [], maintenance_history: [],
      compatible_parts: [
        { id: 'C1', spare_part_id: 'SP-001', part_number: 'SK-AX55-VTON', part_name: 'Seal kit pompa', verification_status: 'simulated', approved: false, eligible: true, source: 'Demo', reviewed_at: null, reviewed_by: null, review_note: null, spec: {} },
        { id: 'C2', spare_part_id: 'SP-006', part_number: 'FLT-HYD-10M', part_name: 'Filter oli', verification_status: 'unverified', approved: false, eligible: false, source: 'Unverified', reviewed_at: null, reviewed_by: null, review_note: null, spec: {} },
      ],
      stock_availability: { part_id: 'SP-001', part_number: 'SK-AX55-VTON', name: 'Seal kit pompa', location: 'Gudang A-1', physical_stock: 2, reserved_stock: 0, available_stock: 2, min_stock: 1 },
      latest_verification: null, allowed_actions: [],
    });
    vi.spyOn(api, 'inventoryCheck').mockResolvedValue({
      found: true, part_id: 'SP-001', part_number: 'SK-AX55-VTON', name: 'Seal kit pompa', location: 'Gudang A-1',
      physical_stock: 2, reserved_stock: 0, available_stock: 2, required_qty: 1, on_order_qty: 0, sufficient: true,
    });
    vi.spyOn(api, 'verifications').mockResolvedValue([]);
    const reserveSpy = vi.spyOn(api, 'reserveStock').mockResolvedValue({ id: 'RES-0001' });
    vi.spyOn(api, 'purchaseOrders').mockResolvedValue([
      {
        id: 'PO-0001', po_number: 'PO-0001-2026', case_id: null, work_order_id: null, pump_id: 'Pump-03', pump_name: 'HPU',
        component_id: 'Pump-03:valve', verification_id: 'TV-0001', supplier_id: 'SUP-01', supplier_name: 'PT Hidrolik Nusantara (Demo)',
        supplier_city: 'Bekasi', status: 'PENDING_APPROVAL', version: 1, snapshot_hash: 'abc123', currency: 'IDR',
        subtotal_idr: 3450000, shipping_idr: 150000, tax_idr: 0, total_idr: 3600000, estimated_delivery_days: 1,
        offer_source: 'Demo', recommendation_reason: 'Tercepat', is_demo: true, approved_by: null, approved_at: null,
        approved_version: null, dispatched_at: null, dispatch_status: 'not_sent', created_by: 'teknisi',
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(), lines: [], approvals: [], receipts: [],
      },
    ]);
    vi.spyOn(api, 'purchaseOrder').mockResolvedValue({
      id: 'PO-0001', po_number: 'PO-0001-2026', case_id: null, work_order_id: null, pump_id: 'Pump-03', pump_name: 'HPU',
      component_id: 'Pump-03:valve', verification_id: 'TV-0001', supplier_id: 'SUP-01', supplier_name: 'PT Hidrolik Nusantara (Demo)',
      supplier_city: 'Bekasi', status: 'PENDING_APPROVAL', version: 1, snapshot_hash: 'abc123', currency: 'IDR',
      subtotal_idr: 3450000, shipping_idr: 150000, tax_idr: 0, total_idr: 3600000, estimated_delivery_days: 1,
      offer_source: 'Demo', recommendation_reason: 'Tercepat', is_demo: true, approved_by: null, approved_at: null,
      approved_version: null, dispatched_at: null, dispatch_status: 'not_sent', created_by: 'teknisi',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(), lines: [], approvals: [], receipts: [],
      audit_events: [],
    });

    const flash = vi.fn();
    render(
      <QueryClientProvider client={queryClient}>
        <Procurement ov={ov} role="teknisi" initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={flash} />
      </QueryClientProvider>,
    );

    // AC-5: Unverified part option is disabled
    const unverifiedOpt = await screen.findByRole('option', { name: /FLT-HYD-10M/i }) as HTMLOptionElement;
    expect(unverifiedOpt.disabled).toBe(true);

    // AC-6: Stock-sufficient button reserves warehouse stock without PO
    const reserveBtn = await screen.findByRole('button', { name: /Reservasi Stok Gudang \(Tanpa PO\)/i });
    fireEvent.click(reserveBtn);
    await waitFor(() => expect(reserveSpy).toHaveBeenCalledWith({ part_id: 'SP-001', component_id: 'Pump-03:pump', qty: 1 }));

    const compare = vi.spyOn(api, 'compareProcurement').mockRejectedValue(new Error('Comparison fixture stopped'));
    const rate = screen.getByLabelText(/Tarif Downtime/);
    fireEvent.change(rate, { target: { value: '1000000' } });
    expect((rate as HTMLInputElement).value).toBe('1,000,000');
    fireEvent.click(screen.getByRole('button', { name: 'Bandingkan Opsi Supplier Demo' }));
    await waitFor(() => expect(compare).toHaveBeenCalledWith(expect.objectContaining({ downtime_cost_per_hour_idr: 1000000 })));
    // AC-8: Teknisi sees PO but cannot approve it
    const poBtn = await screen.findByRole('button', { name: /PO-0001-2026/i });
    fireEvent.click(poBtn);
    expect(await screen.findByText(/Peran Anda tidak berwenang menyetujui PO/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Setujui PO$/i })).toBeNull();
  });

  it('lets the procurement role dispatch an approved PO', async () => {
    const approvedPo = {
      id: 'PO-0002', po_number: 'PO-0002-2026', case_id: null, work_order_id: null, pump_id: 'Pump-03', pump_name: 'HPU',
      component_id: 'Pump-03:valve', verification_id: 'TV-0001', supplier_id: 'SUP-01', supplier_name: 'PT Hidrolik Nusantara (Demo)',
      supplier_city: 'Bekasi', status: 'APPROVED', version: 1, snapshot_hash: 'abc123', currency: 'IDR',
      subtotal_idr: 3450000, shipping_idr: 150000, tax_idr: 0, total_idr: 3600000, estimated_delivery_days: 1,
      offer_source: 'Demo', recommendation_reason: 'Tercepat', is_demo: true, approved_by: 'supervisor', approved_at: new Date().toISOString(),
      approved_version: 1, dispatched_at: null, dispatch_status: 'not_sent', created_by: 'teknisi',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(), lines: [], approvals: [], receipts: [],
    } as const;
    vi.spyOn(api, 'purchaseOrders').mockResolvedValue([approvedPo] as any);
    vi.spyOn(api, 'purchaseOrder').mockResolvedValue({ ...approvedPo, audit_events: [] } as any);
    const dispatchSpy = vi.spyOn(api, 'dispatchPurchaseOrder').mockResolvedValue({ ...approvedPo, status: 'DISPATCHED' } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <Procurement ov={ov} role="procurement" initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={vi.fn()} />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /PO-0002-2026/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Kirim PO \(Dispatch Demo\)/i }));
    await waitFor(() => expect(dispatchSpy).toHaveBeenCalledWith('PO-0002', 'dispatch:PO-0002:v1'));
  });
});
