import { afterEach, expect, it } from 'vitest';
import { setLanguage } from '../src/i18n/language';
import { when } from '../src/plain';

afterEach(() => setLanguage('id'));

it('words a schedule relative to today and leaves unknown text alone', () => {
  const today = new Date(2026, 11, 31, 23, 50);
  expect(when('2026-12-31 08:05', today)).toBe('Hari ini, 08.05');
  expect(when('2027-01-01 00:47', today)).toBe('Besok, 00.47');
  expect(when('2027-01-05 10:00', today)).toBe('Selasa, 5 Januari, 10.00');
  expect(when(null, today)).toBe('Belum dijadwalkan');
  expect(when('menyusul', today)).toBe('menyusul');
});

it('words a schedule in the chosen language', async () => {
  await setLanguage('en');
  const today = new Date(2026, 11, 31, 23, 50);
  expect(when('2026-12-31 08:05', today)).toBe('Today, 08:05');
  expect(when('2027-01-01 00:47', today)).toBe('Tomorrow, 00:47');
  expect(when('2027-01-05 10:00', today)).toBe('Tuesday 5 January, 10:00');
});
