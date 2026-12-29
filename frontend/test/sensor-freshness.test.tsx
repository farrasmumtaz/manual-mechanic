import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { HeroReadouts } from '../src/components/ControlDeck';
import Dashboard from '../src/components/Dashboard';
import ExplodedCalloutOverlay from '../src/components/ExplodedCalloutOverlay';
import SensorDetailPanel from '../src/components/SensorDetailPanel';
import UnitInspector from '../src/components/UnitInspector';
import { MachineLabelContent } from '../src/components/MachineLabel';
import { freshnessOf } from '../src/components/ui';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import { SENSORS_3D } from '../src/scene/hydraulicConfig';
import { useHydraulicMlData } from '../src/scene/useHydraulicMlData';
import type { Overview, Pump, PumpStatus, ReadingsResp } from '../src/types';

const OLD = 'data sensor kedaluwarsa (terakhir 2 jam lalu)', FUTURE = 'waktu pencatatan sensor tidak valid';
const stale = (stale_reason: string): PumpStatus => ({ state: 'tidak ada data', stale: true, stale_reason });
const NORMAL = { state: 'normal', components: Object.fromEntries(['pump', 'valve', 'cooler', 'accumulator'].map((key) => [key, { level: 0, severity: 0, confidence: 0.9, p_degraded: 0.1, probs: {} }])) } as unknown as PumpStatus;
const pump = (status: PumpStatus) => ({ id: 'Pump-01', name: 'Utama', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status, open_work_orders: 0, open_case: null });
const readings = (status: PumpStatus): ReadingsResp => ({
  pump: pump(status), sensors: [{ key: 'PS1', name: 'Tekanan', unit: 'bar' }], nominal: { PS1: 160 }, nominal_features: { PS1_mean: 160 }, latest_features: { PS1_mean: 160 },
  latest_ts: 1_700_000_000, readings: [{ ts: 1_700_000_000, PS1: 160 }], status, components: {},
}) as unknown as ReadingsResp;
const sensorsFor = (status: PumpStatus | null) => renderHook(() => useHydraulicMlData(status, readings(status ?? NORMAL))).result.current.sensors;
const ps1 = SENSORS_3D.find((sensor) => sensor.key === 'PS1')!;
const overview = (status: PumpStatus) => ({ pumps: [pump(status)], fault_labels: {}, tick_seconds: 10 }) as unknown as Overview;

afterEach(async () => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); await act(() => setLanguage('id')); });

describe('data that is not the condition now', () => {
  it.each([['old', stale(OLD)], ['from the future', stale(FUTURE)], ['suspect', { state: 'sensor', suspect: ['TS1'] } as PumpStatus], ['not known yet', null]])('never colours a sensor as normal when the data is %s', (_case, status) => {
    expect(sensorsFor(status)[ps1.id].status).toBe('unavailable');
  });
  it('still colours a sensor as normal when the data is fresh', () => expect(sensorsFor(NORMAL)[ps1.id].status).toBe('normal'));

  it.each([[OLD], [FUTURE]])('gives the reason in the sensor panel, and compares nothing (%s)', (reason) => {
    const status = stale(reason), { container } = render(<SensorDetailPanel sensor={sensorsFor(status)[ps1.id]} pumpId="Pump-01" pumpStatus={status} onClose={vi.fn()} />);
    expect(container.textContent).toContain(`Bukan kondisi sekarang: ${reason}.`);
    expect(container.textContent).not.toMatch(/dekat dengan saat mesin sehat|Simpangan baku sekarang/);
    expect(screen.queryByText('Sekarang')).toBeNull();
    expect(screen.getByText('Pembacaan terakhir')).toBeTruthy();
  });
  it('keeps the comparison for fresh data', () => {
    render(<SensorDetailPanel sensor={sensorsFor(NORMAL)[ps1.id]} pumpId="Pump-01" pumpStatus={NORMAL} onClose={vi.fn()} />);
    expect(screen.getByText('Sekarang')).toBeTruthy();
    expect(screen.getByText('Nilainya dekat dengan saat mesin sehat.')).toBeTruthy();
  });

  it('calls a wrong clock invalid, not old', () => {
    expect(freshnessOf(stale(FUTURE))).toBe('invalid');
    expect(freshnessOf(stale(OLD))).toBe('stale');
  });

  it.each([[stale(OLD), OLD], [stale(FUTURE), FUTURE], [{ state: 'sensor' } as PumpStatus, 'nilai sensornya tidak masuk akal'], [{ state: 'ml_error' } as PumpStatus, 'pemeriksaan otomatis sedang tidak tersedia']])('says why beside the numbers over the scene and in the unit card', async (status, reason) => {
    vi.spyOn(api, 'readings').mockResolvedValue(readings(status));
    const { container } = render(<><HeroReadouts ov={overview(status)} id="Pump-01" /><UnitInspector ov={overview(status)} id="Pump-01" onOpenUnit={vi.fn()} onOpenCase={vi.fn()} /></>);
    await screen.findByLabelText('Bacaan terakhir Pump-01');
    expect(container.querySelector('.hero-readout-note')!.textContent).toContain(reason);
    expect(container.querySelector('.inspector-note')!.textContent).toContain(`${reason}.`);
  });

  it.each([[OLD, 'Data kedaluwarsa', 'Data lama'], [FUTURE, 'Data tidak valid', 'Data tidak valid']])('names the same state in the page title and on the map (%s)', async (reason, name, short) => {
    const status = stale(reason);
    vi.spyOn(api, 'readings').mockResolvedValue(readings(status)); vi.spyOn(api, 'components').mockResolvedValue([]); vi.spyOn(api, 'workOrders').mockResolvedValue([]);
    const { container } = render(<><Dashboard ov={overview(status)} canManage={false} selected="Pump-01" onSelect={vi.fn()} onOpenCase={vi.fn()} flash={vi.fn()} refresh={vi.fn()} /><MachineLabelContent pump={pump(status) as Pump} hovered={false} active={false} dimmed={false} onSelect={vi.fn()} /></>);
    await screen.findByText('Data sensor');
    expect(container.querySelector('.page-head .badge')!.textContent).toContain(name);
    expect(screen.getByRole('button', { name: `Pump-01, ${name}` }).textContent).toContain(short);
  });

  it('says why beside the sensor chart of the machine page', async () => {
    const status = stale(OLD);
    vi.spyOn(api, 'readings').mockResolvedValue(readings(status)); vi.spyOn(api, 'components').mockResolvedValue([]); vi.spyOn(api, 'workOrders').mockResolvedValue([]);
    render(<Dashboard ov={overview(status)} canManage={false} selected="Pump-01" onSelect={vi.fn()} onOpenCase={vi.fn()} flash={vi.fn()} refresh={vi.fn()} />);
    const card = (await screen.findByText('Data sensor')).closest('.card')!;
    expect(card.textContent).toContain(`Bukan kondisi sekarang: ${OLD}.`);
  });

  it('labels an old value in the opened 3D view instead of showing it as a reading', () => {
    const anchor = { id: ps1.id, kind: 'sensor' as const, x: 200, y: 200, side: 'right' as const };
    const text = (status: PumpStatus) => {
      const { container, unmount } = render(<ExplodedCalloutOverlay projection={{ width: 1200, height: 700, anchors: [anchor] } as never} partsState={{}} sensorsState={sensorsFor(status)} activeSensorGroup={ps1.group} selectedItem={null as never} onSelectItem={vi.fn()} />);
      const value = container.querySelector('.callout-val')!.textContent; unmount(); return value;
    };
    expect(text(NORMAL)).toMatch(/160/);
    expect(text(stale(OLD))).toBe('Data lama');
    expect(text(stale(FUTURE))).toBe('Data tidak valid');
  });
});
