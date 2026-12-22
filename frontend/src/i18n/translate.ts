/**
 * The UI is written in Indonesian. For another language, text is looked up in that language's
 * dictionary at the moment an element is created (see jsx-runtime.ts), so pages need no changes.
 */
export type Language = 'id' | 'en' | 'zh' | 'ja' | 'es' | 'fr' | 'de' | 'it';
type Dictionary = Record<string, string>;
type Pattern = { literal: number; regex: RegExp; to: string };

const LOCALE: Record<Language, string> = { id: 'id-ID', en: 'en-GB', zh: 'zh-CN', ja: 'ja-JP', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' };
const CACHE_LIMIT = 4000;
/** A pattern with few fixed letters ("Buka {0}") must not catch a long sentence from the server. */
const SHORT_PATTERN = 12, SHORT_TEXT = 90;
/** Indonesian has no plural, so the dictionaries hold the plural only. After "1" these words change: "1 minutes" is "1 minute". */
const ONE: Partial<Record<Language, Record<string, string>>> = {
  en: {
    ...Object.fromEntries(['second', 'minute', 'hour', 'day', 'machine', 'problem', 'technician', 'job', 'decision', 'thing', 'order', 'section', 'supervisor', 'purchase', 'event'].flatMap((noun) =>
      [[`${noun}s`, noun], [`${noun}s need`, `${noun} needs`], [`${noun}s are`, `${noun} is`], [`${noun}s have`, `${noun} has`]])),
  },
  es: {
    segundos: 'segundo', minutos: 'minuto', horas: 'hora', días: 'día', secciones: 'sección', supervisores: 'supervisor', compras: 'compra', decisiones: 'decisión', pedidos: 'pedido',
    trabajos: 'trabajo', 'trabajos pendientes': 'trabajo pendiente', técnicos: 'técnico', 'técnicos aún no tienen': 'técnico aún no tiene',
    problemas: 'problema', 'problemas necesitan': 'problema necesita', 'problemas detectados': 'problema detectado',
    máquinas: 'máquina', 'máquinas revisadas': 'máquina revisada', 'máquinas siguen críticas': 'máquina sigue crítica',
  },
  fr: {
    secondes: 'seconde', minutes: 'minute', heures: 'heure', jours: 'jour', sections: 'section', superviseurs: 'superviseur', achats: 'achat', travaux: 'travail', décisions: 'décision', commandes: 'commande',
    techniciens: 'technicien', "techniciens n'ont": "technicien n'a", problèmes: 'problème', 'problèmes attendent': 'problème attend', 'problèmes détectés': 'problème détecté',
    machines: 'machine', 'machines contrôlées': 'machine contrôlée', 'machines sont encore critiques': 'machine est encore critique',
  },
  de: {
    Sekunden: 'Sekunde', Minuten: 'Minute', Stunden: 'Stunde', Tage: 'Tag', Tagen: 'Tag', Abschnitte: 'Abschnitt', 'laufende Einkäufe': 'laufender Einkauf', Entscheidungen: 'Entscheidung', Bestellungen: 'Bestellung',
    Arbeiten: 'Arbeit', 'Arbeiten warten': 'Arbeit wartet', 'Techniker haben': 'Techniker hat', Probleme: 'Problem', 'Probleme brauchen': 'Problem braucht',
    Maschinen: 'Maschine', 'Maschinen sind': 'Maschine ist',
  },
  it: {
    secondi: 'secondo', minuti: 'minuto', ore: 'ora', giorni: 'giorno', sezioni: 'sezione', supervisori: 'supervisore', acquisti: 'acquisto', lavori: 'lavoro', decisioni: 'decisione', ordini: 'ordine',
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
  return { literal: parts.join('').length, regex: new RegExp(`^${source}$`), to };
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

function lookUp(text: string): string {
  const exact = words.get(text);
  if (exact !== undefined) return exact;
  const other = anyCase.get(text.toLowerCase());
  if (other !== undefined) return /^\p{Ll}/u.test(text) ? lowerFirst(other) : other;
  for (const { literal, regex, to } of patterns) {
    if (literal < SHORT_PATTERN && text.length > SHORT_TEXT) break;
    const found = regex.exec(text);
    if (found) return to.replace(/\{(\d+)\}/g, (_, n) => translate(found[Number(n) + 1] ?? ''));
  }
  return text;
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
