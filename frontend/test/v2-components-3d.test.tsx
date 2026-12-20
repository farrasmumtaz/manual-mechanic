import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import FacilityMap from '../src/components/FacilityMap';
import { queryClient } from '../src/queryClient';
import type { AssetComponentDetail, AssetComponentSummary, Overview, ReadingsResp } from '../src/types';

vi.mock('../src/components/FacilityScene', () => ({
  default: ({
    pumps,
    selected,
    explosionPhase,
    onSelect,
    onRequestClose,
    onSelectItem,
  }: {
    pumps: Overview['pumps'];
    selected: string | null;
    explosionPhase?: string;
    onSelect: (id: string) => void;
    onRequestClose?: () => void;
    onSelectItem?: (item: { kind: 'part' | 'sensor'; id: string }) => void;
  }) => (
    <div data-testid="mock-scene" data-selected={selected ?? ''} data-phase={explosionPhase ?? 'overview'}>
      {pumps.map((p) => (
        <button key={p.id} type="button" onClick={() => onSelect(p.id)}>
          3D:{p.id}
        </button>
      ))}
      <button type="button" onClick={() => onSelectItem?.({ kind: 'part', id: 'comp_valve' })}>
        3D-PART:comp_valve
      </button>
      <button type="button" onClick={() => onSelectItem?.({ kind: 'sensor', id: 'sensor_PS1' })}>
        3D-SENSOR:sensor_PS1
      </button>
      <button type="button" onClick={() => onRequestClose?.()}>
        3D-EMPTY-BG
      </button>
    </div>
  ),
}));

const overviewFixture: Overview = {
  pumps: [
    {
      id: 'Pump-03',
      name: 'HPU Pengepres Logam',
      location: 'Fabrikasi, Area B',
      model: 'HPU-55',
      criticality: 'sedang',
      status: {
        state: 'waspada',
        label: 'valve',
        confidence: 0.78,
        components: {
          pump: { level: 0, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '0': 0.95 } },
          valve: { level: 80, severity: 0.667, confidence: 0.78, p_degraded: 0.78, probs: { '80': 0.78 } },
          cooler: { level: 100, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '100': 0.95 } },
          accumulator: { level: 130, severity: 0, confidence: 0.95, p_degraded: 0.05, probs: { '130': 0.95 } },
        },
      },
      open_work_orders: 0,
      open_case: null,
    },
  ],
  auto: true,
  llm_available: false,
  llm_model: null,
  db: 'postgres/prisma',
  tick_seconds: 3,
  simulator: true,
  ml: { ok: true, source: 'uci_real' },
  fault_labels: { valve: 'Katup proporsional lambat/aus', pump: 'Kebocoran internal pompa' },
};

const componentsFixture: AssetComponentSummary[] = [
  {
    id: 'Pump-03:valve',
    pump_id: 'Pump-03',
    pump_name: 'HPU Pengepres Logam',
    pump_model: 'HPU-55',
    pump_location: 'Fabrikasi, Area B',
    component_key: 'valve', position_code: 'valve', component_role: 'control_valve', ml_target: 'valve',
    pump_manufacturer: null, pump_configuration_code: null, pump_identity_source: 'Simulasi', is_demo: true,
    manufacturer: null, model: null, series: null, identity_source: 'Simulasi', identity_status: 'simulated',
    name: 'Katup Proporsional 4/3',
    installed_part_number: null,
    spec_summary: 'Proportional valve',
    confirmed_part_number: null,
    display_state: 'kuning',
    status_icon: '▲',
    status_text: 'Indikasi awal gangguan oleh model ML; belum terkonfirmasi sebagai kerusakan pasti.',
    status_source: 'model',
    fault_type: 'Katup proporsional lambat/aus',
    severity: 0.667,
    severity_label: 'Indikasi gangguan (belum terkonfirmasi)',
    model_confidence: 0.78,
    confidence_disclaimer: 'Keyakinan prediksi model ML — bukan persentase kerusakan fisik komponen.',
    technician_confirmation: 'unconfirmed',
    data_quality: 'fresh',
    data_age_sec: 4,
    last_checked_at: new Date().toISOString(),
  },
];

const valveDetailFixture: AssetComponentDetail = {
  ...componentsFixture[0],
  representative_visual_notice: 'Visualisasi representatif (bukan model CAD internal detail).',
  sensor_evidence: { timestamp: new Date().toISOString(), readings: { PS1: 145.2, FS1: 6.1 }, nominal: { PS1: 160, FS1: 6.5 } },
  manual_references: [{ citation: 'Katup Proporsional, bagian 4.1', heading: 'Respons lambat', excerpt: 'Periksa kumparan 24VDC.', score: 0.85, scope: 'general' }],
  maintenance_history: [],
  compatible_parts: [],
  stock_availability: { part_id: 'SP-002', part_number: 'COIL-PR24-55', name: 'Kumparan katup proporsional', location: 'Gudang A-2', physical_stock: 0, reserved_stock: 0, available_stock: 0, min_stock: 1 },
  latest_verification: null,
  allowed_actions: [{ id: 'verify', label: 'Catat pemeriksaan teknis', allowed: true }],
};

const readingsFixture: ReadingsResp = {
  pump: overviewFixture.pumps[0],
  sensors: [{ key: 'PS1', name: 'Tekanan PS1', unit: 'bar' }],
  nominal: { PS1: 160 },
  nominal_features: { PS1_mean: 160, PS1_std: 4.1 },
  latest_features: { PS1_mean: 145.2, PS1_std: 6.4 },
  latest_ts: Date.now() / 1000,
  readings: [{ ts: Date.now() / 1000, PS1: 145.2 }],
  status: overviewFixture.pumps[0].status,
  components: {},
};

describe('v2 Auto-Explode 3D & 17-Sensor Inspection', () => {
  it('auto-explodes without a separate button, opens component & sensor panels, and supports Esc close', async () => {
    vi.spyOn(api, 'components').mockResolvedValue(componentsFixture);
    vi.spyOn(api, 'readings').mockResolvedValue(readingsFixture);
    const detailSpy = vi.spyOn(api, 'componentDetail').mockResolvedValue(valveDetailFixture);
    const onSelect = vi.fn();

    render(
      <QueryClientProvider client={queryClient}>
        <FacilityMap
          ov={overviewFixture}
          selected="Pump-03"
          onSelect={onSelect}
          onOpenCase={vi.fn()}
          onOpenUnit={vi.fn()}
        />
      </QueryClientProvider>,
    );

    // No "Lihat Komponen" button should exist
    expect(screen.queryByRole('button', { name: /Lihat Komponen/i })).toBeNull();

    // Skip animation jumps immediately to exploded phase
    fireEvent.click(screen.getByRole('button', { name: /Lewati animasi/i }));
    await waitFor(() => expect(screen.getByTestId('mock-scene').getAttribute('data-phase')).toBe('exploded'));

    // Click 3D component -> opens ComponentDetailPanel
    fireEvent.click(screen.getByRole('button', { name: '3D-PART:comp_valve' }));
    await waitFor(() => expect(detailSpy).toHaveBeenCalledWith('Pump-03:valve', expect.any(AbortSignal)));
    expect((await screen.findAllByText('Belum teridentifikasi')).length).toBeGreaterThan(0);

    // Click 3D sensor -> opens SensorDetailPanel with ML mean/std & unit
    fireEvent.click(screen.getByRole('button', { name: '3D-SENSOR:sensor_PS1' }));
    expect(await screen.findByRole('heading', { name: 'Tekanan keluaran pompa (PS1)' })).toBeTruthy();
    expect(screen.getAllByText(/145.2 bar/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/6.4 bar/i)).toBeTruthy();

    // Esc triggers closing (immediate since skipAnimation is active)
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
