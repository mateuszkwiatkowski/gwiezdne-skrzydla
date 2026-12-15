import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { plural } from '../../src/interaction/puzzleStories';
import { makePuzzle, PuzzleCoach, type Puzzle } from '../../src/interaction/puzzles';

/** Works the riddle out from its own text, so tests don't trust `answer` blindly. */
function solve(p: Puzzle): string | null {
  const t = p.prompt.replace(/−/g, '-').replace(/ zł/g, '');
  let m = t.match(/^(\d+(?: [+-] \d+)+) = \?$/);
  if (m) return String(eval(m[1]));
  m = t.match(/^□ \+ (\d+) = (\d+)$/);
  if (m) return String(+m[2] - +m[1]);
  m = t.match(/^(\d+) \+ □ = (\d+)$/);
  if (m) return String(+m[2] - +m[1]);
  m = t.match(/^(\d+) - □ = (\d+)$/);
  if (m) return String(+m[1] - +m[2]);
  m = t.match(/^(\d+(?: \+ \d+)?) \? (\d+)$/);
  if (m) {
    const l = eval(m[1]) as number;
    return l < +m[2] ? '<' : l > +m[2] ? '>' : '=';
  }
  m = t.match(/^(-?\d+), (-?\d+), (-?\d+), \?$/);
  if (m) return String(+m[3] + (+m[2] - +m[1]));
  return null;
}

describe('fisherman riddles', () => {
  it('always have a correct, reachable answer at every level', () => {
    const r = rng(42);
    for (let level = 1; level <= 6; level++) {
      for (let i = 0; i < 400; i++) {
        const p = makePuzzle(level, r);
        if (p.input === 'choices') {
          expect(p.choices).toContain(p.answer);
          expect(new Set(p.choices).size).toBe(p.choices.length);
          expect(p.choices.length).toBeGreaterThanOrEqual(3);
        }
        const n = Number(p.answer);
        if (!Number.isNaN(n)) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(100);
          for (const c of p.choices) expect(Number(c)).toBeGreaterThanOrEqual(0);
        }
        const solved = solve(p);
        if (solved !== null) expect(p.answer, `${p.prompt}`).toBe(solved);
        expect(p.hint.length).toBeGreaterThan(5);
      }
    }
  });

  it('keeps the easiest level within ten, with fish to count', () => {
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      const p = makePuzzle(1, r);
      if (p.kind === 'add' || p.kind === 'sub') {
        expect(Number(p.answer)).toBeLessThanOrEqual(10);
        expect(p.showVisual).toBe(true);
      }
    }
  });

  it('brings in tens and the number pad for a bright first-grader', () => {
    const r = rng(9);
    const kinds = new Set<string>();
    let keypad = 0;
    for (let i = 0; i < 300; i++) {
      const p = makePuzzle(6, r);
      kinds.add(p.kind);
      if (p.input === 'keypad') keypad++;
    }
    for (const k of ['tens', 'missing', 'groups', 'coins', 'compare', 'sequence', 'story']) expect(kinds).toContain(k);
    expect(keypad).toBeGreaterThan(20);
  });

  it('steps up after two right answers and a little down after a slip', () => {
    const c = new PuzzleCoach('normal');
    const start = c.level;
    const p = c.next(rng(1));
    expect(c.answer(p, p.answer)).toBe(true);
    const p2 = c.next(rng(2));
    c.answer(p2, p2.answer);
    expect(c.level).toBe(start + 1);
    const p3 = c.next(rng(3));
    expect(c.answer(p3, 'nie')).toBe(false);
    expect(c.answer(p3, 'nadal nie')).toBe(false); // the second slip on the same riddle doesn't count
    expect(c.level).toBe(start + 0.5);
    expect(c.answer(p3, p3.answer)).toBe(true); // she can always try again
  });

  it('stays inside the range the parent picked', () => {
    const easy = new PuzzleCoach('easier');
    for (let i = 0; i < 20; i++) {
      const p = easy.next(rng(i));
      easy.answer(p, p.answer);
    }
    expect(easy.level).toBeLessThanOrEqual(3);
    const hard = new PuzzleCoach('harder');
    for (let i = 0; i < 20; i++) {
      const p = hard.next(rng(i));
      hard.answer(p, 'x');
    }
    expect(hard.level).toBeGreaterThanOrEqual(2);
  });

  it('speaks proper Polish numbers', () => {
    expect([1, 2, 5, 12, 22, 25].map((n) => plural(n, 'ryba', 'ryby', 'ryb'))).toEqual(['ryba', 'ryby', 'ryb', 'ryb', 'ryby', 'ryb']);
  });
});
