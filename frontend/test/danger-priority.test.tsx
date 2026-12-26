import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Cases from '../src/components/Cases';
import ControlDeck from '../src/components/ControlDeck';
import Dashboard from '../src/components/Dashboard';
import { MachineLabelContent } from '../src/components/MachineLabel';
import MyTasks from '../src/components/MyTasks';
import TechnicianTasks from '../src/components/TechnicianTasks';
import WorkOrders from '../src/components/WorkOrders';
import { queryClient } from '../src/queryClient';
import { useTasks, type UiRole } from '../src/tasks';
import type { Case, CaseContext, Overview, Role, WorkOrder } from '../src/types';

const pump = { id: 'Pump-01', name: 'HPU', location: 'Area A', model: 'HPU-55', criticality: 'sedang', status: { state: 'normal' as const }, open_work_orders: 1, open_case: null, danger_case: 'C-001' };
const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'x', tick_seconds: 3, simulator: false, ml: { ok: true, source: 'uci_real' }, fault_labels: {} };
const kase: Case = { id: 'C-001', pump_id: 'Pump-01', status: 'dieskalasi', fault: 'pump', confidence: 0.9, risk: 'tinggi', summary: null, created_at: 1, mode: 'policy', trace: [], state: { danger_active: true, highest_observed_risk: 'tinggi' } };
const repair: WorkOrder = { id: 'WO-1', pump_id: 'Pump-01', case_id: 'C-001', title: 'Kebocoran internal pompa pada Pump-01', description: '', priority: 'tinggi', status: 'terjadwal', technician: 'Adi', technician_id: 'T-1', scheduled_at: null, part: '', created_at: 1, can_complete: true, danger_hold: true };
const inspection: WorkOrder = { ...repair, id: 'WO-2', title: 'Eskalasi diagnosis Pump-01', technician: null, technician_id: null, status: 'terbuka', danger_hold: false };
const context = (extra: Partial<CaseContext> = {}): CaseContext => ({ related: [], orders: [repair, inspection], recent_closed: [], preview: null, ...extra });

beforeEach(() => {
  queryClient.clear(); localStorage.clear(); vi.stubGlobal('scrollTo', vi.fn());
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 });
  vi.spyOn(api, 'cases').mockResolvedValue([kase]);
  vi.spyOn(api, 'workOrders').mockResolvedValue([repair, inspection]);
  vi.spyOn(api, 'workOrdersPage').mockResolvedValue({ items: [repair, inspection], total: 2, page: 1, pageSize: 20, technicians: [], units: [] });
  vi.spyOn(api, 'purchaseOrders').mockResolvedValue([]);
  vi.spyOn(api, 'verifications').mockResolvedValue([]);
  vi.spyOn(api, 'components').mockResolvedValue([]);
  vi.spyOn(api, 'readings').mockResolvedValue({ pump, sensors: [], nominal: {}, readings: [], status: null, components: {} });
  vi.spyOn(api, 'caseContext').mockResolvedValue(context());
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const openCase = (item: Case, role: Role = 'supervisor') => {
  vi.spyOn(api, 'getCase').mockResolvedValue(item);
  return render(<Cases role={role} labels={{}} flash={vi.fn()} overview={ov} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
};

describe('an unresolved danger report on a machine whose sensors read normal', () => {
  it('comes before the sensor reading on the case page, which says it is not a clearance', async () => {
    openCase(kase);
    const warning = await screen.findByText('Mesin ini belum dinyatakan aman.');
    const reading = screen.getByText(/Pembacaan sensor sekarang:/);
    expect(warning.compareDocumentPosition(reading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Pembacaan sensor yang normal bukan tanda mesin sudah aman.')).toBeTruthy();
  });

  it('also warns on another case of the same machine', async () => {
    openCase({ ...kase, id: 'C-001', state: {} });
    expect(await screen.findByText('Mesin ini belum dinyatakan aman.')).toBeTruthy();
  });

  it('is the verdict of the machine page, and leads to the danger case', async () => {
    const onOpenCase = vi.fn();
    render(<Dashboard ov={ov} canManage selected="Pump-01" onSelect={vi.fn()} onOpenCase={onOpenCase} flash={vi.fn()} refresh={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Ada laporan bahaya yang belum selesai' })).toBeTruthy();
    expect(screen.getByText('Bahaya belum selesai')).toBeTruthy();
    expect(screen.queryByText(/Sensor mesin normal|Tidak ada gangguan yang terbaca sensor/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Buka masalah C-001' }));
    expect(onOpenCase).toHaveBeenCalledWith('C-001');
  });

  it('is never counted or labelled as normal in the control room', async () => {
    render(<ControlDeck ov={ov} focusId={null} onOpenCase={() => {}} onOpenCases={() => {}} onSelect={() => {}} onOpenBoard={() => {}} />);
    expect(screen.getByText('0 dari 1 mesin')).toBeTruthy();
    expect(screen.queryByText('Semua mesin terbaca normal.')).toBeNull();
    expect(screen.getByText(/Mesin belum dinyatakan aman, apa pun pembacaan sensornya/)).toBeTruthy();
    cleanup();
    render(<MachineLabelContent pump={pump} hovered={false} active={false} dimmed={false} onSelect={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Pump-01, Bahaya belum selesai' })).toBeTruthy();
  });
});

describe('repairs held by a danger report', () => {
  function Boss({ role }: { role: UiRole }) { return <MyTasks ov={ov} flash={vi.fn()} onChanged={vi.fn()} onOpen={vi.fn()} onNavigate={vi.fn()} role={role} tasks={useTasks(role, false, 'x', ov.pumps)} />; }
  it('cannot be reassigned from any list, while the inspection can', async () => {
    render(<WorkOrders role="supervisor" flash={vi.fn()} onChanged={vi.fn()} onOpenCase={vi.fn()} />);
    expect(await screen.findByText('Ditahan: laporan bahaya belum selesai')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ubah teknisi' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tugaskan teknisi' })).toBeTruthy();
    cleanup();
    openCase(kase);
    expect(await screen.findByText(/Perbaikan di mesin ini ditahan sampai laporan bahayanya ditutup/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ganti teknisi/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Tugaskan teknisi/ })).toBeTruthy();
    cleanup();
    vi.mocked(api.workOrdersPage).mockResolvedValue({ items: [{ ...repair, technician: null }], total: 1, page: 1, pageSize: 5, technicians: [], units: [] });
    queryClient.clear();
    render(<Boss role="supervisor" />);
    expect(await screen.findByRole('heading', { name: 'Tugas saya' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Tugaskan/ })).toBeNull();
  });

  it('stop the technician instead of offering the next step', async () => {
    const Tech = ({ workId }: { workId: string | null }) => <TechnicianTasks name="Adi" tasks={useTasks('teknisi', false, 'adi')} workId={workId} onWork={vi.fn()} onOpen={vi.fn()} onAsk={vi.fn()} onChanged={vi.fn()} />;
    render(<Tech workId="WO-1" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Hentikan perbaikan ini dulu.');
    expect(screen.queryByText(/Langkah 1 dari/)).toBeNull();
    cleanup();
    render(<Tech workId="WO-2" />);
    expect(await screen.findByText(/Langkah 1 dari/)).toBeTruthy();
  });
});

it('lets only a supervisor or owner mark a report as evidence for the Assistant', async () => {
  for (const role of ['teknisi', 'supervisor'] as const) {
    queryClient.clear();
    render(<WorkOrders role={role} flash={vi.fn()} onChanged={vi.fn()} onOpenCase={vi.fn()} />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Selesaikan' }))[0]);
    expect(!!screen.queryByLabelText(/acuan Asisten/)).toBe(role === 'supervisor');
    expect(!!screen.queryByText(/sampai disahkan supervisor atau owner/)).toBe(role === 'teknisi');
    cleanup();
  }
});

describe('plan details', () => {
  const pending: Case = { ...kase, status: 'menunggu_persetujuan', fault: 'valve', state: {}, approval: { version: 1, ready: true, hold: null, changes: [] }, plan: { fault: 'valve', confidence: 0.9, risk: 'sedang', citation: 'Panduan Unit Tenaga Hidrolik, bagian 1.2', citation_section: '1.2 Katup proporsional lambat atau aus' } };
  const preview = { title: 'x', priority: 'sedang', part: 'Kumparan', stock: 0, inventory_found: true, skill: 'listrik', senior: false, existing_order: null };
  it.each([['will_create', /mencatat permintaan pembelian internal\. Pesanan ke supplier belum dibuat/], ['held', /Permintaan pembelian tidak akan dibuat dulu/], [null, null]] as const)('says what happens to purchasing exactly as the server will do it (%s)', async (purchase_request, text) => {
    vi.mocked(api.caseContext).mockResolvedValue(context({ orders: [], preview: { ...preview, purchase_request } }));
    openCase(pending);
    await screen.findByText(/Suku cadang yang mungkin dibutuhkan/);
    expect(screen.queryAllByText(/ermintaan pembelian/)).toHaveLength(text ? 1 : 0);
    if (text) expect(screen.getByText(text)).toBeTruthy();
  });
  it('names the manual section behind the diagnosis, untranslated, and calls the score experimental', async () => {
    openCase(pending);
    const [section] = await screen.findAllByText('1.2 Katup proporsional lambat atau aus');
    expect(section.getAttribute('translate')).toBe('no');
    expect(within(screen.getByRole('heading', { name: 'Yang belum pasti' }).parentElement!).getByText(/skor model yang masih eksperimental, bukan ukuran ketepatan diagnosis/)).toBeTruthy();
  });
});
