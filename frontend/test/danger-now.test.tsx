import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { translateReply } from '../src/chatReply';
import { writeChat } from '../src/chatSession';
import Cases from '../src/components/Cases';
import Chat from '../src/components/Chat';
import { DangerNowField, DangerNowSheet } from '../src/components/DangerNowField';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import type { Case } from '../src/types';

const base: Case = {
  id: 'C-001', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.9, risk: 'sedang', summary: 'Perlu persetujuan', created_at: 1_700_000_000, mode: 'policy',
  plan: { fault: 'pump', confidence: 0.9, risk: 'sedang', citation: 'Manual 1.1' }, probs: { pump: 0.9 }, trace: [], approval: { version: 3, ready: true, hold: null, changes: [] }, assessments: [],
};
const flash = vi.fn();
const openCase = (item: Case) => { vi.spyOn(api, 'getCase').mockResolvedValue(item); return render(<Cases role="supervisor" labels={{}} flash={flash} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />); };
const LANGUAGES = ['en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const;

beforeEach(() => {
  queryClient.clear(); flash.mockReset(); vi.stubGlobal('scrollTo', vi.fn()); Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [base], total: 1, page: 1, pageSize: 20 });
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: { title: 'x', priority: 'sedang', part: 'Seal kit', stock: 1, inventory_found: true, skill: 'mekanik', senior: true, existing_order: null } });
});
afterEach(async () => { cleanup(); sessionStorage.clear(); queryClient.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await act(() => setLanguage('id')); });

it('offers the same answers as the server, and none is chosen for the person', () => {
  render(<DangerNowField value={null} onChange={vi.fn()} />);
  const choices = screen.getAllByRole('radio') as HTMLInputElement[];
  expect(choices).toHaveLength(3);
  expect(choices.some((choice) => choice.checked)).toBe(false);
  const change = vi.fn();
  cleanup(); render(<DangerNowField value={null} onChange={change} />);
  screen.getAllByRole('radio').forEach((choice) => fireEvent.click(choice));
  const server = /DANGER_NOW = \[([^\]]+)\]/.exec(readFileSync('../backend/src/agent/danger.ts', 'utf8'))![1].match(/\w+/g)!;
  expect(change.mock.calls.map(([value]) => value).sort()).toEqual([...server].sort());
});

it('a machine check cannot start without an answer', () => {
  const confirm = vi.fn();
  render(<DangerNowSheet pumpId="Pump-01" onConfirm={confirm} onClose={vi.fn()} />);
  const go = screen.getByRole('button', { name: 'Mulai pemeriksaan' });
  expect(go.hasAttribute('disabled')).toBe(true);
  fireEvent.submit(go.closest('form')!);
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Belum yakin'));
  fireEvent.click(screen.getByRole('button', { name: 'Kirim laporan bahaya' }));
  expect(confirm).toHaveBeenCalledWith('belum_yakin');
});

it('approval stays closed until the question is answered', async () => {
  const approve = vi.spyOn(api, 'approve');
  openCase(base);
  const button = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  await screen.findByText(/Suku cadang yang mungkin dibutuhkan/);
  expect(button.hasAttribute('disabled')).toBe(true);
  fireEvent.submit(button.closest('form')!);
  expect(approve).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  expect(button.hasAttribute('disabled')).toBe(false);
});

it('declaring danger while approving reports it and assigns nobody', async () => {
  const approve = vi.spyOn(api, 'approve').mockResolvedValue({ ...base, hold: 'danger', approval: { version: null, ready: false, hold: 'danger', changes: [] } });
  openCase(base);
  fireEvent.click(await screen.findByLabelText('Ada bahaya'));
  fireEvent.click(screen.getByRole('button', { name: 'Kirim laporan bahaya' }));
  await waitFor(() => expect(flash).toHaveBeenCalledWith('Laporan bahaya tercatat. Perbaikan di mesin ini ditahan.'));
  expect(approve).toHaveBeenCalledWith('C-001', { version: 3, danger_now: 'ada' });
  expect(screen.queryByText('Perintah kerja dibuat')).toBeNull();
});

it('labels a case whose text was written by the AI', async () => {
  openCase({ ...base, legacy_ai_text: true });
  expect(await screen.findByText('Catatan AI lama, bukan petunjuk kerja.')).toBeTruthy();
});

it('puts the danger button on every answer and asks the supervisor for a known machine', async () => {
  const report = vi.fn(), review = vi.spyOn(api, 'requestReview').mockRejectedValueOnce(new Error('Server mati')).mockResolvedValue({ work_order_id: 'WO-0007', notification: null });
  vi.spyOn(api, 'chat').mockResolvedValue({ reply: 'Bukti:\n- Tekanan: 150 bar', case: base });
  writeChat('farras', { messages: [{ from: 'agent', text: 'Halo' }, { from: 'user', text: 'Halo juga' }, { from: 'agent', text: 'Ya' }], draft: '', openCase: null });
  render(<Chat username="farras" useLlm onOpenCase={vi.fn()} onChanged={vi.fn()} onReportDanger={report} />);
  expect(screen.getAllByRole('button', { name: 'Laporkan bahaya' })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Minta tinjauan supervisor' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Pesan untuk asisten'), { target: { value: 'Boleh ganti seal?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kirim' }));
  const ask = await screen.findByRole('button', { name: 'Minta tinjauan supervisor' });
  fireEvent.click(ask);
  // A failed request must not look sent.
  expect((await screen.findByRole('alert')).textContent).toContain('Server mati');
  fireEvent.click(screen.getByRole('button', { name: 'Minta tinjauan supervisor' }));
  expect(await screen.findByText(/tercatat di WO-0007/)).toBeTruthy();
  expect(review).toHaveBeenLastCalledWith('Pump-01', 'Boleh ganti seal?');
  fireEvent.click(screen.getAllByRole('button', { name: 'Laporkan bahaya' })[2]);
  expect(report).toHaveBeenCalledOnce();
});

it('asks which machine a review is for when the answer names none', async () => {
  const review = vi.spyOn(api, 'requestReview').mockResolvedValue({ work_order_id: 'WO-0008', notification: null });
  writeChat('farras', { messages: [{ from: 'agent', text: 'Halo' }, { from: 'user', text: 'Apa itu kavitasi?' }, { from: 'agent', text: 'Manual X, halaman 3' }], draft: '', openCase: null });
  render(<Chat username="farras" useLlm units={['Pump-01', 'Pump-02']} onOpenCase={vi.fn()} onChanged={vi.fn()} onReportDanger={vi.fn()} />);
  // One button only: the greeting answers no question.
  const ask = screen.getByRole('button', { name: 'Minta tinjauan supervisor' });
  fireEvent.click(ask);
  expect(ask.hasAttribute('disabled')).toBe(true);
  expect(review).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Tinjauan ini untuk mesin mana/), { target: { value: 'Pump-02' } });
  fireEvent.click(ask);
  expect(await screen.findByText(/tercatat di WO-0008/)).toBeTruthy();
  expect(review).toHaveBeenCalledExactlyOnceWith('Pump-02', 'Apa itu kavitasi?');
});

it.each(LANGUAGES)('reads a composed answer without Indonesian in %s', async (code) => {
  await act(() => setLanguage(code));
  const text = translateReply(['Kesimpulan:', '- Dugaan awal: Kebocoran internal pompa (keyakinan model 91%), risiko sedang. Perbaikan menunggu persetujuan supervisor. Dasar: Manual X.', '', 'Bukti:', '- Tekanan: 150.2 bar (kondisi sehat 162 bar)', '- Efisiensi sistem: 60 %',
    '- Skor model: Kebocoran internal pompa 91%, Normal 5%', '- Yang paling memengaruhi skor Kebocoran internal pompa: FS1 menaikkan skor, nilainya lebih rendah dari contoh sehat; VS1 menurunkan skor, naik-turunnya lebih besar dari contoh sehat; PS1 menaikkan skor, nilainya sama dengan contoh sehat. Ini penjelasan skor, bukan penyebab kerusakan',
    '- Suhu: 48.5 C (data lama, bukan kondisi sekarang)', '- Debit: 6.1 L/mnt (waktu sensornya tidak valid, bukan kondisi sekarang)', '- Getaran: 0 mm/s (sensornya mencurigakan, jangan dipakai menilai)', '- Kasus C-0001 pada Pump-02: Kebocoran internal pompa', '- Kasus C-0002 pada Pump-04 (mesin lain): Pendingin oli tidak efisien', '',
    'Urutan pemeriksaan yang dipilih asisten (belum terbukti):', '- Pendingin oli tidak efisien (skor model 12%)', '', 'Pertanyaan lanjutan:', '- Suara seperti apa yang terdengar dari jarak aman?', '- Jawab dari panel atau jarak aman. Jangan membuka atau menyentuh mesin untuk menjawabnya.', '',
    'Ini informasi, bukan izin atau langkah kerja. Ada bahaya? Tekan Laporkan bahaya.'].join('\n'));
  for (const value of ['150.2 bar', '162 bar', '91%', '12%', 'PS1', 'C-0001', 'Pump-02']) expect(text).toContain(value);
  expect(text).not.toMatch(/Kesimpulan|Dugaan|Bukti|Tekanan|kondisi|Skor|\b(?:naik|turun|sedang|risiko)\b|Kasus|Kebocoran|Pendingin|Urutan|Pertanyaan|Suara|Jawab|bukan|sehat|data lama|lebih|nilainya|waktu|mesin lain/);
});

it.each(LANGUAGES)('reads what the server adds about the machine, the photo and off-topic facts in %s', async (code) => {
  await act(() => setLanguage(code));
  const text = translateReply(['Laporan bahaya tercatat. Perbaikan di mesin ini ditahan.', '', 'Kondisi mesin menurut server:', '- Data sensor Pump-03 bukan kondisi sekarang: data sensor kedaluwarsa (terakhir 2 jam lalu).', '- Data sensor Pump-03 bukan kondisi sekarang: waktu pencatatan sensor tidak valid.',
    '- Belum ada data sensor dari Pump-03, jadi kondisinya belum diketahui.', '- Sensor PS1, FS1 di Pump-03 mencurigakan, jadi kondisi mesinnya belum bisa dinilai.', '- Kondisi Pump-03 belum bisa dinilai karena modelnya sedang tidak tersedia.',
    '- Model menduga gangguan di Pump-03: Kebocoran internal pompa, Pendingin oli tidak efisien (skor model 93%). Belum terbukti, tetapi jangan dianggap normal.', '- Pembacaan sensor Pump-03 menyimpang dari kondisi sehat, tetapi jenis gangguannya belum diketahui.', '- Pembacaan mesin di luar rentang data latih, jadi skor modelnya kurang bisa diandalkan',
    '- Tidak dipilih asisten, padahal skornya lebih tinggi: Kebocoran internal pompa (skor model 93%)', '', 'Foto tidak bisa memastikan mesinnya aman.', '', 'Mungkin tidak menjawab pertanyaan Anda:', '- Sensornya mengirim data yang wajar. Ini tentang sensornya, bukan kondisi mesin', '- Pola sensor tidak menyimpang dari kondisi sehat. Ini bukan bukti mesinnya aman', '',
    'Terlihat di foto, belum dikonfirmasi orang:', '- Mungkin ada asap atau api', '', 'Status ini dari sensor, bukan bukti mesinnya aman.', 'Sensor semua unit tidak menunjukkan gangguan.', 'Tidak ada gangguan terdeteksi pada cakupan model untuk Pump-03. Hasil sensor bukan bukti mesinnya aman. Karena ada keluhan, disarankan inspeksi fisik untuk memastikan.',
    'Penilaian kasus ini memakai pembacaan sensor lama, bukan kondisi mesin sekarang. Alasannya: data sensor kedaluwarsa (terakhir 3 hari lalu).', 'Mesinnya belum dikenali, jadi laporan dicatat tanpa nomor unit.'].join('\n'));
  for (const value of ['Pump-03', 'PS1, FS1', '93%']) expect(text).toContain(value);
  expect(text).not.toMatch(/bukan|belum|bahaya|mesin|kondisi|sensornya|gangguan|Kebocoran|Pendingin|skor|terakhir|tidak|orang|asap|latih/i);
});
