import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import OrderDetail from '../src/components/OrderDetail';
import Procurement from '../src/components/Procurement';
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
