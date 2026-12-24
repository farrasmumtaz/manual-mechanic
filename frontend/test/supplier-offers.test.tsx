import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Procurement from '../src/components/Procurement';
import { queryClient } from '../src/queryClient';
import type { UiRole } from '../src/tasks';

const saved = {
  id: 'OFF-1', supplier_name: 'PT Maju Jaya', supplier_city: 'Bekasi', supplier_contact: '-', spare_part_id: 'SP-2', part_name: 'Kumparan', part_number: 'COIL-1',
  unit_price_idr: 1500000, shipping_cost_idr: 50000, tax_rate_bps: 1100, available_qty: 4, lead_time_days: 3, warranty_months: null, source: 'Surat 014', valid_until: '2099-01-01T16:59:59.000Z', expired: false,
};
const show = (role: UiRole, actor: string) => render(<Procurement ov={null} role={role} actor={actor} onOrder={vi.fn()} onHome={vi.fn()} flash={vi.fn()} />);
const openForm = () => { const box = screen.getByText('Penawaran supplier asli').closest('details')!; box.open = true; fireEvent(box, new Event('toggle')); };

beforeEach(() => {
  queryClient.clear(); vi.restoreAllMocks();
  vi.spyOn(api, 'purchaseOrders').mockResolvedValue([]);
  vi.spyOn(api, 'inventory').mockResolvedValue([{ part_id: 'SP-2', name: 'Kumparan', stock: 1, location: 'R1', min_stock: 0, part_number: 'COIL-1' }]);
});

it('records an offer with whole rupiah and the tax in basis points', async () => {
  vi.spyOn(api, 'supplierOffers').mockResolvedValue([]);
  const create = vi.spyOn(api, 'createSupplierOffer').mockResolvedValue({ id: 'OFF-1' });
  show('supervisor', 'budi');
  openForm();
  fireEvent.change(await screen.findByLabelText('Suku cadang'), { target: { value: 'SP-2' } });
  for (const [label, value] of Object.entries({
    'Nama supplier': ' PT Maju Jaya ', 'Kota supplier': 'Bekasi', 'Nomor atau asal penawaran': 'Surat 014', 'Harga per barang (rupiah)': '1,500,000', 'Ongkos kirim (rupiah)': '50,000',
    'Pajak (%)': '11', 'Jumlah yang tersedia': '4', 'Lama pengiriman (hari)': '3', 'Berlaku sampai tanggal': '2099-01-01',
  })) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Simpan penawaran' }));
  await screen.findByText('Penawaran tersimpan.');
  expect(create).toHaveBeenCalledWith({
    spare_part_id: 'SP-2', supplier_name: 'PT Maju Jaya', supplier_city: 'Bekasi', supplier_contact: undefined, source: 'Surat 014', unit_price_idr: 1500000,
    shipping_cost_idr: 50000, tax_rate_bps: 1100, available_qty: 4, lead_time_days: 3, warranty_months: undefined, valid_until: '2099-01-01',
  });
  expect((screen.getByLabelText('Nama supplier') as HTMLInputElement).value).toBe('');
});

it('withdraws an offer only after a confirmation', async () => {
  vi.spyOn(api, 'supplierOffers').mockResolvedValue([saved]);
  const withdraw = vi.spyOn(api, 'withdrawSupplierOffer').mockResolvedValue({ id: 'OFF-1' });
  show('procurement', 'local-procurement');
  openForm();
  fireEvent.click(await screen.findByRole('button', { name: 'Tarik penawaran PT Maju Jaya' }));
  expect(withdraw).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Tarik penawaran' }));
  await waitFor(() => expect(withdraw).toHaveBeenCalledWith('OFF-1'));
});

it.each([['teknisi', 'andi'], ['supervisor', 'demo:1:supervisor']] as const)('is hidden for %s %s', async (role, actor) => {
  const load = vi.spyOn(api, 'supplierOffers');
  show(role, actor);
  await screen.findByText('Belum ada pembelian.');
  expect(screen.queryByText('Penawaran supplier asli')).toBeNull();
  expect(load).not.toHaveBeenCalled();
});
