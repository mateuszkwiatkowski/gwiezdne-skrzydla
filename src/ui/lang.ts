/**
 * The game's language: Polish or English. Chosen once at start (all texts are read when modules
 * load), so changing it reloads the page. Order: `?lang=` in the address, the last choice, the
 * browser's language (Polish browsers get Polish, everyone else English). Outside a browser
 * (unit tests) it is always Polish.
 */
export type Lang = 'pl' | 'en';
export const LANGS: Lang[] = ['pl', 'en'];

const KEY = 'gwiezdne-skrzydla/lang';

const isLang = (v: unknown): v is Lang => v === 'pl' || v === 'en';

/** Pure: which language, from the address's `lang`, the stored choice and the browser's languages. */
export function pickLang(fromUrl: string | null, stored: string | null, browser: readonly string[]): Lang {
  if (isLang(fromUrl)) return fromUrl;
  if (isLang(stored)) return stored;
  return browser.some((l) => l.toLowerCase().startsWith('pl')) || !browser.length ? 'pl' : 'en';
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function detect(): Lang {
  if (typeof window === 'undefined' || typeof location === 'undefined') return 'pl';
  const fromUrl = new URLSearchParams(location.search).get('lang');
  const lang = pickLang(fromUrl, storage()?.getItem(KEY) ?? null, navigator.languages?.length ? navigator.languages : [navigator.language ?? '']);
  // A link with ?lang=en keeps English on the next visit too.
  if (isLang(fromUrl)) {
    try {
      storage()?.setItem(KEY, fromUrl);
    } catch {
      /* private mode: just for now */
    }
  }
  return lang;
}

export const LANG: Lang = detect();

/** Switch language: remember it and reload (the save is kept). */
export function setLang(lang: Lang): void {
  try {
    storage()?.setItem(KEY, lang);
  } catch {
    /* private mode */
  }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.replace(u.href);
}
