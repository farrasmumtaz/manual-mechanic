import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    'Nama bagian': 'Pompa pendingin', 'Kode posisi': 'cooling-1', Jenis: 'pump', Peran: 'cooling_pump',
    'Jenis bukti': 'public_product', Dokumen: 'Catatan produk', Revisi: 'A',
    'Alamat web (URL)': 'https://example.com/manual', 'Halaman atau bagian': '2', 'Catatan peninjauan': 'Konteks publik',
  })) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Simpan data' }));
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
    vi.spyOn(api, 'workOrders').mockResolvedValue([]);
    const verify = vi.spyOn(api, 'createVerification').mockImplementation(async () => { vi.mocked(api.verifications).mockResolvedValue([{ id: 'TV-1', status: 'confirmed_part', confirmed_spare_part_id: 'SP-001', required_qty: 1 }] as never); return {} as never; });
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
        <Procurement ov={ov} role="teknisi" actor="teknisi-a" onOrder={vi.fn()} onHome={vi.fn()} initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={flash} />
      </QueryClientProvider>,
    );

    // The answer is never pre-selected: nothing can be saved until the technician picks one
    const save = await screen.findByRole('button', { name: 'Simpan hasil pemeriksaan' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));

    // AC-5: Unverified part option is disabled
    const unverifiedOpt = await screen.findByRole('option', { name: /FLT-HYD-10M/i }) as HTMLOptionElement;
    expect(unverifiedOpt.disabled).toBe(true);

    // AC-6: checking the machine comes first, then warehouse stock can be used without buying
    fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Seal aus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan dan cek stok' }));
    const reserveBtn = await screen.findByRole('button', { name: 'Pakai stok gudang' });
    expect(verify).toHaveBeenCalledWith(expect.objectContaining({ status: 'confirmed_part', confirmed_spare_part_id: 'SP-001', required_qty: 1 }));
    const compare = vi.spyOn(api, 'compareProcurement').mockRejectedValue(new Error('Comparison fixture stopped'));
    fireEvent.click(screen.getByRole('button', { name: 'Tetap ajukan pembelian' }));
    const rate = await screen.findByLabelText(/Kerugian per jam/);
    fireEvent.change(rate, { target: { value: '1000000' } });
    expect((rate as HTMLInputElement).value).toBe('1,000,000');
    fireEvent.click(screen.getByRole('button', { name: 'Hitung ulang' }));
    await waitFor(() => expect(compare).toHaveBeenCalledWith(expect.objectContaining({ downtime_cost_per_hour_idr: 1000000 })));
    expect(reserveBtn.isConnected).toBe(false);
    cleanup(); queryClient.clear();

    render(<Procurement ov={ov} role="teknisi" actor="teknisi-a" onOrder={vi.fn()} onHome={vi.fn()} initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={flash} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pakai stok gudang' }));
    await waitFor(() => expect(reserveSpy).toHaveBeenCalledWith({ part_id: 'SP-001', component_id: 'Pump-03:pump', qty: 1 }));
    expect(await screen.findByText('Barang sudah disisihkan')).toBeTruthy();
    cleanup();

    // AC-8: Teknisi sees the order but cannot approve it
    render(<Procurement ov={ov} role="teknisi" actor="teknisi-a" onOrder={vi.fn()} onHome={vi.fn()} orderId="PO-0001" flash={flash} />);
    expect(await screen.findByText(/Peran Anda tidak bisa menyetujui pembelian/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Setujui pembelian' })).toBeNull();
    cleanup();

    // A supervisor cannot approve their own request
    render(<Procurement ov={ov} role="supervisor" actor="teknisi" onOrder={vi.fn()} onHome={vi.fn()} orderId="PO-0001" flash={flash} />);
    expect(((await screen.findByRole('button', { name: 'Setujui pembelian' })) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/harus disetujui orang lain/)).toBeTruthy();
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
        <Procurement ov={ov} role="procurement" actor="teknisi-a" onOrder={vi.fn()} onHome={vi.fn()} orderId="PO-0002" flash={vi.fn()} />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Kirim pesanan ke supplier' }));
    await waitFor(() => expect(dispatchSpy).toHaveBeenCalledWith('PO-0002', 'dispatch:PO-0002:v1'));
  });
});
