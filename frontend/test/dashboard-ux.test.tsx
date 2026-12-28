import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Dashboard from '../src/components/Dashboard';
import { queryClient } from '../src/queryClient';
import type { Overview, Pump } from '../src/types';

const ov = (pump: Partial<Pump> = {}): Overview => ({
  pumps: [{ id: 'Pump-01', name: 'Press', location: 'Pabrik', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null, ...pump }],
  auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {},
});
const critical: Partial<Pump> = { status: { state: 'kritis', label: 'cooler', confidence: 0.9 } };
const show = (data: Overview, props: Partial<Parameters<typeof Dashboard>[0]> = {}) => render(
  <Dashboard ov={data} canManage selected="Pump-01" onSelect={vi.fn()} onOpenCase={vi.fn()} flash={vi.fn()} refresh={vi.fn()} {...props} />,
);

beforeEach(() => {
  queryClient.clear();
  vi.spyOn(api, 'workOrders').mockResolvedValue([]);
  vi.spyOn(api, 'readings').mockRejectedValue(new Error('Belum ada data'));
  vi.spyOn(api, 'components').mockResolvedValue([]);
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });

describe('Halaman mesin', () => {
  it('focuses the machine name and lets the user return to the map', () => {
    const back = vi.fn();
    show(ov(), { onBack: back });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pump-01 Press' }));
    expect(screen.getByRole('heading', { name: 'Sensor mesin normal' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Kembali ke peta' }));
    expect(back).toHaveBeenCalledOnce();
  });

  it('says what is wrong and opens the case created by the check', async () => {
    const open = vi.fn();
    const diagnose = vi.spyOn(api, 'diagnose').mockResolvedValue({ id: 'C-002' } as Awaited<ReturnType<typeof api.diagnose>>);
    show(ov(critical), { onOpenCase: open });
    expect(screen.queryByRole('heading', { name: 'Sensor mesin normal' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Periksa mesin ini' }));
    expect(diagnose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
    fireEvent.click(screen.getByRole('button', { name: 'Mulai pemeriksaan' }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('C-002'));
    expect(diagnose).toHaveBeenCalledWith('Pump-01', '', false, 'tidak_ada');
  });

  it('names every degraded part, not only the one in the title', () => {
    show(ov({ status: { state: 'waspada', label: 'valve', confidence: 0.49, multiple_faults: ['valve', 'accumulator'] } }));
    expect(screen.getByRole('heading', { name: 'Katup lambat bereaksi' })).toBeTruthy();
    expect(screen.getByText(/bermasalah bersamaan/).parentElement!.textContent).toContain('Katup lambat bereaksi; Tekanan akumulator turun');
  });

  it('does not mention several parts when only one is degraded', () => {
    show(ov({ status: { state: 'waspada', label: 'valve', confidence: 0.9, multiple_faults: [] } }));
    expect(screen.queryByText(/bermasalah bersamaan/)).toBeNull();
  });

  it('sends the user to the open case instead of checking again', () => {
    const open = vi.fn();
    show(ov({ ...critical, open_case: 'C-001' }), { onOpenCase: open });
    expect(screen.queryByRole('button', { name: 'Periksa mesin ini' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Buka masalah C-001' }));
    expect(open).toHaveBeenCalledWith('C-001');
  });

  it.each(['ml_error', 'sensor', 'tidak ada data'] as const)('never calls a machine with state %s normal', (state) => {
    show(ov({ status: { state } }));
    expect(screen.queryByRole('heading', { name: 'Sensor mesin normal' })).toBeNull();
  });

  const part = { p_degraded: 0.1, confidence: 0.9, severity: 0, level: 0, probs: {} };
  const readings = { status: { state: 'normal', components: { valve: part, pump: part } }, components: {}, readings: [], sensors: [], nominal: {} };
  const checked = (over: object) => [{ id: 'P1:valve', ml_target: 'valve', display_state: 'kuning', status_source: 'technician', technician_confirmation: 'confirmed_part', severity: 0, ...over }];

  it('shows the technician finding on a part, as the 3D view does', async () => {
    vi.mocked(api.readings).mockResolvedValue(readings as unknown as Awaited<ReturnType<typeof api.readings>>);
    vi.mocked(api.components).mockResolvedValue(checked({}) as unknown as Awaited<ReturnType<typeof api.components>>);
    show(ov());
    const row = (await screen.findByText('Teknisi memastikan suku cadangnya perlu diganti')).closest('.comp-row') as HTMLElement;
    expect(row.textContent).toContain('Katup');
    expect(row.textContent).toContain('Waspada');
    expect(row.textContent).not.toContain('Baik');
    expect(screen.queryByText(/Tidak ada gangguan yang terbaca sensor/)).toBeNull();
    expect(screen.getAllByText('Baik')).toHaveLength(1);
  });

  it('does not say nothing is left to do while work is still open', () => {
    show(ov({ open_work_orders: 1 }));
    expect(screen.getByRole('heading', { name: 'Sensor mesin normal' })).toBeTruthy();
    expect(screen.queryByText(/Tidak ada gangguan yang terbaca sensor/)).toBeNull();
  });

  it('keeps the simulation, the age of the data and the state of the machine apart', async () => {
    vi.mocked(api.readings).mockResolvedValue({ ...readings, latest_ts: 1_800_000_000 } as unknown as Awaited<ReturnType<typeof api.readings>>);
    const { unmount } = show(ov({ is_demo: true }));
    expect(screen.getByText('Simulasi')).toBeTruthy();
    expect(screen.getByText('Angka sensornya dari simulasi, bukan dari mesin asli.')).toBeTruthy();
    const time = (await screen.findByText('Data baru')).querySelector('time');
    expect(time?.dateTime).toBe(new Date(1_800_000_000_000).toISOString());
    unmount();
    show(ov());
    expect(screen.queryByText('Simulasi')).toBeNull();
    expect(screen.getByText(/Ini bukan bukti mesin sudah diperiksa langsung/)).toBeTruthy();
  });
});
