/**
 * The fisherman's riddles: first-grade maths with room to think. Pure logic (no DOM), tested.
 *
 * Levels (1..6) grow with the child: counting-size sums with fish to count, then sums across ten,
 * missing numbers, comparing, sequences, coins, "groups of" (a first step towards multiplying),
 * and whole tens up to 100. Two right answers in a row step up, a slip steps down a little.
 */
import { letterPuzzle } from './puzzleLetters';
import { plural, storyPuzzle } from './puzzleStories';

export type PuzzleKind = 'add' | 'sub' | 'missing' | 'compare' | 'sequence' | 'story' | 'coins' | 'groups' | 'scale' | 'tens' | 'letters' | 'syllables';

/** What the riddles are about (a parent's setting). */
export type PuzzleTopics = 'math' | 'letters' | 'both';

export type PuzzleVisual =
  | { kind: 'fish'; groups: number[]; op: '+' | '-' }
  | { kind: 'boats'; boats: number; each: number }
  | { kind: 'coins'; coins: number[] }
  | { kind: 'scale'; left: number; right: number }
  | { kind: 'tens'; groups: number[]; op: '+' | '-' };

export interface Puzzle {
  kind: PuzzleKind;
  /** The big line, e.g. "7 + 5 = ?", "□ + 4 = 9", "8 + 3 ? 12", "2, 4, 6, ?". */
  prompt: string;
  /** A short story sentence (instead of, or above, the prompt). */
  story?: string;
  /** What to read aloud, when the story shows a picture instead of a word (🐱 → "kot"). */
  say?: string;
  /** Pictures to count. Shown from the start on easy levels, as a hint on harder ones. */
  visual?: PuzzleVisual;
  /** Show the visual straight away? */
  showVisual: boolean;
  answer: string;
  /** Answer buttons (always includes the answer). Empty when the number pad is used. */
  choices: string[];
  input: 'choices' | 'keypad';
  /** A gentle hint shown after a slip. */
  hint: string;
  level: number;
}

export type Difficulty = 'easier' | 'normal' | 'harder';

const RANGE: Record<Difficulty, { min: number; max: number; start: number }> = {
  easier: { min: 1, max: 3, start: 1 },
  normal: { min: 1, max: 5, start: 2 },
  harder: { min: 2, max: 6, start: 3 },
};

export type Rnd = () => number;

export const int = (r: Rnd, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rnd, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

function shuffle<T>(r: Rnd, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

/** Four numeric choices: the answer plus near misses a child would really make. */
export function numberChoices(r: Rnd, answer: number, likelySlips: number[] = []): string[] {
  const set = new Set<number>([answer]);
  const tries = [...likelySlips, answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, answer + 3];
  for (const v of shuffle(r, tries.slice(0, likelySlips.length)).concat(tries.slice(likelySlips.length))) {
    if (set.size >= 4) break;
    if (v >= 0 && v <= 120 && Number.isInteger(v)) set.add(v);
  }
  return shuffle(r, [...set].map(String));
}

function arithmetic(r: Rnd, level: number): Puzzle {
  // Sizes per level: within 10, within 20 without crossing ten, then across ten.
  const max = level <= 1 ? 10 : 20;
  const cross = level >= 3;
  const plus = r() < 0.55;
  let a: number;
  let b: number;
  for (;;) {
    a = int(r, plus ? 1 : 2, max - 1);
    b = int(r, 1, plus ? max - a : a - 1);
    const ones = plus ? (a % 10) + (b % 10) : (a % 10) - (b % 10);
    const crosses = plus ? ones >= 10 : ones < 0;
    if (level >= 2 && a + b < 6 && plus) continue;
    if (!cross && crosses && level >= 2) continue;
    if (cross && !crosses && r() < 0.7) continue;
    break;
  }
  const answer = plus ? a + b : a - b;
  return {
    kind: plus ? 'add' : 'sub',
    prompt: `${a} ${plus ? '+' : '−'} ${b} = ?`,
    visual: { kind: 'fish', groups: [a, b], op: plus ? '+' : '-' },
    showVisual: level <= 1,
    answer: String(answer),
    choices: numberChoices(r, answer, [plus ? a - b : a + b, answer + 1, answer - 1]),
    input: 'choices',
    hint: plus ? `Policz rybki: najpierw ${a}, potem jeszcze ${b}.` : `Masz ${a} rybek. Zakryj ${b} i policz, ile zostało.`,
    level,
  };
}

function missing(r: Rnd, level: number): Puzzle {
  const max = level <= 3 ? 10 : 20;
  const c = int(r, 4, max);
  const b = int(r, 1, c - 1);
  const a = c - b;
  const kind = pick(r, level >= 5 ? (['first', 'second', 'minus'] as const) : (['first', 'second'] as const));
  let prompt: string;
  let answer: number;
  let hint: string;
  if (kind === 'first') {
    prompt = `□ + ${b} = ${c}`;
    answer = a;
    hint = `Ile trzeba dodać do ${b}, żeby było ${c}? Licz od ${b} na palcach.`;
  } else if (kind === 'second') {
    prompt = `${a} + □ = ${c}`;
    answer = b;
    hint = `Licz od ${a} do ${c} na palcach.`;
  } else {
    prompt = `${c} − □ = ${a}`;
    answer = b;
    hint = `Ile rybek trzeba zabrać z ${c}, żeby zostało ${a}?`;
  }
  return {
    kind: 'missing',
    prompt,
    visual: { kind: 'fish', groups: [a, b], op: '+' },
    showVisual: false,
    answer: String(answer),
    choices: numberChoices(r, answer, [c, a + b + 1]),
    input: level >= 4 ? 'keypad' : 'choices',
    hint,
    level,
  };
}

function compare(r: Rnd, level: number): Puzzle {
  if (level <= 2) {
    const a = int(r, 1, 10);
    const b = r() < 0.2 ? a : int(r, 1, 10);
    return {
      kind: 'compare',
      prompt: `${a} ? ${b}`,
      visual: { kind: 'scale', left: a, right: b },
      showVisual: true,
      answer: a < b ? '<' : a > b ? '>' : '=',
      choices: ['<', '=', '>'],
      input: 'choices',
      hint: 'Dzióbek „<” zawsze otwiera się do większej liczby.',
      level,
    };
  }
  const a = int(r, 2, 12);
  const b = int(r, 1, 9);
  const c = a + b + pick(r, [-2, -1, 0, 0, 1, 2]);
  return {
    kind: 'compare',
    prompt: `${a} + ${b} ? ${c}`,
    visual: { kind: 'scale', left: a + b, right: c },
    showVisual: false,
    answer: a + b < c ? '<' : a + b > c ? '>' : '=',
    choices: ['<', '=', '>'],
    input: 'choices',
    hint: `Najpierw policz ${a} + ${b}, potem porównaj z ${c}.`,
    level,
  };
}

function sequence(r: Rnd, level: number): Puzzle {
  const steps = level <= 2 ? [1, 2] : level <= 4 ? [2, 3, 5, -1, -2] : [5, 10, -3, -5, 4];
  const step = pick(r, steps);
  const len = 4;
  const start = step > 0 ? int(r, 0, level <= 2 ? 5 : 12) : int(r, Math.abs(step) * len, Math.abs(step) * len + (level <= 4 ? 8 : 20));
  const xs = Array.from({ length: len }, (_, i) => start + step * i);
  const answer = xs[len - 1];
  return {
    kind: 'sequence',
    prompt: `${xs.slice(0, -1).join(', ')}, ?`,
    showVisual: false,
    answer: String(answer),
    choices: numberChoices(r, answer, [answer + step, answer - step]),
    input: level >= 5 ? 'keypad' : 'choices',
    hint: step > 0 ? `Co ile rosną liczby? Sprawdź: ${xs[0]} → ${xs[1]}.` : `Co ile maleją liczby? Sprawdź: ${xs[0]} → ${xs[1]}.`,
    level,
  };
}

function coins(r: Rnd, level: number): Puzzle {
  const pool = level <= 3 ? [1, 2, 5] : [1, 2, 5, 10];
  const n = level <= 3 ? 2 : 3;
  const cs = Array.from({ length: n }, () => pick(r, pool)).sort((a, b) => b - a);
  const answer = cs.reduce((s, c) => s + c, 0);
  return {
    kind: 'coins',
    prompt: `${cs.map((c) => `${c} zł`).join(' + ')} = ?`,
    story: 'Ile złotych jest w sakiewce?',
    visual: { kind: 'coins', coins: cs },
    showVisual: true,
    answer: String(answer),
    choices: numberChoices(r, answer, [answer - cs[cs.length - 1], cs.length]),
    input: level >= 5 ? 'keypad' : 'choices',
    hint: `Zacznij od największej monety: ${cs[0]}, i dodawaj resztę.`,
    level,
  };
}

function groups(r: Rnd, level: number): Puzzle {
  const boats = int(r, 2, level >= 6 ? 5 : 4);
  const each = int(r, 2, level >= 6 ? 5 : 3);
  const answer = boats * each;
  return {
    kind: 'groups',
    prompt: Array.from({ length: boats }, () => String(each)).join(' + ') + ' = ?',
    story: `${boats} ${plural(boats, 'łódka', 'łódki', 'łódek')}, w każdej po ${each} ${plural(each, 'rybie', 'ryby', 'ryb')}. Ile ryb razem?`,
    visual: { kind: 'boats', boats, each },
    showVisual: true,
    answer: String(answer),
    choices: numberChoices(r, answer, [boats + each, answer - each, answer + each]),
    input: 'choices',
    hint: `Licz po ${each}: ${Array.from({ length: boats }, (_, i) => each * (i + 1)).join(', ')}…`,
    level,
  };
}

function tens(r: Rnd, level: number): Puzzle {
  const plus = r() < 0.55;
  if (level >= 6 && r() < 0.5) {
    // Two-digit and one-digit, without carrying: the tens stay, only the ones change.
    const u = int(r, 0, 5);
    const a = int(r, 2, 8) * 10 + u;
    const b = int(r, 1, 9 - u);
    return {
      kind: 'tens',
      prompt: plus ? `${a} + ${b} = ?` : `${a + b} − ${b} = ?`,
      showVisual: false,
      answer: String(plus ? a + b : a),
      choices: [],
      input: 'keypad',
      hint: 'Dziesiątki zostają, licz tylko jedności.',
      level,
    };
  }
  const a = int(r, 1, 8);
  const b = plus ? int(r, 1, 9 - a) : int(r, 1, a - 1 || 1);
  const x = a * 10;
  const y = b * 10;
  const answer = plus ? x + y : Math.max(0, x - y);
  return {
    kind: 'tens',
    prompt: `${x} ${plus ? '+' : '−'} ${y} = ?`,
    visual: { kind: 'tens', groups: [a, b], op: plus ? '+' : '-' },
    showVisual: false,
    answer: String(answer),
    choices: numberChoices(r, answer, [plus ? a + b : a - b, answer + 10, answer - 10]),
    input: level >= 6 ? 'keypad' : 'choices',
    hint: `Każdy koszyk to 10 ryb. Policz koszyki: ${a} ${plus ? '+' : '−'} ${b}.`,
    level,
  };
}

/** One riddle for a (fractional) level: numbers, letters, or (by default) a mix of both. */
export function makePuzzle(levelF: number, r: Rnd = Math.random, topics: PuzzleTopics = 'math'): Puzzle {
  const level = Math.max(1, Math.min(6, Math.round(levelF)));
  if (topics === 'letters' || (topics === 'both' && r() < 0.4)) return letterPuzzle(r, level);
  const table: Array<[number, (r: Rnd, l: number) => Puzzle]> =
    level <= 1
      ? [[5, arithmetic], [2, compare], [2, sequence], [2, storyPuzzle]]
      : level === 2
        ? [[5, arithmetic], [2, compare], [2, sequence], [3, storyPuzzle], [1, coins]]
        : level === 3
          ? [[4, arithmetic], [3, missing], [2, sequence], [3, storyPuzzle], [2, coins], [1, compare]]
          : level === 4
            ? [[3, arithmetic], [3, missing], [2, compare], [2, sequence], [2, storyPuzzle], [2, groups], [1, coins]]
            : [[2, arithmetic], [3, missing], [2, compare], [2, sequence], [2, storyPuzzle], [2, groups], [2, coins], [3, tens]];
  const total = table.reduce((s, [w]) => s + w, 0);
  let roll = r() * total;
  for (const [w, make] of table) {
    roll -= w;
    if (roll < 0) return make(r, level);
  }
  return arithmetic(r, level);
}

/** Keeps the riddles just right: up after two good answers, a little down after a slip. */
export class PuzzleCoach {
  level: number;
  streak = 0;
  solved = 0;
  private slipped = false;
  topics: PuzzleTopics = 'both';

  constructor(
    public difficulty: Difficulty = 'normal',
    level?: number,
  ) {
    const R = RANGE[difficulty];
    this.level = Math.min(R.max, Math.max(R.min, level ?? R.start));
  }

  setDifficulty(d: Difficulty): void {
    this.difficulty = d;
    const R = RANGE[d];
    this.level = Math.min(R.max, Math.max(R.min, this.level));
  }

  next(r: Rnd = Math.random): Puzzle {
    this.slipped = false;
    return makePuzzle(this.level, r, this.topics);
  }

  /** Returns true when right. A slip only counts once per riddle; she can try again. */
  answer(p: Puzzle, value: string): boolean {
    const R = RANGE[this.difficulty];
    if (value.trim() === p.answer) {
      if (!this.slipped) this.streak++;
      this.solved++;
      if (this.streak >= 2) {
        this.level = Math.min(R.max, this.level + 1);
        this.streak = 0;
      }
      return true;
    }
    if (!this.slipped) {
      this.slipped = true;
      this.streak = 0;
      this.level = Math.max(R.min, this.level - 0.5);
    }
    return false;
  }
}
