import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import CommandPalette from '../src/components/CommandPalette';
import ControlSide from '../src/components/ControlSide';
import { Route, caseJourney, poJourney } from '../src/components/Route';
import { queryClient } from '../src/queryClient';
import type { Overview, Pump } from '../src/types';

const pump = (id: string, state: Pump['status']['state'], confidence = 0.9, open_case: string | null = null): Pump => ({
  id, name: `Unit ${id}`, location: 'Produksi, Line 1', model: 'HPU-55', criticality: 'sedang',
  status: { state, label: state === 'normal' ? 'normal' : 'cooler', confidence }, open_work_orders: 0, open_case,
});
const ov = (pumps: Pump[]): Overview => ({
  pumps, auto: false, llm_available: false, llm_model: null, db: 'postgres', tick_seconds: 3, simulator: true,
  ml: { ok: true, source: 'uci_real' }, fault_labels: { cooler: 'Pendingin oli tidak efisien', normal: 'Normal' },
});

afterEach(() => { vi.restoreAllMocks(); queryClient.clear(); });

describe('Route journeys', () => {
  it('places a case waiting for approval on the decision station', () => {
    const j = caseJourney('menunggu_persetujuan');
    expect(j.stations[j.index]).toBe('Keputusan supervisor');
    expect(j.state).toBe('waiting');
    render(<Route journey={j} label="Masalah C-1" />);
    expect(screen.getByLabelText(/Masalah C-1: Keputusan supervisor/)).toBeTruthy();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toBe('Keputusan supervisor');
  });

  it('marks a PO as received only when every line is fully received', () => {
    expect(poJourney({ status: 'DISPATCHED', lines: [{ remaining_qty: 1 }] }).complete).toBe(false);
    expect(poJourney({ status: 'DISPATCHED', lines: [{ remaining_qty: 0 }] }).complete).toBe(true);
    expect(poJourney({ status: 'REJECTED' }).state).toBe('blocked');
  });
});

describe('ControlSide board', () => {
  it('ranks units by urgency and opens a unit', async () => {
    vi.spyOn(api, 'cases').mockResolvedValue([
      { id: 'C-0001', pump_id: 'Pump-02', status: 'menunggu_persetujuan', fault: 'cooler', confidence: 0.9, risk: 'tinggi', summary: 'Pendingin tersumbat', created_at: 1, mode: 'policy' },
    ]);
    vi.spyOn(api, 'purchaseOrders').mockResolvedValue([]);
    const onOpenUnit = vi.fn();
    const onOpenCase = vi.fn();
    render(
      <QueryClientProvider client={queryClient}>
        <ControlSide ov={ov([pump('Pump-01', 'normal', 0.7), pump('Pump-02', 'kritis', 1, 'C-0001'), pump('Pump-03', 'waspada', 0.8)])} selected={null}
          onSelect={vi.fn()} onOpenUnit={onOpenUnit} onOpenCase={onOpenCase} onOpenProcurement={vi.fn()} flash={vi.fn()} refresh={vi.fn()} />
      </QueryClientProvider>,
    );
    const rows = within(document.querySelector<HTMLElement>('.machine-list')!).getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.plate')?.textContent)).toEqual(['Pump-02', 'Pump-03', 'Pump-01']);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail Pump-02' }));
    expect(onOpenUnit).toHaveBeenCalledWith('Pump-02');

    const caseLine = await screen.findByRole('button', { name: /C-0001/ });
    fireEvent.click(caseLine);
    expect(onOpenCase).toHaveBeenCalledWith('C-0001');
  });
});

describe('CommandPalette', () => {
  it('filters units and runs the chosen entry with the keyboard', async () => {
    vi.spyOn(api, 'cases').mockResolvedValue([]);
    const onOpenUnit = vi.fn();
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={queryClient}>
        <CommandPalette open onClose={onClose} ov={ov([pump('Pump-01', 'normal'), pump('Pump-04', 'waspada')])}
          commands={[{ id: 'go:kasus', group: 'Halaman', label: 'Kasus', run: vi.fn() }]} onOpenUnit={onOpenUnit} onOpenCase={vi.fn()} />
      </QueryClientProvider>,
    );
    const input = screen.getByRole('combobox', { name: 'Cari' });
    fireEvent.change(input, { target: { value: 'pump-04' } });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onClose).toHaveBeenCalled();
    expect(onOpenUnit).toHaveBeenCalledWith('Pump-04');
  });
});
