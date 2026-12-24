import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { translateReply } from '../src/chatReply';
import { writeChat } from '../src/chatSession';
import Chat from '../src/components/Chat';
import { setLanguage } from '../src/i18n/language';

afterEach(async () => { cleanup(); sessionStorage.clear(); await act(() => setLanguage('id')); });

describe('assistant answers in English', () => {
  beforeEach(() => act(() => setLanguage('en')));

  it.each([
    ['the state of every machine', 'Status unit: Pump-01 normal; Pump-03 kritis; Pump-04 ml_error; Pump-05 tidak ada data', 'Machine status: Pump-01 normal; Pump-03 critical; Pump-04 cannot be assessed yet; Pump-05 no data'],
    ['a long stock list, also with a name that has no translation', 'Stok: Seal kit pompa hidrolik = 4 (SK-PV-21); Selang ABC-9 = 0 (nomor part belum teridentifikasi); Seal kit pompa hidrolik = 12 (SK-PV-22)', 'Stock: Hydraulic pump seal kit = 4 (SK-PV-21); Selang ABC-9 = 0 (part number not identified yet); Hydraulic pump seal kit = 12 (SK-PV-22)'],
    ['one machine', 'Status Pump-03: kritis (Katup proporsional lambat/aus, keyakinan 91%). Tulis "analisis unit 3" untuk menjalankan diagnosis.', 'Status of Pump-03: critical (Slow/worn proportional valve, confidence 91%). Type "analisis unit 3" to run a diagnosis.'],
    ['one machine without data', 'Status Pump-03: tidak ada data. Tulis "analisis unit 3" untuk menjalankan diagnosis.', 'Status of Pump-03: no data. Type "analisis unit 3" to run a diagnosis.'],
    ['open work orders', 'Work order terbuka: WO-0073 Pump-03 (terjadwal); WO-0074 Pump-01 (terbuka)', 'Open work orders: WO-0073 Pump-03 (in progress); WO-0074 Pump-01 (not assigned yet)'],
    ['the order of urgency', 'Urutan prioritas penanganan:\n1. Pump-03 (kritis, Katup proporsional lambat/aus)\n2. Pump-01 (waspada, Kebocoran internal pompa)\nKondisi belum diketahui (data sensor atau ML tidak tersedia): Pump-05, Pump-06.', 'Order of priority:\n1. Pump-03 (critical, Slow/worn proportional valve)\n2. Pump-01 (warning, Internal pump leak)\nCondition not known (sensor data or ML not available): Pump-05, Pump-06.'],
    ['an unknown machine', 'Pump-09 tidak terdaftar.', 'Pump-09 is not registered.'],
  ])('shows %s', (_, reply, expected) => expect(translateReply(reply)).toBe(expected));

  it('leaves the words of the manual as they are printed', () => {
    const quote = '1. Periksa oli setiap hari.\nTindakan\nSumber: Panduan HPU, bagian 1.5, referensi umum';
    expect(translateReply(`Bagian manual yang paling cocok:\n\n${quote}\n\nUntuk pekerjaan pada peralatan bertekanan, ikuti manual pabrikan dan teknisi berkualifikasi.`))
      .toBe('The parts of the manual that fit best:\n\n1. Periksa oli setiap hari.\nTindakan\nSource: Panduan HPU, section 1.5, general reference\n\nFor work on pressurised equipment, follow the manufacturer\'s manual and use qualified technicians.');
  });

  it('translates what the system adds to an answer of the AI, and never a part of the answer itself', () => {
    const answer = 'Kesimpulan: katup Pump-03 lambat.\n\nTindakan\nTidak ada data';
    expect(translateReply(`${answer}\n\nTindakan tersimpan: work order WO-0073 dibuat; Farras dijadwalkan 2026-12-25 08:00; notifikasi hanya disimulasikan, tidak dikirim.\n\nRencana tindakan menunggu persetujuan supervisor di kasus C-0200.`))
      .toBe(`${answer}\n\nSaved actions: work order WO-0073 created; Farras scheduled 2026-12-25 08:00; notification only simulated, not sent.\n\nThe plan is waiting for the supervisor's approval in case C-0200.`);
  });

  it('gives the reason when the AI could not answer', () => {
    const text = translateReply('Tidak ada work order terbuka.\n\nJawaban AI lengkap sedang gagal (Provider LLM sedang sibuk atau tidak tersedia sementara). Ini jawaban dari mode biasa.');
    expect(text).toMatch(/^There are no open work orders\.\n\n/);
    expect(text).not.toMatch(/Jawaban|sedang|Provider LLM/);
  });
});

it.each(['zh', 'ja', 'es', 'fr', 'de', 'it'] as const)('leaves no Indonesian in the fixed answers (%s)', async (code) => {
  await act(() => setLanguage(code));
  for (const reply of ['Status unit: Pump-01 normal; Pump-03 kritis; Pump-04 ml_error', 'Stok: Seal kit pompa hidrolik = 4 (nomor part belum teridentifikasi)', 'Work order terbuka: WO-0073 Pump-03 (terjadwal)', 'Semua unit dalam kondisi normal.',
    'Tindakan tersimpan: permintaan pembelian PR-0004 diajukan; eskalasi ke teknisi senior lewat work order WO-0074, teknisi belum terjadwal.', 'Klarifikasi tidak dapat diproses: kasus tidak ditemukan',
    'Khusus Manual X. Belum tentu cocok dengan unit Anda: cocokkan tipe pada pelat unit dan ikuti manual resmi pabrikan.'])
    expect(translateReply(reply)).not.toMatch(/Status unit|Stok:|terbuka|\bkritis\b|ml_error|belum|terjadwal|Semua|Tindakan|permintaan|eskalasi|lewat|Klarifikasi|kasus|Khusus|pabrikan/);
});

it('leaves an answer as it is in Indonesian', () => expect(translateReply('Status unit: Pump-03 kritis')).toBe('Status unit: Pump-03 kritis'));

it('shows an older answer in the language that is chosen now', async () => {
  Element.prototype.scrollIntoView = vi.fn();
  writeChat('farras', { messages: [{ from: 'agent', text: 'Status unit: Pump-01 normal; Pump-03 kritis' }], draft: '', openCase: null });
  await act(() => setLanguage('en'));
  render(<Chat username="farras" useLlm={false} onOpenCase={vi.fn()} onChanged={vi.fn()} />);
  expect(screen.getByText('Machine status: Pump-01 normal; Pump-03 critical')).toBeTruthy();
});
