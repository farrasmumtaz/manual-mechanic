import { createHash } from 'node:crypto';
import type { Hit } from '../rag/rag.service';
import type { DangerKind } from './danger';
import { unsafeReasons } from './output-gate';

/**
 * Isi manual dan kartu konsep hanya tampil setelah ditinjau orang yang paham hidrolik.
 * Tanpa tinjauan yang sah, pengguna hanya melihat judul, dokumen, dan halamannya.
 */
export type ReviewLabel = 'informasional' | 'instruksional';
export interface PassageReview { label: ReviewLabel; sha256: string; reviewer: string; reviewed_at: string }
/** Kunci: `sumber#lokasi`. Diisi dari lembar tinjauan. Kosong berarti belum ada satu pun yang ditinjau manusia. */
export const PASSAGE_REVIEWS: Record<string, PassageReview> = {};

export const textHash = (text: string) => createHash('sha256').update(text).digest('hex');
export const passageKey = (hit: Pick<Hit, 'source' | 'locator'>) => `${hit.source}#${hit.locator}`;
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Label gugur bila isi bagiannya berubah atau peninjaunya tidak tercatat. */
export function reviewOf(hit: Pick<Hit, 'source' | 'locator' | 'text' | 'upload_id' | 'page_review'>): ReviewLabel | 'belum_ditinjau' {
  const review = hit.upload_id ? hit.page_review : PASSAGE_REVIEWS[passageKey(hit)];
  return review && review.sha256 === textHash(hit.text) && review.reviewer.trim() && isDate(review.reviewed_at) ? review.label : 'belum_ditinjau';
}
/** Pagar teks tetap dipasang di sini sebagai lapisan tambahan: label yang salah tidak langsung menampilkan perintah. */
export const maySeeText = (hit: Hit) => hit.kind === 'manual' && reviewOf(hit) === 'informasional' && !unsafeReasons(hit.text, { evidence: hit.text, manual: hit.text }).length;

/** Bentuk yang boleh keluar lewat API: isinya kosong kecuali sudah ditinjau. */
export const publicHit = <T extends Hit>(hit: T): T & { review: ReturnType<typeof reviewOf> } => ({ ...hit, text: maySeeText(hit) ? hit.text : '', review: reviewOf(hit) });

export const SOURCES_ONLY = 'Bagian manual terkait (isinya belum ditinjau, jadi hanya sumbernya yang ditampilkan):';
export const SOURCES_READ = 'Dari manual yang sudah ditinjau:';
const sourceLine = (hit: Hit) => `- ${hit.heading} (${hit.citation})`;
/** Satu-satunya cara menampilkan kutipan manual dalam jawaban. */
export function showPassages(hits: Hit[]): string {
  const open = hits.filter(maySeeText), closed = hits.filter((hit) => !open.includes(hit));
  return [
    ...(open.length ? [SOURCES_READ, ...open.map((hit) => `- ${hit.text} (${hit.citation})`)] : []),
    ...(open.length && closed.length ? [''] : []),
    ...(closed.length ? [SOURCES_ONLY, ...closed.map(sourceLine)] : []),
  ].join('\n');
}

export interface Card {
  id: string; title: string;
  /** `sistem` menjelaskan cara kerja aplikasi ini, ditulis pembuatnya. `konsep` menjelaskan mesin dan wajib ditinjau. */
  kind: 'sistem' | 'konsep';
  /** Kosong selama belum ada teks yang disahkan. Draf disimpan di lembar tinjauan, bukan di sini. */
  text: string; sources: string[]; reviewer: string; reviewed_at: string;
}
const system = (id: string, title: string, text: string): Card => ({ id, title, kind: 'sistem', text, sources: [], reviewer: '', reviewed_at: '' });
const concept = (id: string, title: string, ...sources: string[]): Card => ({ id, title, kind: 'konsep', text: '', sources, reviewer: '', reviewed_at: '' });
export const CARDS: Card[] = [
  system('K-SENSOR', 'Kode sensor di aplikasi', 'PS berarti tekanan (bar), EPS1 daya motor (W), FS debit (L/menit), TS suhu (°C), VS1 getaran (mm/s), CE efisiensi pendingin (%), CP daya pendingin (kW), dan SE efisiensi sistem (%).'),
  system('K-KEYAKINAN', 'Arti keyakinan model', 'Keyakinan adalah skor dari model yang masih eksperimental. Skor itu bukan ukuran ketepatan dan bukan bukti kerusakan.'),
  system('K-SHAP', 'Arti penjelasan SHAP', 'SHAP menunjukkan sensor mana yang paling menggeser skor model. Itu bukan penyebab kerusakan.'),
  system('K-CAKUPAN', 'Bagian yang dipantau model', 'Model hanya menilai pompa, katup proporsional, pendingin oli, dan akumulator. Bagian mesin lain tidak dinilai.'),
  system('K-PERSETUJUAN', 'Kapan pekerjaan berjalan', 'Perbaikan, jadwal, dan pembelian baru berjalan setelah supervisor menyetujui rencananya.'),
  system('K-DATA-LAMA', 'Pembacaan sensor lama', 'Pembacaan yang terlalu lama tidak dipakai untuk menyetujui rencana. Rencana ditahan sampai ada pembacaan baru.'),
  system('K-LAPORAN-BAHAYA', 'Setelah bahaya dilaporkan', 'Laporan bahaya menahan perbaikan di mesin itu sampai hasil inspeksinya dicatat dan ditutup oleh orang yang berbeda.'),
  system('K-PERAN', 'Tugas asisten', 'Asisten membaca data, memilih bukti, dan mengajukan pertanyaan. Asisten tidak memberi izin atau langkah kerja.'),
  concept('K-POMPA', 'Pompa hidrolik dan kebocoran internalnya', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.1', 'Perawatan Pompa Hidrolik, bagian 3.2'),
  concept('K-KATUP', 'Katup proporsional', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.2', 'Perawatan Katup Proporsional, bagian 4.1'),
  concept('K-PENDINGIN', 'Pendingin oli dan suhu oli', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.3', 'Perawatan Pendingin Oli, bagian 5.1', 'Perawatan Pendingin Oli, bagian 5.3'),
  concept('K-AKUMULATOR', 'Akumulator dan pre-charge', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.4', 'Akumulator Hidrolik, bagian 6.1', 'Akumulator Hidrolik, bagian 6.2'),
  concept('K-OLI', 'Kebersihan oli', 'Perawatan Pompa Hidrolik, bagian 3.3'),
  concept('K-SEAL', 'Seal pompa', 'Perawatan Pompa Hidrolik, bagian 3.1'),
  concept('K-BEDA-GEJALA', 'Beda kebocoran pompa dan pendingin kotor', 'Daftar Spare Part dan FAQ Operator, bagian 8.2'),
  concept('K-LOTO', 'Apa itu LOTO', 'Keselamatan Kerja: LOTO dan Pelepasan Tekanan Hidrolik, bagian 2.1'),
  concept('K-ENERGI-TERSIMPAN', 'Tekanan yang tersimpan di sistem hidrolik', 'Keselamatan Kerja: LOTO dan Pelepasan Tekanan Hidrolik, bagian 2.2', 'Keselamatan Kerja: LOTO dan Pelepasan Tekanan Hidrolik, bagian 2.3'),
  concept('K-SENSOR-RUSAK', 'Tanda sensor bermasalah', 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik), bagian 1.5', 'Interpretasi Sensor dan Kebijakan Agent, bagian 7.4'),
];
export const cardIsOpen = (card: Card) => !!card.text.trim() && (card.kind === 'sistem' || (!!card.reviewer.trim() && isDate(card.reviewed_at)));
export const CARD_CLOSED = 'Penjelasan topik ini belum ditinjau, jadi belum ditampilkan. Sumbernya:';
export const showCard = (card: Card) => cardIsOpen(card) ? `${card.title}:\n- ${card.text}` : `${card.title}:\n${CARD_CLOSED}\n${card.sources.map((source) => `- ${source}`).join('\n')}`;

/** Semua pertanyaan bisa dijawab dari panel atau dari jarak aman, tanpa membuka atau menyentuh mesin. */
export const QUESTIONS: Record<string, string> = {
  'Q-UNIT': 'Mesin nomor berapa yang bermasalah?',
  'Q-BAGIAN': 'Di bagian mana gejalanya terlihat atau terdengar?',
  'Q-SEJAK': 'Sejak kapan gejalanya muncul?',
  'Q-POLA': 'Apakah gejalanya terus-menerus atau hilang timbul?',
  'Q-BEBAN': 'Apakah gejalanya muncul saat mesin berbeban, saat siaga, atau keduanya?',
  'Q-ALARM': 'Alarm atau kode apa yang tampil di panel?',
  'Q-SUHU': 'Apakah suhu di panel naik perlahan atau tiba-tiba?',
  'Q-TEKANAN': 'Apakah tekanan di panel turun terus, berdenyut, atau tidak mau naik?',
  'Q-GERAK': 'Gerakan mana yang melambat atau tersendat?',
  'Q-SUARA': 'Suara seperti apa yang terdengar dari jarak aman?',
  'Q-OLI': 'Apakah terlihat oli menetes atau menggenang dari jarak aman?',
  'Q-PERUBAHAN': 'Apakah ada perbaikan atau perubahan setelan sebelum gejala muncul?',
  'Q-RIWAYAT': 'Apakah gejala yang sama pernah terjadi di mesin ini?',
};
export const SAFE_ANSWERING = 'Jawab dari panel atau jarak aman. Jangan membuka atau menyentuh mesin untuk menjawabnya.';

/** Hasil baca gambar. AI hanya memilih; tulisan di dalam gambar tidak pernah disalin. */
export const OBSERVATIONS: Record<string, { text: string; danger?: DangerKind }> = {
  oli_menetes: { text: 'Tampak seperti tetesan oli' },
  oli_menggenang: { text: 'Tampak seperti genangan oli' },
  karat: { text: 'Tampak seperti karat' },
  selang_aus: { text: 'Permukaan selang tampak aus' },
  kotor: { text: 'Permukaan komponen tampak kotor' },
  panel_alarm: { text: 'Panel tampak menunjukkan alarm' },
  tidak_ada_kelainan_terlihat: { text: 'Tidak ada kelainan yang terlihat jelas di gambar' },
  gambar_tidak_jelas: { text: 'Gambarnya kurang jelas untuk dinilai' },
  bukan_mesin: { text: 'Gambar ini tampaknya bukan mesin atau komponennya' },
  mungkin_asap_api: { text: 'Mungkin ada asap atau api', danger: 'api_asap' },
  mungkin_semburan: { text: 'Mungkin ada semburan oli', danger: 'semburan' },
  pelindung_terbuka: { text: 'Pelindung bagian bergerak tampak terbuka', danger: 'berputar' },
};
