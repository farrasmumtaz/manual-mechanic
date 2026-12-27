import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import MyTasks from '../src/components/MyTasks';
import TechnicianTasks from '../src/components/TechnicianTasks';
import { useTasks, type UiRole } from '../src/tasks';
import { setLanguage } from '../src/i18n/language';
import { api } from '../src/api';
import { queryClient } from '../src/queryClient';
import type { Case, Pump, PurchaseOrder, TechnicalVerification, WorkOrder } from '../src/types';

const current: Case = { id: 'C-1', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: .9, risk: 'tinggi', summary: 'Tinjau bukti pompa', created_at: 1, mode: 'policy' };
const order: WorkOrder = { id: 'WO-1', pump_id: 'Pump-02', case_id: 'C-9', title: 'Periksa pompa', description: '', priority: 'tinggi', status: 'terbuka', technician: null, scheduled_at: null, part: '', created_at: 1 };
const po = (status: string, created_by: string) => ({ id: `PO-${created_by}`, po_number: `PO-${created_by}`, pump_id: 'Pump-03', component_id: 'Pump-03:valve', supplier_name: 'PT Demo', status, version: 1, total_idr: 10, created_by, created_at: '2026-12-16T00:00:00Z', updated_at: '2026-12-16T00:00:00Z', lines: [{ id: 'L1', part_name: 'Seal', part_number: 'S', qty: 1, remaining_qty: 1 }], receipts: [], approvals: [] }) as unknown as PurchaseOrder;
const pages = (cases: Case[], orders: WorkOrder[], pos: PurchaseOrder[] = []) => {
  vi.spyOn(api, 'casesPage').mockImplementation(async q => { const items = cases.filter(c => !q.get('status') || q.get('status') === 'group:keputusan' && c.status === 'menunggu_persetujuan' || q.get('status') === 'group:eskalasi' && c.status === 'dieskalasi' || q.get('status') === c.status); return { items, total: items.length, page: 1, pageSize: 20 }; });
  vi.spyOn(api, 'workOrdersPage').mockResolvedValue({ items: orders, total: orders.length, page: 1, pageSize: 20, units: [], technicians: [] });
  vi.spyOn(api, 'workOrders').mockResolvedValue(orders);
  vi.spyOn(api, 'cases').mockResolvedValue(cases);
  vi.spyOn(api, 'purchaseOrders').mockResolvedValue(pos);
  vi.spyOn(api, 'inventory').mockResolvedValue([]);
  vi.spyOn(api, 'verifications').mockResolvedValue([]);
};
const props = { ov: null, flash: vi.fn(), onChanged: vi.fn(), onOpen: vi.fn(), onNavigate: vi.fn() };
function Page({ role, me = 'saya' }: { role: UiRole; me?: string }) { return <MyTasks {...props} role={role} tasks={useTasks(role, false, me)} />; }
beforeEach(() => { queryClient.clear(); vi.restoreAllMocks(); localStorage.clear(); });

it('puts the decision first and opens it, then assigns an order from the list', async () => {
  pages([current], [order]);
  vi.spyOn(api, 'assignmentOptions').mockResolvedValue({ work_order_id: 'WO-1', current_technician_id: null, status: 'terbuka', requirements: { skill: 'mekanik', senior: true }, reason: null, technicians: [] });
  vi.spyOn(api, 'assignTechnician').mockResolvedValue({ scheduled: true, technician: 'Adi', technician_id: 'T-1', scheduled_at: null });
  render(<Page role="supervisor" />);
  const top = await screen.findByRole('region', { name: 'Tugas paling mendesak' });
  await waitFor(() => expect(screen.getByText(/2 hal menunggu Anda/)).toBeTruthy());
  fireEvent.click(top.querySelector('button')!);
  expect(props.onOpen).toHaveBeenCalledWith(expect.objectContaining({ to: 'case', id: 'C-1' }));
  fireEvent.click(screen.getByRole('button', { name: /WO-1/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Tugaskan teknisi' }));
  await waitFor(() => expect(props.flash).toHaveBeenCalledWith('WO-1 ditugaskan kepada Adi.'));
});
it('keeps other queues usable when one fails and recovers on retry', async () => {
  pages([], [order]);
  vi.mocked(api.purchaseOrders).mockRejectedValue(new Error('Pembelian gagal dimuat'));
  render(<Page role="supervisor" />);
  expect((await screen.findByRole('alert', {}, { timeout: 5000 })).textContent).toContain('Pembelian gagal dimuat');
  expect(screen.getByRole('region', { name: 'Tugas paling mendesak' })).toBeTruthy();
  vi.mocked(api.purchaseOrders).mockResolvedValue([]);
  fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
}, 10000);
it('asks nobody to approve their own purchase and hides machine work from procurement', async () => {
  pages([current], [order], [po('PENDING_APPROVAL', 'saya'), po('PENDING_APPROVAL', 'lain')]);
  const boss = renderHook(() => useTasks('owner', false, 'saya'));
  await waitFor(() => expect(boss.result.current.ready).toBe(true));
  const ids = boss.result.current.items.filter(t => t.target.to === 'po').map(t => (t.target as { id: string }).id);
  expect(ids).toEqual(['PO-lain']);
  boss.unmount(); queryClient.clear();
  pages([current], [order], [po('APPROVED', 'lain')]);
  const buyer = renderHook(() => useTasks('procurement', false, 'saya'));
  await waitFor(() => expect(buyer.result.current.total).toBe(1));
  expect(buyer.result.current.items[0].target).toEqual({ to: 'po', id: 'PO-lain' });
});
it('walks a technician through the steps and closes the job with a report', async () => {
  pages([], [{ ...order, component_id: 'Pump-02:cooler', part: 'SP-003', status: 'terjadwal', technician: 'Adi', can_complete: true }]);
  const complete = vi.spyOn(api, 'complete').mockResolvedValue({});
  const onWork = vi.fn();
  const Tech = () => <TechnicianTasks name="Adi" tasks={useTasks('teknisi', false, 'adi')} workId="WO-1" onWork={onWork} onOpen={vi.fn()} onAsk={vi.fn()} onChanged={vi.fn()} />;
  render(<Tech />);
  const label = (await screen.findByText(/Langkah 1 dari/)).textContent!;
  const total = Number(label.match(/dari (\d+)/)![1]);
  fireEvent.click(screen.getByRole('button', { name: 'Apa itu LOTO?' }));
  expect(screen.getByRole('dialog', { name: 'Apa itu LOTO?' })).toBeTruthy();
  fireEvent.keyDown(window, { key: 'Escape' });
  for (let i = 0; i < total; i++) await act(async () => { fireEvent.click(document.querySelector('.job-actions .btn.primary')!); });
  expect(localStorage.getItem('mm_steps:WO-1')).toBe(String(total));
  fireEvent.click(screen.getByLabelText(/Sudah diperbaiki/));
  expect((screen.getByRole('button', { name: 'Kirim laporan' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Saringan kotor' } });
  fireEvent.change(screen.getByLabelText('Apa yang Anda lakukan?'), { target: { value: 'Dibersihkan' } });
  expect(screen.getByText('Pilih dulu apakah suku cadangnya dipasang.')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: /Tidak dipakai/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Kirim laporan' }));
  await screen.findByText('Laporan terkirim');
  expect(complete).toHaveBeenCalledWith('WO-1', 'Saringan kotor', 'Dibersihkan', expect.objectContaining({ part_installed: false }));
  expect(onWork).toHaveBeenCalledWith(null);
  expect(localStorage.getItem('mm_steps:WO-1')).toBeNull();
});
it('puts a critical machine nobody handles in front of the supervisor, but only when it needs someone', async () => {
  pages([current], []);
  const machine = (id: string, extra: object = {}) => ({ id, name: id, location: 'A', model: 'HPU', criticality: 'tinggi', status: { state: 'kritis', label: 'cooler', confidence: .9 }, open_work_orders: 0, open_case: null, ...extra }) as Pump;
  const pumps = [machine('Pump-01', { open_case: 'C-1' }), machine('Pump-02'), machine('Pump-03', { open_work_orders: 1 }), machine('Pump-04', { status: { state: 'kritis', stale: true } })];
  const boss = renderHook(() => useTasks('supervisor', false, 'saya', pumps));
  await waitFor(() => expect(boss.result.current.ready).toBe(true));
  expect(boss.result.current.items[0].target).toEqual({ to: 'machine', id: 'Pump-02' });
  expect(boss.result.current.items.filter(t => t.target.to === 'machine')).toHaveLength(1);
  boss.unmount(); queryClient.clear();
  const tech = renderHook(() => useTasks('teknisi', false, 'saya', pumps));
  await waitFor(() => expect(tech.result.current.ready).toBe(true));
  expect(tech.result.current.items.some(t => t.target.to === 'machine')).toBe(false);
});
it('marks a case whose machine reads normal again and lets the supervisor close it', async () => {
  const escalated: Case = { ...current, id: 'C-2', pump_id: 'Pump-02', status: 'dieskalasi' };
  pages([current, escalated], []);
  const machine = (id: string, state: string, stale = false) => ({ id, name: id, location: 'A', model: 'HPU', criticality: 'tinggi', status: { state, stale }, open_work_orders: 0, open_case: 'C' }) as unknown as Pump;
  const boss = renderHook(() => useTasks('supervisor', false, 'saya', [machine('Pump-01', 'normal'), machine('Pump-02', 'normal')]));
  await waitFor(() => expect(boss.result.current.items).toHaveLength(2));
  const [decision, followUp] = boss.result.current.items;
  expect(decision).toMatchObject({ badge: ['ok', 'Mesin sudah normal'], closeCase: 'C-1' });
  expect(followUp).toMatchObject({ badge: ['ok', 'Mesin sudah normal'] });
  // Eskalasi tanpa tiket tersisa tidak akan ditutup siapa pun, jadi supervisor harus bisa menutupnya.
  expect(followUp.closeCase).toBe('C-2');
  boss.unmount(); queryClient.clear();

  const busy = renderHook(() => useTasks('supervisor', false, 'saya', [machine('Pump-01', 'normal'), { ...machine('Pump-02', 'normal'), open_work_orders: 1 }]));
  await waitFor(() => expect(busy.result.current.items).toHaveLength(2));
  expect(busy.result.current.items[1].closeCase).toBeUndefined();
  busy.unmount(); queryClient.clear();

  const stale = renderHook(() => useTasks('supervisor', false, 'saya', [machine('Pump-01', 'normal', true)]));
  await waitFor(() => expect(stale.result.current.items.length).toBeGreaterThan(0));
  expect(stale.result.current.items[0].closeCase).toBeUndefined();
  stale.unmount(); queryClient.clear();

  const reject = vi.spyOn(api, 'reject').mockResolvedValue(current);
  const Normal = () => <MyTasks {...props} role="supervisor" tasks={useTasks('supervisor', false, 'saya', [machine('Pump-01', 'normal')])} />;
  render(<Normal />);
  fireEvent.click(await screen.findByRole('button', { name: 'Tutup kasus C-1' }));
  expect(reject).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Ya, tutup' }));
  await waitFor(() => expect(reject).toHaveBeenCalledWith('C-1', expect.stringContaining('normal')));
  expect(props.flash).toHaveBeenCalledWith('Kasus C-1 ditutup.');
});

const report = (status: TechnicalVerification['status']) => ({ id: 'V-1', case_id: 'C-9', pump_id: 'Pump-02', component_id: 'Pump-02:cooler', status, severity_override: null, findings: 'Bocor', confirmed_spare_part_id: 'SP-1', confirmed_part_number: 'CL-1', confirmed_part_name: 'Pendingin oli', required_qty: 1, uncertainty_reason: null, verified_by: 'adi', verified_role: 'teknisi', created_at: '2026-12-20T00:00:00Z' }) as TechnicalVerification;
const job = { ...order, status: 'terjadwal', technician: 'Adi' };
const buy = (status: string, remaining: number) => ({ ...po(status, 'adi'), pump_id: 'Pump-02', component_id: 'Pump-02:cooler', work_order_id: 'WO-1', lines: [{ id: 'L1', part_name: 'Pendingin oli', part_number: 'CL-1', qty: 1, remaining_qty: remaining }] }) as unknown as PurchaseOrder;
const techTasks = async () => { const hook = renderHook(() => useTasks('teknisi', false, 'adi')); await waitFor(() => expect(hook.result.current.ready && hook.result.current.stage('WO-1')).toBeTruthy()); return hook.result.current; };

it('asks the technician to prepare the part after a part report with no purchase yet', async () => {
  pages([], [job]); vi.mocked(api.verifications).mockResolvedValue([report('confirmed_part')]);
  const t = await techTasks();
  expect(t.items[0]).toMatchObject({ badge: ['warn', 'Perlu suku cadang'], action: 'Lanjutkan pekerjaan' });
  expect(t.blocked).toEqual([]);
});
it('moves a job waiting on a purchase out of the to-do list', async () => {
  pages([], [job], [buy('PENDING_APPROVAL', 1)]); vi.mocked(api.verifications).mockResolvedValue([report('confirmed_part')]);
  const t = await techTasks();
  expect(t.items.some(i => i.key === 'wo:WO-1')).toBe(false);
  expect(t.blocked[0]).toMatchObject({ badge: ['info', 'Menunggu suku cadang'], rows: [['Status pembelian', 'Menunggu persetujuan supervisor'], ['Yang bertindak', 'Bagian pembelian']] });
});
it('puts the job back on top once the part has arrived', async () => {
  pages([], [job], [buy('DISPATCHED', 0)]); vi.mocked(api.verifications).mockResolvedValue([report('confirmed_part')]);
  const t = await techTasks();
  expect(t.items[0]).toMatchObject({ key: 'wo:WO-1', badge: ['ok', 'Suku cadang tiba'], action: 'Pasang suku cadang & tutup pekerjaan' });
});
it('shows a job handed back to the supervisor as waiting, with a note inside the job', async () => {
  pages([], [job]); vi.mocked(api.verifications).mockResolvedValue([report('needs_investigation')]);
  const Tech = ({ workId }: { workId: string | null }) => <TechnicianTasks name="Adi" tasks={useTasks('teknisi', false, 'adi')} workId={workId} onWork={vi.fn()} onOpen={vi.fn()} onAsk={vi.fn()} onChanged={vi.fn()} />;
  const view = render(<Tech workId={null} />);
  expect(await screen.findByRole('heading', { name: 'Menunggu pihak lain' })).toBeTruthy();
  expect(await screen.findByText('Menunggu supervisor')).toBeTruthy();
  view.rerender(<Tech workId="WO-1" />);
  expect((await screen.findByText('Menunggu supervisor.')).closest('[role=status]')?.textContent).toContain('Laporan Anda sudah masuk');
});
it('translates the number of tasks, for one task and for more', async () => {
  await act(() => setLanguage('en'));
  try {
    pages([current], []);
    const { unmount } = render(<Page role="supervisor" />);
    await waitFor(() => expect(screen.getAllByRole('status')[0].textContent).toBe('1 thing waiting for you.'));
    unmount(); queryClient.clear();
    pages([current], [order]);
    render(<Page role="supervisor" />);
    await waitFor(() => expect(screen.getAllByRole('status')[0].textContent).toBe('2 things waiting for you. Start from the top.'));
  } finally { await act(() => setLanguage('id')); }
});
