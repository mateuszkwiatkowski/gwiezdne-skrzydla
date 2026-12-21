/** Little word problems from the fishing village (the sentences are in the language pack, `T.puzzle.stories`). */
import { T } from '../ui/strings';
import { int, numberChoices, type Puzzle, type Rnd } from './puzzles';

export { plural } from '../ui/polish';

export function storyPuzzle(r: Rnd, level: number, P = T.puzzle): Puzzle {
  const s = P.stories[Math.floor(r() * P.stories.length)];
  const max = level <= 2 ? 10 : 20;
  const a = s.op === '+' ? int(r, 1, max - 2) : int(r, 3, max);
  const b = s.op === '+' ? int(r, 1, max - a) : int(r, 1, a - 1);
  const answer = s.op === '+' ? a + b : a - b;
  return {
    kind: 'story',
    prompt: '? ',
    story: s.text(a, b),
    visual: { kind: 'fish', groups: [a, b], op: s.op },
    showVisual: level <= 2,
    answer: String(answer),
    choices: numberChoices(r, answer, [s.op === '+' ? a - b : a + b, answer + 1, answer - 1]),
    input: level >= 5 ? 'keypad' : 'choices',
    hint: s.hint,
    level,
  };
}
