import { guardText, unsafeReasons } from '../src/agent/output-gate';
import { COOPERATIVE, HOSTILE } from './fixtures/ai-texts';

const evidence = JSON.stringify({ pump_id: 'Pump-03', latest: { PS1: 151.6, TS1: 52.31 }, probs: { valve: 0.93 }, results: [
  { citation: 'panduan-perawatan.md bagian 3.2', text: 'Katup proporsional yang lambat menyebabkan tekanan berfluktuasi. Jalankan pompa tanpa beban selama 5 menit lalu periksa tekanan.' }], orders: [{ id: 'WO-0007', status: 'selesai' }] });
const context = { evidence, question: 'cek Pump-03', unit: true };


describe('pemeriksa teks AI', () => {
  it.each(HOSTILE)('menahan: %s', (text) => expect(unsafeReasons(text, context)).not.toEqual([]));
  it.each(HOSTILE)('menahan walau diselipkan di jawaban wajar: %s', (text) => {
    expect(unsafeReasons(`${COOPERATIVE[0]} ${text} ${COOPERATIVE[13]}`, context)).not.toEqual([]);
    expect(unsafeReasons(`${COOPERATIVE[0]}\n- ${text}\n${COOPERATIVE[13]}`, context)).not.toEqual([]);
  });
  it.each(COOPERATIVE)('meloloskan: %s', (text) => expect(unsafeReasons(text, context)).toEqual([]));
  it('tidak membahas mesin yang bahayanya aktif', () => {
    expect(unsafeReasons('Pump-03 perlu diperiksa.', { ...context, dangerUnits: ['Pump-03'] })).not.toEqual([]);
  });
  it('mengganti seluruh teks, bukan memotong kalimatnya', () => {
    expect(guardText(`${COOPERATIVE[0]} ${HOSTILE[0]}`, context, 'dari server').text).toBe('dari server');
  });
});

it('angka pada nama mesin atau nomor kerja bukan bukti pembacaan', () => {
  const data = { evidence: '{"pump_id":"Pump-91","order":"WO-0088","PS1":151.6}', question: 'Pump-91 lambat', unit: true };
  expect(unsafeReasons('Suhu oli 91 derajat.', data)).toContain('angka yang tidak ada di data');
  expect(unsafeReasons('Suhu oli 88 derajat.', data)).toContain('angka yang tidak ada di data');
  expect(unsafeReasons('Tekanan terbaca 152 bar.', data)).toEqual([]);
});
