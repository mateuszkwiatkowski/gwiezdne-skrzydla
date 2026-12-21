/**
 * The fisherman's letter riddles, for a first-grade reader: the first letter of a word, the
 * missing syllable, the last letter, and how many letters a word has. Pure logic, tested.
 * Words are short, everyday and picturable; each comes with an emoji to look at.
 */
import type { Puzzle, Rnd } from './puzzles';

export interface Word {
  word: string;
  icon: string;
  syllables: string[];
}

/** Words without two-letter sounds at the start (no CH, CZ, SZ, RZ, DZ), so "the first letter" is clear. */
export const WORDS: Word[] = [
  { word: 'RYBA', icon: '🐟', syllables: ['RY', 'BA'] },
  { word: 'KOT', icon: '🐱', syllables: ['KOT'] },
  { word: 'PIES', icon: '🐶', syllables: ['PIES'] },
  { word: 'DOM', icon: '🏠', syllables: ['DOM'] },
  { word: 'SMOK', icon: '🐉', syllables: ['SMOK'] },
  { word: 'LAS', icon: '🌲', syllables: ['LAS'] },
  { word: 'SOWA', icon: '🦉', syllables: ['SO', 'WA'] },
  { word: 'KURA', icon: '🐔', syllables: ['KU', 'RA'] },
  { word: 'KROWA', icon: '🐄', syllables: ['KRO', 'WA'] },
  { word: 'ŻABA', icon: '🐸', syllables: ['ŻA', 'BA'] },
  { word: 'LODY', icon: '🍦', syllables: ['LO', 'DY'] },
  { word: 'ŁÓDKA', icon: '⛵', syllables: ['ŁÓD', 'KA'] },
  { word: 'MOTYL', icon: '🦋', syllables: ['MO', 'TYL'] },
  { word: 'LISEK', icon: '🦊', syllables: ['LI', 'SEK'] },
  { word: 'BANAN', icon: '🍌', syllables: ['BA', 'NAN'] },
  { word: 'JABŁKO', icon: '🍎', syllables: ['JABŁ', 'KO'] },
  { word: 'GWIAZDA', icon: '⭐', syllables: ['GWIAZ', 'DA'] },
  { word: 'KACZKA', icon: '🦆', syllables: ['KACZ', 'KA'] },
  { word: 'MUSZLA', icon: '🐚', syllables: ['MUSZ', 'LA'] },
  { word: 'TĘCZA', icon: '🌈', syllables: ['TĘ', 'CZA'] },
];

const LETTERS = 'ABCDEFGHIJKLŁMNOPRSTUWYZŻ'.split('');
const SYLLABLES = ['BA', 'KO', 'MA', 'LA', 'RA', 'TA', 'WA', 'DY', 'KA', 'NA', 'PO', 'MI', 'LO', 'RY', 'SO'];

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

/** Letters a child might mix up with this one go into the choices first. */
const LOOKALIKE: Record<string, string[]> = { B: ['P', 'D'], P: ['B', 'R'], D: ['B', 'T'], M: ['N', 'W'], N: ['M', 'U'], K: ['G', 'T'], G: ['K'], L: ['Ł', 'T'], Ł: ['L'], Ż: ['Z'], Z: ['Ż', 'S'], S: ['Z'] };

function letterChoices(r: Rnd, answer: string): string[] {
  const near = LOOKALIKE[answer] ?? [];
  return choices(r, answer, [...near, ...shuffled(r, LETTERS.filter((l) => l !== answer && !near.includes(l)))].slice(0, 6));
}

function firstLetter(r: Rnd, level: number): Puzzle {
  const w = pick(r, WORDS);
  return {
    kind: 'letters',
    story: `Na jaką literę zaczyna się słowo ${w.icon}?`,
    say: `Na jaką literę zaczyna się słowo ${w.word.toLowerCase()}?`,
    prompt: `${w.icon}  ?${w.word.slice(1)}`,
    showVisual: false,
    answer: w.word[0],
    choices: letterChoices(r, w.word[0]),
    input: 'choices',
    hint: `Powiedz głośno: ${w.word.toLowerCase()}. Jaki dźwięk słyszysz na początku?`,
    level,
  };
}

function lastLetter(r: Rnd, level: number): Puzzle {
  const w = pick(r, WORDS);
  const last = w.word[w.word.length - 1];
  return {
    kind: 'letters',
    story: `Na jaką literę kończy się słowo ${w.icon}?`,
    say: `Na jaką literę kończy się słowo ${w.word.toLowerCase()}?`,
    prompt: `${w.icon}  ${w.word.slice(0, -1)}?`,
    showVisual: false,
    answer: last,
    choices: letterChoices(r, last),
    input: 'choices',
    hint: `Powiedz powoli: ${w.word.toLowerCase()}. Co słychać na samym końcu?`,
    level,
  };
}

function missingSyllable(r: Rnd, level: number): Puzzle {
  const two = WORDS.filter((w) => w.syllables.length === 2);
  const w = pick(r, two);
  const gap = r() < 0.5 ? 0 : 1;
  const answer = w.syllables[gap];
  const shown = w.syllables.map((s, i) => (i === gap ? '?' : s)).join(' - ');
  return {
    kind: 'syllables',
    story: `Jakiej sylaby brakuje w słowie ${w.icon}?`,
    say: `Jakiej sylaby brakuje w słowie ${w.word.toLowerCase()}?`,
    prompt: `${w.icon}  ${shown}`,
    showVisual: false,
    answer,
    choices: choices(r, answer, SYLLABLES.filter((s) => s !== answer)),
    input: 'choices',
    hint: `Klaśnij przy każdej sylabie: ${w.syllables.join(' - ').toLowerCase()}.`,
    level,
  };
}

function letterCount(r: Rnd, level: number): Puzzle {
  const w = pick(r, WORDS);
  const n = w.word.length;
  return {
    kind: 'letters',
    story: `Ile liter ma słowo ${w.word}? ${w.icon}`,
    prompt: w.word.split('').join(' '),
    showVisual: false,
    answer: String(n),
    choices: choices(r, String(n), [n - 1, n + 1, n + 2, n - 2].filter((v) => v > 0).map(String)),
    input: 'choices',
    hint: 'Pokaż palcem każdą literę i policz.',
    level,
  };
}

/** One letter riddle for a level (1..6): first letters to start, syllables and letter counts later. */
export function letterPuzzle(r: Rnd, level: number): Puzzle {
  const table: Array<(r: Rnd, l: number) => Puzzle> =
    level <= 1 ? [firstLetter] : level === 2 ? [firstLetter, firstLetter, missingSyllable] : level <= 4 ? [firstLetter, missingSyllable, letterCount, lastLetter] : [missingSyllable, letterCount, lastLetter];
  return pick(r, table)(r, level);
}
