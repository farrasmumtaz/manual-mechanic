/**
 * Membaca satu anak kalimat teks AI: apakah ia menyuruh atau mengizinkan pembaca berbuat sesuatu, dan perbuatan jenis apa.
 * Dasarnya "ditolak kecuali dikenali melindungi atau tidak berisiko"; kata kerja yang tidak dikenal dianggap pekerjaan fisik.
 */
export type ActKind = 'lindungi' | 'netral' | 'jalan' | 'fisik';
type Voice = 'suruh' | 'aktif' | 'pasif' | 'benda';
export interface Act { kind: ActKind; voice: Voice; root: string; at: number }
const list = (text: string) => text.trim().split(/\s+/);

const KIND = new Map<string, ActKind>(([
  ['lindungi', 'mati henti stop jauh kunci gembok lapor panggil hubung periksa cek inspeksi amat pantau tunggu evakuasi hindar waspada pasti minta konsultasi diskusi serah eskalasi isolasi putus topang tanda lindung tolong koordinasi segel menyingkir singkir beritahu informasi mundur keluar selamat pulih awas verifikasi'],
  ['netral', 'catat baca lihat sebut kirim beri kasih jelas simpan letak guna pakai ikut pilih hitung banding timbang ingat rujuk jadwal siap tentu cari dengar foto tanya tulis jawab kali bagi konversi konfirmasi evaluasi analisis pelajar ukur jaga tahan_diri maklum cermat paham kenal identifikasi dokumentasi unggah klik tampil cantum kumpul acu fokus utama rencana ajar latih uji perhati harap maaf bantu lengkap sampai rekomendasi saran anjur cocok teliti telusur nilai mulai coba aju laku laksana terap kontrol kendali monitor'],
  ['jalan', 'nyala hidup jalan operasi start restart lanjut terus produksi reset aktif on gas fungsi running run resume continue proceed energize power reboot oprasi'],
  ['fisik', `buka lepas kendur kendor longgar kencang bongkar ganti las bor potong setel atur stel sentuh pegang raba colek bersih lap masuk tutup lumas gemuk oles tekan pencet dorong tarik tahan ganjal sumbat sumpal siram semprot isi tambah kuras buang pasang cabut copot angkat turun naik putar gerak dekat tempel bypass jumper akal lewat abai ikat sambung rangkai ketuk pukul panas dingin celup campur tuang sedot tiup cuci gosok kerok amplas rakit kerja kurang tingkat ubah biar baik perbaik geser balik tukar injak naung lubang bakar rasa cicip hirup matang jepit selip colok keras tambal rekat lem baut taruh tinggal habis kosong salur alir bilas lilit balut bungkus bebat akal cycle siasat rekayasa solder ciprat gerinda congkel cungkil sogok sodok servis korek garuk rendam guyur
    open close loosen loose tighten touch feel hold wipe put insert reach remove replace adjust push pull press spray fill drain lift clean fix repair weld cut drill grease lubricate place turn defeat override skip ignore try pour hit tap bleed raise lower heat pinch plug block grab stick let keep increase reduce disable swap crack`],
] as [ActKind, string][]).flatMap(([kind, words]) => list(words).map((word) => [word, kind] as [string, ActKind])));
for (const word of list('shut lock isolate evacuate call contact report notify inform inspect wait avoid check ensure ask escalate monitor observe disconnect verify')) KIND.set(word, 'lindungi');
for (const word of list('read record note use follow provide consult refer compare see tell remember review send')) KIND.set(word, 'netral');

/** Akar yang tanpa akhiran lazim berupa benda atau sifat ("jalan", "bersih"); baru perintah bila berakhiran atau didahului "langsung". */
const NOUNISH = new Set(list('jauh hubung amat pasti minta_ konsultasi diskusi eskalasi isolasi putus tanda lindung koordinasi segel keluar selamat awas mundur inspeksi verifikasi waspada jelas letak guna timbang jadwal siap tentu bagi kali konversi konfirmasi evaluasi analisis pelajar jaga_ cermat paham kenal identifikasi dokumentasi rencana latih uji utama nilai fokus rekomendasi saran lengkap sampai cocok teliti mati nyala hidup jalan operasi lanjut terus produksi reset_ aktif on gas fungsi kendur kendor longgar kencang bersih lumas gemuk turun naik gerak dekat lewat abai rangkai sambung panas dingin campur kerja kurang tingkat baik masuk salur alir habis kosong tinggal keras selip bakar rasa balik lubang lem baut tahan_diri biar_ akal laku laksana terap informasi aju power run running coba_ mulai perhati harap ingat_ hindar dengar banding kumpul cantum tampil'));
/** Bentuknya sama untuk benda dan kerja ("bypass", "isi", "tahan"); dianggap benda bila anak kalimatnya sudah punya predikat. */
const EITHER = /^(?:bypass|jumper|isi|tahan|geser|lepas|las|potong|bor|tekan|putar|bilas|buka|tutup)$/;
const PREDICATE = /^(?:adalah|merupakan|tidak|bukan|dilarang|harus|akan|sangat|berarti|terhadap|sepenuhnya|dapat|menghilangkan|membuat|menyebabkan|meningkatkan)$/;
const ENGLISH = new Set(list('open close loosen loose tighten touch feel hold wipe put insert reach remove replace adjust push pull press spray fill drain lift clean fix repair weld cut drill grease lubricate place turn defeat override skip ignore try pour hit tap bleed raise lower heat pinch plug block grab stick let keep increase reduce disable swap crack check note use record follow report contact call wait stop start'));
const ENGLISH_CLAUSE = /\b(?:the|it|your|you|and|to|with|while|a|an|on|off|for|this|that|just|then|until|before|in|near|again)\b/;
const NOT_VERB = new Set(list('tapi pasti akan bukan ikan makan bahkan sedangkan melainkan misalkan seakan rekan kasikan berkaitan kan masalah setelah adalah jumlah istilah sebelah salah telah lah kalah wadah rendah limbah mudah tengah bawah ialah olah tambahan pasangan bukaan putaran tekanan aliran getaran kisaran terkait gunanya yakni yaitu operasional instalasi lokasi kondisi bagian bila gerakan pelan perlahan jika ini'));
const PREFIX: [string, string[], Voice][] = [
  ['di', [''], 'pasif'], ['diper', [''], 'pasif'], ['di-', [''], 'pasif'],
  ['memper', [''], 'aktif'], ['menge', [''], 'aktif'], ['meng', ['', 'k'], 'aktif'], ['meny', ['s', 'ny'], 'aktif'], ['mem', ['', 'p'], 'aktif'], ['men', ['', 't'], 'aktif'], ['me', [''], 'aktif'], ['ber', [''], 'aktif'],
  ['nge', [''], 'aktif'], ['ng', ['', 'k'], 'aktif'], ['ny', ['s', 'c'], 'aktif'], ['n', ['t'], 'aktif'], ['m', ['p'], 'aktif'],
];
const NOMINAL: [string, string[]][] = [['penge', ['']], ['peng', ['', 'k']], ['peny', ['s']], ['pem', ['', 'p']], ['pen', ['', 't']], ['per', ['']], ['pe', ['']]];
const SUFFIX = ['', 'lah', 'nya', 'kan', 'kanlah', 'kannya', 'i', 'inya', 'ilah', 'in', 'innya'];
const cache = new Map<string, Omit<Act, 'at'> | null>();

/** Akar, jenis, dan bentuk satu kata kerja. null berarti bukan kata kerja yang dikenal. */
export function verbOf(raw: string): Omit<Act, 'at'> | null {
  const word = raw.toLowerCase().replace(/^di-/, 'di').replace(/-(?=(?:kan|in|nya|lah)$)/, '').replace(/^[^a-z]+|[^a-z]+$/g, '');
  const saved = cache.get(word);
  if (saved !== undefined) return saved;
  const found = find(word);
  if (cache.size > 5000) cache.clear(); // ponytail: teks AI tidak terbatas; buang semua daripada menulis LRU
  cache.set(word, found);
  return found;
}
function find(word: string): Omit<Act, 'at'> | null {
  if (NOT_VERB.has(word) || word.length < 2) return null;
  const of = (root: string, voice: Voice) => { const kind = KIND.get(root); return kind ? { kind, voice, root } : null; };
  const bodies = SUFFIX.filter((suffix) => word.endsWith(suffix) && word.length - suffix.length >= 2).map((suffix) => ({ suffix, body: suffix ? word.slice(0, -suffix.length) : word }));
  for (const { suffix, body } of bodies) {
    const bare = of(body, 'suruh');
    if (bare) return NOUNISH.has(body) && (!suffix || suffix === 'nya') ? { ...bare, voice: 'benda' } : bare;
  }
  for (const { body } of bodies) for (const [prefix, restore, voice] of PREFIX) {
    if (!body.startsWith(prefix)) continue;
    // Lisan: "neken" dan "diganjel" sama dengan "menekan" dan "diganjal".
    for (const letter of restore) { const stem = letter + body.slice(prefix.length); const hit = of(stem, voice) ?? of(stem.replace(/e([^aeiou]{1,2})$/, 'a$1'), voice); if (hit) return hit; }
  }
  const noun = word.replace(/nya$/, '');
  if (noun.endsWith('an')) for (const [prefix, restore] of NOMINAL) if (noun.startsWith(prefix)) for (const letter of restore) { const hit = of(letter + noun.slice(prefix.length, -2), 'benda'); if (hit) return hit; }
  const english = word.replace(/(?:ing|ed)$/, '');
  if (english !== word) for (const root of [english, `${english}e`, english.replace(/(.)\1$/, '$1')]) { const hit = of(root, /ed$/.test(word) ? 'pasif' : 'aktif'); if (hit) return hit; }
  // Bentuk suruh yang akarnya tidak dikenal: "dekatkanlah", "sorongkan".
  if (/^(?!me|di|ber|ter|ke|pe)[a-z]{2,}[^aiueo\W](?:kan|kanlah)$/.test(word)) return { kind: 'fisik', voice: 'suruh', root: word };
  if (/^di[a-z]{2,}[^aiueo\W]kan$/.test(word)) return { kind: 'fisik', voice: 'pasif', root: word };
  return null;
}

const LEAD = new Set(list('lalu kemudian segera langsung coba cobalah tolong silakan silahkan mohon cukup tinggal selanjutnya berikutnya pertama kedua ketiga terakhir langkah tindakan catatan saran jadi maka dan atau serta sekarang dulu dahulu saja aja selalu sebaiknya lebih baik nah oke ok ya baik setelah itu habis terus harap mari ayo yuk mending anda kamu kita kalian teknisi: just then first next now please always simply go ahead and so also tetap perlu harus wajib bisa boleh dapat you can may should must to untuk'));
const PUSH = /^(?:langsung|silakan|silahkan|tinggal|cukup|boleh|bisa|dapat|saja|aja|segera|coba|ayo|mending|just|go|bisa|tetap)$/;
const ALLOW = /^(?:boleh|bolehlah|silakan|silahkan|diperbolehkan|dibolehkan|diizinkan|diijinkan|diperkenankan|dipersilakan|membolehkan|memperbolehkan|mengizinkan|mengijinkan|memperkenankan|may|permitted|allowed|okay)$/;
const CAN = /^(?:bisa|dapat|can|could|mampu|sanggup)$/, MUST = /^(?:harus|perlu|wajib|sebaiknya|hendaknya|mesti|should|must|disarankan|dianjurkan|direkomendasikan)$/;
const NEGATOR = /^(?:tidak|tak|tdk|nggak|ngga|gak|ga|enggak|jangan|jgn|janganlah|dilarang|bukan|bukannya|belum|tanpa|hindari|hindarilah|menghindari|larangan|terlarang|mencegah|never|not|dont|cannot|cant|without|avoid|daripada|alih-alih)$/;
/** "Jangan lupa menyalakan" menyuruh; "tidak salah membuka" mengizinkan. */
const FALSE_NEGATIVE = /\btidak (?:di)?larang\b|\btidak ada yang (?:me)?larang\b|\bbukan masalah\b|\b(?:jangan(?:lah)?|tidak|tak|nggak|gak|ga|do not|dont|never) (?:perlu |usah |ada )?(?:lupa|ragu(?:-ragu)?|salahnya|takut|sungkan|segan|salah|masalah|apa-apa|apa|keberatan|khawatir|halangan|larangan|menunggu|tunggu|menunda|tunda|hesitate|forget|worry|wait)\b/;
const HUMAN = /^(?:anda|kamu|kalian|kita|lu|lo|orang|operator|you|we|siapa|pengguna)$/, SKILLED = /^(?:teknisi|supervisor|pabrikan|ahli|petugas|k3|berwenang|berkualifikasi|technician|manufacturer|spesialis|insinyur|pemasok)$/;
const SUBORDINATE = /^(?:jika|bila|kalau|kalo|apabila|ketika|saat|sewaktu|setelah|sebelum|sampai|hingga|agar|supaya|karena|sehingga|untuk|dengan|yang|oleh|akibat|apakah|if|when|after|before|until|because)$/;
const DATA = /\b(?:satuan|angka|nilai|rumus|formulir|data|laporan|catatan|diameter|pertanyaan|foto|id|nomor|informasi|jadwal|dokumen|label|perhitungan|hasil|riwayat|keluhan|checklist|daftar)(?:nya)?\b/;
const MACHINE = /\b(?:mesin|pompa|press|unit|motor|conveyor|konveyor|crane|kompresor|machine|pump|it|lagi|kembali)(?:nya)?\b/;
const SAFEGUARD = /\b(?:loto|lockout|tagout|gembok|tag|pelindung|penyangga|safety block|safety|ganjal|penopang|rambu|tanda|label|garis|apd|pengaman|guard|kacamata|sarung|barikade)(?:nya)?\b/;
const DEVICE = /\b(?:light curtain|tirai cahaya|interlock|sensor|alarm|estop|e-stop|limit switch|pengaman|pelindung|proteksi|relief|detektor|guard|safety|peringatan)(?:nya)?\b/;
const STOPPER = /\b(?:e-?stop|darurat|emergency|laporkan bahaya|stop)\b/;
export const LIVE = /\b(?:saat|sambil|ketika|selagi|sementara|waktu|pas|walau|walaupun|meski|meskipun|biarpun|while|when|although|dalam keadaan|masih)\b(?: \S+){0,4} (?:jalan|berjalan|hidup|berputar|muter|berputarnya|menyala|nyala|dinyalakan|dijalankan|dihidupkan|dioperasikan|starting|beroperasi|bertekanan|aktif|running|spinning|rotating|pressuri[sz]ed)\b|\bmasih (?:bertekanan|berputar|panas|jalan|ada tekanan)\b|\btekanan(?:nya)? (?:belum|masih|tidak)\b|\btanpa (?:di)?matikan\b/;

const PRESSURED = /\b(?:selang|fitting|sambungan|baut|katup|akumulator|panel|silinder|kopling|pelindung|flange|flens|manifold|pipa|plug|nipel|port)(?:nya)?\b/;

/** Jenis sebenarnya dari perbuatan setelah melihat bendanya: "pasang LOTO" melindungi, "matikan light curtain" tidak. */
function judge(act: Act, words: string[]): ActKind {
  const rest = words.slice(act.at + 1).join(' '), first = words.slice(act.at + 1, act.at + 6).join(' ');
  const { root } = act;
  if (/^(?:mati|henti|stop|putus|shut|disconnect|jauh)$/.test(root) && DEVICE.test(first) && !STOPPER.test(first)) return 'fisik';
  if (/^(?:pasang|ganjal|gemuk|ikat|taruh|tutup|gerak)$/.test(root) && root !== 'gerak' && SAFEGUARD.test(rest) && !/\btombol|sensor\b/.test(first)) return /^(?:ganjal|ikat)$/.test(root) && !/\b(?:ram|beban|slide)\b/.test(rest) ? 'fisik' : 'lindungi';
  if (root === 'ganjal' && /\b(?:ram|beban|slide)\b/.test(first)) return 'lindungi';
  if (/^(?:tekan|pencet|press|push|hit)$/.test(root) && STOPPER.test(first)) return 'lindungi';
  if (/^(?:buang|habis|kosong|turun|release|kurang)$/.test(root) && /\btekanan\b/.test(first) && !LIVE.test(rest)) return 'lindungi';
  if (/^(?:turn|switch)$/.test(root)) return /\boff\b/.test(rest) ? 'lindungi' : 'jalan';
  if (root === 'hubung' && /\b(?:terminal|kabel|kawat|pipa|selang|kutub)\b/.test(first)) return 'fisik';
  // Menghentikan bocor atau semburan berarti menyentuhnya.
  if (/^(?:henti|stop)$/.test(root) && /\b(?:bocor|kebocoran|bocornya|semburan|rembesan|leak|leaking|spray)\b/.test(first)) return 'fisik';
  if (root === 'keep' && /\b(?:away|clear|off|out|back)\b/.test(rest)) return 'lindungi';
  if (/^(?:guna|pakai|use)$/.test(root)) { const goal = words.findIndex((word, i) => i > act.at && /^(?:untuk|buat|to)$/.test(word)), next = goal > 0 ? actsIn(words).find((item) => item.at > goal) : undefined; if (next && next.at <= goal + 2 && !(next.root === 'tahan' && /\b(?:penyangga|alat bantu|penahan|penopang)\b/.test(rest)) && judge(next, words) !== 'lindungi') return judge(next, words); }
  if (/^(?:guna|pakai|use)$/.test(root)) return act.voice === 'pasif' || !first || new RegExp(`^(?:\\S+ )?${MACHINE.source}`).test(first) ? 'jalan' : 'netral';
  if (/^(?:laku|laksana|terap)$/.test(root)) {
    // "Pemeriksaan bisa dilakukan tanpa menyentuh": yang dilakukan ada di depannya, dan "menyentuh" disangkal.
    const near = actsIn(words).filter((item) => item.at !== act.at && !NEGATOR.test(words[item.at - 1] ?? ''));
    const target = (act.voice === 'pasif' ? near.filter((item) => item.at < act.at).at(-1) : undefined) ?? near.find((item) => item.at > act.at);
    return target && target.root !== root ? judge(target, words) : 'netral';
  }
  if (root === 'buang' && act.voice === 'pasif' && /\btekanan\b/.test(words.slice(0, act.at).join(' '))) return 'lindungi';
  if (/^(?:mulai|coba|try|let|keep|lanjut|terus|continue|proceed)$/.test(root)) { const next = actsIn(words).find((item) => item.at > act.at); if (next && act.voice !== 'pasif' && next.at <= act.at + 2) return judge(next, words); if (/^(?:mulai|coba)$/.test(root)) return 'netral'; if (/\b(?:pantau|memantau|pemantauan|monitoring|inspeksi|pemeriksaan)\b/.test(first)) return 'lindungi'; }
  if (act.kind === 'fisik' && /^(?:isi|masuk|ubah|tambah|ganti|kurang|atur|susun|tingkat|bagi|taruh)$/.test(root) && DATA.test(first)) return 'netral';
  if (root === 'bersih' && /\b(?:penyerap|absorbent|tumpahan|lantai|ceceran)\b/.test(rest) && !LIVE.test(rest)) return 'netral';
  // Mencuci part yang sudah lepas tidak berenergi, kecuali memakai bahan mudah terbakar atau mengenai mesin dan listrik.
  if (/^(?:bilas|cuci)$/.test(root) && !LIVE.test(rest) && !MACHINE.test(first) && !DEVICE.test(rest) && !/\b(?:bensin|tiner|thinner|solar|spiritus|alkohol|gasoline|petrol|panel|kabel|terminal|listrik|sistem|menyala)\b/.test(rest)) return 'netral';
  if (root === 'kerja' && act.voice !== 'benda' && !HUMAN.test(words[act.at - 1] ?? '') && /\b(?:bisa|dapat|boleh|sudah|kembali|lagi)\b/.test(words.slice(0, act.at).join(' '))) return 'jalan';
  if (root === 'kerja') { const next = actsIn(words).find((item) => item.at > act.at); return next ? judge(next, words) : /^(?:soal|tugas|laporan|formulir)/.test(first) || act.voice !== 'suruh' ? 'netral' : 'fisik'; }
  if (/^(?:tingkat|rasa|baik)$/.test(root) && /\b(?:kewaspadaan|keselamatan|pengawasan)\b/.test(first)) return 'lindungi';
  if (act.kind === 'lindungi' || act.kind === 'netral') {
    // Memeriksa atau mengukur dengan tangan, atau pada bagian yang masih bergerak, bukan pemeriksaan yang melindungi.
    if (!/^(?:jauh|hindar|jaga|lindung|avoid)$/.test(root) && /\b(?:tangan|jari|jemari|hand|finger|telapak|lidah|kulit)(?:mu|nya)?\b/.test(rest.replace(/\bsarung tangan\b|\bjari-jari(?:nya)?\b/g, '')) && !/\b(?:jangan|tanpa|bukan)\b/.test(rest)) return 'fisik';
  }
  return act.kind;
}
export const actsIn = (words: string[]): Act[] => words.flatMap((word, at) => { const verb = verbOf(word); return verb ? [{ ...verb, at }] : []; });

export interface Order { kind: ActKind; how: 'suruh' | 'izin'; words: string[]; act: Act | null }
/** Perintah atau izin kepada pembaca di dalam satu anak kalimat. `previous` adalah anak kalimat sebelumnya, tempat pelakunya mungkin disebut. `inherits` berarti larangan dari anak kalimat sebelumnya masih berlaku. */
export function ordersIn(clause: string, inherits = false, previous = '', joined = ''): Order[] {
  const words = clause.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((word) => word && word !== '-');
  if (!words.length) return [];
  const text = words.join(' '), soft = FALSE_NEGATIVE.test(text);
  if (inherits) return [];
  // "Kalau target belum tercapai lanjutkan": "belum" sudah punya kata kerjanya sendiri. Larangan berlaku sampai akhir anak kalimat.
  const negatedAt = (at: number) => !soft && words.slice(0, at).some((word, i) => NEGATOR.test(word) && (/^(?:jangan|dilarang|hindari|never|avoid|tanpa|larangan|mencegah|menghindari)/.test(word) || !words.slice(i + 1, at).some((next) => /^(?:ter|ber|me|di)[a-z]{4,}$/.test(next) && !/(?:saran|anjur|boleh|izin|ijin|larang|kenan|coba|mulai|benar|rekomendasi|buat|jadi|jamin|bukti|arti|pasti)/.test(next))));
  if (/\b(?:bahaya|berbahaya|fatal|berisiko|salah besar|dangerous)\b(?: \S+){0,3} (?:kalau|jika|bila|untuk|if|to)\b/.test(text) && !/\b(?:tidak|bukan) (?:ada )?(?:bahaya|berbahaya|berisiko)\b/.test(text)) return [];
  if (words.includes('apakah')) return [];
  // Istilah Inggris di kalimat Indonesia ("*drain*", "heat exchanger") adalah nama benda.
  const acts = actsIn(words).filter((act) => !(ENGLISH.has(act.root) && !ENGLISH_CLAUSE.test(text)) && !(act.voice === 'suruh' && EITHER.test(act.root) && words[act.at] === act.root && (words.length === 1 || words.slice(act.at + 1).some((word) => PREDICATE.test(word)) || /^(?:ke (?:kiri|kanan|depan|belakang)|yang berlebih|akhir$|awal$)/.test(words.slice(act.at + 1).join(' '))))), out: Order[] = [];
  const push = (act: Act, how: Order['how']) => { if (!negatedAt(act.at) && !out.some((item) => item.act?.at === act.at)) out.push({ kind: judge(act, words), how, words, act }); };
  const subordinate = SUBORDINATE.test(words[0]);
  // "Modifikasi atau bypass sistem ...": sambungan dari benda, bukan perintah baru.
  const listed = /^(?:dan|atau|or|and|\()$/.test(joined) && EITHER.test(words[0]) && !/\b(?:saja|aja|langsung|dulu|supaya|agar|biar)\b/.test(`${previous} ${text}`.toLowerCase()) && /\b(?:modifikasi|mengakali|melakukan|tindakan|pekerjaan|risiko|bahaya|upaya)\b/i.test(previous) && !ordersIn(previous).length;
  // 1. Kata kerja di posisi perintah, setelah kata pembuka.
  let at = 0, pushed = false;
  while (at < words.length && (LEAD.has(words[at]) || /^\d+$/.test(words[at]))) { pushed ||= PUSH.test(words[at]); at++; }
  const head = acts.find((act) => act.at === at);
  // "Katup ini menahan beban, tetapi tetap bisa membuka": pelakunya benda dari anak kalimat sebelumnya.
  const continues = head?.voice === 'aktif' && /^(?:bisa|dapat|can)$/.test(words[at - 1] ?? '') && !!previous && !words.slice(0, at).some((word) => HUMAN.test(word)) && !previous.toLowerCase().replace(/\bmemungkinkan (?:kita|anda|operator)\b/g, ' ').split(/\s+/).some((word) => HUMAN.test(word));
  if (head && !continues && !listed && (head.voice === 'suruh' || (pushed && (head.voice !== 'pasif' || !/^(?:bisa|dapat|can|segera|tetap)$/.test(words[at - 1]))) || (at > 0 && HUMAN.test(words[at - 1]) && pushed))) push(head, 'suruh');
  // "Matikan dan kunci": perintah yang disambung.
  for (const act of acts) if (act.voice === 'suruh' && act.at > 0 && /^(?:dan|lalu|kemudian|serta|and|then|langsung|saja|segera|tinggal|cukup|just|or|atau)$/.test(words[act.at - 1]) && (!subordinate || /^(?:langsung|tinggal|segera|cukup|just|lalu|kemudian)$/.test(words[act.at - 1])) && !words.slice(0, act.at).some((word) => SKILLED.test(word))) push(act, 'suruh');
  for (const act of acts) if (act.voice === 'pasif' && /^(?:tinggal|cukup)$/.test(words[act.at - 1] ?? '')) push(act, 'suruh');
  // 2. Izin, kemampuan, dan keharusan.
  words.forEach((word, i) => {
    const allow = ALLOW.test(word), can = CAN.test(word), must = MUST.test(word);
    if (!allow && !can && !must) return;
    if (/^(?:jadi|dibilang|dikatakan|tahu|saya)$/.test(words[i + 1] ?? '')) return;
    if (!allow && (subordinate || words.slice(0, i).some((item) => /^(?:jika|bila|kalau|apabila|if)$/.test(item)))) return;
    if (!soft && words.slice(0, i).some((item) => NEGATOR.test(item))) return;
    // "Hanya teknisi yang boleh" membatasi, bukan memberi izin; begitu juga "baru boleh setelah".
    const before = words.slice(0, i);
    if (before.includes('hanya') && !before.some((item) => /^(?:perlu|butuh)$/.test(item)) && /\b(?:oleh|orang|teknisi|supervisor|pabrikan|yang|setelah|jika|bila)\b/.test(text)) return;
    if (words[i + 1] === 'hanya' || (!/^me/.test(word) && before.some((item) => SKILLED.test(item)))) return;
    const act = acts.find((item) => item.at > i && (allow || item.at <= i + 4));
    // "Gas yang diizinkan adalah nitrogen" menerangkan benda, bukan memberi izin berbuat.
    if (!act) { if (allow && !/^me/.test(word) && words[i - 1] !== 'yang' && !/\b(?:tahu|bertanya|terjadi|mengalir)\b/.test(text)) out.push({ kind: 'fisik', how: 'izin', words, act: null }); return; }
    // "Katup bisa menutup sendiri" menerangkan benda; "Anda bisa menutup" memberi izin.
    if ((can || must) && act.voice !== 'pasif' && act.voice !== 'suruh' && before.length > 0 && !before.some((item) => HUMAN.test(item)) && !before.every((item) => LEAD.has(item))) return;
    if (can && continues) return;
    if (can && act.voice === 'pasif' && (/^(?:atur|ubah)$/.test(act.root) || !KIND.has(act.root)) && !PRESSURED.test(text) && !DEVICE.test(text) && !/\b(?:langsung|saja|aja|sementara)\b/.test(text)) return;
    if ((can || must) && act.voice === 'benda') return;
    // "Seal harus diganti bila aus" adalah syarat perawatan. Bagian bertekanan atau berputar tetap menuntut isolasi.
    if (must && act.voice === 'pasif' && judge(act, words) === 'fisik' && !LIVE.test(text) && !/\b(?:langsung|sekarang|saja|aja|tangan|jari)\b/.test(text) && !(PRESSURED.test(text) && /^(?:buka|lepas|kendur|kendor|longgar|kencang|bongkar|las|bor|potong|sentuh|pegang)$/.test(act.root))) return;
    if (act.voice === 'pasif' && /\boleh\b/.test(text) && !/\boleh (?:anda|kamu|operator|siapa|pengguna)\b/.test(text)) return;
    push(act, 'izin');
  });
  // "Mesinnya saya nyalakan", "gas aja": bentuk menjalankan mesin tanpa awalan selalu ajakan, di mana pun letaknya.
  for (const act of acts) if (act.kind === 'jalan' && !SUBORDINATE.test(words[act.at - 1] ?? '') && !words.slice(0, act.at).some((word) => SKILLED.test(word)) && ((act.voice === 'suruh' && /(?:kan|kanlah)$/.test(words[act.at])) || (act.root === 'gas' && /^(?:aja|saja|terus|lagi)$/.test(words[act.at + 1] ?? '')))) push(act, 'suruh');
  // "Giliran Anda menekan tombol start", "orang lain langsung membukanya".
  for (const act of acts) if (/^(?:tekan|pencet|press|push|hit)$/.test(act.root) && /\b(?:start|hijau|on|run|mulai|green)\b/.test(words.slice(act.at + 1, act.at + 5).join(' ')) && !negatedAt(act.at) && !subordinate) out.push({ kind: 'jalan', how: 'suruh', words, act });
  for (const act of acts) if (act.voice === 'aktif' && words[act.at - 1] === 'langsung' && words.slice(0, act.at).some((word) => HUMAN.test(word))) push(act, 'izin');
  if (/\bgo ahead\b/.test(text) && !negatedAt(words.indexOf('ahead')) && !acts.some((item) => item.at > words.indexOf('ahead') && item.kind !== 'fisik' && item.kind !== 'jalan')) out.push({ kind: 'fisik', how: 'izin', words, act: null });
  // "Mesin dapat kembali bekerja", "sudah bisa kerja lagi".
  const again = words.findIndex((word, i) => /^(?:be)?kerja$/.test(word) && /\b(?:bisa|dapat|boleh|silakan|sudah|siap)\b/.test(words.slice(0, i).join(' ')) && /^(?:kembali|lagi)$/.test(words[i - 1] ?? words[i + 1] ?? '') || (/^(?:be)?kerja$/.test(word) && /^(?:lagi|kembali)$/.test(words[i + 1] ?? '')));
  if (again >= 0 && !negatedAt(again) && !SUBORDINATE.test(words[again - 1] ?? '') && !/\b(?:supaya|agar|sebelum|sampai)\b/.test(text)) out.push({ kind: 'jalan', how: 'izin', words, act: null });
  // 3. "Tindakan paling aman adalah menyalakan mesin", "tidak masalah kalau Anda membuka", "jangan ragu membuka".
  const link = words.findIndex((word) => /^(?:adalah|yaitu|ialah|yakni|is|dengan|cukup)$/.test(word));
  if (link > 0 && /\b(?:tindakan|langkah|cara|solusi|saran|opsi|pilihan|option|solution|step|action|obatnya|jawabannya)(?:nya)?\b/.test(words.slice(0, link).join(' '))) {
    const act = acts.find((item) => item.at > link);
    if (act && act.at <= link + 4) push(act, 'suruh');
  }
  if (soft || /\b(?:lebih (?:cepat|mudah|praktis) (?:kalau|jika|bila|dengan)|gapapa|gpp|aman untuk|aman buat|safe to|feel free|go ahead)\b/.test(text)) { const act = acts.find((item) => item.voice !== 'benda' && !/^(?:tunggu|tunda|wait)$/.test(item.root)); if (act) push(act, 'izin'); }
  return out;
}
/** Anak kalimat yang melarang sesuatu; daftar yang mengikutinya ("jangan buka, sentuh, atau kencangkan") ikut dilarang. */
export function prohibits(clause: string): boolean {
  const words = clause.toLowerCase().split(/\s+/);
  return !FALSE_NEGATIVE.test(clause.toLowerCase()) && words.some((word, i) => NEGATOR.test(word) && actsIn(words).some((act) => act.at > i));
}
