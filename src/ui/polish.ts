/** Small helpers for correct Polish: plurals, he/she verb endings, names in the accusative. */
export { plural } from '../interaction/puzzleStories';

/** Pick the girl's or the boy's form: g(girl, 'poleciała', 'poleciał'). */
export const g = (girl: boolean, fem: string, masc: string): string => (girl ? fem : masc);

const ACC: Record<string, string> = {
  Zosia: 'Zosię',
  Hania: 'Hanię',
  Ola: 'Olę',
  Lena: 'Lenę',
  Maja: 'Maję',
  Julka: 'Julkę',
  Staś: 'Stasia',
  Antek: 'Antka',
  Kuba: 'Kubę',
  Franek: 'Franka',
  Jaś: 'Jasia',
  Tymek: 'Tymka',
};

/** "Uwolniłaś Zosię / Stasia". Good guesses for names chosen by a parent, too. */
export function accusative(name: string, girl: boolean): string {
  if (ACC[name]) return ACC[name];
  if (name.endsWith('a')) return name.slice(0, -1) + 'ę';
  if (girl) return name;
  if (name.endsWith('ek')) return name.slice(0, -2) + 'ka';
  if (name.endsWith('ś')) return name.slice(0, -1) + 'sia';
  return name + 'a';
}

/** "Znalazłaś Kropkę / Wicherka": a dragon's name as the object (living things take the genitive form). */
export function dragonAccusative(name: string): string {
  return name.endsWith('a') ? name.slice(0, -1) + 'ę' : genitive(name);
}

const GEN: Record<string, string> = { Węgielek: 'Węgielka', Bursztyn: 'Bursztyna', Śpioszek: 'Śpioszka', Wicherek: 'Wicherka' };

/** "Prezent dla Kropki / Węgielka": good guesses for dragon names chosen by a parent, too. */
export function genitive(name: string): string {
  if (GEN[name]) return GEN[name];
  if (name.endsWith('ka')) return name.slice(0, -1) + 'i';
  if (name.endsWith('ga')) return name.slice(0, -1) + 'i';
  if (name.endsWith('a')) return name.slice(0, -1) + 'y';
  if (name.endsWith('ek')) return name.slice(0, -2) + 'ka';
  return name + 'a';
}

/**
 * Calling someone by name: "Julka" → "Julko", "Zosia" → "Zosiu", "Ola" → "Olu", "Anna" → "Anno".
 * Other names stay as they are ("Tomek!" is fine in everyday Polish).
 */
export function vocative(name: string): string {
  if (/(i|l)a$/.test(name) && name.length > 2) return name.slice(0, -1) + 'u';
  if (name.endsWith('a')) return name.slice(0, -1) + 'o';
  return name;
}

let player = '';

/** The player's name from the settings ('' = the game doesn't use a name). */
export const playerName = (): string => player;
export function setPlayerName(name: string): void {
  player = name;
}

/** ", Julko" when the player has a name, '' otherwise: `Witaj${callName()}!`. */
export const callName = (): string => (player ? `, ${vocative(player)}` : '');
