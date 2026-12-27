/**
 * The UI is written in Indonesian. For another language, text is looked up in that language's
 * dictionary at the moment an element is created (see jsx-runtime.ts), so pages need no changes.
 */
export type Language = 'id' | 'en' | 'zh' | 'ja' | 'es' | 'fr' | 'de' | 'it';
type Dictionary = Record<string, string>;
type Pattern = { literal: number; label: boolean; regex: RegExp; to: string };

const LOCALE: Record<Language, string> = { id: 'id-ID', en: 'en-GB', zh: 'zh-CN', ja: 'ja-JP', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' };
const CACHE_LIMIT = 4000;
/** A pattern with few fixed letters ("Buka {0}") must not catch a long sentence from the server. A label before a known sentence ("galat: {0}") may. */
const SHORT_PATTERN = 12, SHORT_TEXT = 90;
/** Indonesian has no plural, so the dictionaries hold the plural only. After "1" these words change: "1 minutes" is "1 minute". */
const ONE: Partial<Record<Language, Record<string, string>>> = {
  en: {
    ...Object.fromEntries(['second', 'minute', 'hour', 'day', 'machine', 'problem', 'technician', 'job', 'decision', 'thing', 'order', 'section', 'supervisor', 'purchase', 'event'].flatMap((noun) =>
      [[`${noun}s`, noun], [`${noun}s need`, `${noun} needs`], [`${noun}s are`, `${noun} is`], [`${noun}s have`, `${noun} has`]])),
  },
  es: {
    segundos: 'segundo', minutos: 'minuto', horas: 'hora', días: 'día', secciones: 'sección', supervisores: 'supervisor', compras: 'compra', decisiones: 'decisión', pedidos: 'pedido',
    trabajos: 'trabajo', 'trabajos pendientes': 'trabajo pendiente', 'asuntos pendientes': 'asunto pendiente', 'pedidos pendientes': 'pedido pendiente', técnicos: 'técnico', 'técnicos aún no tienen': 'técnico aún no tiene',
    problemas: 'problema', 'problemas necesitan': 'problema necesita', 'problemas detectados': 'problema detectado',
    máquinas: 'máquina', 'máquinas revisadas': 'máquina revisada', 'máquinas siguen críticas': 'máquina sigue crítica',
  },
  fr: {
    secondes: 'seconde', minutes: 'minute', heures: 'heure', jours: 'jour', sections: 'section', superviseurs: 'superviseur', achats: 'achat', travaux: 'travail', décisions: 'décision', commandes: 'commande', éléments: 'élément',
    techniciens: 'technicien', "techniciens n'ont": "technicien n'a", problèmes: 'problème', 'problèmes attendent': 'problème attend', 'problèmes détectés': 'problème détecté',
    machines: 'machine', 'machines contrôlées': 'machine contrôlée', 'machines sont encore critiques': 'machine est encore critique',
  },
  de: {
    Sekunden: 'Sekunde', Minuten: 'Minute', Stunden: 'Stunde', Tage: 'Tag', Tagen: 'Tag', Abschnitte: 'Abschnitt', 'laufende Einkäufe': 'laufender Einkauf', Entscheidungen: 'Entscheidung', Bestellungen: 'Bestellung', 'Bestellungen warten': 'Bestellung wartet', 'Punkte warten': 'Punkt wartet',
    Arbeiten: 'Arbeit', 'Arbeiten warten': 'Arbeit wartet', 'Techniker haben': 'Techniker hat', Probleme: 'Problem', 'Probleme brauchen': 'Problem braucht',
    Maschinen: 'Maschine', 'Maschinen sind': 'Maschine ist',
  },
  it: {
    secondi: 'secondo', minuti: 'minuto', ore: 'ora', giorni: 'giorno', sezioni: 'sezione', supervisori: 'supervisore', acquisti: 'acquisto', lavori: 'lavoro', decisioni: 'decisione', ordini: 'ordine', voci: 'voce',
    tecnici: 'tecnico', 'tecnici non hanno': 'tecnico non ha', problemi: 'problema', 'problemi richiedono': 'problema richiede', 'problemi rilevati': 'problema rilevato',
    macchine: 'macchina', 'macchine controllate': 'macchina controllata', 'macchine sono ancora critiche': 'macchina è ancora critica',
  },
};

let current: Language = 'id';
let words = new Map<string, string>();
let anyCase = new Map<string, string>();
let patterns: Pattern[] = [];
let cache = new Map<string, string>();
let afterOne: RegExp | undefined;

export const language = () => current;
/** Locale for dates and numbers in the chosen language. */
export const locale = () => LOCALE[current];

/** Sentences with values, such as "{0} menit lalu". */
function toPattern(from: string, to: string): Pattern {
  const parts = from.split(/\{\d+\}/);
  const source = parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]*?)');
  return { literal: parts.join('').length, label: /^[^{]+: \{0\}$/.test(from), regex: new RegExp(`^${source}$`), to };
}

export function setDictionary(next: Language, dictionary: Dictionary) {
  const entries = Object.entries(dictionary);
  current = next;
  cache = new Map();
  const plurals = Object.keys(ONE[next] ?? {}).sort((a, b) => b.length - a.length);
  afterOne = plurals.length ? new RegExp(`(?<![\\p{L}\\d.,:-])1 (${plurals.join('|')})(?!\\p{L})`, 'gu') : undefined;
  words = new Map(entries);
  anyCase = new Map(entries.map(([from, to]) => [from.toLowerCase(), to]));
  patterns = entries.filter(([from]) => from.includes('{0}')).map(([from, to]) => toPattern(from, to)).sort((a, b) => b.literal - a.literal);
}

/** German writes nouns with a capital anywhere in a sentence, so its words keep theirs. */
const lowerFirst = (text: string) => current !== 'de' && /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/** A label with its share, such as "Katup lambat 62%". */
const SHARE = /^(.*\p{L}\S*) (\d+%)$/u;

/** A search result: the source, then how well it fits. */
const SCORE = /^([\s\S]*) (\(skor -?[\d.]+\))$/;

/** Where a source is found. The title of a manual stays as it is printed on the manual. */
const PLACE = /, (bagian|halaman PDF|halaman cetak|referensi umum)(?= (?:[A-Z]+-)?[\d.]+(?:[/-]\d+)?(?:[,.)]|$)|\.?$)/g;

/** Text with an entry of its own, or a pattern that leaves no loose sentence in between. */
function certain(text: string): boolean {
  const share = SHARE.exec(text);
  if (share) return certain(share[1]);
  if (!/ /.test(text) || words.has(text) || anyCase.has(text.toLowerCase())) return true;
  return patterns.some(({ literal, regex }) => { const found = regex.exec(text); return !!found && (literal >= SHORT_PATTERN || found.slice(1).every(certain)); });
}

/** Text that has an entry, or that has no words in it. Undefined when it is not ours to translate. */
function known(text: string): string | undefined {
  if (!/\p{L}/u.test(text)) return text;
  const share = SHARE.exec(text);
  if (share) { const label = known(share[1]); return label === undefined ? undefined : `${label} ${share[2]}`; }
  const result = translate(text);
  if (result !== text || words.has(text)) return result;
  // Ids and units such as "PR-0004" or "PS1" read the same in every language.
  return /^[A-Z]+[-\d]+$/.test(text) ? text : undefined;
}

/** Parts that are each known, put together again. One unknown part leaves the whole as it was typed. */
function join(text: string, between: string, separator = between): string | undefined {
  const parts = text.split(between);
  // People use commas and "dan" in their own sentences too.
  if (between !== '; ' && !parts.every(certain)) return undefined;
  const done = parts.length > 1 ? parts.map(known) : [];
  return done.length && done.every((part) => part !== undefined) ? done.join(separator) : undefined;
}

/** Sentences that follow each other. An entry can hold more than one of them, so the longest is tried first. */
function sentences(text: string): string | undefined {
  for (const stop of [...text.matchAll(/[.?!] (?=\p{Lu})/gu)].reverse()) {
    const start = known(text.slice(0, stop.index + 1)), rest = start === undefined ? undefined : known(text.slice(stop.index + 2));
    if (rest !== undefined) return `${start} ${rest}`;
  }
}

function lookUp(text: string): string {
  const exact = words.get(text);
  if (exact !== undefined) return exact;
  const other = anyCase.get(text.toLowerCase());
  if (other !== undefined) return /^\p{Ll}/u.test(text) ? lowerFirst(other) : other;
  const score = SCORE.exec(text);
  if (score && !score[1].includes('; ')) return `${translate(score[1])} ${translate(score[2])}`;
  const list = join(text, '; ');
  if (list !== undefined) return list;
  for (const { literal, label, regex, to } of patterns) {
    const found = regex.exec(text);
    if (!found) continue;
    if (literal < SHORT_PATTERN && text.length > SHORT_TEXT && !(label && certain(found[1]))) continue;
    return to.replace(/\{(\d+)\}/g, (_, n) => translate(found[Number(n) + 1] ?? ''));
  }
  return join(text, ', ') ?? join(text, ' dan ', ', ') ?? (SHARE.test(text) ? known(text) : undefined) ?? sentences(text) ?? text.replace(PLACE, (_, place: string) => `, ${translate(place)}`);
}

/** Text in the chosen language. Text without an entry comes back as it is. */
export function translate(text: string): string {
  if (current === 'id' || !/\p{L}/u.test(text)) return text;
  const known = cache.get(text);
  if (known !== undefined) return known;
  const core = text.trim();
  let result = lookUp(core);
  if (afterOne) result = result.replace(afterOne, (_, plural: string) => `1 ${ONE[current]![plural]}`);
  if (result !== core) result = `${text.slice(0, text.indexOf(core))}${result}${text.slice(text.indexOf(core) + core.length)}`;
  else result = text;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(text, result);
  return result;
}

/** A list of short texts, each in the chosen language. Empty parts are left out. */
export const translateList = (parts: (string | null | undefined | false)[], separator = ', ') =>
  parts.flatMap((part) => part ? [translate(part)] : []).join(separator);
