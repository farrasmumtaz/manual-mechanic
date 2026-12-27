import { CONFIG } from './config';

export type Fault = 'normal' | 'pump' | 'valve' | 'cooler' | 'accumulator';
export type Risk = 'rendah' | 'sedang' | 'tinggi';
export interface MaintenancePlan { fault: Fault; confidence: number; risk: Risk; citation: string; citation_section?: string; advice: string }
export const asksForInformation = (message: string) => /^(?:kenapa|mengapa|jelaskan|apa alasan(?:nya)?|(?:cek |lihat |berapa )?(?:stok|stock|persediaan)|work order|status)\b/i.test(message.trim());
export function assessRisk(label: string, components: Record<string, { severity: number }>, flags: string[]): Risk {
  if (flags.length || (components[label]?.severity ?? 0) >= 1) return 'tinggi';
  return (components[label]?.severity ?? 0) >= 0.5 ? 'sedang' : 'rendah';
}
/** Kata perintah/pertanyaan dalam chat. Bila tidak ada yang tersisa setelah dibuang, pesan itu bukan keluhan. */
/** Nomor unit yang disebut pengguna. "Pompa 40 liter/menit" atau "pompa 2 bulan" adalah ukuran, bukan nomor unit. */
export const UNIT_MENTION = /\b(?:pump|pompa|unit)[\s-]*0*(\d+)\b(?![.,]\d|\s*(?:l|lt|ltr|lpm|liter|cc|ml|gpm|bar|psi|mpa|kw|kilowatt|watt|hp|pk|ton|kg|mm|cm|inch|inci|rpm|volt|v|ampere|jam|menit|detik|hari|minggu|bulan|tahun|buah|biji)\b|\s*%)/i;
const NOT_COMPLAINT = /\b(?:tolong|mohon|coba|cek|check|periksa|lihat|tampilkan|analisis|analisa|diagnosis|diagnosa|status|kondisi(?:nya)?|bagaimana|gimana|apa|apakah|ada|masalah|saat|ini|sekarang|terkini|terbaru|untuk|pada|di|dan|yang|dong|ya|normal|sehat|aman|baik|pump|pompa|unit)\b|[\d\p{P}\p{S}]+/giu;
export const complaintFrom = (message: string) => message.replace(NOT_COMPLAINT, ' ').trim() ? message : '';

export const COMP_KEYS = ['pump', 'valve', 'cooler', 'accumulator'] as const;

export const DISPLAY_SENSORS = ['PS1', 'EPS1', 'FS1', 'TS1', 'VS1', 'CE', 'CP', 'SE'];

export const FAULT_LABEL: Record<string, string> = {
  normal: 'Normal',
  pump: 'Kebocoran internal pompa',
  valve: 'Katup proporsional lambat/aus',
  cooler: 'Pendingin oli tidak efisien',
  accumulator: 'Pre-charge akumulator turun',
};
export const FAULT_PART: Record<string, string> = {
  pump: 'Seal kit pompa hidrolik',
  valve: 'Kumparan katup proporsional',
  cooler: 'Elemen pendingin oli',
  accumulator: 'Bladder akumulator',
};
export const FAULT_SKILL: Record<string, string> = { pump: 'mekanik', valve: 'listrik', cooler: 'mekanik', accumulator: 'mekanik' };
export const FAULT_QUERY: Record<string, string> = {
  pump: 'kebocoran internal pompa tekanan turun debit turun daya motor naik panduan troubleshooting',
  valve: 'katup proporsional lambat aus fluktuasi tekanan respons panduan troubleshooting',
  cooler: 'pendingin oli tidak efisien suhu naik efisiensi pendingin turun panduan troubleshooting',
  accumulator: 'akumulator pre-charge turun denyut tekanan hentakan panduan troubleshooting',
};
/** Manual pabrikan yang lolos pemeriksaan kecocokan. Referensi simulasi tidak pernah dihitung. */
export const verifiedManual = <T extends { scope?: string; provenance?: string }>(hits: T[] = []) =>
  hits.find((hit) => hit.scope === 'specific' && hit.provenance !== 'SIMULATION_REFERENCE');

const FAULT_SECTION: Record<string, RegExp> = {
  pump: /pompa|pump/i, valve: /katup|valve|spool/i, cooler: /pendingin|cooler|cooling|suhu oli|oil temperature/i, accumulator: /akumulator|accumulator|pre-?charge|bladder/i,
};
/** Hanya bagian manual yang membahas gangguan itu yang boleh menjadi sitasi diagnosis; bagian lain di dokumen yang sama bukan dasarnya. */
export function supportingHits<T extends { heading?: string; text: string; scope?: string; provenance?: string }>(hits: T[] = [], fault: string): T[] {
  const topic = FAULT_SECTION[fault], verified = verifiedManual(hits);
  const rest = hits.filter((hit) => hit !== verified && (!topic || topic.test(hit.heading || hit.text)))
    .sort((a, b) => Number(b.text.includes('Tindakan:')) - Number(a.text.includes('Tindakan:')));
  return verified ? [verified, ...rest] : rest;
}

export const MANUAL_REVIEW = 'Manual pabrikan yang berlaku ditemukan, tetapi bagian yang cocok tidak memuat langkah tindakan. Minta tinjauan teknis sebelum perbaikan.';
const ACTION = /^(?:periksa|pastikan|bersihkan|ganti|isi|buang|matikan|hentikan|lepas|tutup|saring|amati|kencangkan|siapkan|pasang|tunggu|jaga|cari|uji|mulai dari|jangan)\b/i;
/** Kutipan apa adanya dari manual. Bagian tanpa kalimat tindakan meminta tinjauan teknis, bukan mengarang langkah. */
export function manualAdvice(text: string, max = 600): string {
  const labelled = text.match(/Tindakan:\s*([\s\S]*?)(?:\sSpare part|\sRisiko|$)/)?.[1].trim();
  const sentences = (labelled || text).split(/(?<=[.!?])\s+/);
  let quote = '';
  for (const sentence of sentences) {
    if (quote.length + sentence.length >= max) break;
    quote += `${quote && ' '}${sentence}`;
  }
  return quote && (labelled || sentences.some((sentence) => ACTION.test(sentence) && quote.includes(sentence))) ? quote : MANUAL_REVIEW;
}
export const KEYWORDS: Record<string, string[]> = {
  pump: ['bocor', 'kebocoran', 'pompa berisik', 'suara pompa', 'oli cepat panas', 'siklus lama', 'siklus lambat', 'tekanan sulit naik', 'tekanan tidak naik'],
  valve: ['katup lambat', 'respon lambat', 'respons lambat', 'tersendat', 'macet', 'telat bergerak', 'gerak lambat', 'katup'],
  cooler: ['oli panas', 'suhu oli', 'pendingin', 'kipas', 'cooler', 'air pendingin', 'radiator'],
  accumulator: ['akumulator', 'accumulator', 'nitrogen', 'denyut', 'berdenyut', 'hentakan tekanan', 'bladder'],
};
export const NEGATORS = ['tidak', 'tdk', 'nggak', 'gak', 'ga', 'bukan', 'belum', 'tanpa'];
export const QUESTION: Record<string, string> = {
  pump: 'apakah pompa terdengar lebih berisik, oli cepat panas, atau waktu siklus mesin memanjang?',
  valve: 'apakah gerak aktuator terasa tersendat atau terlambat saat katup berpindah posisi?',
  cooler: 'apakah oli terasa sangat panas, dan bagaimana kondisi kipas atau aliran air pendingin?',
  accumulator: 'apakah terasa hentakan tekanan saat aktuator bergerak, dan apakah pompa sering menyala?',
  normal: 'apakah ada gejala yang terlihat atau terdengar langsung di unit ini?',
};

export const asObj = (v: any, d: any = {}) => {
  if (v == null) return d;
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return d; } }
  return v;
};
export const now = () => Date.now() / 1000;

/** Selisih jam antar server yang masih wajar, dalam detik. Lebih maju dari ini berarti waktu sensornya salah. */
export const CLOCK_SKEW_SECONDS = 60;
export const readingTimeValid = (ts: number) => Number.isFinite(Number(ts)) && Number(ts) - now() <= CLOCK_SKEW_SECONDS;

/** Pesan bila pembacaan terlalu lama atau waktunya tidak masuk akal untuk dianggap kondisi terkini; null bila masih segar. */
export function staleReading(ts: number): string | null {
  if (!readingTimeValid(ts)) return 'waktu pencatatan sensor tidak valid';
  const age = now() - Number(ts);
  if (age <= CONFIG.DATA_STALE_SECONDS) return null;
  const label = age >= 172800 ? `${Math.floor(age / 86400)} hari` : age >= 7200 ? `${Math.floor(age / 3600)} jam` : `${Math.floor(age / 60)} menit`;
  return `data sensor kedaluwarsa (terakhir ${label} lalu)`;
}
