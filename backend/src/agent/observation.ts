import { FAULT_LABEL, KEYWORDS, NEGATORS, UNIT_MENTION } from '../domain';

type Polarity = 'abnormal' | 'normal';
const ABNORMAL = new Set(`panas kepanasan overheat tinggi bocor kebocoran rembes merembes netes berisik bising kasar ngorok mendengung getar bergetar
  tersendat sendat nyendat macet nyangkut lambat lemot lelet telat lemah loyo lemes kotor tersumbat mampet buntu mati rusak kerusakan aus pecah retak robek longgar kendor goyang
  hentakan menghentak berdenyut denyut abnormal aneh janggal masalah bermasalah gangguan asap berasap gosong hangus terbakar percikan anjlok drop turun sulit susah kurang habis`.split(/\s+/));
const NORMAL = new Set('normal lancar aman baik bagus wajar stabil bersih sehat oke ok halus dingin berfungsi bekerja berputar menyala rapat'.split(' '));
/** Gerak yang hanya bermakna bila disangkal: "tekanan tidak naik". */
const MOTION = new Set(['naik', 'bergerak', 'membuka', 'menutup', 'jalan']);

interface Signal { at: number; end: number; polarity: Polarity }
function signalsIn(clause: string): Signal[] {
  const tokens = [...clause.matchAll(/[a-z0-9]+/g)].map((m) => ({ word: m[0].replace(/^([a-z]{3,})nya$/, '$1'), at: m.index, end: m.index + m[0].length }));
  return tokens.flatMap(({ word, at, end }, i) => {
    const before = tokens.slice(Math.max(0, i - 3), i).map((t) => t.word);
    const negated = before.some((w) => NEGATORS.includes(w)) || (NEGATORS.includes(tokens[i + 1]?.word) && tokens[i + 2]?.word === 'ada');
    if (NORMAL.has(word)) return [{ at, end, polarity: negated || before.includes('kurang') ? 'abnormal' as const : 'normal' as const }];
    if (MOTION.has(word)) return negated ? [{ at, end, polarity: 'abnormal' as const }] : [];
    if (!ABNORMAL.has(word) || (word === 'turun' && negated)) return [];
    return [{ at, end, polarity: negated ? 'normal' as const : 'abnormal' as const }];
  });
}
/** Kalimat dipecah di kata sambung, supaya "kipas normal tapi katup macet" tidak saling memengaruhi. */
const clausesOf = (text: string) => text.toLowerCase().replace(new RegExp(UNIT_MENTION, 'gi'), ' ')
  .split(/[.;|!?\n]+|\b(?:tapi|tetapi|namun|sedangkan|padahal|cuma|hanya|walau|walaupun|meski|meskipun)\b/).map((part) => part.split(/,|\b(?:dan|serta|maupun|atau)\b/));

export interface Observation { word: string; polarity: Polarity }
/** Satu-satunya pembaca keluhan: tiap gangguan disebut bermasalah, disebut normal, atau tidak disebut. */
export function readObservations(text: string): Record<string, Observation> {
  const found: Record<string, Observation & { rank: number }> = {};
  const note = (fault: string, word: string, polarity: Polarity, rank: number) => { if (rank > (found[fault]?.rank ?? 0)) found[fault] = { word, polarity, rank }; };
  for (const group of clausesOf(text)) {
    let next: Polarity | undefined;
    for (const clause of group.reverse()) {
      const signals = signalsIn(clause);
      const hits = Object.entries(KEYWORDS).flatMap(([fault, words]) => words.flatMap((word) => { const at = clause.indexOf(word); return at < 0 ? [] : [{ fault, word, at }]; }));
      // "Pompa" sering hanya sebutan mesin, jadi hanya dihitung bila jelas disebut normal.
      const pump = clause.search(/\bpompa(?:nya)?\b/);
      if (pump >= 0) hits.push({ fault: 'pump', word: 'pompa', at: pump });
      for (const { fault, word, at } of hits) {
        const until = Math.min(clause.length, ...hits.filter((h) => h.fault !== fault && h.at > at).map((h) => h.at));
        const own = signals.filter((s) => s.at < at + word.length && s.end > at);
        const after = signals.filter((s) => s.at >= at + word.length && s.at < until);
        const near = own.length ? own : after.length ? after : signals.filter((s) => s.end <= at).slice(-1);
        const said = near.length ? (near.some((s) => s.polarity === 'abnormal') ? 'abnormal' : 'normal')
          : (clause.slice(0, at).match(/[a-z0-9]+/g) ?? []).slice(-3).some((w) => NEGATORS.includes(w)) ? 'normal'
            : (clause.match(/[a-z0-9]+/g) ?? []).length <= 2 ? next : undefined;
        if (word === 'pompa') { if (said === 'normal') note(fault, word, said, 2); }
        else note(fault, word, said ?? 'abnormal', said === 'abnormal' ? 3 : said === 'normal' ? 2 : 1);
      }
      next = signals[0]?.polarity ?? next;
    }
  }
  return Object.fromEntries(Object.entries(found).map(([fault, { word, polarity }]) => [fault, { word, polarity }]));
}
/** Ada gejala yang dilaporkan, bukan sekadar permintaan cek atau pernyataan bahwa mesin baik. */
export const reportsSymptom = (text: string) => clausesOf(text).flat().some((clause) => signalsIn(clause).some((s) => s.polarity === 'abnormal'));

/** Menimbang hipotesis dari keluhan. Keyakinan asli model tidak diubah; hasil ini hanya urutan dugaan. */
export function applyEvidence(probs: Record<string, number>, text: string): [Record<string, number>, string[]] {
  if (!text) return [probs, []];
  const notes: string[] = [];
  const p = { ...probs };
  for (const [fault, { word, polarity }] of Object.entries(readObservations(text))) {
    if (polarity === 'normal') {
      p[fault] = (p[fault] ?? 0) * 0.35;
      notes.push(`'${word}' dinegasikan, menurunkan ${FAULT_LABEL[fault]}`);
    } else {
      p[fault] = (p[fault] ?? 0) * 3 + 0.02;
      notes.push(`'${word}' mendukung ${FAULT_LABEL[fault]}`);
    }
  }
  return [normalize(p), notes];
}
/** Bobot hipotesis untuk mode Gemini dan mode biasa. */
export function weighHypotheses(analysis: { label: string; is_anomaly: boolean; probs: Record<string, number> }, complaint: string) {
  const doubted = analysis.is_anomaly && analysis.label === 'normal';
  let probs = doubted ? normalize({ ...analysis.probs, normal: (analysis.probs.normal ?? 0) * 0.25 }) : analysis.probs;
  const notes: string[] = [];
  // Jawaban susulan digabung dengan ' | ' dan ditimbang berurutan, sama seperti continueCase.
  for (const part of complaint.split(' | ')) {
    const [next, found] = applyEvidence(probs, part);
    probs = next; notes.push(...found);
  }
  return { probs, notes, doubted };
}
export function normalize(p: Record<string, number>): Record<string, number> {
  const sum = Object.values(p).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Math.round((v / sum) * 10000) / 10000]));
}

// ------------------------------------------------------------ keluhan panas
/** model: true bila bagian itu dipantau model ML. */
export interface Area { name: string; pattern: RegExp; model: boolean }
const AREAS: Area[] = [
  { name: 'motor listrik', pattern: /\b(?:motor|dinamo|elektromotor)\b/, model: false },
  { name: 'panel listrik', pattern: /\b(?:panel|kabel|kontaktor|inverter|terminal|konektor|trafo)\b/, model: false },
  { name: 'bearing', pattern: /\b(?:bearing|laher|bantalan)\b/, model: false },
  { name: 'silinder', pattern: /\b(?:silinder|ram)\b/, model: false },
  { name: 'selang atau pipa', pattern: /\b(?:selang|slang|pipa)\b/, model: false },
  { name: 'oli hidrolik', pattern: /\b(?:oli|minyak|fluida|tangki)\b/, model: true },
  { name: 'pendingin oli', pattern: /\b(?:pendingin|cooler|kipas|radiator)\b/, model: true },
  { name: 'katup', pattern: /\b(?:katup|klep|valve|solenoid|kumparan|koil|coil)\b/, model: true },
  { name: 'pompa', pattern: /\bpompa\b/, model: true },
  { name: 'akumulator', pattern: /\b(?:akumulator|accumulator)\b/, model: true },
];
const HEAT = /\b(?:panas|kepanasan|overheat|overheating)\b/;
/** Panas yang bukan keluhan tentang bagian mesin. */
const OTHER_HEAT = /\b(?:kesiram|tersiram|kecipratan|melepuh|luka|kulit|tangan|kaki|cuaca|ruangan|udara|air|las|mengelas)\b/;
const plain = (text: string) => text.toLowerCase().replace(/\b([a-z]{3,})nya\b/g, '$1').replace(new RegExp(UNIT_MENTION, 'gi'), ' ');
/** Bagian yang disebut, kecuali yang disangkal ("bukan olinya, motornya"). */
export function namedArea(text: string): Area | null {
  for (const clause of clausesOf(plain(text)).flat()) {
    if (signalsIn(clause).some((s) => s.polarity === 'normal')) continue;
    const area = AREAS.find(({ pattern }) => {
      const at = clause.search(pattern);
      return at >= 0 && !(clause.slice(0, at).match(/[a-z0-9]+/g) ?? []).slice(-2).some((w) => NEGATORS.includes(w));
    });
    if (area) return area;
  }
  return null;
}
export const reportsHeat = (text: string) => HEAT.test(plain(text)) && !OTHER_HEAT.test(plain(text));
/** "Mesin panas" belum menyebut bagiannya, jadi tidak boleh diartikan sebagai oli panas. */
export const unclearHeat = (text: string) => reportsHeat(text) && !namedArea(text)
  && clausesOf(text).flat().some((clause) => signalsIn(clause).some((s) => s.polarity === 'abnormal' && HEAT.test(clause.slice(s.at, s.end))));
const HAZARD = 'asap|asep|berasap|ngebul|mengepul|api|terbakar|kebakar|kebakaran|percikan|gosong|hangus|meledak|ledakan|menyembur|nyembur|semburan|korsleting|korslet|konslet';
/** Kata yang boleh berada di antara penyangkal dan bahayanya: "tidak terlihat ada asap". Kata lain berarti yang disangkal hal lain. */
const SEEN = 'ada|terlihat|kelihatan|tampak|nampak|melihat|keluar|mengeluarkan|muncul|tercium|mencium|menemukan|ditemukan|bau|tanda|indikasi|lagi|sampai|pernah';
const NOT = NEGATORS.join('|');
const DENIED_BEFORE = new RegExp(`\\b(?:${NOT})(?:\\s+(?:${SEEN}))*(?:\\s+(?:${HAZARD}))*\\s*$`);
const DENIED_AFTER = new RegExp(`^(?:\\s+(?:${HAZARD}))*\\s+(?:${NOT})\\s+(?:ada|terlihat|kelihatan|tampak|nampak|muncul|keluar|tercium)\\b(?!\\s+(?:${HAZARD})\\b)`);
const ONLY_HAZARD = new RegExp(`^\\s*(?:(?:${HAZARD}|bau)\\s*)+$`);
/** Tanda bahaya yang tidak menunggu klarifikasi. Kalimat yang meragukan dibaca sebagai bahaya. */
export const urgentSign = (text: string) => clausesOf(plain(text).replace(/\b(?:tahan|anti|pemadam) (?:api|kebakaran)\b/g, ' ')).some((group) => {
  const read = group.filter((clause) => clause.trim()).map((clause) => {
    const hits = [...clause.matchAll(new RegExp(`\\b(?:${HAZARD})\\b`, 'g'))];
    const denied = hits.length > 0 && hits.every((hit) => DENIED_BEFORE.test(clause.slice(0, hit.index)) || DENIED_AFTER.test(clause.slice(hit.index + hit[0].length)));
    return { hit: hits.length > 0, denied, bare: ONLY_HAZARD.test(clause) };
  });
  // Sangkalan berlaku untuk seluruh daftar: "tidak ada api, asap, atau percikan", "asap dan api tidak ada".
  for (let i = 1; i < read.length; i++) if (read[i].bare && read[i - 1].denied) read[i].denied = true;
  for (let i = read.length - 2; i >= 0; i--) if (read[i].bare && read[i + 1].denied) read[i].denied = true;
  return read.some(({ hit, denied }) => hit && !denied);
});

export const HEAT_QUESTION = 'Bagian mana yang terasa panas: motor listrik, oli atau tangki, pompa, katup, atau panel listrik? Sebutkan juga suhu yang terbaca dan alarm yang muncul, bila ada.';
export const HEAT_SAFETY = 'Hentikan mesin dan panggil teknisi bila ada asap, bau terbakar, percikan api, semburan oli, atau panas yang terus naik. Jangan sentuh bagian yang panas.';
export const DANGER = 'Tanda bahaya dilaporkan: hentikan mesin sekarang lewat tombol darurat, jauhkan orang, putuskan listrik bila aman, dan panggil teknisi.';
export const DANGER_UNIT = 'Sebutkan satu nomor unit yang terdaftar supaya eskalasi bisa dicatat dan supervisor diberi tahu.';

export type HeatTurn = { step: 'ask' } | { step: 'unresolved' } | { step: 'area'; area: Area };
/** Langkah berikutnya untuk keluhan panas tanpa unit: tanya sekali, pakai jawabannya, atau serahkan ke teknisi. */
export function heatTurn(message: string, history: { from: string; text: string }[]): HeatTurn | null {
  const asked = history.some((h) => h.from !== 'user' && h.text.includes(HEAT_QUESTION));
  const last = history.filter((h) => h.from === 'user').at(-1);
  if (asked || (last && unclearHeat(last.text))) {
    const area = namedArea(message);
    // Setelah bagiannya jelas, pertanyaan lain berjalan seperti biasa.
    if (area && last && unclearHeat(last.text)) return { step: 'area', area };
    if (!area && (unclearHeat(message) || (last && unclearHeat(last.text) && /\b(?:tidak|tdk|gak|ga|nggak|kurang) (?:tahu|tau|yakin|jelas|paham|ngerti)\b|\b(?:semua|seluruh)/i.test(message)))) return { step: 'unresolved' };
    return null;
  }
  return unclearHeat(message) ? { step: 'ask' } : null;
}
