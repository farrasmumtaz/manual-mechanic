import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Membership from '../src/components/Membership';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';
import type { MembershipSummary } from '../src/types';

const open = { workOrdersPerMonth: null, historyDays: null, exploded3d: true, procurement: true };
const off: MembershipSummary = {
  current: null, enforced: false, usage: { machines: 9, workOrdersThisMonth: 4, aiSessions: null },
  plans: [
    { id: 'free', name: 'Free', monthlyIdr: 0, yearlyIdr: null, limits: { ...open, machines: 1, aiSessions: 50, manuals: 5, historyDays: 90 } },
    { id: 'pro', name: 'Pro', monthlyIdr: 3_000_000, yearlyIdr: 30_000_000, limits: { ...open, machines: 6, aiSessions: 200, manuals: 25 } },
    { id: 'enterprise', name: 'Enterprise', monthlyIdr: null, yearlyIdr: null, limits: { ...open, machines: null, aiSessions: null, manuals: null } },
  ],
  proExtraMachine: { monthlyIdr: 350_000, yearlyIdr: 3_500_000, maxMachines: 15 },
};
beforeEach(() => queryClient.clear());
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });

it('does not load the plan for a technician', () => {
  const load = vi.spyOn(api, 'membership');
  render(<Membership role="teknisi" />);
  expect(screen.getByRole('alert').textContent).toContain('owner atau supervisor');
  expect(load).not.toHaveBeenCalled();
});

it('says everything is open when no plan is set, and shows the price list', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  render(<Membership role="owner" />);
  expect(await screen.findByText('Paket belum diatur di server ini. Semua fitur terbuka.')).toBeTruthy();
  const pro = screen.getByRole('heading', { name: 'Pro' }).closest('li')!;
  expect(within(pro).getByText('per bulan').parentElement!.textContent).toContain('3.000.000');
  fireEvent.click(screen.getByRole('button', { name: 'Per tahun' }));
  expect(within(pro).getByText('per tahun').parentElement!.textContent).toContain('30.000.000');
  expect(within(pro).getByText(/Hemat .*6\.000\.000/)).toBeTruthy();
  expect(within(screen.getByRole('heading', { name: 'Enterprise' }).closest('li')!).getByText('Lewat penawaran')).toBeTruthy();
});

it('shows use against the limits, admits AI use is not counted yet and that safety stays open', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue({ ...off, usage: { ...off.usage, machines: 1 }, current: { plan: 'free', phase: 'basic', trialEndsOn: '2026-12-01', limits: { machines: 1, aiSessions: 5, manuals: 1, workOrdersPerMonth: 10, historyDays: 30, exploded3d: false, procurement: false } } });
  render(<Membership role="supervisor" />);
  expect(await screen.findByText('Mode dasar')).toBeTruthy();
  expect(screen.getByText('4 / 10')).toBeTruthy();
  expect(screen.getByText('Belum dihitung, jatah 5 sesi')).toBeTruthy();
  expect(screen.getByText(/Laporan bahaya, persetujuan, dan pekerjaan yang sudah berjalan tetap terbuka/)).toBeTruthy();
});
