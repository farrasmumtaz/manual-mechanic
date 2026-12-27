import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Membership from '../src/components/Membership';
import { api } from '../src/api';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import { quoteEmail, SALES_EMAIL } from '../src/quoteEmail';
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
  render(<Membership role="teknisi" planId={null} onPlan={() => {}} />);
  expect(screen.getByRole('alert').textContent).toContain('owner atau supervisor');
  expect(load).not.toHaveBeenCalled();
});

it('says everything is open when no plan is set, and shows the price list', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  render(<Membership role="owner" planId={null} onPlan={() => {}} />);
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
  render(<Membership role="supervisor" planId={null} onPlan={() => {}} />);
  expect(await screen.findByText('Mode dasar')).toBeTruthy();
  expect(screen.getByText('4 / 10')).toBeTruthy();
  expect(screen.getByText('Belum dihitung, jatah 5 sesi')).toBeTruthy();
  expect(screen.getByText(/Laporan bahaya, persetujuan, dan pekerjaan yang sudah berjalan tetap terbuka/)).toBeTruthy();
});

it('sells only the paid plans, and the plan in use has no button', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue({ ...off, current: { plan: 'pro', phase: 'paid', trialEndsOn: null, limits: off.plans[1].limits } });
  render(<Membership role="owner" planId={null} onPlan={() => {}} />);
  const enterprise = (await screen.findByRole('heading', { name: 'Enterprise' })).closest('li')!;
  expect(screen.queryByRole('heading', { name: 'Free' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Langganan Pro' })).toBeNull();
  expect(within(enterprise).getByRole('link', { name: 'Minta penawaran' }).getAttribute('href')).toBe(quoteEmail('Enterprise'));
  expect(SALES_EMAIL).toMatch(/^\S+@\S+\.\S+$/);
});

it('writes the quote email as a form to fill in', () => {
  const link = new URL(quoteEmail('Enterprise'));
  expect(link.pathname).toBe(SALES_EMAIL);
  expect(link.searchParams.get('subject')).toBe('Subscription Enterprise');
  const lines = link.searchParams.get('body')!.split('\r\n');
  expect(lines).toEqual(expect.arrayContaining(['Kami ingin meminta penawaran paket Enterprise.', 'PERUSAHAAN', 'Nama perusahaan: ', 'Nomor WhatsApp: ', 'Jumlah mesin: ']));
});

it.each(['id', 'en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const)('keeps the quote email in %s short enough for Outlook', async (code) => {
  await setLanguage(code);
  try {
    const link = quoteEmail('Enterprise');
    expect(link.length).toBeLessThan(2000);
    if (code !== 'id') expect(decodeURIComponent(link)).not.toMatch(/Kami ingin|Nama perusahaan|Kebutuhan|Rencana/i);
  } finally { await setLanguage('id'); }
});

it('opens the form for Pro from its card', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  const onPlan = vi.fn();
  render(<Membership role="owner" planId={null} onPlan={onPlan} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Langganan Pro' }));
  expect(onPlan).toHaveBeenCalledWith('pro');
});

it.each(['free', 'enterprise'])('shows the plan list for the address of %s, which has no order form', async (planId) => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  render(<Membership role="owner" planId={planId} onPlan={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'Pilihan paket' })).toBeTruthy();
});

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const valid = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).validity.valid;

it('adds the extra machines to the Pro price, per month and per year', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  render(<Membership role="owner" planId="pro" onPlan={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'Langganan Pro' })).toBeTruthy();
  // 9 machines in use: 3 more than the plan holds.
  expect(screen.getByText('Total per bulan').nextElementSibling!.textContent).toContain('4.050.000');
  type('Jumlah mesin', '6');
  expect(screen.getByText('Total per bulan').nextElementSibling!.textContent).toContain('3.000.000');
  fireEvent.click(screen.getByRole('button', { name: 'Per tahun' }));
  expect(screen.getByText('Total per tahun').nextElementSibling!.textContent).toContain('30.000.000');
});

it('checks the card, then sends and keeps nothing because payment is not active', async () => {
  vi.spyOn(api, 'membership').mockResolvedValue(off);
  const send = vi.spyOn(globalThis, 'fetch');
  render(<Membership role="owner" planId="pro" onPlan={() => {}} />);
  await screen.findByRole('heading', { name: 'Langganan Pro' });
  for (const [label, value] of [['Nama perusahaan', 'PT Contoh'], ['Email tagihan', 'a@contoh.id'], ['Alamat', 'Jl. Contoh 1'], ['Kota', 'Bandung'], ['Provinsi', 'Jawa Barat'], ['Kode pos', '40111'], ['Nama di kartu', 'CONTOH']]) type(label, value);
  type('Nomor kartu', '4242424242424241');
  type('Berlaku sampai', '0120');
  type('CVV', '12');
  expect([valid('Nomor kartu'), valid('Berlaku sampai'), valid('CVV')]).toEqual([false, false, false]);
  fireEvent.click(screen.getByRole('button', { name: 'Bayar' }));
  expect(screen.queryByRole('status')).toBeNull();
  type('Nomor kartu', '4242424242424242');
  type('Berlaku sampai', '1299');
  type('CVV', '123');
  expect((screen.getByLabelText('Nomor kartu') as HTMLInputElement).value).toBe('4242 4242 4242 4242');
  expect((screen.getByLabelText('Berlaku sampai') as HTMLInputElement).value).toBe('12/99');
  fireEvent.click(screen.getByRole('button', { name: 'Bayar' }));
  expect((await screen.findByRole('status')).textContent).toContain('tidak ditagih');
  expect(['Nomor kartu', 'Berlaku sampai', 'CVV'].map((label) => (screen.getByLabelText(label) as HTMLInputElement).value)).toEqual(['', '', '']);
  expect(send).not.toHaveBeenCalled();
});
