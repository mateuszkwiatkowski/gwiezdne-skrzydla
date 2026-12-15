/** Little word problems from the fishing village, with proper Polish number agreement. */
import { int, numberChoices, type Puzzle, type Rnd } from './puzzles';

/** Polish plural: 1 ryba, 2–4 ryby, 5+ ryb (and 22–24 ryby, 12–14 ryb). */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const t = n % 10;
  const h = n % 100;
  return t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many;
}

/** "jest 1 ryba", "są 2 ryby", "jest 5 ryb" */
const jest = (n: number) => plural(n, 'jest', 'są', 'jest');

interface Story {
  op: '+' | '-';
  text: (a: number, b: number) => string;
  hint: string;
}

const STORIES: Story[] = [
  {
    op: '-',
    text: (a, b) => `Rybak złowił ${a} ${plural(a, 'rybę', 'ryby', 'ryb')}. ${b} ${plural(b, 'rybę', 'ryby', 'ryb')} dał mewom. Ile ryb mu zostało?`,
    hint: 'Narysuj palcem ryby i skreśl te dla mew.',
  },
  {
    op: '+',
    text: (a, b) =>
      `W łódce ${jest(a)} ${a} ${plural(a, 'ryba', 'ryby', 'ryb')}. Rybak złowił jeszcze ${b}. Ile ryb jest teraz w łódce?`,
    hint: 'Policz ryby w łódce, a potem dolicz nowe.',
  },
  {
    op: '+',
    text: (a, b) =>
      `Na podwórku ${jest(a)} ${a} ${plural(a, 'kura', 'kury', 'kur')}. ${plural(b, 'Przybiegła', 'Przybiegły', 'Przybiegło')} jeszcze ${b}. Ile kur jest razem?`,
    hint: 'Ile kur było na początku? Dolicz te, które przybiegły.',
  },
  {
    op: '-',
    text: (a, b) =>
      `Na pomoście ${plural(a, 'siedzi', 'siedzą', 'siedzi')} ${a} ${plural(a, 'mewa', 'mewy', 'mew')}. ${b} ${plural(b, 'odleciała', 'odleciały', 'odleciało')}. Ile mew zostało?`,
    hint: 'Ile mew było? Zabierz te, które odleciały.',
  },
  {
    op: '+',
    text: (a, b) =>
      `W zagrodzie ${plural(a, 'śpi', 'śpią', 'śpi')} ${a} ${plural(a, 'świnka', 'świnki', 'świnek')}, a w błotku ${plural(b, 'tapla się', 'taplają się', 'tapla się')} ${b}. Ile jest świnek?`,
    hint: 'Dodaj świnki śpiące i te w błotku.',
  },
  {
    op: '-',
    text: (a, b) =>
      `W koszu ${jest(a)} ${a} ${plural(a, 'jajko', 'jajka', 'jajek')}. Babcia wzięła ${b} na naleśniki. Ile jajek zostało?`,
    hint: 'Ile jajek było? Zabierz te na naleśniki.',
  },
  {
    op: '+',
    text: (a, b) =>
      `Węgielek zjadł rano ${a} ${plural(a, 'rybę', 'ryby', 'ryb')}, a wieczorem ${b}. Ile ryb zjadł przez cały dzień?`,
    hint: 'Dodaj ryby z rana i z wieczora.',
  },
];

export function storyPuzzle(r: Rnd, level: number): Puzzle {
  const s = STORIES[Math.floor(r() * STORIES.length)];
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
