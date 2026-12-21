/**
 * The fisherman's letter riddles, for a first-grade reader: the first letter of a word, the
 * missing syllable, the last letter, and how many letters a word has. Pure logic, tested.
 * Words are short, everyday and picturable; each comes with an emoji to look at.
 */
import { T } from '../ui/strings';
import type { Puzzle, Rnd } from './puzzles';

export interface Word {
  word: string;
  icon: string;
  syllables: string[];
}

/** The word list of the current language (see `T.letters`). */
export const WORDS: Word[] = T.letters.words;

const pick = <T>(r: Rnd, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

function shuffled<T>(r: Rnd, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

/** The answer and three different wrong ones from `pool`. */
function choices(r: Rnd, answer: string, pool: string[]): string[] {
  const set = new Set([answer]);
  for (const v of shuffled(r, pool.slice())) {
    if (set.size >= 4) break;
    set.add(v);
  }
  return shuffled(r, [...set]);
}

type LetterText = typeof T.letters;

function letterChoices(r: Rnd, answer: string, L: LetterText): string[] {
  const near = L.lookalike[answer] ?? [];
  return choices(r, answer, [...near, ...shuffled(r, L.alphabet.filter((l) => l !== answer && !near.includes(l)))].slice(0, 6));
}

function firstLetter(r: Rnd, level: number, L: LetterText): Puzzle {
  const w = pick(r, L.words);
  return {
    kind: 'letters',
    story: L.first(w.icon),
    say: L.first(w.word.toLowerCase()),
    prompt: `${w.icon}  ?${w.word.slice(1)}`,
    showVisual: false,
    answer: w.word[0],
    choices: letterChoices(r, w.word[0], L),
    input: 'choices',
    hint: L.firstHint(w.word.toLowerCase()),
    level,
  };
}

function lastLetter(r: Rnd, level: number, L: LetterText): Puzzle {
  const w = pick(r, L.words);
  const last = w.word[w.word.length - 1];
  return {
    kind: 'letters',
    story: L.last(w.icon),
    say: L.last(w.word.toLowerCase()),
    prompt: `${w.icon}  ${w.word.slice(0, -1)}?`,
    showVisual: false,
    answer: last,
    choices: letterChoices(r, last, L),
    input: 'choices',
    hint: L.lastHint(w.word.toLowerCase()),
    level,
  };
}

function missingSyllable(r: Rnd, level: number, L: LetterText): Puzzle {
  const two = L.words.filter((w) => w.syllables.length === 2);
  const w = pick(r, two);
  const gap = r() < 0.5 ? 0 : 1;
  const answer = w.syllables[gap];
  const shown = w.syllables.map((s, i) => (i === gap ? '?' : s)).join(' - ');
  return {
    kind: 'syllables',
    story: L.syllable(w.icon),
    say: L.syllable(w.word.toLowerCase()),
    prompt: `${w.icon}  ${shown}`,
    showVisual: false,
    answer,
    choices: choices(r, answer, L.syllables.filter((s) => s !== answer)),
    input: 'choices',
    hint: L.syllableHint(w.syllables.join(' - ').toLowerCase()),
    level,
  };
}

function letterCount(r: Rnd, level: number, L: LetterText): Puzzle {
  const w = pick(r, L.words);
  const n = w.word.length;
  return {
    kind: 'letters',
    story: L.count(w.word, w.icon),
    prompt: w.word.split('').join(' '),
    showVisual: false,
    answer: String(n),
    choices: choices(r, String(n), [n - 1, n + 1, n + 2, n - 2].filter((v) => v > 0).map(String)),
    input: 'choices',
    hint: L.countHint,
    level,
  };
}

/** One letter riddle for a level (1..6): first letters to start, syllables and letter counts later. */
export function letterPuzzle(r: Rnd, level: number, L: LetterText = T.letters): Puzzle {
  const table: Array<(r: Rnd, l: number, L: LetterText) => Puzzle> =
    level <= 1 ? [firstLetter] : level === 2 ? [firstLetter, firstLetter, missingSyllable] : level <= 4 ? [firstLetter, missingSyllable, letterCount, lastLetter] : [missingSyllable, letterCount, lastLetter];
  return pick(r, table)(r, level, L);
}
