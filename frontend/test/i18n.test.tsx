import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { extract } from '../scripts/i18n/extract.mjs';
import same from '../scripts/i18n/same.json';
import LanguageSelect from '../src/components/LanguageSelect';
import de from '../src/i18n/de.json';
import en from '../src/i18n/en.json';
import es from '../src/i18n/es.json';
import fr from '../src/i18n/fr.json';
import it_ from '../src/i18n/it.json';
import ja from '../src/i18n/ja.json';
import { initLanguage, setLanguage, useLanguage } from '../src/i18n/language';
import { language, locale, translate } from '../src/i18n/translate';
import zh from '../src/i18n/zh.json';

beforeEach(() => localStorage.clear());
afterEach(() => act(() => setLanguage('id')));

describe('dictionaries', () => {
  it('cover every Indonesian text in src/ (add new text to every file in src/i18n/, or to same.json when it needs no translation)', () => {
    const { shown, maybe } = extract('src');
    const known = new Set([...Object.keys(en), ...same]);
    expect(shown.size).toBeGreaterThan(500);
    expect([...shown, ...maybe].filter(([text]) => !known.has(text)).map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it.each(Object.entries({ en, zh, ja, es, fr, de, it: it_ }))('%s holds the same texts with the same values', (_, words) => {
    expect(Object.keys(words)).toEqual(Object.keys(en));
    const slots = (text: string) => (text.match(/\{\d+\}/g) ?? []).sort().join();
    for (const [from, to] of Object.entries(words)) expect(slots(to), from).toBe(slots(from));
  });
});

describe('translate', () => {
  it('leaves Indonesian as it is', () => expect(translate('Tugas saya')).toBe('Tugas saya'));

  it('fills in values, keeps the spaces around a fragment and follows the case', async () => {
    await setLanguage('en');
    expect(translate('5 menit lalu')).toBe('5 minutes ago');
    expect(translate('1 menit lalu')).toBe('1 minute ago');
    expect(translate('1 masalah perlu keputusan Anda.')).toBe('1 problem needs a decision from you.');
    expect(translate(' menunggu Anda')).toBe(' waiting for you');
    expect(translate('dugaan kuat')).toBe('strong suspicion');
    expect(translate('data sensor kedaluwarsa (terakhir 3 hari lalu)')).toBe('sensor data out of date (last 3 days ago)');
  });

  it.each([
    ['es', 'hace 1 minuto', '1 problema necesita una decisión de usted.', 'hace 11 minutos'],
    ['fr', 'il y a 1 minute', '1 problème attend une décision de vous.', 'il y a 11 minutes'],
    ['de', 'vor 1 Minute', '1 Problem braucht eine Entscheidung von Ihnen.', 'vor 11 Minuten'],
    ['it', '1 minuto fa', '1 problema richiede una decisione da Lei.', '11 minuti fa'],
    ['ja', '1分前', undefined, '11分前'],
  ] as const)('uses the singular after 1 in %s', async (code, minute, problem, minutes) => {
    await setLanguage(code);
    expect(translate('1 menit lalu')).toBe(minute);
    expect(translate('11 menit lalu')).toBe(minutes);
    if (problem) expect(translate('1 masalah perlu keputusan Anda.')).toBe(problem);
  });

  it.each([
    ['en', '1 thing waiting for you.', '1 order waiting for you.'],
    ['es', '1 asunto pendiente de usted.', '1 pedido pendiente de usted.'],
    ['fr', '1 élément en attente de votre part.', '1 commande en attente de votre part.'],
    ['de', '1 Punkt wartet auf Sie.', '1 Bestellung wartet auf Sie.'],
    ['it', '1 voce in attesa di Lei.', '1 ordine in attesa di Lei.'],
  ] as const)('counts one waiting task in %s', async (code, thing, order) => {
    await setLanguage(code);
    expect(translate('1 hal menunggu Anda.')).toBe(thing);
    expect(translate('1 pesanan menunggu Anda.')).toBe(order);
  });

  it('keeps the capital of German nouns', async () => {
    await setLanguage('de');
    expect(translate('Pembelian seal kit katup')).toBe('Einkauf Ventildichtsatz');
    await setLanguage('it');
    expect(translate('Pembelian seal kit katup')).toBe('Acquisto kit guarnizioni valvola');
  });

  it.each([
    ['Identitas komponen terverifikasi', 'Part identity verified'],
    ['Status identitas komponen masih pending.', 'The part identity is still pending.'],
    ['Stok tidak mencukupi (1 tersedia, butuh 2).', 'Not enough stock (1 available, 2 needed).'],
    ['Verifikasi teknis teknisi belum tersedia.', 'No technician check yet.'],
    ['Lakukan pemeriksaan & verifikasi teknis komponen', 'Check the part and record the result'],
    ['Status kasus saat ini selesai. Tidak ada tindakan lanjutan yang tertunda.', 'This case is now done. Nothing else is pending.'],
    ['aman', 'safe'],
    ['Selanjutnya', 'Next'],
    ['tekanan 161,1 bar, daya motor 2551,2 W, debit 6,7 L/mnt, suhu 35,5 °C, getaran 0,5 mm/s, efisiensi pendingin 47,2%', 'pressure 161,1 bar, motor power 2551,2 W, flow 6,7 L/min, temperature 35,5 °C, vibration 0,5 mm/s, cooling efficiency 47,2%'],
    ['Dibutuhkan untuk WO-0008 (Katup proporsional lambat/aus pada Pump-01)', 'Needed for WO-0008 (Slow/worn proportional valve on Pump-01)'],
    ['Belum ada catatan pengamatan teknisi.', 'No notes from the technician yet.'],
    ['Prediksi Kebocoran internal pompa (86%), anomali=tidak.', 'Model result: Internal pump leak (86%). No anomaly detected.'],
    ['Pompa Hidrolik Utama berstatus identitas simulated.', 'Identity status of Main Hydraulic Pump: simulated.'],
    ['Tersedia 3 referensi umum; belum ada manual spesifik yang terverifikasi berlaku.', 'General references available: 3. No verified manual applies to this machine yet.'],
    ['Tidak ada gangguan terdeteksi pada cakupan model untuk Pump-01.', 'The system found no fault on Pump-01.'],
    ['Tidak ada gangguan terdeteksi pada cakupan model untuk Pump-01. Karena ada keluhan, disarankan inspeksi fisik untuk memastikan.', 'The system found no fault on Pump-01. Because a problem was reported, check the machine in person to be sure.'],
    ['Katup proporsional: mendekati gagal total', 'Proportional valve: close to complete failure'],
    ['semua sensor valid', 'all sensors are valid'],
    ['Deviasi pembacaan terbaru terhadap rata-rata kondisi sehat: tekanan -0%, daya motor -0%, debit 0%, suhu 1%, getaran 0%, efisiensi pendingin 0%.', 'Latest readings compared with the healthy average: pressure -0%, motor power -0%, flow 0%, temperature 1%, vibration 0%, cooling efficiency 0%.'],
    ['Kasus C-0167 dibuat', 'Problem C-0167 created'],
  ])('translates the server text "%s"', async (from, to) => {
    await setLanguage('en');
    expect(translate(from)).toBe(to);
  });

  it('translates the example in a text box, but never what someone typed in it', async () => {
    await setLanguage('en');
    render(<textarea placeholder="Contoh: seal aus dan oli merembes" defaultValue="Simpan" />);
    const box = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(box.placeholder).toBe('Example: worn seal and seeping oil');
    expect(box.value).toBe('Simpan');
  });

  it('does not half-translate a long sentence from the server', async () => {
    await setLanguage('en');
    const text = 'Periksa gejala berikut di unit ini, lalu catat hasilnya dengan lengkap sebelum pekerjaan diteruskan ke teknisi lain.';
    expect(translate(text)).toBe(text);
    expect(translate('Pump-03')).toBe('Pump-03');
  });
});

describe('language choice', () => {
  function Page() {
    useLanguage();
    return <><LanguageSelect /><h1 title="Mesin">Tugas saya</h1><input placeholder="Cari" /><code>Mesin</code><p>{3} masalah<b translate="no">Mesin</b></p></>;
  }

  it('switches at once, keeps typed text, is remembered and loads again', async () => {
    render(<Page />);
    fireEvent.change(screen.getByPlaceholderText('Cari'), { target: { value: 'Mesin' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zh' } });
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('我的任务'));
    expect(screen.getByRole('heading').title).toBe('机器');
    expect((screen.getByPlaceholderText('搜索') as HTMLInputElement).value).toBe('Mesin');
    expect(screen.getAllByText('Mesin')).toHaveLength(2);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Indonesia', 'English', '中文', '日本語', 'Español', 'Français', 'Deutsch', 'Italiano']);
    expect(document.documentElement.lang).toBe('zh-CN');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'en' } });
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('My tasks'));
    expect(locale()).toBe('en-GB');
    expect(localStorage.getItem('mm_lang')).toBe('en');
    await act(async () => { await initLanguage(); });
    expect(language()).toBe('en');
  });
});
