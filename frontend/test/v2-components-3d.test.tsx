import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import FacilityMap from '../src/components/FacilityMap';
import { queryClient } from '../src/queryClient';
import type { AssetComponentDetail, AssetComponentSummary, Overview } from '../src/types';

vi.mock('../src/components/FacilityScene', () => ({
  default: ({
    pumps,
    selected,
    exploded,
    components,
    onSelect,
    onSelectComponent,
  }: {
    pumps: Overview['pumps'];
    selected: string | null;
    exploded?: boolean;
    components?: AssetComponentSummary[];
    onSelect: (id: string) => void;
    onSelectComponent?: (id: string) => void;
  }) => (
    <div data-testid="mock-scene" data-selected={selected ?? ''} data-exploded={String(!!exploded)}>
      {pumps.map((p) => (
        <button key={p.id} type="button" onClick={() => onSelect(p.id)}>
          3D:{p.id}
        </button>
      ))}
      {exploded && components?.map((c) => (
        <button key={c.id} type="button" onClick={() => onSelectComponent?.(c.id)}>
          3D-COMP:{c.id}
        </button>
      ))}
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
      status: { state: 'waspada', label: 'valve', confidence: 0.78 },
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
    component_key: 'valve',
    name: 'Katup Proporsional 4/3',
    installed_part_number: 'VLV-PR55-02',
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
  {
    id: 'Pump-03:pump',
    pump_id: 'Pump-03',
    pump_name: 'HPU Pengepres Logam',
    pump_model: 'HPU-55',
    pump_location: 'Fabrikasi, Area B',
    component_key: 'pump',
    name: 'Pompa Hidrolik Utama',
    installed_part_number: 'PMP-AX55-01',
    spec_summary: 'Axial piston pump',
    confirmed_part_number: null,
    display_state: 'abu-abu',
    status_icon: '◆',
    status_text: 'Data sensor kedaluwarsa (720 dtk lalu); tidak dapat dinyatakan normal.',
    status_source: 'rule',
    fault_type: 'Tidak ada indikasi gangguan',
    severity: null,
    severity_label: 'Data kedaluwarsa',
    model_confidence: null,
    confidence_disclaimer: 'Keyakinan prediksi model ML — bukan persentase kerusakan fisik komponen.',
    technician_confirmation: 'unconfirmed',
    data_quality: 'stale',
    data_age_sec: 720,
    last_checked_at: new Date(Date.now() - 720_000).toISOString(),
  },
];

const valveDetailFixture: AssetComponentDetail = {
  ...componentsFixture[0],
  representative_visual_notice: 'Visualisasi representatif (bukan model CAD internal detail).',
  sensor_evidence: { timestamp: new Date().toISOString(), readings: { PS1: 145.2, FS1: 6.1 }, nominal: { PS1: 160, FS1: 6.5 } },
  manual_references: [{ citation: 'Katup Proporsional, bagian 4.1', heading: 'Respons lambat', excerpt: 'Periksa kumparan 24VDC.', score: 0.85 }],
  maintenance_history: [],
  compatible_parts: [],
  stock_availability: { part_id: 'SP-002', part_number: 'COIL-PR24-55', name: 'Kumparan katup proporsional', location: 'Gudang A-2', physical_stock: 0, reserved_stock: 0, available_stock: 0, min_stock: 1 },
  latest_verification: null,
  allowed_actions: [{ id: 'verify', label: 'Catat pemeriksaan teknis', allowed: true }],
};

describe('v2 3D Exploded View & Component Detail (AC-1, AC-2, AC-3, AC-4)', () => {
  it('opens exploded view and opens identical component detail from both 3D selection and fallback list', async () => {
    vi.spyOn(api, 'components').mockResolvedValue(componentsFixture);
    const detailSpy = vi.spyOn(api, 'componentDetail').mockResolvedValue(valveDetailFixture);

    let selectedId: string | null = 'Pump-03';
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <FacilityMap
          ov={overviewFixture}
          selected={selectedId}
          onSelect={(id) => { selectedId = id; }}
          onOpenCase={vi.fn()}
          onOpenUnit={vi.fn()}
        />
      </QueryClientProvider>,
    );

    // Representative visualization notice is visible
    expect(screen.getAllByText(/Visualisasi representatif/i).length).toBeGreaterThan(0);

    // Click "Lihat Komponen" -> exploded view activates
    const explodeBtn = await screen.findByRole('button', { name: /Lihat Komponen/i });
    fireEvent.click(explodeBtn);
    await waitFor(() => expect(screen.getByTestId('mock-scene').getAttribute('data-exploded')).toBe('true'));
    expect(screen.getByRole('button', { name: /Kembalikan susunan/i })).toBeTruthy();

    // AC-2: Click component in 3D scene -> opens ComponentDetailPanel by stable ID
    const comp3dBtn = await screen.findByRole('button', { name: '3D-COMP:Pump-03:valve' });
    fireEvent.click(comp3dBtn);

    await waitFor(() => expect(detailSpy).toHaveBeenCalledWith('Pump-03:valve', expect.any(AbortSignal)));
    expect(await screen.findByText(/VLV-PR55-02/)).toBeTruthy();
    expect(screen.getByText(/bukan persentase kerusakan fisik komponen/i)).toBeTruthy();
    expect(screen.getByText(/Belum dikonfirmasi teknisi/i)).toBeTruthy();

    // Close and select the same component via the fallback component list -> same stable ID!
    fireEvent.click(screen.getByRole('button', { name: /Tutup komponen/i }));
    const listBtn = screen.getByRole('button', { name: /Katup Proporsional 4\/3/i });
    fireEvent.click(listBtn);
    expect(await screen.findByText(/VLV-PR55-02/)).toBeTruthy();

    // AC-3: Stale component in list displays abu-abu badge (not hijau/normal)
    expect(screen.getByRole('button', { name: /Pompa Hidrolik Utama/i }).textContent).toContain('abu-abu');

    rerender(<div />);
  });
});
