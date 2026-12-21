import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { friendLines } from '../../src/interaction/friendTalk';
import { defaultIslands } from '../../src/interaction/IslandQuest';
import { letterPuzzle } from '../../src/interaction/puzzleLetters';
import { storyPuzzle } from '../../src/interaction/puzzleStories';
import { migrate } from '../../src/save/SaveSystem';
import { pickLang } from '../../src/ui/lang';
import { speakable } from '../../src/ui/speakable';
import { PACKS, T } from '../../src/ui/strings';

const EN = PACKS.en;
const POLISH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;

/** Every text in a pack: plain strings, and what each function says for a few kinds of arguments. */
function texts(v: unknown, path = ''): Array<[string, string]> {
  if (typeof v === 'string') return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => texts(x, `${path}[${i}]`));
  if (typeof v === 'function') {
    const friend = { girl: true, name: 'Lily' };
    const out: Array<[string, string]> = [];
    for (const args of [[friend, 'Amber'], [3, 5, 7], ['Dot', 'a ball'], [true], [false], [1, 1]]) {
      try {
        out.push(...texts((v as (...a: unknown[]) => unknown)(...args), `${path}()`));
      } catch {
        /* not for these arguments */
      }
    }
    return out;
  }
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => texts(x, path ? `${path}.${k}` : k));
  return [];
}

/** The keys of a pack, all the way down (arrays and per-language data like look-alike letters are leaves). */
function keys(v: unknown, path = ''): string[] {
  if (!v || typeof v !== 'object' || Array.isArray(v) || path.endsWith('.lookalike')) return [path];
  return Object.keys(v).sort().flatMap((k) => keys((v as Record<string, unknown>)[k], `${path}.${k}`));
}

describe('the English version', () => {
  it('picks the language from the address, the last choice, then the browser', () => {
    expect(pickLang('en', 'pl', ['pl-PL'])).toBe('en');
    expect(pickLang(null, 'en', ['pl-PL'])).toBe('en');
    expect(pickLang(null, null, ['pl-PL', 'en'])).toBe('pl');
    expect(pickLang(null, null, ['en-GB'])).toBe('en');
    expect(pickLang(null, null, ['de-DE', 'pl'])).toBe('pl');
    expect(pickLang('xx', 'yy', ['fr'])).toBe('en');
    // Unit tests run in Polish.
    expect(T).toBe(PACKS.pl);
  });

  it('has every text the Polish version has', () => {
    expect(keys(EN)).toEqual(keys(PACKS.pl));
  });

  it('has no Polish left in it (names of the languages aside)', () => {
    const left = texts(EN).filter(([path, t]) => POLISH.test(t) && !path.startsWith('language.'));
    expect(left).toEqual([]);
  });

  it('letter riddles have one right answer that fits the word, at every level', () => {
    const L = EN.letters;
    for (const w of L.words) expect(w.syllables.join('')).toBe(w.word);
    const r = rng(5);
    for (let level = 1; level <= 6; level++) {
      for (let i = 0; i < 200; i++) {
        const p = letterPuzzle(r, level, L);
        expect(p.choices).toContain(p.answer);
        expect(new Set(p.choices).size).toBe(4);
        const w = L.words.find((x) => p.prompt.startsWith(x.icon) || (p.story ?? '').includes(x.icon))!;
        const s = p.story ?? '';
        if (s.includes('start with')) expect(p.answer).toBe(w.word[0]);
        else if (s.includes('end with')) expect(p.answer).toBe(w.word[w.word.length - 1]);
        else if (s.startsWith('How many letters')) expect(p.answer).toBe(String(w.word.length));
        else expect(w.syllables).toContain(p.answer);
        expect(POLISH.test(`${s} ${p.hint} ${p.say ?? ''}`)).toBe(false);
      }
    }
  });

  it('word problems and the friend speak English', () => {
    const r = rng(9);
    for (let i = 0; i < 50; i++) {
      const p = storyPuzzle(r, 3, EN.puzzle);
      expect(POLISH.test(p.story!)).toBe(false);
      expect(Number(p.answer)).toBeGreaterThanOrEqual(0);
    }
    const lines = friendLines({ girl: false, name: 'Tom' }, { place: 'sea', flying: true, night: true, near: 'cow', islands: defaultIslands(), amber: 'Amber', dragon: 'Cinder', dawn: true, weather: 'rain' }, EN.friend);
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.some((l) => POLISH.test(l))).toBe(false);
  });

  it('reads sums aloud in English', () => {
    expect(speakable('7 + 5 = ?', EN.speech)).toBe('7 plus 5 equals what?');
    expect(speakable('□ + 4 = 9', EN.speech)).toBe('what plus 4 equals 9');
    expect(speakable('How many letters are in the word CAT? 🐱', EN.speech)).toBe('How many letters are in the word cat?');
  });

  it('default dragon names follow the language, names a parent chose stay', () => {
    // Tests run in Polish: an English default becomes the Polish one.
    const s = migrate({ version: 6, settings: { dragonName: 'Cinder', whiteName: 'Pearl', amberName: 'Iskra' } }).settings;
    expect([s.dragonName, s.whiteName, s.amberName]).toEqual(['Węgielek', 'Perełka', 'Iskra']);
  });
});
