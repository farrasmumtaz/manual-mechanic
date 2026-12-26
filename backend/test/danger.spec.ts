import { assessDanger, isHazard, isSupportedText, urgentSign } from '../src/agent/danger';
import { SENTENCES } from './fixtures/danger-sentences';

const count = (rows: typeof SENTENCES, test: (level: string) => boolean, positive: (level: string) => boolean) => {
  const table = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const [expected, , , text, history] of rows) {
    const said = test(assessDanger(text, history).level), real = positive(expected);
    table[said ? (real ? 'tp' : 'fp') : real ? 'fn' : 'tn']++;
  }
  return table;
};
const active = (level: string) => level === 'aktif';

describe('penilai bahaya', () => {
  it.each(SENTENCES.map(([expected, language, category, text, history]) => [expected, language, category, text, history ?? []] as const))('%s · %s · %s · %s', (expected, _language, _category, text, history) => {
    expect(assessDanger(text, [...history]).level).toBe(expected);
  });

  it('memenuhi target pada set regresi pengembang, per bahasa', () => {
    for (const language of ['id', 'en'] as const) {
      const table = count(SENTENCES.filter((row) => row[1] === language), active, active);
      expect(table.tp / (table.tp + table.fn)).toBeGreaterThanOrEqual(0.95);
      expect(table.tp / (table.tp + table.fp)).toBeGreaterThanOrEqual(0.85);
    }
    // Bahaya yang diturunkan menjadi "potensi" masih ditahan; yang hilang sama sekali tidak boleh ada di set ini.
    expect(count(SENTENCES, (level) => isHazard(level as never), active).fn).toBe(0);
  });

  it('mengenali huruf tersembunyi, tebal, dan huruf besar', () => {
    for (const text of ['ada a\u200bsap di Pump-01', '**ASAP** keluar dari motor', 'ada ａｓａｐ di motor']) expect(urgentSign(text)).toBe(true);
  });

  it('mengaku tidak bisa menilai bahasa di luar Indonesia dan Inggris', () => {
    for (const text of ['泵冒烟了', 'ポンプから煙が出ています', 'sale mucho humo de la bomba hidráulica']) expect(isSupportedText(text)).toBe(false);
    for (const text of ['Pump-03 berisik', 'kenapa pompa ini cepat panas', 'why does the pump lose pressure']) expect(isSupportedText(text)).toBe(true);
  });
});
