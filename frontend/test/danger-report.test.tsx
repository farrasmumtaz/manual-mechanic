import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Chat from '../src/components/Chat';
import ConnectionStatus from '../src/components/ConnectionStatus';
import DangerReport, { HAZARDS } from '../src/components/DangerReport';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import SessionGate from '../src/SessionGate';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const WARNING = 'Tanda bahaya dilaporkan: hentikan mesin sekarang lewat tombol darurat, jauhkan orang, putuskan listrik bila aman, dan panggil teknisi.';
const FAILED = 'Eskalasi gagal disimpan. Hubungi supervisor atau teknisi senior secara langsung.';
const result = (recorded: boolean | null, case_id: string | null = null) => ({ reply: WARNING, danger_report: [{ recorded, case_id, pump_id: 'Pump-01' }] });
let fetch: ReturnType<typeof vi.fn>;
beforeEach(() => { fetch = vi.fn(); vi.stubGlobal('fetch', fetch); Element.prototype.scrollIntoView = vi.fn(); sessionStorage.clear(); });
afterEach(async () => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await act(() => setLanguage('id')); });

const open = () => { render(<DangerReport units={['Pump-01', 'Pump-02']} onOpenCase={vi.fn()} onSent={vi.fn()} />); fireEvent.click(screen.getByRole('button', { name: 'Laporkan bahaya' })); };
const fill = () => {
  fireEvent.change(screen.getByLabelText('Apa yang terjadi?'), { target: { value: 'api_asap' } });
  fireEvent.change(screen.getByLabelText('Mesin'), { target: { value: 'Pump-01' } });
  fireEvent.change(screen.getByLabelText('Catatan, boleh kosong'), { target: { value: 'dekat panel' } });
};
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Kirim laporan bahaya' }));
const kept = () => expect((screen.getByLabelText('Catatan, boleh kosong') as HTMLInputElement).value).toBe('dekat panel');

it('tetap memberi arahan bahaya saat aplikasi tidak bisa dimuat karena server gagal', async () => {
  queryClient.clear();
  fetch.mockImplementation(async () => json({ message: 'Layanan sementara tidak tersedia.' }, 503));
  render(<SessionGate>{() => <p>aplikasi</p>}</SessionGate>);
  expect(await screen.findByText(/^Bila ada bahaya, hentikan mesin/, {}, { timeout: 4000 })).toBeTruthy();
});

describe('tombol Laporkan bahaya', () => {
  it('memakai jenis bahaya yang sama dengan server', () => {
    const list = /DANGER_KINDS = \[([^\]]+)\]/.exec(readFileSync('../backend/src/agent/danger.ts', 'utf8'))![1].match(/\w+/g)!;
    expect(Object.keys(HAZARDS).sort()).toEqual([...list, 'tidak_yakin'].sort());
  });

  it('menggambar form di luar bilah atas, karena backdrop-filter di sana memotong form', () => {
    render(<header className="topbar"><DangerReport units={[]} onOpenCase={vi.fn()} onSent={vi.fn()} /></header>);
    fireEvent.click(screen.getByRole('button', { name: 'Laporkan bahaya' }));
    expect(screen.getByRole('dialog').closest('.topbar')).toBeNull();
  });

  it('menampilkan arahan sebelum apa pun dikirim, dan mengirim tanpa mewajibkan nomor unit', async () => {
    open();
    expect(screen.getByText('Jangan menunggu laporan ini terkirim.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Apa yang terjadi?'), { target: { value: 'selang' } });
    fetch.mockResolvedValue(json(result(true, 'C-0007'), 201));
    send();
    expect(await screen.findByText('Laporan sudah tercatat.')).toBeTruthy();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ kind: 'selang', pump_id: null, location: '', note: '' });
    expect(screen.getByRole('button', { name: /C-0007/ })).toBeTruthy();
  });

  it.each([
    ['server bilang belum tersimpan', () => json(result(false), 201), 'Laporan BELUM tercatat.'],
    ['server tidak bisa memastikan', () => json(result(null), 201), 'Belum pasti apakah laporan tercatat.'],
    ['database mati', () => json({ message: `${WARNING} ${FAILED}` }, 503), 'Laporan BELUM tercatat.'],
    ['jawaban kosong', () => json({ reply: WARNING, danger_report: [] }, 201), 'Laporan BELUM tercatat.'],
  ])('%s: tidak mengaku berhasil dan isian tetap ada', async (_name, answer, title) => {
    open(); fill();
    fetch.mockImplementation(async () => answer());
    send();
    expect((await screen.findByRole('alert')).textContent).toContain(title);
    expect(screen.queryByText('Laporan sudah tercatat.')).toBeNull();
    kept();
    fetch.mockImplementation(async () => json(result(true, 'C-0008'), 201));
    send();
    expect(await screen.findByText('Laporan sudah tercatat.')).toBeTruthy();
  });

  it('jaringan putus di tengah jalan: hasilnya disebut belum pasti', async () => {
    open(); fill();
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    send();
    expect((await screen.findByRole('alert')).textContent).toContain('Belum pasti apakah laporan tercatat.');
    kept();
  });

  it('offline: arahan langsung, tidak ada yang dikirim atau diantrekan, isian tidak hilang walau ditutup', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<ConnectionStatus />);
    expect(screen.getByText(/hubungi supervisor langsung/)).toBeTruthy();
    open();
    expect(screen.getByText(/Sedang offline, jadi laporan ini belum bisa dikirim/)).toBeTruthy();
    fill(); send();
    expect((await screen.findByRole('alert')).textContent).toContain('Laporan BELUM tercatat.');
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Laporkan bahaya' }));
    kept();
  });

  it.each(['en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const)('seluruh isinya diterjemahkan ke %s, termasuk jawaban server', async (code) => {
    await act(() => setLanguage(code));
    render(<DangerReport units={[]} onOpenCase={vi.fn()} onSent={vi.fn()} />);
    fireEvent.click(document.querySelector('.danger-report-btn')!);
    fireEvent.change(document.querySelector('select')!, { target: { value: 'api_asap' } });
    fetch.mockResolvedValue(json({ message: `${WARNING} ${FAILED}` }, 503));
    fireEvent.submit(document.querySelector('form')!);
    const alert = await screen.findByRole('alert');
    expect(document.body.textContent).not.toMatch(/bahaya|mesin|laporan|supervisor atau|Hubungi|Catatan|Lokasi/);
    expect(alert.textContent!.length).toBeGreaterThan(40);
  });
});

describe('chat', () => {
  const ask = () => {
    render(<Chat username="uji" useLlm={false} onOpenCase={vi.fn()} onChanged={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Pesan untuk asisten'), { target: { value: 'Pump-01 keluar asap' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));
  };
  it.each([
    ['server mati', () => Promise.reject(new TypeError('Failed to fetch'))], ['server galat', async () => json({ message: 'Terjadi kesalahan internal.' }, 500)], ['kuota habis', async () => json({ message: 'Terlalu banyak permintaan.' }, 429)],
  ])('%s: arahan aman tampil bersama galatnya', async (_name, answer) => {
    fetch.mockImplementation(answer);
    ask();
    await waitFor(() => expect(screen.getByText(/jangan menunggu jawaban di sini/)).toBeTruthy());
    expect((screen.getByLabelText('Pesan untuk asisten') as HTMLInputElement).value).toBe('Pump-01 keluar asap');
  });
  it('jawaban yang lama: arahan aman tampil sebelum jawabannya datang', () => {
    vi.useFakeTimers();
    fetch.mockImplementation(() => new Promise(() => {}));
    ask();
    expect(screen.queryByText(/jangan menunggu jawaban di sini/)).toBeNull();
    act(() => { vi.advanceTimersByTime(8000); });
    expect(screen.getByText(/jangan menunggu jawaban di sini/)).toBeTruthy();
  });
});
