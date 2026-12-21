/** Small helpers for English sentences (the Polish ones are in `../polish.ts`). */
import { playerName } from '../polish';

export { playerName };

/** ", Lily" when the player has a name, '' otherwise: `Hello${callName()}!`. */
export const callName = (): string => (playerName() ? `, ${playerName()}` : '');

/** "1 fish", "2 boats": the word for one or for more. */
export const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** "a" or "an" before a word. */
export const an = (word: string): string => (/^[aeiou]/i.test(word) ? 'an' : 'a');
