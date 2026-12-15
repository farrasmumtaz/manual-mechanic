import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorkflowGuide from '../src/components/WorkflowGuide';
import type { Overview } from '../src/types';

afterEach(cleanup);

const ovFixture: Overview = {
  pumps: [
    { id: 'Pump-01', name: 'Press Line 1', location: 'Produksi', model: 'HPU-75', criticality: 'sedang', status: { state: 'normal' }, open_work_orders: 0, open_case: null },
    { id: 'Pump-02', name: 'Injeksi Plastik', location: 'Produksi', model: 'HPU-75', criticality: 'tinggi', status: { state: 'kritis', label: 'cooler', confidence: 0.99 }, open_work_orders: 1, open_case: null },
    { id: 'Pump-03', name: 'Pengepres Logam', location: 'Fabrikasi', model: 'HPU-55', criticality: 'tinggi', status: { state: 'kritis', label: 'pump', confidence: 0.91 }, open_work_orders: 1, open_case: 'C-0117' },
  ],
  auto: false,
  llm_available: false,
  llm_model: null,
  db: 'postgres/prisma',
  tick_seconds: 3,
  simulator: true,
  ml: { ok: true, source: 'uci_real' },
  fault_labels: { cooler: 'Pendingin oli tidak efisien', pump: 'Kebocoran pompa' },
};

describe('WorkflowGuide', () => {
  it('shows live critical units, allows focusing urgent unit, and switches to FAQ tab', () => {
    const onClose = vi.fn();
    const onSelectCriticalUnit = vi.fn();
    const onOpenCase = vi.fn();
    const onNavigate = vi.fn();

    render(
      <WorkflowGuide
        open
        onClose={onClose}
        ov={ovFixture}
        role="teknisi"
        demo
        onSelectCriticalUnit={onSelectCriticalUnit}
        onOpenCase={onOpenCase}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByText(/2 unit perlu perhatian/i)).toBeTruthy();
    expect(screen.getByText(/Pump-02, Pump-03/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Fokus ke Pump-02/i }));
    expect(onSelectCriticalUnit).toHaveBeenCalledWith('Pump-02');
    expect(onClose).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('tab', { name: /Solusi Jika Mentok \(FAQ\)/i }));
    expect(screen.getByText(/Kenapa tombol "Buat Draf PO" di Pengadaan tidak bisa diklik/i)).toBeTruthy();
  });

  it('closes on Escape key', () => {
    const onClose = vi.fn();
    render(
      <WorkflowGuide
        open
        onClose={onClose}
        ov={ovFixture}
        role="supervisor"
        demo={false}
        onSelectCriticalUnit={vi.fn()}
        onOpenCase={vi.fn()}
        onNavigate={vi.fn()}
      />,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
