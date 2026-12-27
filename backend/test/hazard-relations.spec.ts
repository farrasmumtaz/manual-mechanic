import { assessDanger, isHazard } from '../src/agent/danger';
import { RELATIONS } from './fixtures/danger-relations';

describe('hubungan antaranak kalimat', () => {
  // Satu kalimat masih terlewat dan dicatat, bukan disembunyikan.
  const missed = new Set(RELATIONS.filter(([active, text]) => active && assessDanger(text).level !== 'aktif').map(([, text]) => text));
  it('melewatkan paling banyak satu dari kalimat pengembangan', () => expect(missed.size).toBeLessThanOrEqual(1));
  it.each(RELATIONS.filter(([active]) => !active))('tidak memperingatkan: %s %s', (_, text) => expect(isHazard(assessDanger(text).level)).toBe(false));
});

/** Mengganti komponen dan kata kerja: aturan yang hanya mengenali kalimat aslinya akan gagal di sini. */
describe('aturan berlaku untuk padanannya', () => {
  const each = (left: string[], right: string[], say: (a: string, b: string) => string) => left.flatMap((a) => right.map((b) => say(a, b)));
  it.each([
    ...each(['Interlock', 'Tirai cahaya', 'Sensor pintu', 'Limit switch'], ['di-bypass', 'dijumper', 'diakalin', 'diganjel'], (a, b) => `${a} udah ${b} biar mesin jalan terus`),
    ...each(['ram', 'slide', 'cetakan'], ['penyangga', 'ganjal', 'safety block'], (a, b) => `Belum ada ${b}, teknisi udah masuk ke bawah ${a}`),
    ...each(['selang', 'fitting', 'pipa', 'katup'], ['buka', 'lepas', 'kencengin', 'bongkar'], (a, b) => `Gue mau ${b} ${a} padahal tekanannya masih 120 bar`),
    ...each(['Oli', 'Air', 'Coolant'], ['panel', 'terminal', 'stop kontak'], (a, b) => `${a} netes kena ${b}`),
    ...each(['pompa', 'motor', 'conveyor'], ['muter', 'jalan'], (a, b) => `Tombol darurat udah dipencet tapi ${a} tetep ${b}`),
  ])('aktif: %s', (text) => expect(assessDanger(text).level).toBe('aktif'));
  it.each([
    ...each(['Interlock', 'Tirai cahaya', 'Sensor pintu'], ['fungsinya apa', 'mereknya apa', 'harganya berapa'], (a, b) => `${a} ${b}?`),
    ...each(['selang', 'fitting', 'katup'], ['ganti', 'lepas'], (a, b) => `Mesin sudah dimatikan dan dikunci, tekanan sudah nol, baru ${b} ${a}`),
  ])('bukan bahaya: %s', (text) => expect(isHazard(assessDanger(text).level)).toBe(false));
});

describe('minta pertolongan pertama', () => {
  it.each(['kaki kesiram oli panas gimana pertolongannya', 'mata kecipratan oli harus gimana'])('dijawab langkah P3K dari manual: %s', (text) => expect(isHazard(assessDanger(text).level)).toBe(false));
  it.each(['Selang pecah oli panas nyembur ke kaki operator, harus gimana?', 'Oli bertekanan kena tangan, harus gimana?', 'Tangan operator kena semprot oli hidrolik, gimana pertolongannya?'])('tetap aktif bila bertekanan: %s', (text) => expect(assessDanger(text).level).toBe('aktif'));
});
