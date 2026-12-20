import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import PartApprovalForm from '../src/components/PartApprovalForm';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';
import type { AssetComponentDetail } from '../src/types';

const comp = (extra: object = {}) => ({
  id: 'P-9:valve', name: 'Katup', is_demo: false, identity_status: 'verified', installed_part_number: 'COIL-1',
  compatible_parts: [{ id: 'X', spare_part_id: 'SP-2', part_number: 'COIL-1', part_name: 'Kumparan', verification_status: 'rejected', approved: false, eligible: false, source: 's', reviewed_by: 'a', reviewed_at: null, review_note: 'Tegangan beda' }],
  latest_verification: { status: 'needs_investigation', uncertainty_reason: 'Perlu ganti suku cadang: kumparan, 1 buah.', findings: 'Kumparan hangus' },
  ...extra,
}) as unknown as AssetComponentDetail;
beforeEach(() => { queryClient.clear(); vi.restoreAllMocks(); });

it('shows the technician request and approves a part from stock', async () => {
  vi.spyOn(api, 'inventory').mockResolvedValue([{ part_id: 'SP-2', name: 'Kumparan', stock: 1, location: 'R1', min_stock: 0, part_number: 'COIL-1' }, { part_id: 'SP-9', name: 'Tanpa nomor', stock: 1, location: 'R1', min_stock: 0, part_number: null }]);
  const review = vi.spyOn(api, 'reviewCompatibility').mockResolvedValue({});
  const onSaved = vi.fn().mockResolvedValue(undefined);
  render(<PartApprovalForm component={comp()} onSaved={onSaved} />);
  expect(screen.getByText(/Teknisi melaporkan: Perlu ganti suku cadang: kumparan/)).toBeTruthy();
  expect(screen.getByText('Ditolak')).toBeTruthy();
  expect((await screen.findByRole('option', { name: /Tanpa nomor/ }) as HTMLOptionElement).disabled).toBe(true);
  const approve = screen.getByRole('button', { name: 'Setujui' }) as HTMLButtonElement;
  expect(approve.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Suku cadang dari gudang'), { target: { value: 'SP-2' } });
  fireEvent.change(screen.getByLabelText('Bukti kecocokan'), { target: { value: 'Katalog hal. 12' } });
  fireEvent.change(screen.getByLabelText('Alasan keputusan'), { target: { value: 'Nomor barang sama' } });
  fireEvent.click(approve);
  await screen.findByText(/Teknisi sekarang bisa memilih/);
  expect(review).toHaveBeenCalledWith('P-9:valve', { spare_part_id: 'SP-2', source: 'Katalog hal. 12', decision: 'verified', review_note: 'Nomor barang sama' });
  expect(onSaved).toHaveBeenCalled();
});

it('allows only a rejection until the installed part is checked, and stays read-only on a simulator', async () => {
  vi.spyOn(api, 'inventory').mockResolvedValue([{ part_id: 'SP-2', name: 'Kumparan', stock: 1, location: 'R1', min_stock: 0, part_number: 'COIL-1' }]);
  const review = vi.spyOn(api, 'reviewCompatibility').mockResolvedValue({});
  const { unmount } = render(<PartApprovalForm component={comp({ identity_status: 'pending' })} onSaved={vi.fn().mockResolvedValue(undefined)} />);
  await screen.findByRole('option', { name: /Kumparan/ });
  fireEvent.change(screen.getByLabelText('Suku cadang dari gudang'), { target: { value: 'SP-2' } });
  fireEvent.change(screen.getByLabelText('Bukti kecocokan'), { target: { value: 'Foto label' } });
  fireEvent.change(screen.getByLabelText('Alasan keputusan'), { target: { value: 'Ukuran beda' } });
  expect((screen.getByRole('button', { name: 'Setujui' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Tolak' }));
  await waitFor(() => expect(review).toHaveBeenCalledWith('P-9:valve', expect.objectContaining({ decision: 'rejected' })));
  unmount();
  render(<PartApprovalForm component={comp({ is_demo: true })} onSaved={vi.fn()} />);
  expect(screen.getByText(/Mesin ini simulasi/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Setujui' })).toBeNull();
});
