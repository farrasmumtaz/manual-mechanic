import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import ControlDeck from '../src/components/ControlDeck';
import UnitInspector from '../src/components/UnitInspector';
import { StateBadge, freshnessOf } from '../src/components/ui';
import { queryClient } from '../src/queryClient';
import type { Case, Overview, PumpStatus } from '../src/types';

const overview = (status: PumpStatus): Overview => ({
  pumps: [{ id: 'Pump-03', name: 'HPU', location: 'Area B', model: 'HPU-55', criticality: 'sedang', status, open_work_orders: 0, open_case: null }],
  auto: false, llm_available: false, llm_model: null, db: 'postgres/prisma', tick_seconds: 3, simulator: false, ml: { ok: true, source: 'uci_real' }, fault_labels: {},
});
const kase = (extra: Partial<Case>): Case => ({ id: 'C-0001', pump_id: 'Pump-03', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.7, risk: 'tinggi', summary: null, created_at: 1, mode: 'auto', ...extra });

beforeEach(() => { queryClient.clear(); });
afterEach(() => vi.restoreAllMocks());

const noReadings = () => vi.spyOn(api, 'readings').mockResolvedValue({ pump: overview({ state: 'normal' }).pumps[0], sensors: [], nominal: {}, readings: [], status: null, components: {} });
const deck = (ov: Overview) => <ControlDeck ov={ov} focusId={null} onOpenCase={() => {}} onOpenCases={() => {}} onSelect={() => {}} onOpenBoard={() => {}} />;

describe('Kartu ruang kendali', () => {
  it('menyebut keyakinan model, bukan persentase kerusakan', async () => {
    vi.spyOn(api, 'cases').mockResolvedValue([kase({})]);
    noReadings();
    render(deck(overview({ state: 'kritis', label: 'pump', confidence: 0.82 })));
    expect(screen.getByText('perlu tindakan')).toBeTruthy();
    expect(screen.getByText('Dugaan kuat')).toBeTruthy();
    expect(screen.getByText(/bukan persentase kerusakan/)).toBeTruthy();
    expect(await screen.findByText('Supervisor')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Buka C-0001' })).toBeTruthy();
  });

  it('data kedaluwarsa tidak dinilai sebagai dugaan', async () => {
    vi.spyOn(api, 'cases').mockResolvedValue([]);
    noReadings();
    render(deck(overview({ state: 'kritis', label: 'pump', confidence: 0.9, stale: true, stale_reason: 'terakhir 3 hari lalu' })));
    expect(screen.getByText('Belum bisa dinilai')).toBeTruthy();
    expect(screen.queryByText('Dugaan kuat')).toBeNull();
    expect(screen.queryByText(/Keyakinan model \d/)).toBeNull();
  });
});

describe('Status data', () => {
  it('stale, invalid, dan missing tidak pernah tampil hijau', () => {
    expect(freshnessOf({ state: 'normal', stale: true })).toBe('stale');
    expect(freshnessOf({ state: 'sensor' })).toBe('invalid');
    expect(freshnessOf({ state: 'tidak ada data' })).toBe('missing');
    expect(freshnessOf(null)).toBe('missing');
    const { container } = render(<StateBadge state="normal" stale />);
    expect(container.querySelector('.b-stale')).toBeTruthy();
    expect(container.querySelector('.b-ok')).toBeNull();
  });

  it('inspektur menahan dugaan saat data tidak baru', async () => {
    vi.spyOn(api, 'readings').mockResolvedValue({ pump: overview({ state: 'normal' }).pumps[0], sensors: [], nominal: {}, readings: [], status: null, components: {} });
    render(<UnitInspector ov={overview({ state: 'kritis', label: 'pump', confidence: 0.9, stale: true })} id="Pump-03" onOpenUnit={() => {}} onOpenCase={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Tidak dinilai')).toBeTruthy();
    expect(screen.queryByText(/Keyakinan model/)).toBeNull();
  });
});
