import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MachineLabelContent, labelMode, labelReason } from '../src/components/MachineLabel';
import { FAULT, mapPump } from '../src/plain';
import type { Pump } from '../src/types';

afterEach(cleanup);
const faultKey = Object.keys(FAULT)[0];

describe('labelMode', () => {
  it('shows a chip for calm machines and a card when hovered or in trouble', () => {
    expect(labelMode('normal', false)).toBe('chip');
    expect(labelMode('sensor', false)).toBe('chip');
    expect(labelMode('normal', true)).toBe('card');
    expect(labelMode('waspada', false)).toBe('card');
    expect(labelMode('kritis', false)).toBe('card');
  });
});

describe('labelReason', () => {
  it('names the suspected fault in plain words', () => {
    expect(labelReason({ state: 'kritis', label: faultKey })).toBe(FAULT[faultKey].problem);
  });
  it('falls back to the status label and never says undefined', () => {
    expect(labelReason({ state: 'kritis' })).toBe('Kritis');
    expect(labelReason({ state: 'waspada', label: 'unknown_key' })).toBe('Waspada');
    expect(labelReason({ state: 'tidak ada data', stale_reason: 'sensor mati' })).toBe('Data sensor: sensor mati');
  });
});

describe('MachineLabelContent', () => {
  const pump = { id: 'Pump-04', name: 'Press', location: 'Gudang', model: 'HPU', criticality: 'tinggi', status: { state: 'kritis', label: faultKey }, open_work_orders: 0, open_case: null } as Pump;
  it('never shows old data as normal', () => {
    const stale = mapPump({ ...pump, status: { state: 'normal', stale: true, stale_reason: 'terakhir 3 hari lalu' } });
    expect(stale.status.state).toBe('tidak ada data');
    render(<MachineLabelContent pump={stale} hovered={false} active={false} dimmed={false} onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Pump-04, Data kedaluwarsa' }).textContent).toContain('Data lama');
  });
  it('renders a card with the reason and keeps the accessible button contract', () => {
    const select = vi.fn();
    render(<MachineLabelContent pump={pump} hovered={false} active={false} dimmed={false} onSelect={select} />);
    const button = screen.getByRole('button', { name: 'Pump-04, Kritis' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(FAULT[faultKey].problem)).toBeTruthy();
    button.click();
    expect(select).toHaveBeenCalledWith('Pump-04');
  });
  it('marks a simulated machine in every state, and a real one never', () => {
    const show = (over: Partial<Pump>, hovered = false) => render(<MachineLabelContent pump={mapPump({ ...pump, ...over })} hovered={hovered} active={false} dimmed={false} onSelect={() => {}} />);
    show({ is_demo: true, status: { state: 'normal' } }, true);
    expect(screen.getByRole('button', { name: 'Pump-04, Normal, data simulasi' }).textContent).toContain('Normal, dari data simulasi');
    cleanup();
    show({ is_demo: true, status: { state: 'normal', stale: true, stale_reason: 'terakhir 3 hari lalu' } });
    expect(screen.getByRole('button', { name: 'Pump-04, Data kedaluwarsa, data simulasi' }).textContent).toMatch(/Data lama.*Simulasi/);
    cleanup();
    show({ is_demo: false, status: { state: 'normal' } }, true);
    expect(screen.getByRole('button', { name: 'Pump-04, Normal' }).textContent).toContain('Sensor mesin normal');
    expect(screen.queryByText('Simulasi')).toBeNull();
  });
});
