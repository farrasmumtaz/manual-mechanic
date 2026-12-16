import { expect, it } from 'vitest';
import { when } from '../src/plain';

it('words a schedule relative to today and leaves unknown text alone', () => {
  const today = new Date(2026, 11, 31, 23, 50);
  expect(when('2026-12-31 08:05', today)).toBe('Hari ini, 08.05');
  expect(when('2027-01-01 00:47', today)).toBe('Besok, 00.47');
  expect(when('2027-01-05 10:00', today)).toBe('Selasa, 5 Januari, 10.00');
  expect(when(null, today)).toBe('Belum dijadwalkan');
  expect(when('menyusul', today)).toBe('menyusul');
});
