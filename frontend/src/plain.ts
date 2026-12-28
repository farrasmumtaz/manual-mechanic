import type { Case, Pump, PumpStatus } from './types';
import { language, locale, translate } from './i18n/translate';

/** Plain-language names for the four faults the model can suspect. Work steps summarise backend/knowledge 01–06. */
export interface WorkStep { title: string; help?: string; caution?: string; done: string; loto?: boolean }
export interface PlainFault { problem: string; part: string; symptom: string; job: string; steps: WorkStep[] }

const LOTO: WorkStep = {
  title: 'Matikan mesin dan pasang LOTO', loto: true,
  help: 'Pastikan mesin benar-benar mati dan tidak bisa dinyalakan, lalu pasang kunci dan tanda peringatan atas nama Anda.',
  caution: 'Jangan membuka atau menyentuh komponen sebelum LOTO terpasang.', done: 'LOTO sudah terpasang',
};
const RELEASE: WorkStep = {
  title: 'Buang tekanan oli sampai nol', help: 'Buka katup pelepas tekanan dan tunggu sampai jarum manometer menunjuk nol.',
  caution: 'Oli bertekanan bisa menembus kulit. Jangan meraba kebocoran dengan tangan.', done: 'Tekanan sudah nol',
};

export const FAULT: Record<string, PlainFault> = {
  cooler: {
    problem: 'Pendingin oli bermasalah', part: 'pendingin oli', job: 'Periksa pendingin oli',
    symptom: 'Oli lebih cepat panas dari biasanya. Pendinginnya mungkin kotor, tersumbat, atau aliran airnya kurang.',
    steps: [
      { title: 'Catat suhu oli', help: 'Bandingkan suhu oli yang masuk dan keluar dari pendingin.', done: 'Suhu sudah dicatat' },
      LOTO,
      { title: 'Periksa kipas, saringan, dan aliran air', help: 'Cari bagian yang kotor, macet, atau tersumbat.', done: 'Sudah diperiksa' },
      { title: 'Bersihkan elemen pendingin', help: 'Ganti bila tersumbat parah atau bocor.', done: 'Sudah dibersihkan' },
    ],
  },
  pump: {
    problem: 'Pompa hidrolik bocor di dalam', part: 'pompa hidrolik', job: 'Periksa pompa hidrolik',
    symptom: 'Tekanan dan aliran oli turun, padahal motor bekerja lebih berat. Bagian dalam pompa mungkin sudah aus.',
    steps: [
      { title: 'Dengarkan pompa dan ukur aliran bocorannya', help: 'Ukur aliran drain casing pompa, lalu bandingkan dengan batas pabrikan.', done: 'Sudah diukur' },
      LOTO, RELEASE,
      { title: 'Periksa oli dan filter', help: 'Oli kotor mempercepat keausan. Ganti filter bila perlu.', done: 'Sudah diperiksa' },
      { title: 'Periksa seal pompa', help: 'Ganti seal kit bila sudah aus.', done: 'Sudah diperiksa' },
    ],
  },
  valve: {
    problem: 'Katup lambat bereaksi', part: 'katup', job: 'Periksa katup',
    symptom: 'Tekanan oli naik turun dan gerakan mesin bisa tersendat. Katupnya mungkin kotor atau aus.',
    steps: [
      { title: 'Uji reaksi katup', help: 'Beri sinyal kecil, lalu lihat apakah katup terlambat bergerak.', done: 'Sudah diuji' },
      LOTO, RELEASE,
      { title: 'Periksa kabel, konektor, dan kumparan', help: 'Ukur tahanan kumparan, lalu bandingkan dengan nilai pabrikan.', done: 'Sudah diperiksa' },
      { title: 'Bersihkan bagian dalam katup', help: 'Jangan menggores permukaannya. Ganti bila sudah aus.', done: 'Sudah dibersihkan' },
    ],
  },
  accumulator: {
    problem: 'Tekanan akumulator turun', part: 'akumulator', job: 'Periksa akumulator',
    symptom: 'Tekanan oli berdenyut dan mesin terasa menghentak. Isi nitrogen di akumulator mungkin berkurang.',
    steps: [
      LOTO,
      { ...RELEASE, caution: 'Akumulator tetap menyimpan tekanan walau pompa mati. Jangan membongkarnya saat masih bertekanan.' },
      { title: 'Periksa tekanan nitrogen', help: 'Pakai alat pengisi. Hanya untuk teknisi yang berkompeten.', done: 'Sudah diperiksa' },
      { title: 'Isi ulang nitrogen atau ganti bladder', help: 'Ikuti tekanan dari pabrikan.', done: 'Sudah dikerjakan' },
    ],
  },
};
export const GENERIC_STEPS: WorkStep[] = [
  { title: 'Lihat dan dengarkan mesin', help: 'Catat yang tidak biasa: suara, bau, panas, atau kebocoran.', done: 'Sudah dicatat' },
  LOTO, RELEASE,
  { title: 'Periksa bagian yang dicurigai', help: 'Ikuti keterangan pada perintah kerja.', done: 'Sudah diperiksa' },
];

export const COMPONENT_KEYS = Object.keys(FAULT);

export function problemTitle(c: Pick<Case, 'fault' | 'status' | 'pump_id'>, labels: Record<string, string> = {}): string {
  if (c.status === 'sensor_bermasalah') return 'Sensor perlu diperiksa';
  if (c.status === 'tidak_ada_gangguan') return 'Tidak ada gangguan';
  if (c.fault && FAULT[c.fault]) return FAULT[c.fault].problem;
  if (c.fault && c.fault !== 'normal') return labels[c.fault] ?? c.fault;
  return 'Perlu pemeriksaan';
}
export const problemText = (c: Pick<Case, 'fault' | 'status' | 'summary'>): string =>
  c.status === 'sensor_bermasalah' ? 'Data sensor tidak bisa dipercaya, jadi kondisi mesin belum bisa dinilai.'
    : (c.fault && FAULT[c.fault]?.symptom) || (c.summary ?? 'Belum ada keterangan.');

/** Model confidence is uncalibrated, so it is worded instead of shown as a percentage of damage. */
export function guess(confidence: number | null | undefined): string {
  if (confidence == null || confidence <= 0) return 'Belum ada dugaan';
  return confidence >= 0.8 ? 'Dugaan kuat' : confidence >= 0.5 ? 'Dugaan sedang' : 'Dugaan lemah';
}
/** For counts, order and warning lights: an unresolved danger report counts as critical whatever the sensors read. */
export const alertState = (pump: Pump) => pump.danger_case ? 'kritis' : pump.status.state;
export const guessText = (confidence: number | null | undefined) =>
  confidence == null || confidence <= 0 ? 'Belum ada dugaan. Periksa langsung di mesin.' : `${guess(confidence)}, tetap perlu dicek langsung`;

/** What happens next for a case, and who has to do it. */
export function nextStep(c: Pick<Case, 'status' | 'mode'>): [step: string, who: string] {
  if (c.mode === 'demo_sandbox' && c.status !== 'sensor_bermasalah') return ['Pastikan suku cadang yang dibutuhkan', 'Teknisi'];
  switch (c.status) {
    case 'menunggu_persetujuan': return ['Putuskan siapa yang memeriksa mesin', 'Supervisor'];
    case 'menunggu_klarifikasi': return ['Jawab pertanyaan sistem dari pengamatan di mesin', 'Teknisi'];
    case 'dieskalasi': return ['Pemeriksaan oleh teknisi senior', 'Teknisi senior'];
    case 'sensor_bermasalah': return ['Periksa kabel dan sensor', 'Teknisi'];
    case 'disetujui_dijalankan': case 'selesai_otomatis': case 'selesai_llm': return ['Teknisi memeriksa mesin', 'Teknisi'];
    case 'gagal': return ['Ulangi analisis dari halaman mesin', 'Supervisor'];
    case 'diproses': case 'dipantau': return ['Sistem masih memantau', 'Sistem'];
    default: return ['Tidak ada. Masalah ini sudah ditutup', 'Tidak ada'];
  }
}

/** Schedules arrive as "2026-12-17 00:47"; people read "Besok, 00.47". Anything else is shown as it came. */
export function when(text: string | null | undefined, today = new Date()): string {
  const m = text?.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/);
  if (!m) return text ?? 'Belum dijadwalkan';
  const day = new Date(+m[1], +m[2] - 1, +m[3]);
  const days = Math.round((day.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  const name = days === 0 ? 'Hari ini' : days === 1 ? 'Besok' : days === -1 ? 'Kemarin' : day.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  // Worded here: callers put it inside longer texts, which the dictionary does not know as a whole.
  return `${translate(name)}, ${m[4]}${language() === 'id' ? '.' : ':'}${m[5]}`;
}

/** Indonesian number format: 48,5 and not 48.5. Large values need no decimals. */
export const num = (value: number, digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2) =>
  value.toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: digits });
export const rupiah = (n: number | null | undefined) => (n == null ? '—' : `Rp${Math.round(n).toLocaleString(locale())}`);
export const roleName: Record<string, string> = { teknisi: 'Teknisi', supervisor: 'Supervisor', owner: 'Owner', procurement: 'Pengadaan' };

/** Why the reading is not the condition now, or null. The server decides, so a wrong clock on this device changes nothing. */
export const notCurrent = (status?: PumpStatus | null): string | null => !status?.stale ? null : status.stale_reason ?? 'data sensor tidak baru';
/** Why the machine cannot be judged now, or null when it can. */
export const dataProblem = (status?: PumpStatus | null): string | null => notCurrent(status)
  ?? (!status || status.state === 'tidak ada data' ? 'belum ada data sensor' : status.state === 'sensor' ? 'nilai sensornya tidak masuk akal' : status.state === 'ml_error' ? 'pemeriksaan otomatis sedang tidak tersedia' : null);

/** What the map may show: an old reading never keeps its colour, so a stale machine is drawn as "no data". */
export function mapPump(pump: Pump): Pump {
  return pump.status.stale ? { ...pump, status: { ...pump.status, state: 'tidak ada data' } } : pump;
}
