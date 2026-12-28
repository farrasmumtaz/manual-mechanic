import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CaseDetail } from '../src/components/Cases';
import InventoryEditor from '../src/components/InventoryEditor';
import OrderDetail from '../src/components/OrderDetail';
import Procurement from '../src/components/Procurement';
import WorkOrders from '../src/components/WorkOrders';
import { setLanguage } from '../src/i18n/language';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';
import { canLeavePage } from '../src/useUnsavedChanges';
import type { Overview, PurchaseOrder } from '../src/types';

const order = {
  id: 'PO-1', po_number: 'PO-1', pump_id: 'Pump-03', status: 'PENDING_APPROVAL', version: 1, created_by: 'farras', approved_by: null, supplier_name: 'PT Uji', supplier_city: 'Bandung',
  subtotal_idr: 100, shipping_idr: 0, tax_idr: 0, total_idr: 100, estimated_delivery_days: 2, is_demo: false, lines: [], receipts: [], approvals: [], audit_events: [],
} as unknown as PurchaseOrder;
afterEach(() => queryClient.clear());

it('guards the page while an approval is being sent, but not while the approved order reloads', async () => {
  let sent = (_: PurchaseOrder) => {};
  vi.spyOn(api, 'purchaseOrder').mockResolvedValueOnce(order).mockReturnValue(new Promise(() => {}));
  vi.spyOn(api, 'approvePurchaseOrder').mockReturnValue(new Promise((resolve) => { sent = resolve as typeof sent; }) as ReturnType<typeof api.approvePurchaseOrder>);
  render(<OrderDetail id="PO-1" role="supervisor" actor="daffa" flash={() => {}} onBack={() => {}} onHome={() => {}} />);
  const approve = await screen.findByRole('button', { name: 'Setujui pembelian' }) as HTMLButtonElement;
  fireEvent.click(approve);
  expect(canLeavePage()).toBe(false);
  await act(async () => sent(order));
  await waitFor(() => expect(api.purchaseOrder).toHaveBeenCalledTimes(2));
  expect(approve.disabled).toBe(true);
  expect(canLeavePage()).toBe(true);
});

it('guards the page while a check result is being saved, but not while the saved result reloads', async () => {
  let saved = (_: unknown) => {};
  const part = { id: 'C1', spare_part_id: 'SP-1', part_number: 'SK-1', part_name: 'Seal kit', eligible: true };
  vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-03:pump', pump_id: 'Pump-03', name: 'Pompa' }] as never);
  vi.spyOn(api, 'componentDetail').mockResolvedValue({ id: 'Pump-03:pump', name: 'Pompa', compatible_parts: [part], manual_references: [], maintenance_history: [] } as never);
  vi.spyOn(api, 'inventoryCheck').mockResolvedValue({ found: true, available_stock: 2, sufficient: true } as never);
  vi.spyOn(api, 'workOrders').mockResolvedValue([]);
  const checks = vi.spyOn(api, 'verifications').mockResolvedValueOnce([]).mockReturnValue(new Promise(() => {}));
  vi.spyOn(api, 'createVerification').mockReturnValue(new Promise((resolve) => { saved = resolve; }) as never);
  const ov = { pumps: [{ id: 'Pump-03', name: 'HPU', status: { state: 'waspada', label: 'pump' } }] } as unknown as Overview;
  render(<Procurement ov={ov} role="teknisi" actor="farras" onOrder={() => {}} onHome={() => {}} initialPumpId="Pump-03" initialComponentId="Pump-03:pump" flash={() => {}} />);
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Seal aus' } });
  fireEvent.click(screen.getByRole('button', { name: 'Simpan dan cek stok' }));
  expect(canLeavePage()).toBe(false);
  await act(async () => saved({}));
  await waitFor(() => expect(checks).toHaveBeenCalledTimes(2));
  expect(canLeavePage()).toBe(true);
});

it('guards the page while a case decision is being sent, but not while the decided case reloads', async () => {
  let sent = (_: unknown) => {};
  const pending = { id: 'C-1', pump_id: 'Pump-03', status: 'menunggu_persetujuan', fault: 'valve', confidence: 0.9, risk: 'tinggi', summary: '', created_at: 1, mode: 'policy', plan: { fault: 'valve', confidence: 0.9, risk: 'tinggi' }, probs: {}, trace: [] };
  const loads = vi.spyOn(api, 'getCase').mockResolvedValueOnce(pending as never).mockReturnValue(new Promise(() => {}));
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: { title: 'Periksa katup', skill: 'mekanik', senior: false } } as never);
  vi.spyOn(api, 'technicians').mockResolvedValue([]);
  vi.spyOn(api, 'approve').mockReturnValue(new Promise((resolve) => { sent = resolve; }) as never);
  render(<CaseDetail id="C-1" role="supervisor" labels={{}} flash={() => {}} onChanged={() => {}} />);
  const assign = await screen.findByRole('button', { name: 'Tugaskan teknisi' }) as HTMLButtonElement;
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(assign.disabled).toBe(false));
  fireEvent.click(assign);
  expect(canLeavePage()).toBe(false);
  await act(async () => sent({ ...pending, status: 'disetujui_dijalankan' }));
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(canLeavePage()).toBe(true);
});

it('keeps guarding the page until the chosen technician is stored too', async () => {
  const pending = { id: 'C-1', pump_id: 'Pump-03', status: 'menunggu_persetujuan', fault: 'valve', confidence: 0.9, risk: 'tinggi', summary: '', created_at: 1, mode: 'policy', plan: { fault: 'valve', confidence: 0.9, risk: 'tinggi' }, probs: {}, trace: [] };
  vi.spyOn(api, 'getCase').mockResolvedValue(pending as never);
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [{ id: 'WO-1', case_id: 'C-1', title: 'Periksa katup', technician_id: 'T1', technician: 'Andi' }], recent_closed: [], preview: { title: 'Periksa katup', skill: 'mekanik', senior: false } } as never);
  vi.spyOn(api, 'technicians').mockResolvedValue([{ id: 'T2', name: 'Budi', skill: 'mekanik', level: 'senior', available: true }] as never);
  vi.spyOn(api, 'approve').mockResolvedValue({ ...pending, status: 'disetujui_dijalankan' } as never);
  const assignment = vi.spyOn(api, 'assignTechnician').mockReturnValue(new Promise(() => {}));
  render(<CaseDetail id="C-1" role="supervisor" labels={{}} flash={() => {}} onChanged={() => {}} />);
  fireEvent.click(await screen.findByRole('radio', { name: /Budi/ }));
  const assign = screen.getByRole('button', { name: 'Tugaskan Budi' }) as HTMLButtonElement;
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(assign.disabled).toBe(false));
  fireEvent.click(assign);
  await waitFor(() => expect(assignment).toHaveBeenCalled());
  expect(canLeavePage()).toBe(false);
});

it('guards the page while a work report is being sent, but not while the list reloads', async () => {
  let sent = (_: unknown) => {};
  const work = { id: 'WO-1', pump_id: 'Pump-01', case_id: 'C-1', title: 'Periksa seal', description: '', priority: 'sedang', status: 'terbuka', technician: null, scheduled_at: null, part: '', created_at: 1 };
  const loads = vi.spyOn(api, 'workOrdersPage').mockResolvedValueOnce({ items: [work], total: 1, page: 1, pageSize: 20, technicians: [], units: ['Pump-01'] } as never).mockReturnValue(new Promise(() => {}));
  vi.spyOn(api, 'complete').mockReturnValue(new Promise((resolve) => { sent = resolve; }) as never);
  render(<WorkOrders flash={() => {}} onChanged={() => {}} onOpenCase={() => {}} />);
  fireEvent.click(await screen.findByText('Selesaikan'));
  fireEvent.change(screen.getByLabelText('Apa penyebabnya?'), { target: { value: 'Seal aus' } });
  fireEvent.change(screen.getByLabelText('Apa yang dilakukan?'), { target: { value: 'Ganti seal' } });
  fireEvent.submit(screen.getByLabelText('Apa penyebabnya?').closest('form')!);
  await waitFor(() => expect(api.complete).toHaveBeenCalled());
  expect(canLeavePage()).toBe(false);
  await act(async () => sent({}));
  await waitFor(() => expect(loads).toHaveBeenCalledTimes(2));
  expect(canLeavePage()).toBe(true);
});

it('guards the page while a stock change is being sent, but not while the stock reloads', async () => {
  let sent = (_: unknown) => {};
  vi.spyOn(api, 'stockMovements').mockResolvedValue([]);
  vi.spyOn(api, 'adjustStock').mockReturnValue(new Promise((resolve) => { sent = resolve; }) as never);
  const refresh = vi.fn(() => new Promise<void>(() => {}));
  render(<InventoryEditor parts={[{ part_id: 'A', name: 'A', stock: 5, min_stock: 1, location: 'Test' }]} refresh={refresh} />);
  fireEvent.click(screen.getByText('Ubah stok dan daftar barang'));
  fireEvent.change(screen.getByLabelText('Suku cadang'), { target: { value: 'A' } });
  fireEvent.change(screen.getByLabelText('Alasan perubahan'), { target: { value: 'Stok masuk baru' } });
  fireEvent.submit(screen.getByLabelText('Alasan perubahan').closest('form')!);
  await waitFor(() => expect(api.adjustStock).toHaveBeenCalled());
  expect(canLeavePage()).toBe(false);
  await act(async () => sent({}));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(canLeavePage()).toBe(true);
});

it('shows the part of an order in the chosen language, next to its number', async () => {
  await act(() => setLanguage('en'));
  try {
    vi.spyOn(api, 'purchaseOrder').mockResolvedValue({ ...order, lines: [{ id: 'L1', part_name: 'Kumparan katup proporsional', part_number: 'COIL-PR24-55', qty: 1 }] } as unknown as PurchaseOrder);
    render(<OrderDetail id="PO-1" role="teknisi" actor="daffa" flash={() => {}} onBack={() => {}} onHome={() => {}} />);
    await waitFor(() => expect(screen.getByText('Item', { selector: 'dt' }).nextElementSibling?.textContent).toBe('Proportional valve coil (COIL-PR24-55)'));
  } finally { await act(() => setLanguage('id')); }
});
