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
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });

describe('Halaman mesin', () => {
  it('focuses the machine name and lets the user return to the map', () => {
    const back = vi.fn();
    show(ov(), { onBack: back });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pump-01 Press' }));
    expect(screen.getByRole('heading', { name: 'Mesin berjalan normal' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Kembali ke peta' }));
    expect(back).toHaveBeenCalledOnce();
  });

  it('says what is wrong and opens the case created by the check', async () => {
    const open = vi.fn();
    const diagnose = vi.spyOn(api, 'diagnose').mockResolvedValue({ id: 'C-002' } as Awaited<ReturnType<typeof api.diagnose>>);
    show(ov(critical), { onOpenCase: open });
    expect(screen.queryByRole('heading', { name: 'Mesin berjalan normal' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Periksa mesin ini' }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('C-002'));
    expect(diagnose).toHaveBeenCalledWith('Pump-01', '', false);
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
    expect(screen.queryByRole('heading', { name: 'Mesin berjalan normal' })).toBeNull();
  });

  it('explains in the demo why a new check is not possible', () => {
    show(ov(critical), { demo: true });
    expect((screen.getByRole('button', { name: 'Periksa mesin ini' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Pemeriksaan baru tidak tersedia di mode demo.')).toBeTruthy();
  });
});
