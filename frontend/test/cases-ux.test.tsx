import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Cases from '../src/components/Cases';
import { queryClient } from '../src/queryClient';
import type { Case } from '../src/types';

const testCase: Case = {
  id: 'C-001', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.9,
  risk: 'tinggi', summary: 'Perlu persetujuan', created_at: 1700000000, mode: 'policy',
  plan: { fault: 'pump', confidence: 0.9, risk: 'tinggi', citation: 'Manual 1.1' }, probs: { pump: 0.51, valve: 0.43 },
  trace: [{ n: 1, kind: 'reasoning', title: 'Perbandingan dengan kondisi sehat', detail: 'tekanan -20%', tool: null, ts: 1700000000 }],
};

beforeEach(() => {
  queryClient.clear();
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [testCase], total: 1, page: 1, pageSize: 20 });
  vi.spyOn(api, 'getCase').mockResolvedValue(testCase);
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [{ id: 'C-000', status: 'dieskalasi', fault: 'pump', created_at: 1700000000 }], orders: [], recent_closed: [{ id: 'WO-000', pump_id: 'Pump-01', case_id: 'C-000', title: 'Perbaikan pompa', description: '', priority: 'tinggi', status: 'selesai', technician: 'Teknisi', scheduled_at: null, part: '', created_at: 1700000000 }], preview: { title: 'Kebocoran internal pompa pada Pump-01', priority: 'tinggi', part: 'Seal kit pompa hidrolik', stock: 0, inventory_found: true, skill: 'mekanik', senior: true, existing_order: null } });
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); });

it('renders case summaries as safe formatted text', async () => {
  vi.mocked(api.getCase).mockResolvedValue({ ...testCase, status: 'selesai_llm', summary: '**Panduan umum**\n\n- Periksa bukti\n- Minta persetujuan\n\n<script>alert(1)</script>' });
  const { container } = render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect((await screen.findByText('Panduan umum')).tagName).toBe('STRONG');
  expect(screen.getByText('Periksa bukti').tagName).toBe('LI');
  expect(container.querySelector('script')).toBeNull();
});

it('offers a way back to the list and explains when the pending case was created', async () => {
  const onClear = vi.fn();
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={onClear} onChanged={vi.fn()} />);
  expect(await screen.findByText(/^Ditemukan/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '← Semua masalah' }));
  expect(onClear).toHaveBeenCalledOnce();
  expect(api.getCase).toHaveBeenCalledWith('C-001', expect.any(AbortSignal));
});

it('does not claim a technician was scheduled when approved actions fail', async () => {
  const flash = vi.fn();
  vi.spyOn(api, 'approve').mockResolvedValue({ ...testCase, status: 'gagal', summary: 'Persetujuan diberikan tetapi tindakan gagal dijalankan.' });
  render(<Cases role="supervisor" labels={{}} flash={flash} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const review = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(review.hasAttribute('disabled')).toBe(false));
  expect(screen.getAllByText(/tekanan -20%/)[0]).toBeTruthy();
  expect(screen.getByText(/Seal kit pompa hidrolik \(stok 0\)/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'C-000' })).toBeTruthy();
  fireEvent.click(screen.getByText('Pekerjaan yang sudah ditutup (1)'));
  expect(screen.getByText('WO-000')).toBeTruthy();
  fireEvent.click(review);
  expect((await screen.findByRole('alert')).textContent).toContain('Persetujuan diberikan tetapi tindakan gagal dijalankan.');
  expect(flash).not.toHaveBeenCalled();
});

it('requires a reason before rejecting a high-risk recommendation', async () => {
  const reject = vi.spyOn(api, 'reject').mockResolvedValue({ ...testCase, status: 'ditolak' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Saya rasa bukan ini masalahnya' }));
  const confirm = screen.getByRole('button', { name: 'Tolak dugaan ini' });
  expect(confirm.hasAttribute('disabled')).toBe(true);
  fireEvent.change(screen.getByLabelText('Alasan Anda (wajib)'), { target: { value: 'Perlu inspeksi lapangan' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(reject).toHaveBeenCalledWith('C-001', 'Perlu inspeksi lapangan'));
});

it('does not allow review of an approval when the action preview cannot be loaded', async () => {
  vi.mocked(api.caseContext).mockRejectedValue(new Error('offline'));
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect(await screen.findByText(/Rencana tidak dapat dimuat/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Tugaskan teknisi' }).hasAttribute('disabled')).toBe(true);
});

it('keeps a failed approval visible inside the confirmation', async () => {
  vi.spyOn(api, 'approve').mockRejectedValue(new Error('Koneksi terputus'));
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const review = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(review.hasAttribute('disabled')).toBe(false));
  fireEvent.click(review);
  expect((await screen.findByRole('alert')).textContent).toContain('Koneksi terputus');
});

it('explains incomplete approval cases without exposing approval controls', async () => {
  vi.mocked(api.getCase).mockResolvedValue({ ...testCase, plan: undefined, trace: [], summary: 'Rencana kasus tidak lengkap' });
  const reject = vi.spyOn(api, 'reject').mockResolvedValue({ ...testCase, status: 'ditolak' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect(await screen.findByText('Rencana belum tersedia')).toBeTruthy();
  expect(screen.getByText('Rencana kasus tidak lengkap')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tugaskan teknisi' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tolak' }));
  expect(screen.getByRole('button', { name: 'Tolak dugaan ini' }).hasAttribute('disabled')).toBe(true);
  fireEvent.change(screen.getByLabelText('Alasan Anda (wajib)'), { target: { value: 'Rencana tidak lengkap' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tolak dugaan ini' }));
  await waitFor(() => expect(reject).toHaveBeenCalledWith('C-001', 'Rencana tidak lengkap'));
});

it('routes legacy procurement demo cases to verification instead of maintenance approval', async () => {
  vi.mocked(api.getCase).mockResolvedValue({ ...testCase, mode: 'demo_sandbox', plan: undefined, trace: [], summary: 'Demo pengadaan' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect((await screen.findByRole('link', { name: 'Buka Beli suku cadang' })).getAttribute('href')).toBe('/procurement');
  expect(screen.getByText('Demo pengadaan')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tugaskan teknisi' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Saya rasa bukan ini masalahnya' })).toBeNull();
});
it('does not offer a technician without an account, because the server would refuse them', async () => {
  const person = (id: string, name: string, user: object | null) => ({ id, name, skill: 'mekanik', level: 'senior', available: true, contact: '', user });
  vi.spyOn(api, 'team').mockResolvedValue({ technicians: [person('T-1', 'Adi', { active: true }), person('T-2', 'Budi', null)], accounts: [], supervisors: [] } as never);
  render(<Cases authenticated role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect((await screen.findByRole('radio', { name: /Budi.*belum punya akun/, hidden: true }) as HTMLInputElement).disabled).toBe(true);
});

it('does not ask for an answer when the case holds no question', async () => {
  vi.mocked(api.getCase).mockResolvedValue({ ...testCase, status: 'menunggu_klarifikasi', plan: null, question: null });
  vi.mocked(api.caseContext).mockResolvedValue({
    related: [], orders: [], recent_closed: [],
    next_action: { code: 'PROVIDE_CLARIFICATION', label: 'Berikan klarifikasi pengamatan lapangan', actor_role: 'teknisi', reason: 'Agent membutuhkan konfirmasi lapangan untuk memperjelas hipotesis.', target_route: '/cases/C-001', advisory_only: true },
  } as unknown as Awaited<ReturnType<typeof api.caseContext>>);
  render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect(await screen.findByText(/pertanyaannya tidak tersedia/)).toBeTruthy();
  await waitFor(() => expect(api.caseContext).toHaveBeenCalled());
  await new Promise((done) => setTimeout(done, 0));
  expect(screen.queryByText(/Jawab pertanyaan sistem/)).toBeNull();
  expect(screen.queryByText(/Berikan klarifikasi pengamatan lapangan/)).toBeNull();
});

it('names the technician from the reloaded case when the lookup right after approval fails', async () => {
  const context = await api.caseContext('C-001');
  vi.spyOn(api, 'approve').mockResolvedValue({ ...testCase, status: 'disetujui_dijalankan' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const assign = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(assign.hasAttribute('disabled')).toBe(false));
  vi.mocked(api.caseContext).mockRejectedValueOnce(new Error('Server belum merespons.')).mockResolvedValue({ ...context, orders: [{ id: 'WO-1', pump_id: 'Pump-01', case_id: 'C-001', title: 'Perbaikan pompa', description: '', priority: 'tinggi', status: 'terjadwal', technician: 'Fajar', technician_id: 'T-06', scheduled_at: null, part: '', created_at: 1700000000 }] });
  fireEvent.click(assign);
  expect(await screen.findByText(/^Fajar akan memeriksa Pump-01/)).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Berhasil ditugaskan' })).toBeTruthy();
});

it('does not claim that no technician is available when the assignment cannot be loaded', async () => {
  vi.spyOn(api, 'approve').mockResolvedValue({ ...testCase, status: 'disetujui_dijalankan' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const assign = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(assign.hasAttribute('disabled')).toBe(false));
  vi.mocked(api.caseContext).mockRejectedValue(new Error('Server belum merespons.'));
  fireEvent.click(assign);
  expect(await screen.findByRole('heading', { name: 'Perintah kerja dibuat' })).toBeTruthy();
  expect(screen.queryByText(/Belum ada teknisi yang tersedia/)).toBeNull();
  expect(screen.getByText(/Nama teknisinya belum bisa dimuat/)).toBeTruthy();
});

it('says that no technician is available when the new work order has none', async () => {
  const context = await api.caseContext('C-001');
  vi.spyOn(api, 'approve').mockResolvedValue({ ...testCase, status: 'disetujui_dijalankan' });
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const assign = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(assign.hasAttribute('disabled')).toBe(false));
  vi.mocked(api.caseContext).mockResolvedValue({ ...context, orders: [{ id: 'WO-1', pump_id: 'Pump-01', case_id: 'C-001', title: 'Perbaikan pompa', description: '', priority: 'tinggi', status: 'terbuka', technician: null, technician_id: null, scheduled_at: null, part: '', created_at: 1700000000 }] });
  fireEvent.click(assign);
  expect(await screen.findByText(/Belum ada teknisi yang tersedia/)).toBeTruthy();
});
