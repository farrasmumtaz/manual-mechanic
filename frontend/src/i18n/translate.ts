/**
 * The UI is written in Indonesian. For another language, text is looked up in that language's
 * dictionary at the moment an element is created (see jsx-runtime.ts), so pages need no changes.
 */
export type Language = 'id' | 'en' | 'zh';
type Dictionary = Record<string, string>;
type Pattern = { literal: number; regex: RegExp; to: string };

const LOCALE: Record<Language, string> = { id: 'id-ID', en: 'en-GB', zh: 'zh-CN' };
const CACHE_LIMIT = 4000;
/** A pattern with few fixed letters ("Buka {0}") must not catch a long sentence from the server. */
const SHORT_PATTERN = 12, SHORT_TEXT = 90;
const ENGLISH_ONE = /\b1 (second|minute|hour|day|machine|problem|technician|job|decision|thing|order|section|supervisor|purchase|event)s\b( need| are| have)?/g;
const ONE_VERB: Record<string, string> = { ' need': ' needs', ' are': ' is', ' have': ' has' };

let current: Language = 'id';
let words = new Map<string, string>();
let anyCase = new Map<string, string>();
let patterns: Pattern[] = [];
let cache = new Map<string, string>();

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
  words = new Map(entries);
  anyCase = new Map(entries.map(([from, to]) => [from.toLowerCase(), to]));
  patterns = entries.filter(([from]) => from.includes('{0}')).map(([from, to]) => toPattern(from, to)).sort((a, b) => b.literal - a.literal);
}

const lowerFirst = (text: string) => /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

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
  if (current === 'en') result = result.replace(ENGLISH_ONE, (_, noun: string, verb = '') => `1 ${noun}${ONE_VERB[verb] ?? ''}`);
  if (result !== core) result = `${text.slice(0, text.indexOf(core))}${result}${text.slice(text.indexOf(core) + core.length)}`;
  else result = text;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(text, result);
  return result;
}

/** A list of short texts, each in the chosen language. Empty parts are left out. */
export const translateList = (parts: (string | null | undefined | false)[], separator = ', ') =>
  parts.flatMap((part) => part ? [translate(part)] : []).join(separator);
