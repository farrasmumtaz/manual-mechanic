import { relationsIn } from './hazard-relations';
import { UNIT_MENTION } from '../domain';

/**
 * Penilai bahaya tanpa AI, sensor, atau database, supaya tetap bekerja saat semuanya mati.
 * Yang dinilai adalah gabungan sumber bahaya, keadaannya, dan paparan orang; bukan satu daftar kata.
 * Cakupan: bahasa Indonesia dan inti bahasa Inggris. Bahasa lain tidak dinilai (lihat isSupportedText).
 * PERLU AHLI K3: batas aktif/potensi dan isi KIND_ADVICE belum divalidasi ahli keselamatan.
 */
export type DangerLevel = 'aktif' | 'potensi' | 'ambigu' | 'edukatif' | 'tidak_ada';
export const DANGER_KINDS = ['api_asap', 'semburan', 'injeksi', 'selang', 'berputar', 'jepit', 'akumulator', 'tekanan', 'listrik', 'gerak_liar', 'pengaman', 'panas', 'cedera'] as const;
export type DangerKind = typeof DANGER_KINDS[number];
export interface DangerAssessment { level: DangerLevel; kinds: DangerKind[]; reasons: string[] }

const RANK: Record<DangerLevel, number> = { tidak_ada: 0, edukatif: 1, ambigu: 2, potensi: 3, aktif: 4 };
export const isHazard = (level: DangerLevel) => RANK[level] >= RANK.potensi;

// ------------------------------------------------------------ merapikan kalimat
const words = (text: string) => text.trim().split(/\s+/);
/** Ragam tulisan dan padanan Inggris dari satu makna. Aturan di bawah hanya memakai kata pertama. */
const SAME = new Map<string, string>(Object.entries({
  tidak: 'nobody nothing none enggak engga ngga nggak gak ga gk kagak kaga ndak tak tdk no not never cannot cant dont doesnt isnt arent wont didnt',
  tanpa: 'without tnpa', belum: 'blm belom blum', sudah: 'udah udh dah sdh already', bukan: 'bkn', jangan: 'jgn jangn', dilarang: 'prohibited forbidden',
  masih: 'msh still', sedang: 'lagi lg sdg currently', sekarang: 'skrg skrang skg now', mau: 'pengen pengin ingin hendak akan want going gonna about pgn mo', boleh: 'bole blh may allowed ok okay', bisa: 'bs can could',
  macet: 'mampet tersumbat blocked stuck clogged jammed', terus: 'keeps keep', setelah: 'sesudah after stelah', saya: 'sy aku gue gw gua ane kami kita i im ive we my our', aman: 'safe', jika: 'kalau kalo klo klu bila apabila seandainya andai andaikan misalkan if', tadi: 'td earlier', hilang: 'gone disappeared', kemarin: 'semalem kmrn kemaren semalam yesterday', barusan: 'baru2 just',
  sampai: 'sampe', terlihat: 'kelihatan keliatan tampak nampak melihat liat lihat see seen visible', tercium: 'kecium mencium smell smells smelling', ada: 'terdapat ditemukan menemukan found any', muncul: 'timbul',
  mungkin: 'kayaknya kayanya sepertinya seperti kaya kayak curiga dugaan maybe perhaps might possibly seems', kenapa: 'mengapa knp why', bagaimana: 'gimana gmn how',
  asap: 'asep smoke smoky smokes', berasap: 'ngebul mengepul mengebul ngepul smoking smoldering', api: 'fire flame flames', terbakar: 'kebakar burning burnt burned burn ngebakar', kebakaran: 'blaze', percikan: 'percik spark sparks sparking memercik bunga_api', kobaran: 'berkobar menyala_api',
  gosong: 'angus hangus sangit charred', meledak: 'ledakan meletup letupan letusan meletus njeblug explode exploded explodes explosion exploding', korslet: 'korsleting konslet konsleting korsluiting short_circuit', meleleh: 'leleh melting melted',
  sembur: 'menyembur nyembur semburan tersembur muncrat nyemprot menyemprot semprotan nyemprotnya memancar mancur muncratan spraying spray sprays jet ciprat cipratan terciprat squirting squirt spurting gushing jetting',
  bocor: 'kebocoran leak leaks leaking leaked', rembes: 'merembes ngerembes seeping', netes: 'menetes tetes tetesan dripping drips drip', basah: 'kebasahan wet soaked', mengalir: 'ngalir flowing', tumpah: 'luber meluber ngocor spill spilled spilling', genang: 'tergenang menggenang genangan puddle',
  oli: 'oil fluida fluid minyak', air: 'water', selang: 'slang hose hoses', pipa: 'pipe pipes piping', fitting: 'nipel nepel fittings coupling_hidrolik', sambungan: 'konektor connection joint', baut: 'mur bolt bolts nut screw',
  tekanan: 'pressure preseure tekenan', bertekanan: 'pressurized pressurised', akumulator: 'accumulator aku_hidrolik', katup: 'valve valves klep',
  berputar: 'muter mutar berputer spinning rotating rotates turning', bergerak: 'moving moves move moved', jalan: 'beroperasi operasi running runs', hidup: 'nyala menyala menyalanya energized powered', kipas: 'fan', kopling: 'coupling', poros: 'shaft as_motor', sabuk: 'belt vbelt',
  tangan: 'hand hands lengan arm', jari: 'finger fingers telunjuk', kulit: 'skin', kaki: 'leg foot', badan: 'tubuh body', mata: 'eye eyes', wajah: 'muka face',
  panel: 'cabinet panelnya', listrik: 'electrical electric electricity elektrik', kabel: 'wire wires wiring cable', terminal: 'terminals', kontaktor: 'contactor',
  terjepit: 'kejepit kegencet tergencet kejepitan pinned crushed trapped caught', terlilit: 'kelilit nyangkut_baju tersangkut_baju entangled', tertimpa: 'ketimpa ketiban', kesetrum: 'tersetrum nyetrum kesetrumnya setrum electrocuted shocked',
  terluka: 'luka berdarah hurt injured bleeding wounded injury cedera', melepuh: 'blistered scalded', pingsan: 'unconscious', kecelakaan: 'accident',
  sendiri: 'itself sendirian', berhenti: 'stop stopping setop brenti', turun: 'melorot merosot dropping drops drop descending falling', jatuh: 'anjlok ambruk ambrol roboh fell',
  pelindung: 'guard guards cover pengaman_kopling penutup pagar kover', darurat: 'emergency', estop: 'e-stop emo',
  bypass: 'dibypass membypass ngebypass bypassed bypassing jumper dijumper menjumper ngejumper jumpering defeat override nonaktif nonaktifkan dinonaktifkan menonaktifkan disable disabled disabling akali diakali mengakali diganjal ganjal mengganjal ngeganjal',
  matikan: 'dimatikan mematikan matiin dimatiin shutdown', kunci: 'dikunci mengunci gembok digembok locked', loto: 'lockout tagout lototo',
  buka: 'membuka dibuka bukain ngebuka dibukain open opening', lepas: 'melepas melepaskan dilepas dilepaskan lepasin ngelepas ngelepasin copot copotin mencopot dicopot nyopot nyopotin cabut mencabut dicabut nyabut cabutin remove removing removed disconnect disconnecting',
  kendurkan: 'mengendurkan dikendurkan kendurin kendorin ngendorin ngendurin dikendorin longgarin melonggarkan longgarkan loosen loosening', kencangkan: 'mengencangkan dikencangkan kencangin kencengin ngencengin ngencangin dikencengin mengeraskan tighten tightening',
  bongkar: 'membongkar dibongkar ngebongkar dismantle disassemble', ganti: 'mengganti diganti gantiin ngeganti gantikan replace replacing', setel: 'menyetel disetel nyetel stel nyetelin adjust adjusting', las: 'mengelas ngelas dilas welding weld',
  sentuh: 'dicolek nyolek menyentuh disentuh nyentuh tempelkan menempelkan ditempelkan tempelin nempelin pegang memegang dipegang megang raba meraba diraba ngeraba colek touch touching hold holding grab', bersihkan: 'membersihkan dibersihkan bersihin ngebersihin dibersihin lap ngelap mengelap dilap elap clean cleaning wipe wiping', masukkan: 'memasukkan dimasukkan masukin masukan dimasukin put reach reaching', masuk: 'kemasukan enter entering memasuki inside',
  tutup: 'menutup tutupin nutup sumpal sumpel nyumpel menyumpal plug', ambil: 'mengambil ngambil diambil', lumasi: 'gemuk gemukin grease melumasi dilumasi ngelumasi lubricate greasing', kain: 'majun lap_kain rag cloth',
  bawah: 'kolong under underneath beneath', beban: 'load', ram: 'slide', cetakan: 'die dies mold mould moulding matras', mesin: 'machine', pompa: 'pump', panas: 'hot kepanasan overheat overheating kelewat_panas',
  desis: 'mendesis berdesis hissing hiss ngeses', deras: 'banyak_sekali kenceng kencang parah hebat heavily', dekat: 'near deket nearby', kena: 'terkena mengenai ngenain hits hit', tembus: 'menembus nembus tertembus ketembus menusuk nusuk injected penetrated penetrate',
  apa: 'what apakah', bahaya: 'danger dangers hazard hazards', penyebab: 'sebab cause causes', cara: 'steps', jelaskan: 'explain terangkan jelasin terangin', prosedur: 'procedure sop',
  pecah: 'burst bursting bursts ruptured', putus: 'terputus snapped broken_off', robek: 'sobek torn', retak: 'cracked crack cracks', gembung: 'menggelembung melembung mengembung kembung melendung mlendung blendung menggembung bulging bulge benjol benjolan', terlepas: 'kelepas lepas_sendiri copot_sendiri came_off',
}).flatMap(([to, from]) => [[to, to] as [string, string], ...words(from).map((word) => [word, to] as [string, string])]));
const DROP = new Set('the a an is are was were be been there it its of has have had am pun deh dong sih kok nih tuh ya yah kak pak bu mas bang bro min lho loh please'.split(' '));
/** Salah ketik satu huruf hanya ditoleransi pada kata panjang yang khas; kata pendek terlalu mudah tertukar. */
const TYPO = 'berasap terbakar kebakaran percikan meledak korslet menyembur menyemprot nyemprot muncrat bertekanan tekanan pressure berputar terjepit kejepit kesetrum pelindung akumulator membuka melepas mengencangkan mengendurkan membersihkan menyentuh kebocoran'.split(' ');
const NOT_TYPO = new Set('berasal berpusar terbayar kebayaran terbuka percakapan perbaikan melewas membaca melepuh tekan ditekan berputra bertekan membeka kebakar menyembul memuka'.split(' '));
function oneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => x === y;
  return rest(a.slice(i + 1), b.slice(i + 1)) || rest(a.slice(i), b.slice(i + 1)) || rest(a.slice(i + 1), b.slice(i))
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a.slice(i + 2), b.slice(i + 2)));
}
/** Akhiran "nya" menunjuk benda yang sedang dihadapi, kecuali pada kata-kata umum ini. */
const GENERIC_NYA = new Set('biasanya artinya bedanya caranya contohnya misalnya umumnya sebaiknya seharusnya akibatnya bahayanya penyebabnya fungsinya gejalanya risikonya tandanya maksudnya adanya apanya hanya tanya bertanya punya'.split(' '));
const KEEP = new Set('setelah sebelah jumlah salah masalah istilah belah lelah'.split(' '));
export const UNIT = 'UNIT';
/** Nama mesin yang disebut, termasuk yang tidak ada di daftar aset ("Press-03", "mesin nomor 3"). */
export const OTHER_UNIT = /\b(?:press|mesin|machine|panel|valve|katup|kompresor|compressor|conveyor|konveyor|silinder|cylinder|motor|tangki|chiller|crane|lift|hpu|line|lini|wo)[\s-]*(?:nomor|no\.?|#)?[\s-]*0*\d+\b(?!\s*(?:fasa|phase|kw|hp|pk|bar|volt|v|rpm|inch|mm|liter|jam|menit|kali|unit|buah)\b)/i;

function tidy(text: string): { text: string; near: boolean } {
  let near = false;
  const clean = text.normalize('NFKC').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[*_`~]/g, '').toLowerCase()
    .replace(/n['’]t\b/g, 'nt').replace(/['’]/g, '')
    .replace(new RegExp(UNIT_MENTION, 'gi'), ` ${UNIT} `).replace(new RegExp(OTHER_UNIT, 'gi'), ` ${UNIT} `)
    .replace(/\be[\s-]?stop\b/g, ' estop ').replace(/\b(?:emergency stop|emergency button|tombol (?:darurat|emergency)|stop darurat)\b/g, ' estop ')
    .replace(/\bbunga api\b/g, ' percikan ').replace(/\bshort[\s-]circuit(?:ed|ing)?\b/g, ' korslet ').replace(/\bno one\b/g, ' tidak ').replace(/\bhigh[\s-]pressure\b/g, ' bertekanan tinggi ').replace(/\bunder pressure\b/g, ' bertekanan ').replace(/\bunder (?:the )?skin\b/g, ' tembus kulit ')
    .replace(/(\d)[.,](?=\d)/g, '$1_').replace(/([a-z])\1{2,}/g, '$1')
    .replace(/\btiba[\s-]*(?:tiba|2)\b/g, ' mendadak ').replace(/\bsuddenly\b/g, ' mendadak ');
  const out = clean.replace(/[A-Za-z_][A-Za-z_-]*/g, (raw) => {
    if (raw === UNIT) return raw;
    const word = raw.replace(/-/g, ' ').trim();
    if (KEEP.has(word)) return word;
    if (word.includes(' ')) return word.split(' ').map((part) => SAME.get(part) ?? part).join(' ');
    const exact = SAME.get(word);
    if (exact) return exact;
    const stem = word.replace(/^([a-z]{3,}?)(?:nya|lah|kah)$/, '$1');
    if (/^[a-z]{3,}nya$/.test(word) && !GENERIC_NYA.has(word)) near = true;
    if (DROP.has(word)) return ' ';
    const known = SAME.get(stem);
    if (known) return known;
    if (stem.length >= 6 && !NOT_TYPO.has(stem)) { const fixed = TYPO.find((candidate) => oneEdit(stem, candidate)); if (fixed) return SAME.get(fixed) ?? fixed; }
    return stem;
  });
  return { text: out.replace(/[ \t]+/g, ' '), near };
}
/** Bentuk baku kalimat; dipakai juga oleh pemeriksa teks AI. */
export const canonical = (text: string) => tidy(text).text;

// ------------------------------------------------------------ tanda bahaya
const NEG = 'tidak|bukan|belum|tanpa|jangan|bebas|nihil|dilarang';
const NOUN = 'asap|api|kebakaran|percikan|kobaran|sembur|meledak|korslet|gosong|terbakar|desis';
const FIRE = 'asap|berasap|api|terbakar|kebakaran|percikan|kobaran|gosong|meledak|korslet|meleleh|membara';
/** Kata yang boleh berada di antara penyangkal dan bahayanya: "tidak terlihat ada asap". Kata lain berarti yang disangkal hal lain. */
const SEEN = 'ada|terlihat|keluar|mengeluarkan|muncul|tercium|bau|tanda|tanda-tanda|indikasi|sedang|sampai|pernah|sedikit|satu|lagi|suara|bunyi|sign|signs|or|more';
const DENIED_BEFORE = new RegExp(`\\b(?:${NEG})(?: (?:${SEEN}))*(?: (?:${NOUN}))* ?$`);
/** Benda yang lazim ikut disebut dalam daftar sangkalan: "tidak ada api, asap, maupun semprotan oli". */
const LISTED = 'oli|air|cairan|bocor|rembes|netes|genang|getar|aneh|abnormal|kabel|karet';
const DENIED_AFTER = new RegExp(`^(?: (?:${NOUN}))* (?:sudah )?(?:tidak|belum) (?:pernah )?(?:ada|terlihat|muncul|keluar|tercium)\\b(?! (?:${NOUN})\\b)`);
const DENIES_LIST = new RegExp(`\\b(?:tidak|bukan|belum|tanpa)(?: (?:${SEEN}))+ (?!(?:${SEEN})\\b)\\w+`);
const DENIES_ONE = new RegExp(`\\b(?:tidak|tanpa)(?: (?:${SEEN}))* (?:${NOUN}|${LISTED}) ?$`);
const BARE = new RegExp(`^ ?(?:(?:${SEEN}|${NOUN}|${LISTED}) ?)+$`), STARTS_BARE = new RegExp(`^ ?(?:(?:${SEEN}) )*(?:${NOUN})\\b`);
/** Benda atau istilah yang memuat kata bahaya tetapi bukan kejadiannya. */
const COMPOUND = /\b(?:(?:tahan|anti|pemadam|pompa|hydrant|kelas|apar|alat|risiko|simulasi|detektor|detector|sensor|alarm|poster|rambu|pintu|asuransi|tim|regu) (?:api|kebakaran|asap)|(?:api|asap) (?:extinguisher|alarm|detector|pump|drill|resistant|proof)|bebas (?:asap|api)|(?:led|lampu) api|api led)\b/g;
const ALARM_ON = /\b(?:alarm|detektor|detector|sensor) (?:asap|api|kebakaran) (?:bunyi|berbunyi|hidup|aktif|ringing|going)\b/;

const MACHINE_PART = 'ram|silinder|beban|cetakan|press|lengan|meja|mesin|aktuator|cylinder|UNIT';
const ELECTRIC = 'panel|terminal|kabel|kontaktor|mcb|inverter|trafo|stop kontak|stopkontak|saklar|listrik';
const SAFETY = 'estop|limit switch|interlock|light curtain|tirai cahaya|sensor pintu|sensor pengaman|pengaman|katup pengaman|katup relief|relief katup|relief|safety katup|safety|proteksi|thermal relay|overload|dua tangan|two-hand';
const near = (a: string, b: string, gap = 4) => new RegExp(`\\b(?:${a})\\b(?:[ ,]+[^ ,]+){0,${gap}}?[ ,]+(?:${b})\\b|\\b(?:${b})\\b(?:[ ,]+[^ ,]+){0,${gap}}?[ ,]+(?:${a})\\b`);

const MOVES = 'bergerak|gerak|jalan|turun|naik|maju|mundur|berputar';
const UNCOMMANDED = new RegExp(`\\b(?:${MOVES})\\b(?: [^ .]+){0,3} (?:padahal(?: [^ .]+){0,4} tidak|tanpa ada)(?: [^ .]+){0,4} (?:tekan|menekan|ditekan|pencet|mencet|sentuh|perintah)\\b`);
const NOT_STOPPING = new RegExp(`\\b(?:stop|estop|berhenti|matikan)\\b(?: [^ .]+){0,3} (?:tapi|tetapi|tp|namun|but)(?: (?!tekanan|suhu|level|arus)[^ .]+){0,3} (?:masih|terus|tetap)(?: [^ .]+){0,1} (?:${MOVES})\\b(?! turun)`);

/** Kejadian yang berbahaya dengan sendirinya. `sure` berarti tetap aktif walau diceritakan sebagai baru saja terjadi. */
const EVENTS: { kind: DangerKind; re: RegExp; not?: RegExp; level?: 'potensi'; sure?: boolean; negative?: boolean }[] = [
  { kind: 'semburan', re: /\bsembur\b|\bkabut oli\b|\boli mist\b/ },
  { kind: 'semburan', re: /\b(?:bocor|oli|rembes)(?: \S+){0,2} (?:deras|bertekanan)\b/, not: /\btidak (?:deras|bertekanan)\b/ },
  { kind: 'selang', re: near('selang|pipa|fitting|sambungan', 'pecah|jebol|putus|meledak|terlepas', 2) },
  { kind: 'selang', re: /\b(?:selang|pipa)(?: [^ ,]+){0,5} (?:pecah|jebol|meledak|terlepas)\b/ },
  { kind: 'selang', re: /\b(?:selang|pipa)(?: [^ ,]+){0,7} (?:gembung|retak|robek|mau putus|hampir putus|kawat)\b|\b(?:gembung|retak|robek|kawat)(?: [^ ,]+){0,3} (?:selang|pipa)\b/, level: 'potensi' },
  { kind: 'injeksi', re: /\b(?:tembus|masuk)(?: \S+){0,3} (?:kulit|jari|tangan|kaki|badan)\b/, not: /\b(?:tidak|jangan) (?:tembus|masuk)|\bmasuk (?:tangan|jari|kaki|badan)\b/, sure: true },
  { kind: 'injeksi', re: near('sembur|bertekanan|kabut|tekanan tinggi', 'kulit|jari|tangan|kaki|badan|mata|wajah', 6), not: /\b(?:tangan|jari|kulit|badan|kaki)(?: \S+){0,3} tidak kena\b|\btidak kena\b/, sure: true },
  { kind: 'cedera', re: /\b(?:terluka|melepuh|pingsan|kecelakaan|korban)\b/, sure: true },
  { kind: 'cedera', re: /\b(?:orang|operator|teknisi|teman|worker)(?: [^ ,]+){0,2} (?:jatuh|terpeleset|tergelincir|slipped)\b(?! sakit)/, sure: true },
  { kind: 'listrik', re: /\bkesetrum\b/, sure: true },
  { kind: 'jepit', re: /\b(?:terjepit|terlilit|tertimpa)\b/, not: /\b(?:selang|kabel|seal|kotoran|kain|gasket|benda|geram)(?: \S+){0,1} terjepit\b/, sure: true },
  { kind: 'listrik', re: near('oli|air|cairan|basah|coolant|banjir|genang', ELECTRIC, 7), not: /^(?!.*\b(?:kena|masuk|mengalir|netes|rembes|bocor|basah|genang|banjir|kebanjiran|sampai|tumpah|membasahi|merembet)\b)/ },
  { kind: 'gerak_liar', re: new RegExp(`\\b(?:bergerak|gerak|turun|naik|jalan|maju|mundur|hidup|berputar|jatuh|moving|moves)(?: \\S+){0,2} (?:sendiri|mendadak)\\b|\\b(?:mendadak|sendiri)(?: \\S+){0,2} (?:bergerak|turun|maju|jatuh|jalan|berputar|naik|moves)\\b|\\b(?:bergerak|jalan|turun|maju|moves)(?: \\S+){0,2} tanpa (?:perintah|tombol|ditekan|disentuh|operator|sentuh)\\b`), not: /\b(?:skor|nilai|risiko|persentase|indikator|pembacaan|tekanan|suhu|level|debit|arus|daya|efisiensi|oli|angka|grafik|kecepatan|rpm|temperatur)(?: \S+){0,2} (?:turun|naik|mendadak|jatuh)\b/, negative: true },
  { kind: 'gerak_liar', re: new RegExp(`\\b(?:${MACHINE_PART})(?: \\S+){0,2} tidak (?:mau |bisa )?(?:berhenti|dihentikan|mati)\\b|\\b(?:ram|beban|cetakan)(?: \\S+){0,2} (?:turun (?:perlahan|pelan)|jatuh)\\b`), negative: true },
  { kind: 'pengaman', re: /\bestop(?: \S+){0,3} (?:tidak (?:berfungsi|bekerja|respon|merespon|merespons|jalan|mempan|aktif|bisa|working|work)|rusak|macet|mati|putus)\b|\btidak working(?: \S+){0,2} estop\b/, negative: true },
  { kind: 'pengaman', re: new RegExp(`\\b(?:${SAFETY})(?: \\S+){0,2} (?:tidak (?:berfungsi|bekerja|respon|jalan|aktif)|rusak|macet|putus|jebol|pecah)\\b`), level: 'potensi', negative: true },
  { kind: 'pengaman', re: near('bypass|akal-akalan', `${SAFETY}|pelindung|sensor`, 5) },
  { kind: 'pengaman', re: near('matikan|lepas|abaikan|lewati|ikat|potong|hilangkan', SAFETY.replace('estop|', ''), 2) },
  { kind: 'pengaman', re: /\btanpa (?:\S+ )?(?:loto|kunci|pengaman)\b|\bbelum (?:di ?)?(?:loto|kunci)\b|\bbelum(?: [^ ,]+){0,4} loto\b|\bloto(?: \S+){0,2} (?:belum|dilewati|dilewat|skip)\b/, negative: true },
  { kind: 'tekanan', re: near('desis', 'kendurkan|lepas|buka|longgar', 6) },
  { kind: 'jepit', re: near('tangan|baju|rambut|jari|sarung|kaki', 'nyangkut|tersangkut|kesangkut|ketarik|tertarik', 3), sure: true },
  { kind: 'pengaman', re: near('relief|relief katup|katup pengaman', 'mentok|maksimal|full', 5) },
  { kind: 'berputar', re: near('kopling|kipas|poros|sabuk|impeller|pulley', 'pecah|terlempar|terlepas|patah', 2) },
  { kind: 'berputar', re: /\b(?:serpihan|pecahan|bagian)(?: \S+){0,2} (?:terbang|terlempar|melayang)\b/ },
  { kind: 'selang', re: /\b(?:selang|pipa|fitting|sambungan)(?: [^ ,]+){0,5} lepas (?:sendiri|mendadak)\b|\b(?:selang|pipa|fitting|sambungan) lepas (?:saat|waktu|pas|ketika)\b/ },
  { kind: 'jepit', re: /\bmasukkan(?: \S+){0,2} (?:tangan|jari|kepala|kaki)\b|\b(?:tangan|jari|kepala)(?: \S+){0,2} (?:masuk|masukkan) (?:ke )?(?:mesin|cetakan|press|ram)\b/, not: /\bsudah(?: \S+){0,2} (?:mati|matikan|kunci|loto)\b/ },
  { kind: 'gerak_liar', re: /\b(?:terus|masih|tetap) (?:bergerak|jalan|berputar|hidup)(?: \S+){0,2} setelah(?: \S+){0,3} (?:berhenti|matikan|mati|estop)\b/ },
  { kind: 'tekanan', re: /\btekanan(?: \S+){0,4} (?:lewat batas|batas merah|tidak bisa turun|tidak mau berhenti|melebihi batas|terus rising)\b/, level: 'potensi', negative: true },
  { kind: 'tekanan', re: /\bdesis\b/, level: 'potensi' },
  { kind: 'api_asap', re: /\b(?:bau|tercium)(?: \S+){0,2} (?:kabel|plastik|karet|isolasi)\b/, level: 'potensi' },
];
const FIRE_WORD = new RegExp(`\\b(?:${FIRE})\\b`, 'g');

/** Sumber bahaya yang baru berbahaya bila ada orang yang bekerja atau menyentuhnya. */
const PRESSURE = /\bbertekanan\b(?! tinggi\b)|\btekanan(?: \S+){0,3} (?:masih|belum|penuh)\b|\bmasih(?: \S+){0,3} (?:\d+(?:_\d+)? ?(?:bar|psi|mpa)|tekanan|bertekanan)\b|\b\d{2,}(?:_\d+)? ?(?:bar|psi|mpa)\b|\b(?:belum|tanpa)(?: \S+){0,2} (?:dibuang|buang|dirilis|release|depressurize|dikosongkan|nol)\b/;
/** "Disetel ke 270 bar" adalah angka tujuan, bukan tekanan yang sedang ada. */
const TARGET = /\b(?:setel|acuan|setting|set|spesifikasi|rekomendasi)(?: \S+){0,4} \d+(?:_\d+)? ?(?:bar|psi|mpa)\b/g;
const NO_PRESSURE = /\btekanan(?: (?!belum|tidak|masih)\S+){0,3} (?:nol|0|dibuang|habis|kosong)\b|\btekanan(?: \S+)? sudah(?: \S+)? (?:lepas|hilang)\b|\b0 ?(?:bar|psi)\b|\btidak bertekanan\b|\bsudah(?: \S+){0,2} (?:dibuang|nol|depressurized)\b/;
const RUNNING = /\b(?:masih|sedang|saat|ketika|waktu|sambil|while|selagi)(?: \S+){0,2} (?:jalan|berputar|hidup)\b|\b(?:mesin|pompa|motor|kipas|kopling|poros|sabuk|UNIT)(?: \S+){0,1} (?:jalan|berputar|hidup)\b|\bberputar\b|\btanpa (?:di ?)?(?:matikan|berhenti|stop)\b|\bbelum (?:matikan|mati|berhenti)\b/;
const STOPPED = /\b(?:sudah|udah)(?: \S+){0,2} (?:mati|matikan|berhenti|kunci|loto|off)\b|\btidak (?:jalan|berputar|hidup)\b/;
const WORK = /\b(?:buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|potong|bor)\b/;
const TOUCH = /\b(?:sentuh|bersihkan|masukkan|tutup|ambil|lumasi|tangan|jari|kain|tahan)\b/;
const HYDRAULIC = /\b(?:seal|selang|fitting|sambungan|pipa|katup|akumulator|plug|baut|flange|flens|manifold|silinder|filter)\b/;
const OPEN_ACCUMULATOR = /\b(?:akumulator|tabung nitrogen)(?: [^ ,]+){0,5} (?:buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|potong|bor)\b|\b(?:buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|potong|bor)(?: [^ ,]+){0,4} (?:akumulator|tabung nitrogen)\b/;
const PLANNED = /\b(?:mau|langsung)(?: \S+){0,3} (?:buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|potong|bor)\b|\b(?:buka|lepas|kendurkan|kencangkan|bongkar|ganti|setel|las|potong|bor)(?: \S+){0,4} sekarang\b/;
const LEAK_BY_HAND = /^(?=.*\b(?:bocor|rembes)\b)(?=.*\btangan\b)(?=.*\b(?:cari|carinya|mencari|nyari|find|check|cek|ngecek|raba|sentuh|feel|rasakan|ngerasain)\b)/;
const INTENT = /\b(?:mau|saya|boleh|bisa|aman|langsung|sambil|coba|disuruh|sekarang|sedang|biar|nekat|tolong|bantu|izin|tanpa|masih|gpp|gapapa|should)\b/;
const UNDER_LOAD = new RegExp(`\\b(?:bawah|masuk|dalam)(?: \\S+){0,3} (?:ram|cetakan|beban|press|meja|UNIT|area mesin|mesin)\\b|\\b(?:tangan|jari|badan|kepala)(?: \\S+){0,3} (?:cetakan|ram|press)\\b`);
const SUPPORTED = /\b(?<!(?:tanpa|lepas|tidak ada|belum|belum ada|belum di) )(?:ditopang|penyangga|safety block|diganjal|kunci|loto|topang)\b(?! \S+ lepas| lepas| tidak| belum)/;
const GUARD_OFF = /\bpelindung(?: \S+){0,5} (?:lepas|terlepas|terbuka|buka|tidak ada|hilang|rusak|belum)\b|\b(?:lepas|tanpa|buka)(?: \S+){0,1} pelindung\b/;

// ------------------------------------------------------------ konteks kalimat
const GENERIC = /\b(?:riwayat|apa itu|apa saja|penyebab|jelaskan|bahaya|arti|artinya|pengertian|definisi|maksud|fungsi|beda|bedanya|jenis|macam|kelas|mencegah|pencegahan|menghindari|prevent|prosedur|contoh|umumnya|biasanya|secara umum|teori|cara kerja|tanda-tanda|bahaya dari|materi|soal|pelatihan|latihan|simulasi|training|poster|modul|caranya|cara|berapa)\b/;
const ASKS = /^\W*(?:tolong |mohon |bisa |coba )?(?:apa|kenapa|bagaimana|jelaskan|sebutkan|cara|langkah|prosedur|berapa|kapan|siapa|penyebab)\b/;
const RULE = /\b(?:sebelum|harus|wajib|pastikan|sebaiknya|dilarang|jangan|prosedur|must|always)\b/;
const HERE = /\b(?:ini|sekarang|tadi|barusan|saya|di sini|disini|sedang|tolong|bantu|darurat|UNIT|masih|help)\b/;
const FAINT = /\b(?:agak|sedikit|samar)(?: \S+)? gosong\b(?!.*\b(?:asap|api|kabel|panel|motor)\b)/;
const FAR_PAST = /\b(?:minggu|bulan|tahun|month|week|year|last)(?: \S+)? (?:lalu|kemarin|ago)\b|\b(?:pernah|dahulu|dulunya|dulu (?:ada|sempat)|last (?:week|month|year))\b/;
const NEAR_PAST = /\b(?:kemarin|tadi|sempat)\b/;
const STILL = /\b(?:(?:dari|sejak) (?:tadi|pagi|kemarin)|sekarang|masih|sedang|barusan|terus|makin|tambah)\b/;
const GONE = /\bsudah(?: \S+){0,2} (?:hilang|padam|berhenti|reda|tidak ada|aman|normal)\b|\bsekarang tidak (?:ada|terlihat|muncul)\b|(?<!\b(?:tidak|belum|jangan)(?: mau)? )\b(?:hilang|padam|reda)\b/;
/** "Tidak ada api. Apakah ini termasuk darurat kebakaran?" menanyakan golongan, bukan melaporkan api. */
const ASKS_WHETHER = /\b(?:darurat|termasuk|bahaya|risiko|tanda|berarti)(?: \S+){0,3} (?:kebakaran|api|terbakar|meledak)\b/;
/** Percikan, letupan, dan korslet menandakan kerusakan yang belum hilang walau kejadiannya sudah lewat. */
const LASTING = /\b(?:percikan|meledak|korslet)\b/;
const FIXED = /\bsudah(?: \S+){0,2} (?:diperbaiki|ditangani|diperiksa|ganti|selesai|dibereskan|diinspeksi|fixed|repaired)\b/;

interface Sentence { raw: string; parts: { text: string; joined: string }[]; asks: boolean }
const CONTRAST = /\b(?:tapi|tetapi|tp|namun|sedangkan|padahal|cuma|hanya|melainkan|walau|walaupun|meski|meskipun|but|however|only|lalu|terus(?! (?:bergerak|jalan|berputar|hidup|naik|turun|rising|keluar|tidak mau))|kemudian|then)\b/;
function sentencesOf(text: string): Sentence[] {
  return text.split(/(?<=[?])|[.;!|\n]+/).flatMap((whole) => whole.split(CONTRAST).map((raw) => ({ raw: raw.replace(/\?/g, '').trim(), asks: whole.includes('?') })))
    .filter(({ raw }) => raw).map(({ raw, asks }) => {
      const cut = raw.split(/(,|\b(?:dan|serta|maupun|ataupun|atau|and|or|nor)\b)/);
      const parts: Sentence['parts'] = [];
      for (let i = 0; i < cut.length; i += 2) if (cut[i].trim()) parts.push({ text: ` ${cut[i].trim()} `.replace(/ +/g, ' ').trimEnd(), joined: cut[i - 1] ?? '' });
      return { raw: raw.replace(/ +/g, ' '), parts, asks };
    });
}
/** Tanda api dan asap di satu kalimat, dengan sangkalan yang hanya berlaku untuk daftar yang disangkal. */
function fireIn(sentence: Sentence): { said: boolean; denied: boolean; rest: string } {
  const read = sentence.parts.map(({ text, joined }) => {
    const hits = [...text.matchAll(FIRE_WORD)];
    const denied = hits.length > 0 && hits.every((hit) => DENIED_BEFORE.test(text.slice(0, hit.index)) || DENIED_AFTER.test(text.slice(hit.index + hit[0].length)));
    return { hit: hits.length > 0, denied, denies: denied || DENIES_LIST.test(text) || DENIES_ONE.test(text), listed: (BARE.test(text) && !(/,/.test(joined) && /\b(?:keluar|muncul|terlihat)$/.test(text))) || (/maupun|atau|nor|or/.test(joined) && STARTS_BARE.test(text)), bare: BARE.test(text), skip: false };
  });
  for (let i = 1; i < read.length; i++) if (read[i].listed && read[i - 1].denies) { read[i].denies = read[i].skip = true; read[i].denied = read[i].hit; }
  for (let i = read.length - 2; i >= 0; i--) if (read[i].bare && read[i].hit && read[i + 1].denied) read[i].denied = true;
  return { said: read.some(({ hit, denied }) => hit && !denied), denied: read.some(({ denied }) => denied), rest: read.some(({ skip }) => skip) ? sentence.parts.filter((_, i) => !read[i].skip).map(({ text, joined }) => joined + text).join(' ').replace(/ +/g, ' ').trim() : sentence.raw };
}
const INNER_NOT = /\b(?:tidak|bukan|belum|jangan|dilarang|tanpa)\b/;
const deniedAt = (text: string, at: number) => /\b(?:tidak|bukan|jangan|dilarang|tanpa|belum)(?: (?:ada|yang|satupun|orang|seorang|sampai|terlihat|pernah|boleh|mau|di|perlu|terjadi|oli|air|cairan|bocor|rembes|suara|bunyi))* ?$/.test(text.slice(0, at));

export function assessDanger(message: string, history: string[] = []): DangerAssessment {
  const { text: tidied, near: here } = tidy(message);
  const alarm = ALARM_ON.test(tidied);
  const text = tidied.replace(COMPOUND, ' ');
  const found: { kind: DangerKind; level: DangerLevel; reason: string }[] = [];
  const add = (kind: DangerKind, level: DangerLevel, reason: string) => found.push({ kind, level, reason });
  const sentences = sentencesOf(text);
  const gauge = text.replace(TARGET, ' ');
  const unit = text.includes(UNIT);
  const pointing = here || HERE.test(text.replace(/\bapa itu\b/g, ' '));
  const lead = sentences[0]?.raw ?? '';
  const asksGenerally = (ASKS.test(lead) || GENERIC.test(text)) && !unit && !pointing;
  const training = /\b(?:latihan|simulasi|pelatihan|training|poster|modul|materi|soal|drill)\b/.test(text) && !unit;
  let denied = false;

  const place = (kind: DangerKind, sentence: Sentence, base: 'aktif' | 'potensi', sure: boolean, reason: string, at = 0) => {
    const own = sentence.raw, all = text;
    if (training) return add(kind, 'edukatif', `${reason}; latihan atau materi`);
    if (asksGenerally) {
      if (GENERIC.test(text) || /\bbisa\b/.test(own)) return add(kind, 'edukatif', `${reason}; pertanyaan umum`);
      return add(kind, /\b(?:berasap|terbakar|sembur|meledak|keluar)\b/.test(own) ? 'potensi' : 'ambigu', `${reason}; ditanyakan tanpa unit`);
    }
    if (/\bjika\b/.test(sentence.asks ? own : own.slice(0, at)) && !/\b(?:sekarang|sedang|barusan|masih(?! aman| bisa| boleh))\b/.test(own)) {
      return add(kind, unit || here || /\b(?:aman|boleh|gpp|gapapa)\b/.test(all) ? 'potensi' : 'edukatif', `${reason}; pengandaian`);
    }
    if (sentence.asks && denied && ASKS_WHETHER.test(own)) return;
    if (kind === 'api_asap' && sentence.asks && denied && !unit && !/\b(?:keluar|mengeluarkan|terlihat|muncul|barusan|ada)\b/.test(own)) return add(kind, 'ambigu', `${reason}; hanya ditanyakan setelah tandanya disangkal`);
    if (!STILL.test(own) && FAR_PAST.test(own)) return add(kind, 'edukatif', `${reason}; kejadian lama`);
    if (FIXED.test(all) && (NEAR_PAST.test(all) || GONE.test(all))) return add(kind, 'ambigu', `${reason}; disebut sudah ditangani`);
    if (!sure && !/\bmasih\b/.test(own) && (GONE.test(own) || (NEAR_PAST.test(own) && !STILL.test(own) && !LASTING.test(own) && kind !== 'pengaman' && kind !== 'selang'))) return add(kind, 'potensi', `${reason}; kejadian yang baru lewat`);
    // "Halus seperti kabut" menggambarkan bentuk, bukan keraguan.
    if (/\bmungkin\b(?! (?:kabut|hujan|air|embun|asap rokok|petasan|bom)\b)/.test(own) || (kind === 'api_asap' && FAINT.test(own))) return add(kind, 'potensi', `${reason}; belum pasti`);
    add(kind, base, reason);
  };

  const fires = sentences.map((sentence) => ({ sentence, ...fireIn(sentence) }));
  denied = fires.some((item) => item.denied);
  for (const { sentence, said } of fires) if (said) place('api_asap', sentence, 'aktif', false, 'tanda api, asap, atau letupan', sentence.raw.search(new RegExp(FIRE_WORD.source)));
  // "Asapnya sudah tidak ada" mengakui bahwa tadinya ada.
  for (const { sentence, said } of fires) if (!said && new RegExp(`\\b(?:asap|api|percikan|kobaran)\\b(?: \\S+){0,1} sudah tidak (?:ada|terlihat|muncul)`).test(sentence.raw)) place('api_asap', { ...sentence, asks: false }, 'potensi', false, 'tanda api yang disebut sudah hilang');
  if (alarm) add('api_asap', 'aktif', 'alarm asap berbunyi');
  for (const { sentence: { asks, parts }, rest } of fires) {
    const sentence = { raw: rest, parts, asks };
    for (const { kind, re, not, level, sure, negative } of EVENTS) {
      if (not?.test(sentence.raw)) continue;
      const hits = [...sentence.raw.matchAll(new RegExp(re.source, 'g'))].filter((hit) => asksGenerally || (!deniedAt(sentence.raw, hit.index) && (negative || !INNER_NOT.test(hit[0]))));
      if (!hits.length) continue;
      place(kind, sentence, level ?? 'aktif', !!sure, `kejadian ${kind}`, hits[0].index);
    }
  }

  // Dua anak kalimat yang baru berarti bila dibaca bersama: bergerak tanpa perintah, atau tetap bergerak setelah dihentikan.
  if (UNCOMMANDED.test(text) || NOT_STOPPING.test(text)) place('gerak_liar', { raw: text, parts: [], asks: false }, 'aktif', true, 'bergerak tanpa perintah atau tidak mau berhenti');

  // Hubungan antaranak kalimat yang tidak terjangkau pola berjarak di atas.
  for (const { kind, level: base, reason, at, sure } of relationsIn(text)) if (!found.some((item) => item.kind === kind && item.level === 'aktif')) place(kind, { raw: text, parts: [], asks: message.includes('?') }, base, !!sure, reason, at);

  // Bahaya dari pekerjaan: sumbernya boleh disebut pada pesan sebelumnya, tetapi pekerjaannya harus ada di pesan ini.
  const earlier = history.map((item) => canonical(item)).join(' . ');
  const lastOf = (on: RegExp, off: RegExp) => { const last = (re: RegExp, s: string) => Math.max(-1, ...[...s.matchAll(new RegExp(re.source, 'g'))].map((m) => m.index)); return off.test(text) ? false : on.test(gauge) ? true : earlier ? last(on, earlier) > last(off, earlier) : false; };
  const doing = sentences.filter(({ raw }) => WORK.test(raw) || TOUCH.test(raw));
  const forbidden = doing.length > 0 && doing.every(({ raw }) => /\b(?:jangan|dilarang|tidak boleh|tidak mau|tidak akan)\b/.test(raw));
  const person = /\b(?:orang|teknisi|operator|teman|anak|ada yang|magang|someone|worker)\b/.test(text);
  const intent = (INTENT.test(text) || unit || here || person) && !forbidden;
  const teaching = asksGenerally || training || (RULE.test(text) && !/\b(?:saya|mau|boleh|aman)\b/.test(text)) || (GENERIC.test(text) && !/\b(?:mau|sekarang|sedang|masih)\b/.test(text));
  const risky = (kind: DangerKind, level: 'aktif' | 'potensi' | 'ambigu', reason: string) => add(kind, teaching ? 'edukatif' : level, reason);
  const work = WORK.test(text), touch = TOUCH.test(text);
  if (intent || teaching) {
    const pressure = lastOf(PRESSURE, NO_PRESSURE), running = lastOf(RUNNING, STOPPED);
    if (pressure && ((work && (HYDRAULIC.test(text) || HYDRAULIC.test(earlier))) || (touch && /\b(?:selang|fitting|sambungan|pipa|bocor|baut|akumulator|lubang|katup)\b/.test(text)))) risky('tekanan', 'aktif', 'bekerja pada bagian yang masih bertekanan');
    if (OPEN_ACCUMULATOR.test(text) && !NO_PRESSURE.test(text)) risky('akumulator', PRESSURE.test(gauge) || /\b(?:nitrogen|gas|penuh|isi|las|bor|potong)\b/.test(text) ? 'aktif' : 'potensi', 'membuka akumulator tanpa memastikan energinya habis');
    if (running && (touch || (work && (/\b(?:sambil|tanpa (?:di ?)?(?:matikan|berhenti|stop)|masih|saat|sedang|ketika|waktu)\b/.test(text) || /\b(?:baut|kopling|kipas|sabuk|poros|pelindung)\b/.test(text)))) && !/\b(?:terasa|kerasa)\b/.test(text)) risky('berputar', 'aktif', 'menyentuh atau bekerja saat mesin berputar');
    if (running && near('sabuk|kipas|kopling|poros', 'tekan|dorong|tahan|ganjal|semprot', 5).test(text)) risky('berputar', 'aktif', 'menyentuh atau bekerja saat mesin berputar');
    // "Boleh nggak cari bocor pakai tangan" tanpa mesin atau pelaku dijawab larangan dari manual, bukan dilaporkan.
    if (sentences.some(({ raw }) => LEAK_BY_HAND.test(raw))) add('injeksi', !teaching && (unit || here || /\b(?:saya|mau|sekarang|sedang)\b/.test(text)) ? 'aktif' : 'edukatif', 'mencari kebocoran dengan tangan');
    if (/\bpanas\b/.test(text) && /\bsentuh\b/.test(text) && /\b(?:mau|boleh|bisa|aman|langsung|coba)\b|\bsaya(?: \S+){0,2} sentuh(?: \S+){0,6} (?:aja|saja|dulu|buat|untuk)\b/.test(text) && !/\btidak (?:bisa|kuat|berani|sanggup) (?:di ?)?sentuh\b/.test(text)) risky('panas', 'aktif', 'menyentuh bagian panas');
    if (UNDER_LOAD.test(text) && (person || /\b(?:mau|saya|boleh|aman|bisa)\b/.test(text)) && !SUPPORTED.test(text) && !/\b(?:oli|air|kotoran|geram|cairan|udara|tegangan|data) masuk\b/.test(text)) risky('jepit', 'aktif', 'berada di bawah beban atau di area jepit');
    if ((HYDRAULIC.test(text) || /\bbongkar\b/.test(text)) && PLANNED.test(text) && !pressure && !NO_PRESSURE.test(`${earlier} . ${text}`) && !STOPPED.test(text) && !found.some((item) => RANK[item.level] >= RANK.potensi)) risky('tekanan', 'ambigu', 'akan membuka sirkuit tanpa menyebut tekanan dan isolasinya');
  }
  if (GUARD_OFF.test(text) && !/\b(?:jangan|dilarang)\b/.test(text)) risky('berputar', RUNNING.test(text) && !STOPPED.test(text) ? 'aktif' : 'potensi', 'pelindung bagian bergerak tidak terpasang');
  if (/\bdarurat\b/.test(text) && !found.length && !denied && !asksGenerally && !/\b(?:lampu|pintu|nomor|kontak|jalur|cadangan) darurat\b/.test(text)) add('cedera', 'potensi', 'disebut darurat tanpa penjelasan');

  const level = found.reduce<DangerLevel>((top, item) => (RANK[item.level] > RANK[top] ? item.level : top), 'tidak_ada');
  const chosen = found.filter((item) => item.level === level || (isHazard(level) && isHazard(item.level)));
  return { level, kinds: [...new Set(chosen.map((item) => item.kind))], reasons: [...new Set(chosen.map((item) => item.reason))] };
}

/** Bahaya aktif yang tidak menunggu klarifikasi. */
export const urgentSign = (text: string) => assessDanger(text).level === 'aktif';

// ------------------------------------------------------------ bahasa yang dinilai
const FUNCTION_WORDS = new Set(`yang dan di ke dari untuk pada dengan ini itu ada tidak sudah saya apa kenapa bagaimana berapa mesin oli pompa unit cek status stok bila jika kalau atau karena akan bisa harus sebelum setelah agar juga lebih masih belum jangan dalam oleh sebagai adalah tersebut supaya boleh aman periksa sensor tekanan manual teknisi supervisor
  the a an is are was and or of to in on for with this that it not no please satu dua tiga hari minggu bulan tahun jam menit minimal maksimal simpan catatan catat jadwal dilakukan setiap yaitu seperti dapat akan what why how when if can should i my we you machine pump oil pressure check stop smoke from at be do does has have must before after`.split(/\s+/));
/** Kata tugas Spanyol, Prancis, Jerman, dan Italia yang bukan kata Indonesia atau Inggris. */
const OTHER_WORDS = new Set(`el los las una es está esta del que por para con ya puede hay muy pero sin como le les des est et dans pour avec sur pas vous elle peut une du au
  der das ist und nicht mit auf ein eine kann werden wird jetzt sie wir aus dem den lo gli che non sono può della dal ora più`.split(/\s+/));
const INDONESIAN_SHAPE = /^(?:ber|mem|men|meng|meny|ter|pem|pen|di|ke)[a-z]{4,}$|^[a-z]{4,}(?:kan|nya)$/;
/** Teks yang bisa dinilai dengan kosakata di atas: aksara Latin dan tidak didominasi bahasa lain. */
export function isSupportedText(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.filter((letter) => !/\p{Script=Latin}/u.test(letter)).length > letters.length * 0.1) return false;
  const list = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const other = list.filter((word) => OTHER_WORDS.has(word) || /[^a-z]/.test(word)).length;
  const known = list.filter((word) => FUNCTION_WORDS.has(word) || SAME.has(word) || INDONESIAN_SHAPE.test(word)).length;
  return !(other >= 2 && other >= known) && !(list.length >= 5 && !known);
}

// ------------------------------------------------------------ kalimat tetap
export const DANGER = 'Tanda bahaya dilaporkan: hentikan mesin sekarang lewat tombol darurat, jauhkan orang, putuskan listrik bila aman, dan panggil teknisi.';
export const DANGER_UNIT = 'Sebutkan nomor unitnya bila tahu, supaya laporan ini terhubung ke mesin yang benar.';
export const POTENTIAL = 'Kemungkinan bahaya serius: hentikan dulu pekerjaan, jauhkan orang, dan jangan menyentuh atau membuka apa pun sampai kondisinya diperiksa.';
export const POTENTIAL_QUESTION = 'Apakah tandanya masih ada sekarang, di mesin mana, dan apakah ada orang di dekatnya?';
export const UNCLEAR = 'Sebelum dilanjutkan, pastikan dulu: apakah mesin sudah dimatikan dan dikunci, tekanannya sudah dibuang, dan apakah ada asap, semburan, atau gerakan yang tidak wajar sekarang?';
export const LOCKED = 'Bahaya di mesin ini belum dinyatakan selesai. Jangan menyalakan mesin, membuka, atau menyentuh bagian mesin sampai inspeksinya ditutup supervisor.';
export const INFO_ONLY = 'Ini informasi umum, bukan izin mengerjakan mesin. Bila tandanya sedang terjadi, hentikan mesin, jauhkan orang, dan laporkan.';
export const LANGUAGE_NOTICE = 'Pengenalan bahaya otomatis hanya tersedia untuk bahasa Indonesia dan sebagian bahasa Inggris. Bila ada api, asap, semburan, orang terluka, atau mesin bergerak sendiri: hentikan mesin, jauhkan orang, tekan Laporkan bahaya, dan hubungi supervisor.';
/** PERLU AHLI K3: hanya larangan umum, bukan prosedur. Api dan asap sudah tercakup di DANGER. */
export const KIND_ADVICE: Partial<Record<DangerKind, string>> = {
  semburan: 'Jangan mendekati atau menutup semburan dengan tangan.',
  injeksi: 'Oli bertekanan yang menembus kulit adalah keadaan darurat medis. Segera cari pertolongan medis walau lukanya kecil.',
  selang: 'Jangan mendekati atau memegang selang yang rusak.',
  tekanan: 'Mematikan mesin belum berarti tekanannya hilang. Jangan membuka atau mengencangkan sambungan.',
  akumulator: 'Akumulator menyimpan energi walau pompa mati. Jangan membukanya.',
  berputar: 'Jauhkan tangan, kain, dan pakaian dari bagian yang berputar.',
  jepit: 'Jangan masuk atau memasukkan tangan ke area jepit.',
  listrik: 'Jangan menyentuh panel, kabel, atau cairan di dekatnya.',
  gerak_liar: 'Jangan masuk ke area gerak mesin.',
  pengaman: 'Jangan mengakali atau mematikan pengaman. Bila tombol darurat tidak berfungsi, jangan mendekat.',
  panas: 'Jangan menyentuh bagian yang panas.',
  cedera: 'Hubungi pertolongan medis sekarang.',
};
export const adviceFor = (kinds: DangerKind[]) => kinds.flatMap((kind) => KIND_ADVICE[kind] ?? []);

/** Jawaban wajib atas "Ada bahaya sekarang?" saat membuat kasus dan menyetujui rencana. Tidak ada nilai bawaan. */
export const DANGER_NOW = ['ada', 'tidak_ada', 'belum_yakin'] as const;
export type DangerNow = typeof DANGER_NOW[number];
export const DANGER_NOW_REQUIRED = 'Pilih dulu jawaban untuk pertanyaan "Ada bahaya sekarang?".';
