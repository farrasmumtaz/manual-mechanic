import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FacilityMap from '../src/components/FacilityMap';
import { api } from '../src/api';
import type { Overview, Pump } from '../src/types';

vi.mock('../src/components/FacilityScene', () => ({ default: ({ zoom, rotation, tilt, selectedItem, onSelectItem, focusSelected, zone, onSelectZone }: { zone: string | null; onSelectZone: (id: 'warehouse') => void; zoom: number; rotation: number; tilt: number; selectedItem: { id: string } | null; onSelectItem: (item: { kind: 'part'; id: string }) => void; focusSelected: boolean }) => <div data-testid="scene" data-tilt={Math.round(tilt)} data-item={selectedItem?.id ?? ''} onClick={() => onSelectItem({ kind: 'part', id: 'comp_pump' })} data-zoom={zoom} data-rotation={rotation} data-focus-selected={String(focusSelected)} data-zone={zone ?? ''} onDoubleClick={() => onSelectZone('warehouse')}>Peta tersedia</div> }));
afterEach(cleanup);

it('selects an actual unit and keeps its unavailable status and case accessible', () => {
  const pumps: Pump[] = [
    { id: 'Pump-01', name: 'Press', location: 'A', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null },
    { id: 'Pump-02', name: 'Injeksi', location: 'B', model: 'HPU', criticality: 'tinggi', status: { state: 'ml_error' }, open_work_orders: 2, open_case: 'C-002' },
  ];
  const ov: Overview = { pumps, auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: false }, fault_labels: {} };
  const select = vi.fn();
  const openCase = vi.fn();
  const openUnit = vi.fn();
  const view = render(<FacilityMap ov={ov} selected={null} onSelect={select} onOpenCase={openCase} onOpenUnit={openUnit} />);
  expect(screen.queryByText('Mesin terpilih')).toBeNull();
  fireEvent.click(screen.getByText('Pilih dari daftar mesin'));
  const list = screen.getByLabelText('Pilih mesin pada peta');
  fireEvent.click(within(list).getByRole('button', { name: /Pump-02/ }));
  expect(select).toHaveBeenCalledWith('Pump-02');
  view.rerender(<FacilityMap ov={ov} selected="Pump-02" onSelect={select} onOpenCase={openCase} onOpenUnit={openUnit} />);
  expect(within(list).getByRole('button', { name: /Pump-02/ }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('C-002')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Buka masalah' }));
  expect(openCase).toHaveBeenCalledWith('C-002');
  fireEvent.click(screen.getByRole('button', { name: 'Lihat detail mesin' }));
  expect(openUnit).toHaveBeenCalledWith('Pump-02');
  const updated = { ...ov, pumps: [pumps[0], { ...pumps[1], status: { state: 'kritis' as const, label: 'pump', confidence: 0.82 } }], ml: { ok: true }, fault_labels: { pump: 'Kebocoran pompa' } };
  view.rerender(<FacilityMap ov={updated} selected="Pump-02" onSelect={select} onOpenCase={openCase} onOpenUnit={openUnit} />);
  expect(within(list).getByRole('button', { name: /Pump-02 Kritis/ })).toBeTruthy();
  expect(screen.getByText('Pompa hidrolik bocor di dalam')).toBeTruthy();
  expect(screen.getByText('Dugaan kuat')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
  expect(select).toHaveBeenCalledWith(null);
});

it('zooms relative to the fitted view and resets the selection', async () => {
  const pump: Pump = { id: 'Pump-01', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  const select = vi.fn();
  render(<FacilityMap ov={ov} updated={1700000000000} selected="Pump-01" onSelect={select} onOpenCase={() => {}} onOpenUnit={() => {}} />);
  expect(screen.getByText('Pembaruan terakhir:').querySelector('time')?.dateTime).toBe(new Date(1700000000000).toISOString());
  const scene = await screen.findByTestId('scene');
  expect(scene.getAttribute('data-zoom')).toBe('2');
  fireEvent.click(screen.getByRole('button', { name: 'Perbesar peta' }));
  expect(Number(scene.getAttribute('data-zoom'))).toBeGreaterThan(2);
  fireEvent.click(screen.getByRole('button', { name: 'Putar peta ke kanan 90 derajat' }));
  expect(scene.getAttribute('data-rotation')).toBe('1');
  expect(screen.getByText('Arah tampilan 90 derajat.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reset tampilan' }));
  expect(scene.getAttribute('data-zoom')).toBe('1');
  expect(scene.getAttribute('data-rotation')).toBe('0');
  expect(scene.getAttribute('data-focus-selected')).toBe('false');
  expect(select).not.toHaveBeenCalled();
  expect(screen.getByText('Mesin terpilih')).toBeTruthy();
});

it('starts analysis for a selected unit without a case and displays its status flags', async () => {
  const pump: Pump = { id: 'Pump-01', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'kritis', flags: ['Tekanan rendah'] }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  const diagnose = vi.spyOn(api, 'diagnose').mockResolvedValue({ id: 'C-003' } as Awaited<ReturnType<typeof api.diagnose>>);
  const open = vi.fn();
  render(<FacilityMap ov={ov} selected="Pump-01" onSelect={() => {}} onOpenCase={open} onOpenUnit={() => {}} />);
  expect(screen.getByText(/Tekanan rendah/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Periksa mesin ini' }));
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  fireEvent.click(screen.getByRole('button', { name: 'Mulai pemeriksaan' }));
  expect(await screen.findByRole('button', { name: 'Periksa mesin ini' })).toBeTruthy();
  expect(diagnose).toHaveBeenCalledWith('Pump-01', '', false, 'tidak_ada');
  expect(open).toHaveBeenCalledWith('C-003');
  diagnose.mockRestore();
});

it('shows analysis progress and finishes cleanly under React StrictMode', async () => {
  const pump: Pump = { id: 'Pump-02', name: 'Injeksi', location: 'Produksi', model: 'HPU-75', criticality: 'tinggi', status: { state: 'kritis', flags: ['Pendingin lambat'] }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  let resolveDiagnose!: (val: Awaited<ReturnType<typeof api.diagnose>>) => void;
  const diagnose = vi.spyOn(api, 'diagnose').mockImplementation(() => new Promise((res) => { resolveDiagnose = res; }));
  const open = vi.fn();

  render(
    <StrictMode>
      <FacilityMap ov={ov} selected="Pump-02" onSelect={() => {}} onOpenCase={open} onOpenUnit={() => {}} />
    </StrictMode>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Periksa mesin ini' }));
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  fireEvent.click(screen.getByRole('button', { name: 'Mulai pemeriksaan' }));
  expect(await screen.findByRole('status', { name: 'Pemeriksaan Pump-02' })).toBeTruthy();
  expect(screen.getByText('Sistem sedang memeriksa Pump-02.')).toBeTruthy();

  resolveDiagnose({ id: 'C-0999' } as Awaited<ReturnType<typeof api.diagnose>>);
  await waitFor(() => expect(open).toHaveBeenCalledWith('C-0999'));
  expect(screen.queryByRole('status', { name: 'Pemeriksaan Pump-02' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Periksa mesin ini' })).toBeTruthy();
  diagnose.mockRestore();
});

it('tilts the view up and down within limits and resets it', async () => {
  const pump: Pump = { id: 'Pump-01', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  render(<FacilityMap ov={ov} selected={null} onSelect={() => {}} onOpenCase={() => {}} onOpenUnit={() => {}} />);
  const scene = await screen.findByTestId('scene');
  expect(scene.getAttribute('data-tilt')).toBe('38');
  for (let i = 0; i < 6; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Lihat peta dari lebih atas' }));
  expect(scene.getAttribute('data-tilt')).toBe('88');
  for (let i = 0; i < 9; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Lihat peta dari lebih bawah' }));
  expect(scene.getAttribute('data-tilt')).toBe('15');
  fireEvent.click(screen.getByRole('button', { name: 'Reset tampilan' }));
  expect(scene.getAttribute('data-tilt')).toBe('38');
});

it('shows a clicked part on its own and brings the whole machine back with the button', async () => {
  const pump: Pump = { id: 'Pump-01', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  render(<FacilityMap ov={ov} selected="Pump-01" onSelect={() => {}} onOpenCase={() => {}} onOpenUnit={() => {}} />);
  const scene = await screen.findByTestId('scene');
  expect(screen.getByRole('toolbar', { name: 'Pilih sensor yang ditampilkan' })).toBeTruthy();
  fireEvent.click(scene);
  expect(screen.getByRole('group', { name: 'Bagian yang ditampilkan' }).textContent).toContain('Hanya menampilkan Pompa hidrolik');
  expect(screen.queryByRole('toolbar', { name: 'Pilih sensor yang ditampilkan' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Tampilkan semua bagian' }));
  expect(scene.getAttribute('data-item')).toBe('');
  expect(screen.getByRole('toolbar', { name: 'Pilih sensor yang ditampilkan' })).toBeTruthy();
});

it('shows the same part alone when it is picked from the text list', async () => {
  const pump: Pump = { id: 'Pump-09', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  const list = vi.spyOn(api, 'components').mockResolvedValue([{ id: 'Pump-09:valve', name: 'Katup proporsional', ml_target: 'valve', display_state: 'hijau' }] as unknown as Awaited<ReturnType<typeof api.components>>);
  const detail = vi.spyOn(api, 'componentDetail').mockReturnValue(new Promise(() => {}));
  render(<FacilityMap ov={ov} selected="Pump-09" onSelect={() => {}} onOpenCase={() => {}} onOpenUnit={() => {}} />);
  const scene = await screen.findByTestId('scene');
  const button = await screen.findByRole('button', { name: /Katup proporsional/ });
  fireEvent.click(button);
  expect(scene.getAttribute('data-item')).toBe('comp_valve');
  expect(button.getAttribute('aria-pressed')).toBe('true');
  list.mockRestore(); detail.mockRestore();
});

it('moves to a room, and goes back when it is chosen again, reset, or a machine is opened', async () => {
  const pump: Pump = { id: 'Pump-01', name: 'Press', location: 'Produksi', model: 'HPU', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null };
  const ov: Overview = { pumps: [pump], auto: false, llm_available: false, llm_model: null, db: 'test', tick_seconds: 3, simulator: false, ml: { ok: true }, fault_labels: {} };
  const map = (selected: string | null) => <FacilityMap ov={ov} selected={selected} onSelect={() => {}} onOpenCase={() => {}} onOpenUnit={() => {}} />;
  const view = render(map(null));
  const scene = await screen.findByTestId('scene');
  const zone = () => scene.getAttribute('data-zone');
  fireEvent.doubleClick(scene);
  expect(zone()).toBe('warehouse');
  expect(Number(scene.getAttribute('data-zoom'))).toBeGreaterThan(1);
  expect(screen.getByText('Peta menampilkan Gudang.')).toBeTruthy();
  fireEvent.doubleClick(scene);
  expect([zone(), scene.getAttribute('data-zoom')]).toEqual(['', '1']);
  fireEvent.doubleClick(scene);
  fireEvent.click(screen.getByRole('button', { name: 'Reset tampilan' }));
  expect(zone()).toBe('');
  fireEvent.doubleClick(scene);
  view.rerender(map('Pump-01'));
  expect(zone()).toBe('');
});
