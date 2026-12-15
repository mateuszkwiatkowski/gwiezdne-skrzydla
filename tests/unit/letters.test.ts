import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { letterPuzzle, WORDS } from '../../src/interaction/puzzleLetters';
import { makePuzzle, PuzzleCoach } from '../../src/interaction/puzzles';

/** Works the letter riddle out from the word list, so the test doesn't trust `answer` blindly. */
function solve(prompt: string, story: string): string | null {
  const w = WORDS.find((x) => prompt.startsWith(x.icon) || story.includes(x.icon));
  if (!w) return null;
  if (story.startsWith('Na jaką literę zaczyna')) return w.word[0];
  if (story.startsWith('Na jaką literę kończy')) return w.word[w.word.length - 1];
  if (story.startsWith('Ile liter')) return String(w.word.length);
  if (story.startsWith('Jakiej sylaby')) {
    const parts = prompt.slice(w.icon.length).trim().split(' - ');
    return w.syllables[parts.indexOf('?')];
  }
  return null;
}

describe('letter riddles', () => {
  it('words are split into syllables that spell them', () => {
    for (const w of WORDS) expect(w.syllables.join('')).toBe(w.word);
  });

  it('always have one correct answer among the choices, at every level', () => {
    const r = rng(7);
    for (let level = 1; level <= 6; level++) {
      for (let i = 0; i < 300; i++) {
        const p = letterPuzzle(r, level);
        expect(p.choices).toContain(p.answer);
        expect(new Set(p.choices).size).toBe(p.choices.length);
        expect(p.choices.length).toBe(4);
        expect(solve(p.prompt, p.story ?? '')).toBe(p.answer);
      }
    }
  });

  it('starts with first letters and adds syllables later', () => {
    const r = rng(3);
    const kinds1 = new Set(Array.from({ length: 50 }, () => letterPuzzle(r, 1).story!.split(' ').slice(0, 4).join(' ')));
    expect([...kinds1]).toEqual(['Na jaką literę zaczyna']);
    const later = Array.from({ length: 80 }, () => letterPuzzle(r, 4).kind);
    expect(later).toContain('syllables');
  });

  it('mixes letters and numbers on "both", and the coach uses the parent setting', () => {
    const r = rng(11);
    const kinds = Array.from({ length: 200 }, () => makePuzzle(2, r, 'both').kind);
    expect(kinds.some((k) => k === 'letters' || k === 'syllables')).toBe(true);
    expect(kinds.some((k) => k !== 'letters' && k !== 'syllables')).toBe(true);
    const c = new PuzzleCoach('normal');
    c.topics = 'letters';
    expect(['letters', 'syllables']).toContain(c.next(r).kind);
    c.topics = 'math';
    expect(['letters', 'syllables']).not.toContain(c.next(r).kind);
  });
});
