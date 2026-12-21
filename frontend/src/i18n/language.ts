import { useSyncExternalStore } from 'react';
import { language, locale, setDictionary, type Language } from './translate';

const STORAGE_KEY = 'mm_lang';
/** Each name is written in its own language, so it can be found from any other one. */
export const LANGUAGES: [Language, string][] = [['id', 'Indonesia'], ['en', 'English'], ['zh', '中文'], ['ja', '日本語'],
  ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']];

const load: Record<Exclude<Language, 'id'>, () => Promise<{ default: Record<string, string> }>> = {
  en: () => import('./en.json'),
  zh: () => import('./zh.json'),
  ja: () => import('./ja.json'),
  es: () => import('./es.json'),
  fr: () => import('./fr.json'),
  de: () => import('./de.json'),
  it: () => import('./it.json'),
};
const listeners = new Set<() => void>();
let request = 0;

function stored(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.some(([code]) => code === saved) ? saved as Language : 'id';
  } catch { return 'id'; }
}

/** Resolves once the text is ready. The last choice wins when two are made quickly. */
async function show(next: Language) {
  const mine = ++request;
  const dictionary = next === 'id' ? {} : (await load[next]()).default;
  if (mine !== request) return;
  setDictionary(next, dictionary);
  document.documentElement.lang = locale();
  listeners.forEach((listener) => listener());
}

export async function setLanguage(next: Language) {
  await show(next);
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* the choice then lasts until the page closes */ }
}

/** Loads the saved language before the first render; falls back to Indonesian when it cannot be fetched. */
export async function initLanguage() {
  const saved = stored();
  if (saved !== 'id') await show(saved).catch(() => undefined);
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) void show(stored()).catch(() => undefined); };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

export const useLanguage = () => useSyncExternalStore(subscribe, language);
