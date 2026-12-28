import { readFileSync } from 'node:fs';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { extractServer } from '../scripts/i18n/extract-server.mjs';
import EmailPreview from '../src/components/EmailPreview';
import en from '../src/i18n/en.json';
import { setLanguage } from '../src/i18n/language';
import { translate } from '../src/i18n/translate';

/**
 * A few server sentences have almost no fixed words. Their entry in the dictionaries holds more of the
 * real value (an id, a year), so that it cannot catch what a person typed.
 */
const ENTRY: Record<string, string[]> = {
  '{0} (skor {1})': ['(skor {0})'],
  '{0}, notifikasi {1}': ['notifikasi disimulasikan', 'notifikasi diantrekan'],
  '{0}, notifikasi gagal': ['notifikasi gagal'],
  '{0} ({1}), risiko {2}': ['{0} ({1}%), risiko {2}'],
  '{0} tersedia': ['SP-{0} tersedia'],
  '{0} dibuat': ['WO-{0} dibuat'],
  '{0} (sudah ada)': ['WO-{0} (sudah ada)'],
  '{0} prioritas {1}': ['WO-{0} prioritas {1}'],
  '{0} pada {1}': ['{0} pada 20{1}'],
  'notifikasi {0}': ['notifikasi disimulasikan', 'notifikasi diantrekan'],
  'Deviasi pembacaan terbaru terhadap rata-rata kondisi sehat: {0}.': ['Deviasi pembacaan terbaru terhadap rata-rata kondisi sehat: tekanan {0}, daya motor {1}, debit {2}, suhu {3}, getaran {4}, efisiensi pendingin {5}.'],
  'tekanan {0} bar, daya motor {1} W, debit {2} L/mnt, suhu {3} C, getaran {4} mm/s, efisiensi pendingin {5}%': ['tekanan {0} bar, daya motor {1} W, debit {2} L/mnt, suhu {3}, getaran {4} mm/s, efisiensi pendingin {5}%'],
  'Sensor {0}': ['Sensor Pump-{0}'],
  'Status unit: {0}\nStatus ini dari sensor, bukan bukti mesinnya aman.': ['Status unit: {0}', 'Status ini dari sensor, bukan bukti mesinnya aman.'],
  // Which way a sensor moved the score, then where its value stands: two facts, looked up apart.
  ...Object.fromEntries(['menaikkan', 'menurunkan'].flatMap((way) => ['nilainya', 'naik-turunnya'].map((value) => [`{0} ${way} skor, ${value} {1} contoh sehat`, [`{0} ${way} skor, {1}`]]))),
  'sama dengan': ['Nilainya sama dengan contoh sehat', 'Naik-turunnya sama dengan contoh sehat'], 'lebih tinggi dari': ['Nilainya lebih tinggi dari contoh sehat'], 'lebih rendah dari': ['Nilainya lebih rendah dari contoh sehat'],
  'lebih besar dari': ['Naik-turunnya lebih besar dari contoh sehat'], 'lebih kecil dari': ['Naik-turunnya lebih kecil dari contoh sehat'],
  'Prediksi normal ({0}%), anomali=ya.': ['Prediksi {0} ({1}%), anomali=ya.'],
  'Prediksi normal ({0}%), anomali=tidak.': ['Prediksi {0} ({1}%), anomali=tidak.'],
  '{0} berstatus identitas unverified.': ['{0} berstatus identitas {1}.'],
  // An action code from the audit log, not a sentence.
  '{0} (recorded)': [],
  '{0} tidak terdaftar.': ['Pump-{0} tidak terdaftar.'],
  '{0} tidak ada data': ['tidak ada data'],
  '{0} dijadwalkan {1}': ['{0} dijadwalkan 20{1}'],
  // The list behind it starts on a new line, and each line is looked up on its own.
  'Laporan bahaya aktif, dahulukan inspeksinya: {0}.{1}': ['Laporan bahaya aktif, dahulukan inspeksinya: {0}.'],
  'Tidak ada gangguan pada unit yang datanya tersedia.{0}': ['Tidak ada gangguan pada unit yang datanya tersedia.'],
  // A reason code, not a sentence.
  'Alasan: tidak_memilih.': ['Alasan: {0}.'],
  // Label and value are looked up apart, see chatReply.ts.
  '{0}: {1} {2} (kondisi sehat {3} {4})': ['Tekanan', 'Daya motor', 'Debit', 'Suhu', 'Getaran', 'Efisiensi pendingin', 'Daya pendingin', 'Efisiensi sistem', 'kondisi sehat {0}'],
  // The preview shows the first words as the subject.
  'PERSETUJUAN DIPERLUKAN {0}: {1}. Buka dashboard untuk menyetujui atau menolak.': ['{0}: {1}. Buka dashboard untuk menyetujui atau menolak.'],
};

afterEach(() => act(() => setLanguage('id')));

describe('server sentences', () => {
  const { found, unknown } = extractServer('../backend/src');

  it('are all in the dictionaries (a new sentence on the server needs an entry in every file in src/i18n/)', () => {
    expect(found.size).toBeGreaterThan(200);
    const missing = [...found].filter(([text]) => !(ENTRY[text] ?? [text]).every((entry) => entry in en));
    expect(missing.map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('are all readable in the code (a step note built in a new way needs support in extract-server.mjs)', () => {
    // Each of these passes on sentences that are found where they are written.
    expect([...unknown].sort()).toEqual([
      'agent/agent.service.ts: adviceFor(kinds)', 'agent/agent.service.ts: an.error', 'agent/agent.service.ts: data.error',
      "agent/agent.service.ts: flags.join('; ')", 'agent/agent.service.ts: keep ? c.summary : summary', "agent/agent.service.ts: known.state.danger_level === 'potensi' ? POTENTIAL : DANGER", "agent/agent.service.ts: notes.join('; ')", 'agent/agent.service.ts: reason[hold]', 'agent/agent.service.ts: s', 'agent/agent.service.ts: sensorNotice(order.id, pumpId, bad)', 'agent/agent.service.ts: sensorNotice(wo.id, pumpId, bad)', 'agent/agent.service.ts: state.question', 'agent/agent.service.ts: warning',
      // A source line, an options object and a blocker that procurement already wrote.
      'agent/answer-contract.ts: hit.citation', "agent/answer-contract.ts: text.replace(/\\.$/, '')", 'agent/answer-contract.ts: { hit, pump_id: null, searched }',
      // The codes the AI chose from the server's own list.
      'agent/llm.service.ts: [choice.hasil, ...choice.kartu, ...choice.bukti, ...choice.kemungkinan, ...choic',
      // Written in planAdvice, domain.ts.
      'tools/tools.service.ts: planAdvice(hits)',
    ]);
  });
});

describe('machine locations', () => {
  const places = ['db.service.ts', 'additional-demo-pumps.ts'].flatMap((file) => [...readFileSync(`../backend/src/db/${file}`, 'utf8').matchAll(/'((?:Produksi|Fabrikasi|Gudang), [^']+)'/g)].map((found) => found[1]));

  it.each(['en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const)('are translated in %s', async (code) => {
    expect(places).toHaveLength(6);
    await act(() => setLanguage(code));
    for (const place of places) expect(translate(place)).not.toMatch(/Produksi|Fabrikasi|Gudang/);
  });
});

describe('server sentences with real values', () => {
  const english = async (text: string) => { await act(() => setLanguage('en')); return translate(text); };

  it.each([
    ['Memanggil get_sensor_data', 'Called get_sensor_data'],
    ['Fabrikasi, Area B', 'Fabrication, Area B'],
    ['Produksi, Line 1', 'Production, Line 1'],
    ['Belum ada teknisi dengan keahlian mekanik.', 'There is no technician with this skill yet: mechanical.'],
    ['PT Mega Seal Industri memiliki biaya langsung terendah (Rp3.070.000) dengan estimasi pengiriman 6 hari.', 'PT Mega Seal Industri has the lowest direct cost (Rp3.070.000), with an estimated delivery of 6 days.'],
    ['Periksa identitas komponen dan manual yang berlaku bersama teknisi sebelum perbaikan.', "Check the part's identity and the manual that applies together with a technician before the repair."],
    ['Katup proporsional lambat/aus 62%, Normal 30%, Kebocoran internal pompa 8%', 'Slow/worn proportional valve 62%, Normal 30%, Internal pump leak 8%'],
    ['Manual Rexroth, RE 30131, rev. 2, halaman PDF 14 (skor 0.81)', 'Manual Rexroth, RE 30131, rev. 2, PDF page 14 (score 0.81)'],
    ['Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.2, referensi umum (skor 0.331); Perawatan Katup Proporsional, bagian 4.1, referensi umum (skor 0.194)', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), section 1.2, general reference (score 0.331); Perawatan Katup Proporsional, section 4.1, general reference (score 0.194)'],
    ['WO-0012 prioritas sedang', 'WO-0012, priority medium'],
    ['Farras pada 2026-12-25 08:00', 'Farras on 2026-12-25 08:00'],
    ['Oleh supervisor', 'By supervisor'],
    ['Work order WO-0064 dibuat', 'Work order WO-0064 created'],
    ['Work order WO-0064 ditutup (selesai)', 'Work order WO-0064 closed (done)'],
    ['WO-0012, notifikasi disimulasikan', 'WO-0012, notification simulated'],
    ['supervisor: disimulasikan', 'supervisor: simulated'],
    ["'oli panas' mendukung Pendingin oli tidak efisien; 'bocor' dinegasikan, menurunkan Kebocoran internal pompa", '"oli panas" supports Inefficient oil cooler; "bocor" is denied, which lowers Internal pump leak'],
    ['Model menilai 2 komponen menurun bersamaan: Kebocoran internal pompa, Pendingin oli tidak efisien.', 'The model sees 2 parts wearing at the same time: Internal pump leak, Inefficient oil cooler.'],
    ['Diagnosis: Katup proporsional lambat/aus (keyakinan 91%), risiko sedang. Tindakan: WO-0012 dibuat, teknisi Farras dijadwalkan, PR-0004 diajukan karena stok kosong, notifikasi disimulasikan. Dasar: Panduan HPU, bagian 1.5, referensi umum.',
      'Diagnosis: Slow/worn proportional valve (confidence 91%), risk medium. Actions: WO-0012 created, technician Farras scheduled, PR-0004 requested because stock is empty, notification simulated. Source: Panduan HPU, section 1.5, general reference.'],
  ])('reads %s', async (text, expected) => expect(await english(text)).toBe(expected));

  it('translates a long tool error behind its label', async () => {
    const text = await english('galat: Konflik bukti signifikan memerlukan klarifikasi atau persetujuan manusia sebelum perbaikan otomatis.');
    expect(text).toMatch(/^error: \S/);
    expect(text).not.toMatch(/Konflik|bukti|sebelum/);
  });

  it('translates two messages that follow each other', async () => {
    const text = await english('Observasi teknisi (deteksi heuristik kata kunci) menegasikan indikasi ML (Kebocoran internal pompa). Diperlukan klarifikasi atau inspeksi manusia sebelum tindakan otomatis. Sensor PS1 tidak valid; diagnosis gangguan mekanis ditunda. Mohon konfirmasi kondisi di lapangan: apakah gerak aktuator terasa tersendat atau terlambat saat katup berpindah posisi?');
    expect(text).toContain('Internal pump leak');
    expect(text).toContain('PS1');
    expect(text).not.toMatch(/Observasi|Diperlukan|tidak valid|Mohon|apakah/);
  });

  it('translates the case summary', async () => {
    expect(await english('Rekomendasi ditolak oleh supervisor. Tidak ada tindakan dijalankan.')).toBe('The supervisor rejected the recommendation. Nothing was carried out.');
  });

  it('reads the same step in every language', async () => {
    const step = 'Hipotesis teratas: Kebocoran internal pompa (62%), berikutnya Pendingin oli tidak efisien (20%). Risiko dinilai sedang. Ambang eksekusi otomatis 80%, ambang eskalasi 50%.';
    for (const code of ['en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const) {
      await act(() => setLanguage(code));
      const text = translate(step);
      for (const value of ['62%', '20%', '80%', '50%']) expect(text, code).toContain(value);
      expect(text, code).not.toMatch(/Hipotesis teratas|Kebocoran|berikutnya|Pendingin|sedang|Ambang/);
    }
  });

  it('leaves what a person typed as it is', async () => {
    for (const note of ['ganti seal pada pompa, lalu cek oli', 'pompa tersedia dan siap', 'oli panas; katup bunyi', 'prioritas utama besok pagi']) expect(await english(note)).toBe(note);
  });

  it.each([
    ['supervisor', 'PERSETUJUAN DIPERLUKAN Pump-03: Katup proporsional lambat/aus (91%), risiko tinggi. Buka dashboard untuk menyetujui atau menolak.', 'Pump-03: Slow/worn proportional valve (91%), high risk. Open the dashboard to approve or reject.'],
    ['Farras', 'WO-0012 Pump-03: Katup proporsional lambat/aus (risiko sedang). Jadwal 2026-12-25 08:00. Part: SP-002 kosong; permintaan pembelian tercatat. Dasar: Panduan HPU, bagian 1.5, referensi umum.', 'WO-0012 Pump-03: Slow/worn proportional valve (risk medium). Scheduled 2026-12-25 08:00. Part: SP-002 is out of stock; a purchase request is recorded. Source: Panduan HPU, section 1.5, general reference.'],
    ['supervisor', 'WO-0012 untuk Pump-03 (Pendingin oli tidak efisien) belum punya teknisi tersedia. Mohon alokasikan.', 'WO-0012 for Pump-03 (Inefficient oil cooler) has no available technician yet. Please assign one.'],
  ])('shows the email to %s in English', async (recipient, message, expected) => {
    await act(() => setLanguage('en'));
    render(<EmailPreview recipient={recipient} message={message} />);
    expect(screen.getByText(expected)).toBeTruthy();
  });
});
