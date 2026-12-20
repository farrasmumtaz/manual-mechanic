import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import SensorChart from '../src/components/SensorChart';
import { initTheme, useTheme } from '../src/useTheme';
import type { ReadingsResp } from '../src/types';

afterEach(() => {
  cleanup();
  localStorage.removeItem('mm_theme');
  delete document.documentElement.dataset.theme;
});

describe('Control Room theme and sensor focus hierarchy', () => {
  it('syncs light and dark theme across hook instances and localStorage', () => {
    localStorage.setItem('mm_theme', 'light');
    expect(initTheme()).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    const first = renderHook(() => useTheme());
    const second = renderHook(() => useTheme());
    expect(first.result.current.theme).toBe('light');
    expect(second.result.current.theme).toBe('light');

    act(() => {
      first.result.current.toggleTheme();
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('mm_theme')).toBe('dark');
    expect(second.result.current.theme).toBe('dark');
  });

  it('features the sensor with highest anomalous deviation above normal sensors', () => {
    const data: ReadingsResp = {
      pump: { id: 'Pump-02', name: 'Utama', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'waspada' }, open_work_orders: 0, open_case: null },
      sensors: [
        { key: 'PS1', name: 'Tekanan', unit: 'bar' },
        { key: 'TS1', name: 'Suhu oli', unit: '°C' },
        { key: 'VS1', name: 'Getaran', unit: 'mm/s' },
      ],
      nominal: { PS1: 160, TS1: 40, VS1: 1.2 },
      readings: [
        { ts: 1, PS1: 160, TS1: 42, VS1: 1.2 },
        { ts: 2, PS1: 161, TS1: 52, VS1: 1.22 },
      ],
      status: null,
      components: {},
    };
    const { container } = render(<SensorChart data={data} />);
    const featured = container.querySelector('.chart-featured');
    expect(featured).toBeTruthy();
    expect(featured?.textContent).toContain('Suhu oli');
    expect(featured?.textContent).toContain('+30% dari kondisi sehat');
    expect(featured?.textContent).toContain('Saat sehat 40 °C');
    expect(screen.getByRole('img', { name: 'Grafik Tekanan' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Grafik Getaran' })).toBeTruthy();
  });
});
