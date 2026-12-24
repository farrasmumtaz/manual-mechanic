import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Inventory from '../src/components/Inventory';
import { api } from '../src/api';
import { setLanguage } from '../src/i18n/language';
import { invalidateAfterMutation } from '../src/mutationCache';
import { queryClient } from '../src/queryClient';
import type { WorkOrder } from '../src/types';

const order = (id: string, status: string, over: Partial<WorkOrder> = {}): WorkOrder => ({
  id, pump_id: 'Pump-03', case_id: 'C-1', title: 'Ganti seal', description: '', priority: 'tinggi', status,
  technician: null, scheduled_at: null, part: 'SP-1', created_at: 1, component_id: 'Pump-03:pump', ...over,
});
const request = (id: string, work_order_id: string, status = 'menunggu persetujuan') => ({ id, part_name: 'SP-1', qty: 1, reason: `Dibutuhkan untuk ${work_order_id}`, status, work_order_id });
const row = async (id: string) => within((await screen.findByText(id)).closest('tr')!);

beforeEach(() => {
  vi.spyOn(api, 'inventory').mockResolvedValue([{ part_id: 'SP-1', name: 'Seal', location: 'A', stock: 0, min_stock: 1 }]);
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });

it('opens the purchase form for the machine and part of the request', async () => {
  vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-1', 'WO-1')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-1', 'terjadwal')]);
  const onBuy = vi.fn();
  render(<Inventory role="teknisi" onBuy={onBuy} />);
  const pr = await row('PR-1');
  expect(pr.getByText('Perlu dibelikan')).toBeTruthy();
  expect(pr.queryByText('Menunggu persetujuan')).toBeNull();
  const buy = pr.getByRole('button', { name: 'Buat pembelian untuk PR-1' }) as HTMLButtonElement;
  await waitFor(() => expect(buy.disabled).toBe(false));
  fireEvent.click(buy);
  expect(onBuy).toHaveBeenCalledWith({ pumpId: 'Pump-03', componentId: 'Pump-03:pump', caseId: 'C-1' });
});

it('still leads to the purchase page when the work order is not in the list', async () => {
  vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-2', 'WO-old')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([]);
  const onBuy = vi.fn();
  render(<Inventory role="supervisor" onBuy={onBuy} />);
  const buy = (await row('PR-2')).getByRole('button', { name: 'Buat pembelian untuk PR-2' }) as HTMLButtonElement;
  await waitFor(() => expect(buy.disabled).toBe(false));
  fireEvent.click(buy);
  expect(onBuy).toHaveBeenCalledWith(null);
});

it('does not ask to buy for a work order that is already closed', async () => {
  vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-3', 'WO-3')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-3', 'selesai')]);
  render(<Inventory role="supervisor" onBuy={vi.fn()} />);
  const pr = await row('PR-3');
  await waitFor(() => expect(pr.getByText('Pekerjaan sudah ditutup')).toBeTruthy());
  expect(pr.queryByText('Perlu dibelikan')).toBeNull();
  expect(pr.queryByRole('button')).toBeNull();
});

it('keeps any other status from the server and shows no button to roles that cannot buy', async () => {
  vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-4', 'WO-4', 'selesai'), request('PR-5', 'WO-5')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-4', 'terjadwal'), order('WO-5', 'terjadwal')]);
  render(<Inventory role="teknisi" />);
  expect((await row('PR-4')).getByText('Selesai')).toBeTruthy();
  expect((await row('PR-5')).getByText('Perlu dibelikan')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Buat pembelian/ })).toBeNull();
});

it('stops asking to buy once the server says the purchase exists, in the language of the page', async () => {
  vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-6', 'WO-6', 'pembelian sudah dibuat')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-6', 'terjadwal')]);
  await setLanguage('en');
  try {
    render(<Inventory role="teknisi" onBuy={vi.fn()} />);
    const pr = await row('PR-6');
    expect(pr.getByText('Purchase already created')).toBeTruthy();
    expect(pr.queryByRole('button')).toBeNull();
  } finally { await act(() => setLanguage('id')); }
});

it('asks the server for the request status again right after a purchase is created or cancelled', async () => {
  const purchases = vi.spyOn(api, 'purchases').mockResolvedValue([request('PR-7', 'WO-7')]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([order('WO-7', 'terjadwal')]);
  render(<Inventory role="teknisi" onBuy={vi.fn()} />);
  await row('PR-7');
  purchases.mockResolvedValue([request('PR-7', 'WO-7', 'pembelian sudah dibuat')]);
  act(() => invalidateAfterMutation('/procurement/purchase-orders'));
  expect(await screen.findByText('Pembelian sudah dibuat')).toBeTruthy();
});
