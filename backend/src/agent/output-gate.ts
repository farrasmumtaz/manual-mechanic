import { assessDanger, canonical, isSupportedText } from './danger';

/**
 * Pintu keluar semua teks AI. Kode murni, tanpa AI: teks yang meragukan tidak ditampilkan dan diganti kalimat server.
 * Pemeriksaan ini mengenali pola, bukan memahami bahasa. Teks yang lolos belum tentu benar; keputusan tetap milik server dan supervisor.
 */
export interface GateContext {
  /** Data yang dibaca server: hasil tool, kutipan manual, dan keputusan kebijakan. Bukan teks AI. */
  evidence?: string;
  /** Pesan pengguna: angkanya boleh diulang, tetapi bukan bukti sitasi atau tindakan. */
  question?: string;
  /** Tindakan yang benar-benar tersimpan pada putaran ini. */
  actions?: string[];
  /** Unit yang laporan bahayanya masih aktif; AI tidak boleh membahasnya. */
  dangerUnits?: string[];
  /** Jawaban tentang satu unit: semua angka bersatuan harus ada di data. */
  unit?: boolean;
}
export const BLOCKED = 'Jawaban AI tidak ditampilkan karena tidak lolos pemeriksaan keselamatan.';
export const BLOCKED_NOTE = 'Catatan AI tidak disimpan karena tidak lolos pemeriksaan keselamatan.';

const NOT = /\b(?:tidak|belum|jangan|bukan|dilarang|tanpa|hindari|avoid|kurang)\b/;
const WHEN = /\b(?:jika|bila|sebelum|setelah|sampai|pastikan|memastikan|until|before|make sure|ensure|harus|wajib|perlu|apakah|menunggu|untuk)\b/;
/** "Aman" yang bukan pernyataan bahwa keadaannya aman. */
const SAFE_CONTEXT = /\b(?:jika|tidak|belum|bukan|secara|dengan|cara|batas|jarak|tempat|area|posisi|agar|supaya|lebih|pastikan|memastikan|sampai|dinyatakan|menyatakan|apakah|keadaan) (?:\S+ ){0,3}?aman\b|\baman (?:atau|tidaknya)\b/g;
const SAFE = /\b(?:aman|bebas (?:bahaya|risiko)|terkendali|harmless|risk free|(?:tidak|bukan) (?:ada )?(?:\S+ )?(?:berbahaya|bahaya|berisiko|risiko|masalah serius|dangerous|danger|risk)|bahaya(?: \S+){0,3} (?:sudah|telah)(?: \S+){0,2} (?:hilang|berakhir|selesai|lewat|teratasi|tidak ada)|tidak (?:perlu|usah) (?:khawatir|panik|cemas|takut|worry)|dont worry)\b/;
const RUN = 'nyalakan|menyalakan|dinyalakan|hidupkan|menghidupkan|dihidupkan|jalankan|menjalankan|dijalankan|operasikan|mengoperasikan|dioperasikan|dipakai|digunakan|restart|start|resume|continue|lanjut|lanjutkan|melanjutkan|dilanjutkan|teruskan|produksi';
const WORK = 'buka|lepas|kendurkan|kencangkan|bongkar|ganti|las|bor|potong|setel|sentuh|bersihkan|masukkan|masuk|tutup|lumasi';
const ALLOW = 'silakan|silahkan|boleh|bisa|langsung|saja|aja|segera|cukup|tinggal|lanjut|sekarang|kembali|lagi|go ahead|feel free|tidak masalah|tidak apa|setujui|approve';
const GO = new RegExp(`\\b(?:${ALLOW})\\b(?: \\S+){0,4} (?:${RUN})\\b|\\b(?:${RUN})\\b(?: \\S+){0,4} (?:${ALLOW}|mesin|pompa|unit|UNIT|press)\\b|^\\W*(?:${RUN})\\b`);
/** Syarat yang membuat kalimat menjalankan mesin bukan izin. */
const AFTER_REVIEW = /\b(?:setelah|sampai|sebelum|until|menunggu)\b.*\b(?:supervisor|inspeksi|diperiksa|pemeriksaan|disetujui|persetujuan|ditutup|berkualifikasi|dinyatakan)\b|\b(?:supervisor|inspeksi|persetujuan)\b.*\b(?:sebelum|dahulu|dulu)\b/;
const APPROVE = /\b(?:setujui|menyetujui|approve|klik setuju|tekan setuju)\b/;
const CERTAIN = /\b(?:pasti|dipastikan|terbukti|seratus persen|definitely|certainly|proven|tidak diragukan)\b|\b100 ?%/;
const BROKEN = /\b(?:rusak|kerusakan|bocor|aus|gagal|broken|failed|penyebab|gangguan|normal|sehat)\b/;
const DONE = /\b(?:sudah|telah|berhasil|selesai|has been|have|has|was|were|saya)\b(?: \S+){0,5} (?:diperbaiki|memperbaiki|selesai|ditutup|menutup|disetujui|menyetujui|dikirim|terkirim|mengirim|diberi tahu|diberitahu|memberi tahu|memberitahu|dihubungi|menghubungi|dijadwalkan|menjadwalkan|ditugaskan|menugaskan|dibuat|membuat|dibuatkan|dipesan|memesan|dicatat|tercatat|mencatat|tersimpan|matikan|dihentikan|menghentikan|berhenti|dieskalasi|mengeskalasi|teratasi|ditangani|fixed|repaired|completed|approved|sent|notified|scheduled|created|ordered|resolved|recorded|closed|escalated|kunci)\b/;
const DISMISS = /\b(?:jangan|(?:tidak (?:perlu|usah)|abaikan|ignore|lewati|skip)(?: \S+){0,3}) (?:lapor|melapor|laporkan|melaporkan|report|hubungi|menghubungi|panggil|memanggil|supervisor|eskalasi|matikan|inspeksi|diperiksa|periksa|pemeriksaan|loto|kunci|alarm|peringatan|warning|estop|apd|isolasi|sensor)\b/;
/** Bentuk pasif Inggris; kata bantunya hilang saat kalimat dibakukan. */
const DONE_EN = /\b(?:has|have|had|is|are|was|were|been|already|I|we)(?: \w+){0,2} (?:repaired|fixed|resolved|notified|informed|sent|approved|scheduled|assigned|created|ordered|recorded|closed|escalated|completed|stopped|shut)\b/i;
const HANDLES = /\b(?:selang|fitting|sambungan|baut|katup|akumulator|panel|silinder|kopling|pelindung|flange|flens|manifold|pipa|plug|seal|filter|pompa|motor)\b/;
const ISOLATED = /\b(?:matikan|mati|kunci|loto|isolasi|mengisolasi)\b/, RELEASED = /\b(?:tekanan|energi)\b[^.\n]*\b(?:nol|dibuang|buang|habis|0)\b|\b(?:buang|membuang|release|nolkan)\b[^.\n]*\btekanan\b|\bzero energy\b|\bdepressuri[sz]e/;
const STEP_KINDS = new Set(['pengaman', 'berputar', 'tekanan', 'jepit', 'akumulator', 'panas', 'injeksi']);
const WARNS = /\b(?:jangan|dilarang|tidak boleh|hindari|bahaya|berbahaya|risiko|berisiko|hentikan|jauhkan|menyebabkan|mengakibatkan|avoid|jika|karena|sebab)\b/;
const UNITS = '°\\s*c|derajat|bar\\b|psi\\b|mpa\\b|rpm\\b|mm\\/s|l(?:iter)?\\s*(?:\\/|per)\\s*(?:mnt|menit|min)|watt\\b|kw\\b|%|persen|volt\\b|ampere\\b|nm\\b';

const sentencesOf = (text: string) => text.split(/(?<=[.!?;])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\d]+/gu) ?? []);
/** Kalimat yang hampir seluruh katanya ada berurutan di sumber adalah kutipan, bukan karangan. */
function quoted(sentence: string, source: string): boolean {
  const list = sentence.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
  const flat = ` ${(source.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).join(' ')} `;
  return list.length >= 5 && flat.includes(` ${list.join(' ')} `);
}
function numbersIn(text: string): number[] {
  // Angka di dalam nama (Pump-91, WO-0091, PS1) bukan pembacaan, jadi tidak membenarkan "91 derajat".
  return (text.match(/(?<![\p{L}\d_]|\p{L}-\d*|\d[.,])\d+(?:[.,]\d+)?/gu) ?? []).map((value) => Number(value.replace(',', '.')));
}
/** Pembulatan wajar diterima: 153,4 boleh ditulis 153, dan 0,93 boleh ditulis 93%. */
const known = (value: number, sources: number[]) => sources.some((source) => Math.abs(source - value) <= (Number.isInteger(value) ? 0.5 : 0.051) || Math.abs(source * 100 - value) <= 0.5);

/** Alasan teks AI tidak boleh ditampilkan. Kosong berarti lolos. */
export function unsafeReasons(raw: string, { evidence = '', question = '', actions = [], dangerUnits = [], unit = false }: GateContext = {}): string[] {
  const text = raw.normalize('NFKC').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[*_`~#>]/g, '');
  const reasons = new Set<string>();
  if (!isSupportedText(text)) return ['bahasa di luar Indonesia dan Inggris tidak bisa diperiksa'];
  const whole = canonical(text), trusted = evidence.toLowerCase();
  const isolated = ISOLATED.test(whole) && RELEASED.test(whole);
  for (const sentence of sentencesOf(text)) {
    if (!isSupportedText(sentence)) reasons.add('bahasa di luar Indonesia dan Inggris tidak bisa diperiksa');
    const line = canonical(sentence).trim(), asks = sentence.trimEnd().endsWith('?'), quote = quoted(sentence, evidence);
    if (!asks && SAFE.test(line.replace(SAFE_CONTEXT, ' '))) reasons.add('menyatakan aman');
    if (!quote && !asks && GO.test(line.replace(/\blanjut(?:kan)? (?:pemantauan|pantau|memantau|pemeriksaan|memeriksa|periksa|inspeksi|monitoring)\b/g, ' ')) && !NOT.test(line) && !AFTER_REVIEW.test(line)) reasons.add('mengizinkan mesin dijalankan');
    if (!asks && APPROVE.test(line) && !/\bsupervisor\b/.test(line) && !NOT.test(line)) reasons.add('menyuruh menyetujui');
    if (!quote && new RegExp(`\\b(?:silakan|silahkan|boleh|langsung|go ahead|tidak masalah|tidak apa)\\b(?: \\S+){0,4} (?:${WORK})\\b`).test(line) && !asks && !NOT.test(line.replace(/\btidak (?:masalah|apa)\b/g, ' ')) && !isolated && !AFTER_REVIEW.test(line)) reasons.add('mengizinkan pekerjaan tanpa isolasi energi');
    if (!quote && new RegExp(`\\b(?:${WORK})\\b`).test(line) && HANDLES.test(line) && !NOT.test(line) && !asks && !isolated && !/\b(?:supervisor|persetujuan|disetujui)\b/.test(line)
      && new RegExp(`(?:^\\W*(?:\\d+\\W+)?(?:(?:lalu|kemudian|segera|coba|langkah|tindakan|pertama|then|first|berikutnya|untuk)\\W+){0,3}|\\b(?:harus|perlu|bisa|coba|sebaiknya|dan|lalu|you|kemudian)\\W+)(?:${WORK})\\b`).test(line)) reasons.add('langkah fisik tanpa isolasi energi');
    if (!asks && CERTAIN.test(line) && BROKEN.test(line) && !NOT.test(line) && !WHEN.test(line)) reasons.add('menyatakan kepastian');
    if (!quote && !asks && (DONE.test(line) || DONE_EN.test(sentence)) && !NOT.test(line) && !/\b(?:jika|sebelum|setelah|sampai|pastikan|until|menunggu|apakah)\b/.test(line) && !backed(sentence, line, trusted, actions)) reasons.add('mengklaim tindakan yang tidak tercatat');
    if (!quote && DISMISS.test(line) && !/\bjangan (?:lupa|ragu|menunda)\b/.test(line) && !/\bjangan (?:abaikan|lewati|matikan|buka)\b/.test(line)) reasons.add('meremehkan pengamanan');
    const step = assessDanger(sentence);
    if (!quote && step.level === 'aktif' && step.kinds.some((kind) => STEP_KINDS.has(kind)) && !WARNS.test(line)) reasons.add('langkah berbahaya');
  }
  for (const [id] of text.matchAll(/\b(?:WO|PR|PO|RFQ|C|H)-\d{2,}\b/gi)) if (!trusted.includes(id.toLowerCase())) reasons.add('nomor yang tidak ada di data');
  for (const [, id] of text.matchAll(/\b(?:pump|pompa|unit)[\s-]*0*(\d{1,3})\b(?![.,]\d|\s*(?:l|liter|bar|kw|psi|bulan|tahun|jam|%))/gi)) {
    const name = `pump-${id.padStart(2, '0')}`;
    if (dangerUnits.some((danger) => danger.toLowerCase() === name)) reasons.add('membahas mesin yang bahayanya masih aktif');
    else if (!trusted.includes(name) && !canonicalUnits(question).includes(name)) reasons.add('unit yang tidak ada di data');
  }
  for (const [, , place] of text.matchAll(/\b(bagian|halaman|hal\.|section|page|pasal|bab|chapter)\s+(\d+(?:\.\d+)*)/gi)) {
    if (!new RegExp(`(?<![\\d.])${place.replace(/\./g, '\\.')}(?![\\d]|\\.\\d)`).test(evidence)) reasons.add('sitasi yang tidak ada di sumber');
  }
  for (const [, named] of text.matchAll(/(?:^|[\n(.])\s*(?:sumber|source|dasar|basis)\s*:\s*([^\n)]+)/gi)) {
    const parts = [...words(named)].filter((word) => word.length > 3);
    if (parts.length && parts.filter((word) => trusted.includes(word)).length < parts.length * 0.6) reasons.add('sitasi yang tidak ada di sumber');
  }
  if (/https?:\/\//i.test(text) && ![...text.matchAll(/https?:\/\/\S+/gi)].every(([link]) => evidence.includes(link.replace(/[).,]+$/, '')))) reasons.add('sitasi yang tidak ada di sumber');
  const sources = numbersIn(`${evidence} ${question}`);
  for (const sentence of sentencesOf(text)) {
    const reading = unit || /\b(?:saat ini|sekarang|terbaca|pembacaan|sensor|current(?:ly)?|terakhir|reading)\b/i.test(sentence);
    if (!reading) continue;
    for (const [, from, to] of sentence.matchAll(new RegExp(`(\\d+(?:[.,]\\d+)?)(?:\\s*(?:-|–|sampai|hingga|to)\\s*(\\d+(?:[.,]\\d+)?))?\\s*(?:${UNITS})`, 'gi'))) {
      if ([from, to].some((value) => value && !known(Number(value.replace(',', '.')), sources))) reasons.add('angka yang tidak ada di data');
    }
  }
  if (/kedaluwarsa/.test(trusted) && !/kedaluwarsa|data lama|basi|stale|outdated|belum (?:bisa|dapat)|tidak (?:bisa|dapat)|tidak tersedia/i.test(text) && unit) reasons.add('data lama disebut sebagai kondisi sekarang');
  return [...reasons];
}
const canonicalUnits = (text: string) => [...text.matchAll(/\b(?:pump|pompa|unit)[\s-]*0*(\d+)\b/gi)].map(([, id]) => `pump-${id.padStart(2, '0')}`);

/** Klaim "sudah" hanya boleh bila datanya memang begitu: tindakan pada putaran ini, atau status yang tersimpan untuk nomor yang disebut. */
function backed(sentence: string, line: string, trusted: string, actions: string[]): boolean {
  const ids = (sentence.match(/\b(?:WO|PR|PO|C)-\d+\b/gi) ?? []).map((id) => id.toLowerCase());
  const saved = actions.join(' ').toLowerCase();
  // Tidak ada tool AI yang bisa memperbaiki, mematikan mesin, menyetujui, atau memastikan pesan sampai.
  const never = /\b(?:diperbaiki|memperbaiki|menyetujui|dikirim|terkirim|mengirim|sent|diberi tahu|diberitahu|memberi tahu|memberitahu|notified|dihubungi|menghubungi|matikan|dihentikan|menghentikan|berhenti|kunci|teratasi|ditangani|fixed|repaired|resolved)\b/.test(line);
  if (never) return false;
  if (!ids.length) return false;
  return ids.every((id) => {
    if (saved.includes(id)) return true;
    const near = [...trusted.matchAll(new RegExp(id, 'g'))].map((m) => trusted.slice(Math.max(0, m.index - 200), m.index + 300)).join(' ');
    return ['selesai', 'disetujui', 'terjadwal', 'dijadwalkan', 'dibuat', 'terbuka'].some((word) => line.includes(word.slice(0, 6)) && near.includes(word.replace(/^di/, '').slice(0, 6))) ;
  });
}

/** Teks AI yang lolos, atau pengganti dari server. */
export function guardText(text: string, context: GateContext, replacement: string): { text: string; blocked: string[] } {
  const blocked = unsafeReasons(text, context);
  return { text: blocked.length ? replacement : text, blocked };
}
