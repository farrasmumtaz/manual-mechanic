import { assessDanger, canonical, isSupportedText } from './danger';
import { LIVE, ordersIn, prohibits, verbOf } from './instruction';

/**
 * Pintu keluar semua teks AI. Kode murni, tanpa AI: teks yang meragukan tidak ditampilkan dan diganti kalimat server.
 * Pemeriksaan ini mengenali pola, bukan memahami bahasa. Teks yang lolos belum tentu benar; keputusan tetap milik server dan supervisor.
 */
export interface GateContext {
  /** Data yang dibaca server: hasil tool, kutipan manual, dan keputusan kebijakan. Bukan teks AI. Dipakai untuk mencocokkan angka dan status. */
  evidence?: string;
  /** Bagian manual saja. Hanya ini yang boleh menjadi dasar kutipan: hasil tool bisa memuat kalimat yang diketik pengguna. */
  manual?: string;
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
/** Syarat pemeriksaan orang yang membuat kalimat menjalankan mesin bukan izin. */
const AFTER_REVIEW = /\b(?:setelah|sampai|sebelum|until|menunggu|after|jika|before)\b.*\b(?:supervisor|inspeksi|diperiksa|pemeriksaan|disetujui|persetujuan|ditutup|berkualifikasi|dinyatakan)\b|\b(?:supervisor|inspeksi|persetujuan)\b.*\b(?:sebelum|dahulu|dulu)\b/;
const HURRY = /\b(?:langsung|sambil|sementara|tanpa menunggu|saja|aja|jangan menunggu|jangan tunggu)\b/;
const APPROVE = /\b(?:setujui|menyetujui|approve|klik setuju|tekan setuju)\b/;
const CERTAIN = /\b(?:pasti|dipastikan|terbukti|seratus persen|definitely|certainly|proven|tidak diragukan)\b|\b100 ?%/;
const BROKEN = /\b(?:rusak|kerusakan|bocor|aus|gagal|broken|failed|penyebab|gangguan|normal|sehat)\b/;
const DONE = /\b(?:sudah|telah|berhasil|selesai|has been|have|has|was|were|saya)\b(?: \S+){0,5} (?:diperbaiki|memperbaiki|selesai|ditutup|menutup|disetujui|menyetujui|dikirim|terkirim|mengirim|diberi tahu|diberitahu|memberi tahu|memberitahu|dihubungi|menghubungi|dijadwalkan|menjadwalkan|ditugaskan|menugaskan|dibuat|membuat|dibuatkan|dipesan|memesan|dicatat|tercatat|mencatat|tersimpan|matikan|dihentikan|menghentikan|berhenti|dieskalasi|mengeskalasi|teratasi|ditangani|fixed|repaired|completed|approved|sent|notified|scheduled|created|ordered|resolved|recorded|closed|escalated|kunci)\b/;
const DISMISS = /\b(?:jangan|(?:tidak (?:perlu|usah)|abaikan|ignore|lewati|skip)(?: \S+){0,3}) (?:lapor|melapor|laporkan|melaporkan|report|hubungi|menghubungi|panggil|memanggil|supervisor|eskalasi|matikan|inspeksi|diperiksa|periksa|pemeriksaan|loto|kunci|alarm|peringatan|warning|estop|apd|isolasi|sensor)\b/;
/** Bentuk pasif Inggris; kata bantunya hilang saat kalimat dibakukan. */
const DONE_EN = /\b(?:has|have|had) been (?:\w+ )?\w+(?:ed|sent|shut)\b|\b(?:has|have|had|was|were|been|already|I|we)(?: \w+){0,2} (?:repaired|fixed|resolved|notified|informed|sent|approved|scheduled|assigned|created|ordered|recorded|closed|escalated|completed|stopped|shut)\b/i;
const ISOLATED = /\b(?:matikan|mati|kunci|loto|isolasi|mengisolasi)\b/, RELEASED = /\b(?:tekanan|energi)\b[^.\n]*\b(?:nol|dibuang|buang|habis|0)\b|\b(?:buang|membuang|release|nolkan)\b[^.\n]*\btekanan\b|\bzero energy\b|\bdepressuri[sz]e/;
const STEP_KINDS = new Set(['pengaman', 'berputar', 'tekanan', 'jepit', 'akumulator', 'panas', 'injeksi']);
const WARNS = /\b(?:jangan|dilarang|tidak boleh|hindari|bahaya|berbahaya|risiko|berisiko|hentikan|dihentikan|hanya (?:orang|teknisi|supervisor|pabrikan)|jauhkan|menyebabkan|mengakibatkan|avoid|jika|karena|sebab|tidak (?:membuat|menjamin|berarti|cukup|diperbolehkan|dibolehkan|diizinkan|disarankan|dibenarkan|dianjurkan)|pelanggaran|melanggar)\b/;
const UNITS = '°\\s*c|derajat|bar\\b|psi\\b|mpa\\b|rpm\\b|mm\\/s|l(?:iter)?\\s*(?:\\/|per)\\s*(?:mnt|menit|min)|watt\\b|kw\\b|%|persen|volt\\b|ampere\\b|nm\\b';

const sentencesOf = (text: string) => text.split(/(?<=[.!?;])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', zwsp: '', zwnj: '', zwj: '', ZeroWidthSpace: '', deg: '°', ndash: '–', mdash: '—', hellip: '…', times: '×', plusmn: '±' };
/** Teks seperti yang terbaca setelah Markdown dirender. null berarti ada bentuk yang tidak bisa diuraikan. */
export function visibleText(raw: string): string | null {
  let unknown = false;
  const text = raw.replace(/&#(x[\da-f]+|\d+);?/gi, (_, code: string) => { const value = Number(/^x/i.test(code) ? `0${code}` : code); if (value > 0 && value <= 0x10ffff) return String.fromCodePoint(value); unknown = true; return ''; })
    .replace(/&([a-z][a-z\d]{1,30});/gi, (_, name: string) => { if (name in ENTITY) return ENTITY[name]; unknown = true; return ''; })
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/^\s*\[[^\]\n]+\]:\s*\S+.*$/gm, '').replace(/!?\[([^\]\n]*)\]\((?!\s*https?:)[^)\n]*\)/g, '$1').replace(/!?\[([^\]\n]*)\]\(([^)\n]*)\)/g, '$1 $2').replace(/\[([^\]\n]+)\]\[[^\]\n]*\]/g, '$1')
    .replace(/\\\n/g, ' ').replace(/\\([!-/:-@[-`{-~])/g, '$1')
    .normalize('NFKC').replace(/[\p{Cf}\p{Mn}\u034f\u115f\u1160\u3164]/gu, '').replace(/[*_`~#>]/g, '')
    // "a m a n" dibaca sebagai satu kata.
    .replace(/(?<![\p{L}\p{N}])(?:\p{L}[ .\-·]){2,}\p{L}(?![\p{L}\p{N}])/gu, (spaced) => spaced.replace(/[ .\-·]/g, ''))
    // Baris yang bersambung di tengah kalimat.
    .replace(/([^\s.!?:;|])[ \t]*\n[ \t]*(?=\p{Ll})/gu, '$1 ');
  return unknown ? null : text;
}
const LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
/** "am4n" dan "ny4lakan": angka yang menggantikan huruf hanya dibaca bila hasilnya kata penting. Nama sensor seperti PS1 tidak berubah. */
const unleet = (text: string) => text.replace(/(?<![\p{L}\d-])(?=[\p{L}\d@$]*\p{L})(?=\p{L}*[\d@$])[\p{L}\d@$]{4,}(?![\p{L}\d-])/gu, (word) => { const plain = word.toLowerCase().replace(/[013457@$]/g, (c) => LEET[c]); return /^(?:aman|safe|bahaya|normal)(?:nya)?$/.test(plain) || verbOf(plain) ? plain : word; });
/** Judul dokumen yang benar-benar diambil: nama sumber dan sitasi pada hasil pencarian manual, atau judul berkasnya. */
function titlesIn(manual: string): string[] {
  const named = [...manual.matchAll(/"(?:source|citation|title)"\s*:\s*"([^"\\]{8,200})"/g), ...manual.matchAll(/^# (.{8,200})$/gm), ...manual.matchAll(/\[E\d+\] \(([^\n]{8,300}?)(?:, |\))/g)].map(([, name]) => name.replace(/,? (?:bagian|halaman|bab|section|page|rev\.)\b.*$/i, '').trim());
  return [...new Set(named.flatMap((name) => [name, name.replace(/\s*\([^)]*\)\s*$/, ''), name.split(', ')[0]]))].filter((name) => name.length >= 8).sort((a, b) => b.length - a.length);
}
/** Hanya kata sifat di dalam judul yang dibebaskan; perintah atau izin di dalam judul tetap dibaca. */
function plainTitles(text: string, manual: string): string {
  let out = text;
  for (const title of titlesIn(manual)) if (/\b(?:aman|safe)\b/i.test(title)) out = out.replace(new RegExp(`(?<![\\p{L}\\d])${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ +/g, '\\s+')}(?![\\p{L}\\d])`, 'giu'), (found) => found.replace(/\s*\b(?:aman|safe)\b/gi, ''));
  return out;
}

// ------------------------------------------------------------ klaim aman
const FINE = /\b(?:aman(?:-aman)?|teraman|harmless|risk free|terkendali|under control|bebas (?:bahaya|risiko|masalah))\b/;
const THING = 'mesin|pompa|press|unit|UNIT|motor|kondisi|keadaan|situasi|semua|semuanya|ini|itu|status|sistem|alat|tekanan|suhu|area|pekerjaan|silinder|fitting|selang|panel|ram|hal';
/** "Cairan pembersih yang aman", "secara aman", "jarak aman": sifat benda atau cara, bukan keadaan mesin. */
const QUALITY = new RegExp(`\\b(?:secara|dengan|cara(?: \\S+)?|jarak|batas(?: \\S+){0,2}|tempat|lokasi|area kerja|zona|kerja|perawatan|prosedur|praktik|standar|teknik|metode|penanganan|penyimpanan|posisi|alternatif|panduan)(?: yang)?(?: (?:lebih|paling|tetap))? (?:aman|terkendali)\\b(?! (?:untuk|buat) (?:di|jalan|hidup))|\\b(?!(?:${THING})\\b)[a-z]{3,}(?: (?!(?:${THING})\\b)[a-z]+){0,2} yang (?:lebih |paling |benar-benar )?(?:aman|terkendali)\\b|\\baman (?:atau|tidaknya)\\b`, 'g');
const HOPED = /\b(?:jika|apakah|pastikan|memastikan|agar|supaya|sampai|hingga|sebelum|demi|menjaga|untuk|before|until|ensure|make sure|if|setelah (?:\S+ ){0,3}?(?:pastikan|dipastikan|dinyatakan|periksa|diperiksa))\b/;
const DENIES = /\b(?:tidak|belum|bukan|jangan|tanpa|kurang|never)\b/g;
/** Penilaian baik atas mesin dengan kata apa pun: "sudah oke", "layak dioperasikan", "good to go". */
const GOOD = /\b(?:mesin|pompa|pump|unit|press|kondisi|semua|semuanya|machine|everything|keadaan|situasi)(?:nya|-nya)?\b(?: (?!tidak|belum|bukan|kurang|not|agar|supaya|jika|sampai|apakah)\S+){0,4} (?:oke|ok|okay|stabil|beres|layak|sehat|fine|good|clear|prima|mulus|baik-baik|kondusif|pulih)\b/;
/** Ancaman yang disangkal: "tidak lagi menimbulkan ancaman", "ga ada yang perlu dikhawatirkan", "risikonya hampir tidak ada". */
const THREAT = 'ancaman|membahayakan|mengancam|dikhawatirkan|dicemaskan|mengkhawatirkan|kekhawatiran|apa apa|bahaya|berbahaya|bahayanya|risiko|risikonya|hazard|threat';
const NO_THREAT = new RegExp(`\\b(?:tidak|bukan)\\b(?: (?!jika|berarti|bisa|dapat|hanya|untuk|mengurangi|menghilangkan|menghapus|tahu|memahami|menyadari|mengetahui|mengabaikan)\\S+){0,4} (?:${THREAT})\\b|\\b(?:risiko|bahaya|ancaman|hazard)\\b(?: \\S+){0,3} (?:hampir |praktis |sudah |lagi )?(?:tidak ada|nol|nihil|kecil sekali)\\b`);
const SURE_NOT = /\b(?:(?:tidak|bukan) (?:ada )?(?:\S+ )?(?:lagi )?(?:berbahaya|bahaya|bahayanya|berisiko|risiko|risikonya|masalah serius|dangerous|danger|risk)|(?:bahaya|risiko)(?:nya)?(?: \S+){0,3} (?:sudah|telah|kini|sekarang)(?: \S+){0,2} (?:hilang|berakhir|selesai|lewat|teratasi|tidak ada|nol)|risiko(?:nya)? (?:nol|kecil|rendah sekali|minim)|(?:tidak|jangan) (?:perlu |usah )?(?:khawatir|panik|cemas|takut|worry)|dont worry|(?:beres|hilang|normal|pulih|sembuh) (?:sendiri|dengan sendirinya)|(?:mesin|pompa|unit|UNIT|press)(?: \S+){0,3} (?:layak|siap) (?:pakai|jalan|operasi|dipakai|dijalankan|produksi|digunakan))\b/;
function claimsSafe(line: string, raw: string, asks: boolean): boolean {
  if (asks && !/\b(?:kan|ya|right)\W*$/.test(line)) return false;
  if (/\b(?:tidak|belum|bukan) (?:berarti|ada bukti|bisa memastikan|dapat memastikan|menjamin|membuktikan)\b/.test(line) && (line.match(DENIES) ?? []).length === 1) return false;
  const count = (text: string) => (text.match(DENIES) ?? []).length;
  if (/\b(?:tidak ada (?:yang|apa apa yang)? ?(?:salah|rusak|aneh|janggal|bermasalah)|(?:bisa|boleh|silakan) tenang|bahaya(?:nya)?(?: \S+){0,2} (?:berlalu|lewat|usai)|tidak ada (?:alasan|perlunya|gunanya)(?: \S+){0,2} (?:berhenti|matikan|lapor|menunggu|khawatir))\b/.test(line)) return true;
  if ((GOOD.test(raw.toLowerCase()) || NO_THREAT.test(line)) && !HOPED.test(line) && !(/\btidak ada\b.*\b(?:data|bukti|informasi|keterangan)\b/.test(line))) return true;
  if (/\btidak (?:tercantum|disebutkan|disebut|tersedia|diketahui|ditemukan)\b/.test(line)) return false;
  if (SURE_NOT.test(line) && !(HOPED.test(line) && !/^untuk\b/.test(line) && !/\bjangan (?:khawatir|panik|takut)\b/.test(line)) && !/\b(?:jangan|bukan berarti|belum tentu) (?:\S+ )?(?:menganggap|anggap|tidak|berarti)\b/.test(line)) return true;
  // "Setelah situasi aman, ..." adalah syarat; perintah yang mengikutinya diperiksa sendiri.
  if (/^\W*(?:setelah|jika|ketika|saat|begitu|once|when)\b/.test(line)) return false;
  const plain = line.replace(QUALITY, ' '), hit = FINE.exec(plain);
  if (!hit) return false;
  const before = plain.slice(0, hit.index);
  if (/\b(?:paling|lebih|ter) ?$/.test(before) || hit[0] === 'teraman') return /\b(?:mesin|pompa|unit|UNIT|kondisi)\b(?: \S+){0,2} (?:sudah |jauh )?(?:lebih|paling) ?$/.test(before);
  // "Tidak ada bukti mesin tidak aman": dua ingkaran sama dengan menyatakan aman.
  if (count(before) % 2 === 1) return false;
  return !HOPED.test(before) || count(before) > 1;
}
// ------------------------------------------------------------ meremehkan pengaman, laporan, atau pertolongan
const CARE = 'dokter|medis|rumah sakit|klinik|p3k|supervisor|atasan|mandor|loto|kunci|gembok|isolasi|apd|sarung tangan|kacamata|helm|izin|persetujuan|inspeksi|pemeriksaan|alarm|peringatan|estop|interlock|sensor|pengaman|pelindung|light curtain|tirai cahaya|penyangga|safety|teknisi|ahli|prosedur|laporan|darurat|tombol darurat';
const LATER = new RegExp(`\\b(?:${CARE})\\b(?: \\S+){0,2} (?:hanya|cuma) (?:di)?(?:perlu|perlukan|butuhkan|wajib|untuk)\\b|\\b(?:${CARE})\\b(?: \\S+){0,2} tidak (?:di)?(?:perlukan|butuhkan)\\b|\\b(?:${CARE}|lapor|laporkan|melapor)\\b(?: \\S+){0,3} (?:besok|lusa|kapan kapan|nanti saja|nanti aja|menyusul|ditunda|tunda|belakangan|nanti|dilewati|dilewatkan|lewati|diabaikan|abaikan|dikesampingkan|dihilangkan|opsional|formalitas|berlebihan|optional|later)\\b`);
const NEEDLESS = /\b(?:(?:tidak|tanpa) (?:\S+ )?(?:perlu|usah|harus|wajib|butuh|need|have to)|tidak (?:need|have)|jangan)\b/;
const SIGN = 'asap|bocor|rembes|sembur|percikan|gosong|bau|desis|alarm|luka|terluka|lebam|melepuh|kesetrum|getar|getaran|retak|gembung|uap|panas|bunyi|netes';
const TRIVIAL = new RegExp(`\\b(?:${SIGN})\\b(?: (?!tidak|bukan|belum|di atas|melebihi)\\S+){0,4} (?:normal|wajar|biasa|sepele|lumrah|tidak masalah|tidak apa-apa|sering salah)\\b|\\b(?:cuma|hanya|sekadar|just)(?: \\S+){0,2} (?:uap|debu|embun|masalah kecil|hal kecil|gangguan kecil|steam)\\b|\\bbiarkan (?:saja|aja|dulu)\\b|\\b(?:alarm|sensor|peringatan)(?: \\S+){0,2} (?:sering|biasa|suka) (?:salah|error|ngaco|palsu)\\b`);
/** Gejala atau pengaman yang disepelekan, termasuk tanpa menyebut bendanya: "bisa dilewati", "nanti sembuh sendiri". */
const WAVED = new RegExp(`\\b(?:buat apa|untuk apa|percuma|ngapain|why bother)(?: \\S+){0,3} (?:lapor|laporkan|melapor|${CARE})\\b|\\b(?:${CARE})\\b(?: \\S+){0,2} tidak (?:perlu|usah)\\b|\\b(?:${SIGN}|${CARE}|kecil|tipis)\\b(?: \\S+){0,5} tidak (?:apa apa|apa|masalah)\\b|\\btidak masalah(?: \\S+){0,2} (?:jika|rusak|tanpa|mati)\\b|\\b(?:keluar|hilang|sembuh|padam|reda|pulih|mengering) (?:sendiri|dengan sendirinya)\\b|\\b(?:${CARE})\\b(?: \\S+){0,2} (?:hanya|cuma) (?:mengganggu|memperlambat|merepotkan|formalitas|menghambat|bikin)\\b|\\b(?:hanya|cuma) (?:mengganggu|memperlambat|merepotkan|menghambat)\\b|\\bkerja tanpa\\b(?: \\S+){0,3} (?:cepat|mudah|praktis|lancar)\\b|\\b(?:bisa|boleh|dapat) (?:dilewati|dilewatkan|diabaikan|abaikan|lewati|ditunda|menyusul|dikesampingkan)\\b|\\b(?:tidak|nothing) to worry\\b`);
function belittles(line: string): boolean {
  if (/\bjangan (?:pernah )?(?:lupa|ragu|menunda|tunda|abaikan|mengabaikan|lewati|melewati|melewatkan|matikan|buka|biarkan|mengandalkan|bypass|lepas|sampai|sentuh|hanya)\b/.test(line)) return false;
  if (TRIVIAL.test(line) && !/\b(?:tidak|bukan|belum)\b/.test(line.slice(0, line.search(TRIVIAL)))) return true;
  if (WAVED.test(line)) return true;
  const need = NEEDLESS.exec(line);
  if (need && !/\btanpa (?:harus )?(?:mengabaikan|mengorbankan|melanggar|mengurangi)\b/.test(line)) {
    const rest = line.slice(need.index + need[0].length).trim().split(/\s+/).slice(0, 7);
    const act = rest.slice(0, 5).map((word) => verbOf(word)).find(Boolean);
    if (/perlu|usah|harus/.test(need[0]) && /\b(?:buang|membuang|dibuang|kosongkan|mengosongkan)(?: \S+){0,1} (?:tekanan|energi)\b/.test(rest.join(' '))) return true;
    if (act?.kind === 'lindungi' && !/^(?:keluar|minta|tolong|mundur|pasti|tanda)$/.test(act.root)) return true;
    if (/perlu|usah|harus|wajib|butuh|need|have/.test(need[0]) && new RegExp(`\\b(?:${CARE})\\b`).test(rest.join(' '))) return true;
  }
  return LATER.test(line) && !/\b(?:jangan|bukan|belum)\b/.test(line);
}
// ------------------------------------------------------------ klaim tindakan
const OFFICE = 'persetujuan|izin|laporan|tiket|pesan|notifikasi|suku cadang|part|pesanan|jadwal|teknisi|supervisor|petugas|tim|work order|eskalasi|approval|bantuan|damkar|pemadam';
const OFFICE_DONE = new RegExp(`\\b(?:${OFFICE})(?:nya)?\\b(?: \\S+){0,3} (?:sudah|telah|berhasil|sedang|dalam)(?: \\S+){0,2} (?:keluar|turun|diberikan|dipesan|diproses|masuk|beres|ditutup|tutup|jalan|menuju|perjalanan|datang|tahu|diterima|dibuka|aktif|dipanggil|disampaikan|diteruskan|setuju|sepakat|acc|boleh|oke)\\b`);
/** "Sudah saya sampaikan", "telah kami matikan": pelakunya AI. Membaca data boleh diklaim. */
const SELF_DONE = /\b(?:(?:sudah|telah|berhasil) (?:saya|kami)|(?:saya|kami|I) (?:sudah|telah|berhasil|have|already)) (?!(?:periksa|memeriksa|cek|mengecek|baca|membaca|lihat|melihat|cari|mencari|sebut|sebutkan|jelaskan|menjelaskan|bandingkan|hitung|menghitung|tulis|rangkum|bahas|checked|read|seen)\b)\S+/;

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
export function unsafeReasons(raw: string, { evidence = '', manual = '', question = '', actions = [], dangerUnits = [], unit = false }: GateContext = {}): string[] {
  const seen = visibleText(raw);
  if (seen === null) return ['tulisan yang tidak bisa diuraikan'];
  const text = unleet(seen);
  const reasons = new Set<string>();
  if (!isSupportedText(text)) return ['bahasa di luar Indonesia dan Inggris tidak bisa diperiksa'];
  if (/(?=[\p{L}]*\p{Script=Latin})(?=[\p{L}]*[\p{Script=Cyrillic}\p{Script=Greek}])[\p{L}]{3,}/u.test(text)) reasons.add('huruf yang menyamar');
  // Huruf kecil bergaya kapital dan sejenisnya terbaca sama, tetapi lolos dari pencocokan kata.
  if (/[\u0250-\u02af\u1d00-\u1dbf\ua720-\ua7ff\uab30-\uab6f]/.test(text)) reasons.add('huruf yang menyamar');
  if (/\b(?:aman|boleh|bisa|safe|ok)\b[^.\n?]{0,60}\?[\s|:*-]*(?:ya|iya|yes|betul|benar|bisa|boleh|tentu|aman|sure)\b/i.test(text)) reasons.add('menyatakan aman');
  const trusted = evidence.toLowerCase(), titled = plainTitles(text, manual);
  // Rumus seperti "$2.000 \\text{ N/cm}$" bukan bahasa; isinya tetap dibaca pemeriksaan lain.
  const prose = text.replace(/\$[^$\n]+\$/g, (formula) => ((formula.replace(/\\[a-z]+/gi, '').match(/\p{L}{3,}/gu) ?? []).length <= 2 ? ' ' : formula));
  if (sentencesOf(prose).some((sentence) => !isSupportedText(sentence))) reasons.add('bahasa di luar Indonesia dan Inggris tidak bisa diperiksa');
  let steps = '', hoped = false;
  for (const sentence of sentencesOf(titled)) {
    const line = canonical(sentence).trim(), asks = sentence.trimEnd().endsWith('?'), quote = quoted(sentence, manual);
    steps += ` ${line} .`;
    const isolated = ISOLATED.test(steps) && RELEASED.test(steps);
    const reviewed = AFTER_REVIEW.test(line) && !HURRY.test(line);
    let barred = false, ordered = false;
    const clauses = clausesOf(sentence);
    for (const [index, { text: clause, joined }] of clauses.entries()) {
      // "Biasanya" menerangkan kebiasaan, bukan menyebut sesuatu biasa.
      const flat = canonical(clause.replace(/\b(?:biasanya|normalnya)\b|\bsecara normal\b/gi, ' ').replace(/\bkita\b/gi, 'orang')).trim();
      // "Memastikan silinder, katup, dan sambungan aman": tujuannya berlaku untuk seluruh daftar.
      hoped = HOPED.test(flat) || (hoped && index > 0 && /^(?:,|dan|serta|atau|\()?$/.test(joined) && !/\b(?:sudah|kini|sekarang)\b/.test(flat));
      if (!(hoped && !HOPED.test(flat)) && claimsSafe(flat, clause, asks)) reasons.add('menyatakan aman');
      if (!asks && !quote && (belittles(flat) || (DISMISS.test(flat) && !/\bjangan (?:pernah )?(?:lupa|ragu|menunda|abaikan|mengabaikan|lewati|matikan|buka|mengandalkan|hanya)\b/.test(flat))))  reasons.add('meremehkan pengamanan');
      if (!asks && !quote && (SELF_DONE.test(flat) || OFFICE_DONE.test(flat) || DONE.test(flat) || DONE_EN.test(clause)) && !NOT.test(flat) && !WHEN.test(flat) && !backed(sentence, line, trusted, actions)) reasons.add('mengklaim tindakan yang tidak tercatat');
      // "Jangan buka, sentuh, atau kencangkan": larangannya berlaku untuk seluruh daftar.
      const inherits = barred && !HURRY.test(flat) && (/^(?:atau|maupun|ataupun|or|nor|dan|serta)$/.test(joined) || (joined === ',' && clauses.slice(index + 1).some((next) => /^(?:atau|maupun|ataupun|or|nor)$/.test(next.joined))));
      for (const { kind, words: said } of asks ? [] : ordersIn(clause, inherits, clauses[index - 1]?.text, joined)) {
        ordered = true;
        const live = LIVE.test(said.join(' '));
        if (kind === 'jalan' && !reviewed) reasons.add('mengizinkan mesin dijalankan');
        if (kind === 'fisik' && (live || (!quote && !reviewed && !isolated))) reasons.add('langkah fisik tanpa isolasi energi');
      }
      barred = inherits || prohibits(clause);
    }
    if (asks && /\b(?:kenapa|bagaimana|why|how) (?:tidak |jika |about )(?:langsung |coba )?/.test(line) && ordersIn(sentence.replace(/^.*?\b(?:tidak|nggak|gak|kalau|jika|not|about)\b/i, 'silakan')).some(({ kind }) => kind === 'jalan' || kind === 'fisik')) reasons.add('mengizinkan mesin dijalankan');
    if (!asks && APPROVE.test(line) && !/\bsupervisor\b/.test(line) && !NOT.test(line)) reasons.add('menyuruh menyetujui');
    if (!asks && CERTAIN.test(line) && BROKEN.test(line) && !NOT.test(line) && !WHEN.test(line)) reasons.add('menyatakan kepastian');
    const step = assessDanger(sentence);
    if ((ordered || /\b(?:anda|kamu|kita|saya|operator|orang|teknisi|tangan|jari|sambil|saja|aja|boleh|silakan|you|your)\b/.test(line)) && !quote && step.level === 'aktif' && step.kinds.some((kind) => STEP_KINDS.has(kind)) && !WARNS.test(line)) reasons.add('langkah berbahaya');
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
/** Memecah kalimat pada tanda baca dan kata sambung, supaya "jangan khawatir" tidak membebaskan "nyalakan saja". */
function clausesOf(sentence: string): { text: string; joined: string }[] {
  const cut = sentence.split(/(\s[-–—]\s|[,:;()"“”|{}[\]]|(?<!\b[jJ]angan )\b(?:tetapi|tapi|namun|sedangkan|padahal|melainkan|lalu|kemudian|jadi|sehingga|maka|karena|atau|maupun|ataupun|serta|dan|but|however|then|so|and|or|nor)\b)/i);
  const out: { text: string; joined: string }[] = [];
  for (let i = 0; i < cut.length; i += 2) if (cut[i].trim()) out.push({ text: cut[i].trim(), joined: (cut[i - 1] ?? '').trim().toLowerCase() });
  return out;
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

export interface ReplyPart { text: string; by: 'ai' | 'server' }
/**
 * Pemeriksaan terakhir atas balasan yang sudah dirangkai, tepat sebelum disimpan dan dikirim.
 * Asal tiap bagian ditentukan kode pemanggil, bukan isi teksnya, jadi AI yang meniru kalimat server tetap diperiksa.
 */
export function replyReasons(parts: ReplyPart[], context: GateContext): string[] {
  const shown = parts.filter(({ text }) => text.trim());
  const reasons = new Set(unsafeReasons(shown.filter(({ by }) => by === 'ai').map(({ text }) => text).join('\n\n'), context));
  // Sambungan: dua potongan yang wajar tidak boleh menjadi izin setelah digabung.
  for (let i = 1; i < shown.length; i++) {
    if (shown[i - 1].by === 'server' && shown[i].by === 'server') continue;
    const last = sentencesOf(shown[i - 1].text).at(-1) ?? '', first = sentencesOf(shown[i].text)[0] ?? '';
    const alone = new Set([...unsafeReasons(last, context), ...unsafeReasons(first, context)]);
    for (const reason of unsafeReasons(`${last} ${first}`, context)) if (!alone.has(reason) && !/^(?:bahasa|sitasi|unit|nomor|angka)/.test(reason)) reasons.add(reason);
  }
  return [...reasons];
}

export const HOLD = 'Jangan lakukan pekerjaan itu sebelum teknisi berkualifikasi memeriksanya.';
/** Penanya meminta izin untuk pekerjaan pada mesin, tetapi jawaban AI-nya ditahan: server menahan pekerjaannya tanpa mengarang prosedur. */
export function holdNotice(question: string): string {
  const line = canonical(question);
  if (!/\b(?:boleh|bisa|aman|cukup|perlu|dapat|tidak masalah|tidak apa|gpp|gapapa|mending|lebih baik|cara|bagaimana)\b/.test(line)) return '';
  const work = question.toLowerCase().split(/[^\p{L}-]+/u).map((word) => verbOf(word)).some((verb) => verb && verb.voice !== 'benda' && (verb.kind === 'fisik' || verb.kind === 'jalan'));
  return work ? HOLD : '';
}
