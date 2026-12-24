import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import NotificationBell from '../src/components/NotificationBell';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';

afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });
it('previews the email a demo supervisor would receive and opens its case', async () => {
  vi.spyOn(api, 'notifications').mockResolvedValue([{ id: 1, ts: 1700000000, recipient: 'supervisor', message: 'PERSETUJUAN DIPERLUKAN Pump-03: Katup (98%), risiko tinggi.', status: 'disimulasikan', case_id: 'C-0007' }]);
  const open = vi.fn();
  render(<NotificationBell demo onOpenCase={open} />);
  expect(await screen.findByText('Simulasi, tidak dikirim')).toBeTruthy();
  expect(screen.getByText('Perlu persetujuan Anda')).toBeTruthy();
  expect(screen.getByText('Pump-03: Katup (98%), risiko tinggi.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Buka masalah' }));
  expect(open).toHaveBeenCalledWith('C-0007');
});

it('shows demo notifications without claiming a per-user read state', async () => {
  vi.spyOn(api, 'notifications').mockResolvedValue([{ id: 1, ts: 1700000000, recipient: 'Tim', message: 'Periksa unit', status: 'disimulasikan' }]);
  const mark = vi.spyOn(api, 'readInbox');
  render(<NotificationBell demo onOpenCase={() => {}} />);
  fireEvent.click(screen.getByLabelText('Pemberitahuan, mode demo'));
  expect(await screen.findByText('Periksa unit')).toBeTruthy();
  expect(screen.getByText(/pemberitahuan hanya bisa dilihat/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tandai semua dibaca' })).toBeNull();
  expect(mark).not.toHaveBeenCalled();
});
