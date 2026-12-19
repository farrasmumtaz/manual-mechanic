import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import TechnicianTasks from '../src/components/TechnicianTasks';
import { useTasks } from '../src/tasks';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';
import type { AssetComponentDetail, AssetComponentSummary, WorkOrder } from '../src/types';

const base: WorkOrder = { id: 'WO-7', pump_id: 'Pump-04', case_id: 'C-7', title: 'Pekerjaan perawatan', description: '', priority: 'sedang', status: 'terjadwal', technician: 'Adi', scheduled_at: null, part: '', created_at: 1, can_complete: true };
const detail = (eligible: boolean) => ({ id: 'Pump-04:valve', compatible_parts: [{ id: 'X', spare_part_id: 'SP-002', part_number: 'COIL', part_name: 'Kumparan katup', verification_status: 'pending', approved: false, eligible, source: 's', reviewed_by: null, reviewed_at: null, review_note: null }] }) as unknown as AssetComponentDetail;
const setup = (order: WorkOrder, caseComponent: string | null = null) => {
  vi.spyOn(api, 'workOrdersPage').mockResolvedValue({ items: [order], total: 1, page: 1, pageSize: 20, units: [], technicians: [] });
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 5 });
  vi.spyOn(api, 'purchaseOrders').mockResolvedValue([]);
  vi.spyOn(api, 'inventory').mockResolvedValue([]);
  vi.spyOn(api, 'verifications').mockResolvedValue([]);
  vi.spyOn(api, 'getCase').mockResolvedValue({ id: 'C-7', component_id: caseComponent } as never);
  localStorage.setItem(`mm_steps:${order.id}`, '99');
  const Tech = () => <TechnicianTasks name="Adi" tasks={useTasks('teknisi', false, 'adi')} workId={order.id} onWork={vi.fn()} onOpen={vi.fn()} onAsk={vi.fn()} onChanged={vi.fn()} />;
  render(<Tech />);
};
const send = () => screen.getByRole('button', { name: 'Kirim laporan' }) as HTMLButtonElement;
beforeEach(() => { queryClient.clear(); vi.restoreAllMocks(); localStorage.clear(); });

it('lets the technician pick the machine part and report a part nobody approved yet', async () => {
  setup(base);
  vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-04:valve', name: 'Katup Proporsional 4/3' }] as AssetComponentSummary[]);
  vi.spyOn(api, 'componentDetail').mockResolvedValue(detail(false));
  const created = vi.spyOn(api, 'createVerification').mockResolvedValue({} as never);
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  await screen.findByRole('option', { name: 'Katup Proporsional 4/3' });
  expect(screen.getByText('Pilih dulu bagian mesin yang rusak.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Bagian mesin yang rusak'), { target: { value: 'Pump-04:valve' } });
  await screen.findByText(/Anda tetap bisa mengirim laporan/);
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Kumparan hangus' } });
  expect(send().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Suku cadang yang dibutuhkan'), { target: { value: 'Kumparan katup 24V' } });
  expect(send().disabled).toBe(false);
  fireEvent.click(send());
  await screen.findByText('Laporan terkirim');
  expect(created).toHaveBeenCalledWith(expect.objectContaining({ component_id: 'Pump-04:valve', status: 'needs_investigation', findings: 'Kumparan hangus', uncertainty_reason: expect.stringContaining('Kumparan katup 24V, 1 buah') }));
});

it('still sends an approved part as a confirmed need', async () => {
  setup({ ...base, component_id: 'Pump-04:valve' });
  vi.spyOn(api, 'componentDetail').mockResolvedValue(detail(true));
  const created = vi.spyOn(api, 'createVerification').mockResolvedValue({} as never);
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  await screen.findByLabelText('Suku cadang yang dibutuhkan');
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Kumparan hangus' } });
  fireEvent.click(send());
  await waitFor(() => expect(created).toHaveBeenCalledWith(expect.objectContaining({ status: 'confirmed_part', confirmed_spare_part_id: 'SP-002' })));
});

it('reports on the machine part the case already names instead of asking for one', async () => {
  setup(base, 'Pump-04:cooler');
  vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-04:valve', name: 'Katup Proporsional 4/3' }, { id: 'Pump-04:cooler', name: 'Pendingin Oli Hidrolik' }] as AssetComponentSummary[]);
  vi.spyOn(api, 'componentDetail').mockResolvedValue(detail(false));
  const created = vi.spyOn(api, 'createVerification').mockResolvedValue({} as never);
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  expect((await screen.findByText('Pendingin Oli Hidrolik')).closest('[role=status]')?.textContent).toContain('tercatat di kasus');
  expect(screen.queryByLabelText('Bagian mesin yang rusak')).toBeNull();
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Pendingin bocor' } });
  fireEvent.change(await screen.findByLabelText('Suku cadang yang dibutuhkan'), { target: { value: 'Elemen pendingin' } });
  fireEvent.click(send());
  await screen.findByText('Laporan terkirim');
  expect(created).toHaveBeenCalledWith(expect.objectContaining({ component_id: 'Pump-04:cooler' }));
});
it('explains a part mismatch in plain words', async () => {
  setup(base);
  vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-04:valve', name: 'Katup Proporsional 4/3' }] as AssetComponentSummary[]);
  vi.spyOn(api, 'componentDetail').mockResolvedValue(detail(false));
  vi.spyOn(api, 'createVerification').mockRejectedValue(new Error('Kasus merujuk ke instance komponen lain.'));
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  await screen.findByRole('option', { name: 'Katup Proporsional 4/3' });
  fireEvent.change(screen.getByLabelText('Bagian mesin yang rusak'), { target: { value: 'Pump-04:valve' } });
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Kumparan hangus' } });
  fireEvent.change(await screen.findByLabelText('Suku cadang yang dibutuhkan'), { target: { value: 'Kumparan katup' } });
  fireEvent.click(send());
  expect((await screen.findByRole('alert')).textContent).toContain('tercatat untuk bagian mesin yang lain');
});
