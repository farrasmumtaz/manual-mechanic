import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorkflowGuide from '../src/components/WorkflowGuide';
import type { Overview } from '../src/types';

afterEach(cleanup);
const pump = (id: string, state: 'normal' | 'kritis', open_case: string | null) => ({ id, name: id, location: 'Produksi', model: 'HPU-75', criticality: 'tinggi', status: { state }, open_work_orders: 0, open_case });
const ov = (open: string | null) => ({ pumps: [pump('Pump-01', 'normal', null), pump('Pump-02', 'kritis', open)], auto: false, llm_available: false, llm_model: null, db: '', tick_seconds: 3, simulator: true, ml: { ok: true }, fault_labels: {} }) as unknown as Overview;
const props = () => ({ open: true, demo: false, onClose: vi.fn(), onSelectCriticalUnit: vi.fn(), onOpenCase: vi.fn(), onNavigate: vi.fn() });

describe('WorkflowGuide', () => {
  it('leads to the most urgent machine or its open problem', () => {
    const first = props();
    render(<WorkflowGuide {...first} ov={ov(null)} role="teknisi" />);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Pump-02 di peta' }));
    expect(first.onSelectCriticalUnit).toHaveBeenCalledWith('Pump-02'); expect(first.onClose).toHaveBeenCalled();
    cleanup();
    const second = props();
    render(<WorkflowGuide {...second} ov={ov('C-7')} role="supervisor" />);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat masalah Pump-02' }));
    expect(second.onOpenCase).toHaveBeenCalledWith('C-7');
  });
  it('shows procurement only what it can do and closes on Escape', () => {
    const p = props();
    render(<WorkflowGuide {...p} ov={ov('C-7')} role="procurement" />);
    expect(screen.queryByRole('button', { name: /Pump-02/ })).toBeNull();
    expect(screen.getByText('Mengapa pesanan belum bisa dikirim?')).toBeTruthy();
    expect(screen.queryByText('Seberapa yakin dugaan sistem?')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });
});
