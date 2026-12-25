import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Dashboard from '../src/components/Dashboard';
import Procurement from '../src/components/Procurement';
import WorkOrders from '../src/components/WorkOrders';
import { queryClient } from '../src/queryClient';
import type { Overview, PumpStatus, WorkOrder } from '../src/types';

const order = (id: string, extra: Partial<WorkOrder> = {}): WorkOrder => ({ id, pump_id: 'Pump-03', case_id: 'C-1', title: `Pekerjaan ${id}`, description: '', priority: 'sedang', status: 'terbuka', technician: null, scheduled_at: null, part: 'SP-001', created_at: 1, ...extra });
const overview = (status: PumpStatus): Overview => ({
  pumps: [{ id: 'Pump-03', name: 'HPU', location: 'Area B', model: 'HPU-55', criticality: 'sedang', status, open_work_orders: 0, open_case: null }],
  auto: false, llm_available: false, llm_model: null, db: 'postgres/prisma', tick_seconds: 3, simulator: false, ml: { ok: true, source: 'uci_real' }, fault_labels: {},
});
beforeEach(() => { queryClient.clear(); vi.spyOn(api, 'inventory').mockResolvedValue([]); });
afterEach(() => { vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); });

describe('Laporan work order', () => {
  const open = async () => {
    vi.spyOn(api, 'workOrdersPage').mockResolvedValue({ items: [order('WO-1'), order('WO-2')], total: 2, page: 1, pageSize: 20, technicians: [], units: ['Pump-03'] });
    const complete = vi.spyOn(api, 'complete').mockResolvedValue({});
    render(<WorkOrders role="supervisor" flash={() => {}} onChanged={() => {}} onOpenCase={() => {}} />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Selesaikan' }, { timeout: 5000 }))[0]);
    return complete;
  };

  it('tidak membawa part, hasil cek, dan verifikasi RAG ke work order lain', async () => {
    const complete = await open();
    fireEvent.change(screen.getByLabelText(/Suku cadang yang dipakai/), { target: { value: 'SP-002' } });
    fireEvent.change(screen.getByLabelText(/Hasil cek setelah perbaikan/), { target: { value: 'Stabil' } });
    fireEvent.click(screen.getByLabelText(/acuan Asisten/));
    fireEvent.click(screen.getAllByRole('button', { name: 'Selesaikan' })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Buang laporan' }));
    fireEvent.change(screen.getByLabelText('Apa penyebabnya?'), { target: { value: 'Seal aus' } });
    fireEvent.change(screen.getByLabelText('Apa yang dilakukan?'), { target: { value: 'Ganti' } });
    expect((screen.getByRole('button', { name: 'Simpan dan tutup' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Ya, sudah dipasang/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan dan tutup' }));
    await waitFor(() => expect(complete).toHaveBeenCalledWith('WO-2', 'Seal aus', 'Ganti', { part_installed: true, part_used: undefined, post_check_result: undefined, verified_for_rag: false }));
  });

  it('menjelaskan akibat pilihan pada stok tanpa memilihkan jawabannya', async () => {
    await open();
    expect(screen.getByText('Stok gudang berkurang.')).toBeTruthy();
    expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });
});

describe('Pengadaan', () => {
  const po = { id: 'PO-1', po_number: 'PO-0001', pump_id: 'Pump-03', component_id: 'Pump-03:pump', supplier_name: 'PT Demo', status: 'APPROVED', version: 1, currency: 'IDR', subtotal_idr: 1, shipping_idr: 1, tax_idr: 0, total_idr: 2, approved_by: 'owner', approved_version: 1, dispatch_status: 'not_sent', created_by: 'teknisi', lines: [], approvals: [], receipts: [], audit_events: [] };
  const show = (role: 'teknisi' | 'procurement', verifications: object[] = [], orderId?: string) => {
    vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-03:pump', name: 'Pompa', status_icon: '●' }] as never);
    vi.spyOn(api, 'componentDetail').mockResolvedValue({ pump_model: 'HPU-55', compatible_parts: [{ id: 'C1', spare_part_id: 'SP-001', part_number: 'SK', part_name: 'Seal', verification_status: 'verified', approved: true, eligible: true }] } as never);
    vi.spyOn(api, 'inventoryCheck').mockResolvedValue({ found: true, part_id: 'SP-001', name: 'Seal', physical_stock: 2, reserved_stock: 0, available_stock: 2, on_order_qty: 0, sufficient: true } as never);
    vi.spyOn(api, 'verifications').mockResolvedValue(verifications as never);
    vi.spyOn(api, 'purchaseOrders').mockResolvedValue([po] as never);
    vi.spyOn(api, 'purchaseOrder').mockResolvedValue(po as never);
    vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-1'), order('WO-2', { status: 'selesai' }), order('WO-3', { pump_id: 'Pump-01' })]);
    vi.spyOn(api, 'compareProcurement').mockResolvedValue({ part_name: 'Seal', part_number: 'SK', catalog_label: 'Demo', recommendation_basis: 'Tercepat', recommended_offer_id: 'O1', assumptions: [], limitations: [], options: [{ offer_id: 'O1', supplier_name: 'PT Demo', supplier_city: 'Bekasi', available_qty: 5, warranty_months: 1, purchase_cost_idr: 1, shipping_cost_idr: 1, lead_time_days: 1, estimated_downtime_loss_idr: null, estimated_total_idr: 2, expired: false, sufficient_qty: true }] } as never);
    render(<QueryClientProvider client={queryClient}><Procurement ov={overview({ state: 'waspada' })} role={role} actor="teknisi-a" onOrder={vi.fn()} onHome={vi.fn()} orderId={orderId} initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={vi.fn()} /></QueryClientProvider>);
  };
  const confirmed = { id: 'TV-1', status: 'confirmed_part', required_qty: 1, confirmed_part_number: 'SK', confirmed_spare_part_id: 'SP-001' };

  it('memblokir draf PO bila verifikasi terbaru membantah yang lama', async () => {
    show('teknisi', [{ id: 'TV-2', status: 'rejected_false_alarm', required_qty: 1 }, confirmed]);
    await screen.findByText(/TV-2/);
    expect(screen.getByRole('button', { name: 'Simpan hasil pemeriksaan' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Pakai stok gudang|Tetap ajukan pembelian|Ajukan pembelian/ })).toBeNull();
    expect(api.compareProcurement).not.toHaveBeenCalled();
  });

  it('mengaitkan reservasi dengan work order aktif pada unit yang sama', async () => {
    const reserve = vi.spyOn(api, 'reserveStock').mockResolvedValue({ id: 'RES-1' });
    show('teknisi', [confirmed]);
    const select = await screen.findByLabelText(/Untuk perintah kerja/) as HTMLSelectElement;
    await waitFor(() => expect([...select.options].map((o) => o.value)).toEqual(['', 'WO-1']));
    fireEvent.change(select, { target: { value: 'WO-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pakai stok gudang' }));
    await waitFor(() => expect(reserve).toHaveBeenCalledWith({ part_id: 'SP-001', component_id: 'Pump-03:pump', qty: 1, work_order_id: 'WO-1' }));
  });

  it.each([['teknisi', false], ['procurement', true]] as const)('peran %s dapat mengubah PO yang sudah disetujui: %s', async (role, allowed) => {
    show(role, [], 'PO-1');
    await screen.findByText('Rincian pesanan');
    expect(!!screen.queryByRole('button', { name: 'Ubah jumlah' })).toBe(allowed);
  });
});

it('menampilkan data kedaluwarsa, bukan sekadar tanpa data', async () => {
  vi.spyOn(api, 'cases').mockResolvedValue([]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([]);
  const ov = overview({ state: 'tidak ada data', stale: true, stale_reason: 'data sensor kedaluwarsa (terakhir 3 hari lalu)' });
  render(<QueryClientProvider client={queryClient}><Dashboard ov={ov} selected={ov.pumps[0].id} onSelect={vi.fn()} onBack={vi.fn()} onOpenCase={vi.fn()} refresh={vi.fn()} flash={vi.fn()} canManage={false} /></QueryClientProvider>);
  expect((await screen.findAllByText('Data kedaluwarsa')).length).toBeGreaterThan(0);
  expect(screen.getByText(/terakhir 3 hari lalu/)).toBeTruthy();
});
