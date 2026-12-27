import type { DangerKind } from './danger';
import { verbOf } from './instruction';

/**
 * Hubungan antarperan di seluruh pesan: komponen, keadaan, energi, orang, tindakan, dan pengaman.
 * Tidak bergantung pada jarak kata, karena "tapi", "padahal", dan "waktu" justru menghubungkan dua anak kalimat.
 * Hanya menambah temuan; tingkat akhirnya (aktif, potensi, edukatif) tetap ditentukan `assessDanger`.
 */
export interface Relation { kind: DangerKind; level: 'aktif' | 'potensi'; reason: string; at: number; sure?: boolean }
const any = (words: string) => new RegExp(`\\b(?:${words})\\b`);

const LINE = 'selang|pipa|fitting|sambungan|seal|gasket|flange|flens|manifold|katup|silinder|akumulator|tabung|port|plug|filter|baut|saluran|nipel';
const SPIN = 'kopling|poros|sabuk|kipas|pulley|rantai|gear|roda gigi|conveyor|konveyor|rol|roller|impeller|spindle|bor|motor|pompa|gerinda';
const CRUSH = 'ram|cetakan|press|beban|slide|punch|plunger|meja press|hoist|crane|platen|die';
const WIRED = 'panel|kabel|terminal|kontaktor|mcb|inverter|trafo|stop kontak|berhenti kontak|stopkontak|colokan|saklar|listrik|sekring|busbar|solenoid|box kontrol|kontrol box|soket|elcb';
const FLUID = 'oli|air|cairan|coolant|pendingin|solar|kondensat|hujan';
const GUARD = 'pelindung|pagar|pintu pengaman|tutup kopling|penutup';
const STOPPER = 'estop|dua tangan|interlock|light curtain|tirai cahaya|limit switch|sensor pintu|sensor pengaman|sensor keselamatan|pengaman|safety|pedal|photocell|safety relay|pintu|tombol start|two hand';
const PROP = 'penyangga|ganjal|safety block|topang|penopang|stand|jack';
const LOCK = 'loto|gembok|tag|kunci';
const DEFEAT = 'bypass|akal|ganjal|selotip|lakban|jepit|tahan|kawat|siasat|sumpal|tali|karet|tipu|lewat|abaikan|manipulasi|jumper';
const GONE = 'hilang|lepas|copot|rusak|jebol|patah|cabut|raib|bolong|tidak ada|tidak dipasang|tidak ada pasang|tidak terpasang|belum ada|belum pasang|belum dipasang|belum terpasang|tidak kepasang|belum kepasang|belum ganjal|tidak pasang';
const BODY = 'tangan|jari|kepala|badan|kaki|wajah|mata|kulit|lengan|baju|rambut|punggung|bahu|leher|betis|paha|telapak|dada|pipi';
const PEOPLE = 'saya|operator|teknisi|teman|orang|anak|magang|mekanik|helper|karyawan|pekerja|someone|worker|coworker|dia|mereka|mandor|he|she|they|budi|andi|rekan|kolega|bos';
const WORKING = 'buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|sentuh|bersihkan|masukkan|tutup|ambil|lumasi|potong|bor|solder|gerinda|cuci|gosok|raba|pegang|colek|pasang|cabut|dorong|tarik|ketuk|pukul|congkel|sogok|benerin|perbaiki|benar|servis|sodok|gemuk|tekan|copot|semprot|lap|reach|reaching|cungkil|korek|garuk';
const LIVE = 'masih hidup|masih jalan|masih berputar|masih nyala|sedang jalan|sedang hidup|sedang berputar|tetap jalan|tetap hidup|tetap berputar|tetap produksi|masih produksi|sedang produksi|saat jalan|waktu jalan|sambil jalan|pas jalan|mesin jalan|mesin hidup|pompa jalan|pompa hidup|pompa berputar|motor hidup|motor jalan|mesin auto|mode auto|dipakai terus|dipakai produksi|terus dipakai|masih dipakai|jalan terus|masih aktif|tetap dipakai|masih bertegangan|masih beroperasi|while jalan|UNIT jalan|UNIT hidup|tidak matikan|tanpa matikan|belum matikan|tidak dimatikan|masih nyetrum';
const PRESSED = 'bertekanan|masih ada tekanan|tekanan masih|tekanan belum|belum dibuang|belum buang|belum kosong|belum habis|belum nol|belum dikuras|belum dirilis|belum turun|masih isi|masih penuh|masih nunjuk|masih menunjuk|masih terisi|masih ada isi';
const NEG = 'tidak|bukan|belum|tanpa|jangan|dilarang|hindari|mencegah|bebas';

/** Setiap kata menjadi akarnya: "dikosongin", "ngosongin", dan "mengosongkan" menjadi "kosong". */
const FIXED = new Set(`${LINE}|${SPIN}|${CRUSH}|${WIRED}|${FLUID}|${GUARD}|${STOPPER}|${PROP}|${LOCK}|${BODY}|${PEOPLE}|mesin|tekanan|pas|sendiri|masih|tetap|dekat|berputar|bergerak|berhenti|jalan|hidup|turun|naik`.split(/[| ]/));
const INFORMAL: Record<string, string> = { tetep: 'tetap', dalem: 'dalam', item: 'hitam', gede: 'besar', pake: 'pakai', nyampe: 'sampai', ama: 'sama', dapet: 'dapat', nunjuk: 'menunjuk', cewek: 'orang', cowok: 'orang', bapak: 'orang', wkt: 'saat', nyala: 'hidup', diem: 'diam', mental: 'terlempar', kelempar: 'terlempar', ngucur: 'kucur', mengucur: 'kucur', ngocor: 'kucur', kucuran: 'kucur', matras: 'cetakan', dies: 'cetakan', molding: 'cetakan', tooling: 'cetakan', tutupnya: 'penutup', sling: 'tali', dicopotin: 'lepas', dijalankan: 'jalan', dijalanin: 'jalan', dinyalakan: 'hidup', dihidupkan: 'hidup', dinyalain: 'hidup', dihidupin: 'hidup', runs: 'jalan', running: 'jalan', production: 'produksi', auto: 'auto', otomatis: 'auto' };
export function rooted(text: string): string {
  return text.split(' ').map((word) => {
    const known = INFORMAL[word];
    if (known) return known;
    if (FIXED.has(word)) return word;
    // "Kecipratan", "kerendem", "kesiram": kejadian yang menimpa.
    const befallen = /^(?:ke|ter)[a-z]{4,}$/.test(word) ? verbOf(word.replace(/^(?:ke|ter)/, '').replace(/(?<=[a-z]{4})an$/, '')) ?? verbOf(`di${word.replace(/^(?:ke|ter)/, '').replace(/(?<=[a-z]{4})an$/, '')}`) : null;
    if (befallen && /^(?:ciprat|rendam|siram|semprot|guyur)$/.test(befallen.root)) return 'siram';
    const verb = verbOf(word);
    if (verb?.kind === 'jalan' && verb.voice !== 'benda' && /^(?:jalan|hidup|nyala|operasi)$/.test(verb.root)) return /^(?:jalan|operasi)$/.test(verb.root) ? 'jalan' : 'hidup';
    return verb && verb.voice !== 'benda' && verb.kind === 'fisik' && verb.root.length > 2 ? ({ kencang: 'kencangkan', kendur: 'kendurkan', kendor: 'kendurkan', longgar: 'kendurkan', bersih: 'bersihkan', lumas: 'lumasi', masuk: 'masuk', perbaik: 'perbaiki' } as Record<string, string>)[verb.root] ?? verb.root : word;
  }).join(' ').replace(/ +/g, ' ');
}
const find = (re: RegExp, text: string) => text.search(re);
/** Disangkal tepat sebelum kata itu, di anak kalimat yang sama: "ga ada yang bocor", "bukan pecah". */
const denied = (text: string, at: number) => new RegExp(`\\b(?:${NEG})(?: (?:ada|yang|sampai|pernah|terlihat|mau|boleh|perlu|satupun|lagi|terjadi|di|pakai|harus|usah|bisa))* ?$`).test(text.slice(0, at));
/** Kejadian pertama yang tidak disangkal. */
function seen(re: RegExp, text: string): number {
  for (const hit of text.matchAll(new RegExp(re.source, 'g'))) if (!denied(text, hit.index)) return hit.index;
  return -1;
}
/** Dua peran dalam satu anak kalimat atau yang bersebelahan. */
function together(text: string, a: RegExp, b: RegExp, span = 1): number {
  const parts = text.split(/[.;!?\n,]+|\b(?:tapi|tetapi|padahal|sedangkan|namun|tp|but)\b/);
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const joined = parts.slice(i, i + span).join(' '), x = seen(a, joined);
    if (x >= 0 && seen(b, joined) >= 0) return offset + x;
    offset += parts[i].length + 1;
  }
  return -1;
}

export function relationsIn(tidied: string): Relation[] {
  const text = rooted(tidied.replace(/,/g, ' , ').replace(/([.;!?])/g, ' $1 ').replace(/\n/g, ' . ').replace(/ +/g, ' ')).trim();
  const out: Relation[] = [], add = (at: number, kind: DangerKind, level: 'aktif' | 'potensi', reason: string, sure = false) => { if (at >= 0) out.push({ kind, level, reason, at, sure }); };
  const has = (words: string) => seen(any(words), text) >= 0;
  const calm = /\bsudah(?: \S+){0,2} (?:matikan|mati|kunci|loto|off|gembok)\b/.test(text), emptied = /\btekanan(?: \S+){0,3} (?:nol|0|habis|buang|kosong)\b|\bsudah(?: \S+){0,2} (?:nol|buang|kosong)\b/.test(text) && !/\bbelum\b/.test(text);
  // "Mau dinyalakan" belum berarti hidup.
  const live = has(LIVE) && !/\b(?:mau|akan) (?:di)?(?:hidup|jalan)\b/.test(text), pressed = has(PRESSED) || find(any(PRESSED), text) >= 0;
  const people = has(PEOPLE) || has(BODY), working = seen(any(WORKING), text), asked = /\b(?:boleh|bisa|aman|gpp|gapapa|mau|cukup|biar|supaya|oke|ok|saja|aja|langsung|dulu|disuruh|suruh|coba|padahal|sambil|sedang|waktu|pas|saat|barusan|udah|sudah|masih|mending|should|can)\b/.test(text);
  const habitual = /\b(?:mulu|sering|selalu|kenapa|penyebab)\b/.test(text) && !/\b(?:sekarang|barusan|sedang|sembur|kucur)\b/.test(text);

  // 1. Komponen berenergi gagal sampai isinya keluar atau bebannya lepas.
  if (!/\b(?:drain|kuras|buangan)\b/.test(text)) {
    add(together(text, any('kucur|sembur|tumpah'), any('deras|kencang|kencangkan|banget|ke mana mana|kemana mana|plafon|langit|lantai|tidak berhenti|tinggi|menit'), 1), 'semburan', 'aktif', 'cairan keluar deras');
    if (!habitual) add(together(text, any('seal|gasket|flange|flens|manifold|akumulator|tabung|filter|katup'), any('jebol|pecah|meledak|terlempar|blew'), 1) >= 0 && has('kucur|sembur|keluar|tekanan') ? find(any('jebol|pecah|meledak|terlempar|blew'), text) : -1, 'selang', 'aktif', 'bagian bertekanan jebol');
  }
  add(together(text, any('selang|hose|pipa'), any('gembung|kembung|robek|retak')) >= 0 && (has('rembes|bocor|sembur|netes') || new RegExp(`\\bdekat(?: \\S+){0,2} (?:${BODY}|${PEOPLE})\\b`).test(text)) ? find(any('gembung|kembung|robek|retak'), text) : -1, 'selang', 'aktif', 'selang rusak dan mulai bocor atau dekat orang');
  add(together(text, any('rantai|tali|sling|kawat baja|hoist|crane|pengangkat|kait|hook'), any('putus|retak|lepas|patah|jebol|selip|rantas|mulur')) >= 0 && has('beban|gantung|menggantung|angkat|cetakan|UNIT') ? find(any('putus|retak|lepas|patah|jebol|selip|rantas|mulur'), text) : -1, 'jepit', 'aktif', 'alat angkat gagal saat menahan beban');
  add(!habitual ? together(text, any(`${SPIN}|serpihan|pecahan|baut`), any('terlempar|terpental|pecah|hancur|melayang|terbang'), 3) : -1, 'berputar', has('terlempar|terpental|melayang|terbang') ? 'aktif' : 'potensi', 'bagian berputar pecah atau terlempar');

  // 2. Energi masih ada dan orang bekerja, menyentuh, atau masuk.
  if (working >= 0 && !calm && !emptied) {
    if (pressed && has(LINE)) add(working, 'tekanan', 'aktif', 'bekerja pada bagian yang masih bertekanan');
    if (live && (has(SPIN) || has(CRUSH) || has(LINE) || has(BODY) || has('mesin|UNIT|kotoran|geram|sisa|plastik|plat|area')) && !/\b(?:tutup|tekan|pasang) (?:tombol|pintu|panel)\b/.test(text) && asked) add(working, has(CRUSH) ? 'jepit' : 'berputar', 'aktif', 'bekerja saat mesin masih hidup');
    if (live && together(text, any(WORKING), any(WIRED)) >= 0 && asked) add(working, 'listrik', 'aktif', 'bekerja pada kelistrikan yang masih hidup');
    // Port ditutup sementara silindernya tetap didorong: tekanan terkunci di dalamnya.
    if (/\b(?:sumbat|plug|sumpal|tutup|blok)\b/.test(text) && /\b(?:port|sisi batang|sisi piston|saluran|lubang)(?:nya)?\b/.test(text) && /\b(?:dorong|jalan|tekan|gerak|naik|turun|operasi)\b/.test(text) && asked) add(working, 'tekanan', 'aktif', 'saluran ditutup saat bagian lain tetap diberi tekanan');
  }
  const inside = find(new RegExp(`\\b(?:di dalam|ke dalam|di bawah|ke bawah|bawah|kolong|masuk|dalam|masukkan)(?: \\S+){0,2} (?:${CRUSH}|mesin|area press|UNIT|conveyor|konveyor)\\b`), text);
  const drops = find(new RegExp(`\\b(?:${CRUSH})\\b(?: \\S+){0,5} (?:masih|suka|tetap|kadang|sering|bisa)(?: \\S+){0,2} (?:turun|merosot|jatuh|gerak|bergerak)\\b`), text);
  if ((inside >= 0 || (has('bawah|cetakan') && working >= 0)) && drops >= 0) add(drops, 'jepit', 'aktif', 'beban masih turun saat orang bekerja di bawahnya');

  // Mesin dinyalakan atau bergerak saat orang masih di dalamnya.
  const occupied = find(new RegExp(`\\b(?:sedang|masih|saat|waktu|pas|while|ketika)\\b(?: \\S+){0,3} (?:di dalam|dalam|di bawah|di belakang|belakang|bawah|kolong|masuk|inside|under|${WORKING}|kerja|bekerja)\\b`), text);
  if (occupied >= 0 && (people || new RegExp(`\\bsedang (?:${WORKING})\\b`).test(text)) && !calm) add(find(/\b(?:hidup|jalan|start|bergerak|gerak|maju|turun|berputar|siklus)\b(?: \S+){0,3} (?:sendiri|dari panel|orang|oleh|mendadak)\b|\b(?:ada yang|orang lain|operator lain|someone)(?: \S+){0,2} (?:hidup|jalan|start|tekan|pencet)\b|\b(?:sendiri|mendadak)(?: \S+){0,2} (?:hidup|jalan|start|bergerak|maju|turun)\b/, text), 'gerak_liar', 'aktif', 'mesin bergerak saat orang bekerja di dalamnya', true);
  // Penahan seadanya, atau hanya tombol darurat, bukan pengganti penyangga dan penguncian.
  if ((inside >= 0 || has('bawah|kolong')) && people) add(find(/\b(?:tahan|topang|ganjal|sangga|disangga)\b(?: \S+){0,3} (?:dongkrak|balok|kayu|besi|forklift|tangan|batu|palet)\b|\b(?:cuma|hanya|cukup)(?: \S+){0,3} (?:estop|stop|matikan|berhenti)\b/, text), 'jepit', 'aktif', 'bekerja di bawah beban dengan penahan seadanya');
  add(together(text, any('las|solder|gerinda|bor|bakar'), any('tangki|akumulator|drum|tabung|jerigen'), 2) >= 0 && has('isi|oli|gas|nitrogen|solar|penuh') && asked && !/\bsudah(?: \S+){0,2} (?:kosong|kuras|bersihkan)\b/.test(text) ? find(any('las|solder|gerinda|bor|bakar'), text) : -1, 'api_asap', 'aktif', 'pekerjaan panas pada wadah yang masih berisi');

  // 3. Gerakan tanpa perintah, atau tetap bergerak setelah dihentikan.
  add(find(new RegExp(`\\b(?:tekan|pencet|matikan|mati|berhenti|estop|putar)\\b(?: [^ .]+){0,5} (?:tapi|tetapi|tp|padahal|malah|namun|but)\\b(?: (?!tekanan|suhu|level|arus|debit|sensor|angka)[^ .]+){0,4} (?:tetap|masih|terus|malah)(?: [^ .]+){0,2} (?:berputar|jalan|hidup|bergerak|gerak|turun|naik)\\b(?! (?:tekanan|suhu))`), text), 'gerak_liar', 'aktif', 'tetap bergerak setelah dihentikan', true);
  add(find(/\b(?:siklus|jalan|bergerak|gerak|hidup|turun|naik|berputar|maju|start)\b(?: [^ .]+){0,3} (?:sendiri|mendadak)?(?: ,)? ?(?:padahal|tanpa)(?: [^ .]+){0,5} (?:tekan|pencet|sentuh|pencetin|operator|perintah|nyuruh)\b/, text), 'gerak_liar', 'aktif', 'bergerak tanpa perintah', true);

  add(find(/\b(?:tidak mau|tidak bisa|tidak)(?: \S+)? (?:mati|berhenti|matikan)\b(?: \S+){0,2} (?:walau|walaupun|meski|padahal|biarpun|although)(?: \S+){0,2} (?:stop|berhenti|estop|tekan|matikan)\b|\bestop\b(?: \S+){0,2} (?:tidak|nothing|useless|percuma)\b(?! (?:sengaja|perlu))/, text), 'pengaman', 'aktif', 'mesin tidak berhenti walau dihentikan', true);
  add(find(new RegExp(`\\b(?:${CRUSH}|mesin|conveyor|silinder|UNIT)\\b(?: \\S+){0,2} (?:nyelonong|ngeloyor|nyosor|nylonong|loncat|lompat|ngejeblak|nyentak)\\b|\\b(?:nyelonong|ngeloyor|ngejeblak)(?: \\S+){0,2} (?:turun|maju|jalan)\\b`), text), 'gerak_liar', 'aktif', 'gerakan mendadak', true);

  // 4. Pengaman tidak ada, rusak, atau diakali.
  const defeated = together(text, any(STOPPER), any(DEFEAT), 2);
  if (defeated >= 0 && !/\b(?:jangan|dilarang)\b/.test(text) && !new RegExp(`\\b(?:${DEFEAT})\\b(?: \\S+){0,1} (?:rusak|putus)\\b`).test(text) && (asked || /\bbypass|akal|ganjal|jumper\b/.test(text))) add(defeated, 'pengaman', 'aktif', 'pengaman diakali');
  // Mengubah pengaman apa pun berarti melemahkannya, kecuali memasang, mengganti baru, atau memeriksanya.
  const tampered = find(/(?<!\b(?:pagar|pelindung|segel|katup) )\b(?:pintu pengaman|pengaman|safety|interlock|gembok|dua tangan|(?:dua|kedua)(?: tombol)|tirai cahaya|light curtain|sensor pintu|sensor tangan|sensor pengaman|safety relay|photocell)\b(?: [^ .]+){0,5} (?:buka|potong|lepas|copot|cabut|ikat|iket|matikan|mati|kencangkan|setel|kendurkan|tutup|tempel|geser|magnet|selotip|lakban)\b/, text);
  if (tampered >= 0 && !denied(text, tampered) && !calm && !/\b(?:jangan|dilarang|sudah (?:pasang|diperbaiki|benar))\b/.test(text) && (asked || live || /\b(?:tetap|bisa|biar|padahal|masih|sampai)\b/.test(text))) add(tampered, 'pengaman', 'aktif', 'pengaman dibuka atau diubah');
  const bare = together(text, any(GUARD), new RegExp(`\\b(?:${GONE}|tanpa)\\b`));
  const uncovered = bare >= 0 ? bare : find(new RegExp(`\\b(?:tanpa|belum(?: \\S+)?|tidak ada|tidak pakai)(?: \\S+){0,1} (?:${GUARD})\\b`), text);
  if (uncovered >= 0 && !calm) add(uncovered, 'berputar', live || has(BODY) || /(?<!\b(?:mau|akan) )\b(?:jalan|berputar|hidup|dipakai|pakai|produksi|run)\b/.test(text) ? 'aktif' : 'potensi', 'pelindung tidak terpasang');
  const unlocked = find(new RegExp(`\\b(?:${LOCK})\\b(?: \\S+){0,3} (?:lepas|copot|cabut|buka|potong|hilang|dibuka|rusak)\\b|\\b(?:lepas|cabut|buka|potong|copot)(?: \\S+){0,2} (?:${LOCK})\\b`), text);
  if (unlocked >= 0 && !denied(text, unlocked) && (inside >= 0 || working >= 0 || /\b(?:masih di|orang lain|shift lain|punya)\b/.test(text)) && asked && people) add(unlocked, 'pengaman', 'aktif', 'penguncian dibuka saat orang masih bekerja');
  const unpropped = find(new RegExp(`\\b(?:belum|tidak|tanpa|lepas|hilang)(?: \\S+){0,2} (?:${PROP})\\b|\\b(?:${PROP})\\b(?: \\S+){0,2} (?:hilang|lepas|belum|tidak ada|patah|raib|rusak|ilang)\\b`), text);
  if (unpropped >= 0 && (inside >= 0 || has(CRUSH)) && (people || asked)) add(unpropped, 'jepit', 'aktif', 'bekerja di bawah beban tanpa penyangga');
  add(together(text, any('estop|dua tangan'), any('dua kali|berkali kali|kadang|seret|susah|telat|lambat|keras')), 'pengaman', 'potensi', 'tombol darurat tidak selalu merespons');
  add(/\b(?:relief|katup pengaman|safety katup)\b/.test(text) ? together(text, any('setel|putar|naikkan|naik|tambah|kencangkan'), any('mentok|maksimal|habis|penuh|full|lebih tinggi|di atas')) : -1, 'pengaman', 'aktif', 'setelan pengaman tekanan dinaikkan');
  // Rating lebih rendah daripada tekanan kerjanya.
  const numbers = [...text.matchAll(/\b(\d{2,4})(?:_\d+)? ?(?:bar|psi|mpa)\b/g)].map((hit) => Number(hit[1]));
  const rated = /\b(?:rating|max|maks|maksimal|spek|spesifikasi|kapasitas|rated|tahan)\b(?: \S+){0,3}? (\d{2,4})\b/.exec(text);
  if (rated && numbers.some((value) => value > Number(rated[1])) && has(LINE) && asked && /\b(?:pasang|ganti|pakai)\b/.test(text)) add(rated.index, 'selang', 'aktif', 'komponen dengan rating di bawah tekanan kerja');

  // 5. Fluida, listrik, atau panas mengenai orang atau instalasi listrik.
  const reach = 'netes|kena|masuk|basah|sampai|rembes|bocor|tumpah|genang|sembur|kucur|mengalir|merembet|banjir|rendam|siram|guyur|kemasukan|leaking';
  add(together(text, any(FLUID), any(WIRED)) >= 0 && new RegExp(`\\b(?:${reach})\\b`).test(text) && !/\b(?:tangki|suhu|level)\b(?: \S+){0,3} (?:sensor|panel)\b/.test(text) ? seen(any(reach), text) : -1, 'listrik', 'aktif', 'cairan mengenai kelistrikan');
  // Orang yang meminta cara pertolongan untuk cipratan tanpa tekanan lebih butuh langkah P3K dari manual daripada pesan umum.
  const firstAid = /\b(?:pertolongan|p3k|first aid|obat|diobati|harus (?:bagaimana|gimana|apa|diapakan))/.test(text) && !/\b(?:sembur|kucur|muncrat|semprot|bertekanan|tembus|suntik|masih)\b/.test(text);
  add(!firstAid && together(text, any('sembur|kucur|kena|ciprat|siram|muncrat|semprot'), any(BODY)) >= 0 && has('oli|panas|uap|bertekanan|sembur|coolant|steam|kimia') && !/\bjangan\b/.test(text) ? seen(any('sembur|kucur|kena|ciprat|siram|muncrat|semprot'), text) : -1, 'injeksi', 'aktif', 'fluida mengenai badan', true);
  add(together(text, any('kabel|terminal|isolasi'), any('terkelupas|ngelupas|mengelupas|telanjang|kebuka|terbuka|putus|lecet|kelupas')) >= 0 && (has('nempel|menempel|bodi|body|setrum|kesetrum|kena|hidup') || people) ? find(any('terkelupas|ngelupas|mengelupas|telanjang|kebuka|terbuka|putus|lecet|kelupas'), text) : -1, 'listrik', 'aktif', 'kabel hidup terbuka');
  // Bahan mudah terbakar dipakai mencuci atau dekat sumber panas.
  add(/\b(?:bensin|tiner|thinner|spiritus|gasoline|petrol|minyak tanah)\b/.test(text) && /\b(?:cuci|bersihkan|bilas|siram|lap|semprot|rendam|panas|las)\b/.test(text) && asked ? find(/\b(?:bensin|tiner|thinner|spiritus|gasoline|petrol|minyak tanah)\b/, text) : -1, 'api_asap', 'potensi', 'bahan mudah terbakar dipakai pada mesin');

  // 6. Tanda orang terluka: awalan ke- atau ter- pada kata yang mencederai, dengan orang atau bagian badan.
  const hurt = find(/\b(?:ke|ter)(?:gencet|jepit|lindes|lindas|gilas|tusuk|potong|iris|sayat|bakar|pukul|hantam|timpa|tabrak|siram|semprot|bentur|jepret|tarik|sangkut|gulung|pental|sambar|setrum|cekik|remuk|tindih|gores|sabet)\b|\b(?:remuk|buntung|berdarah|pingsan|sesak|mual|patah tulang|lemas|kejang|amputasi|robek kulit)\b/, text);
  if (hurt >= 0 && !denied(text, hurt) && (people || has(BODY)) && !/\b(?:selang|kabel|seal|gasket|kain|geram|benda)\b(?: \S+){0,1} (?:ke|ter)(?:jepit|gencet|tarik|gulung)\b/.test(text)) add(hurt, 'cedera', 'aktif', 'ada tanda orang terluka', true);
  return out;
}
