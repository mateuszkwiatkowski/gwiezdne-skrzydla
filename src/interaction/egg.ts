/** The girl's own little dragon: how the egg warms up and how the hatchling grows. Pure logic. */

/** Seconds of keeping the egg company by the fire before it hatches (each cuddle adds some). */
export const WARM_SECONDS = 45;
const CUDDLE = 0.12;

export function warmUp(warmth: number, dt: number, near: boolean, cuddle = false): number {
  return Math.min(1, warmth + (near ? dt / WARM_SECONDS : 0) + (cuddle ? CUDDLE : 0));
}

/** Size on day `days` after hatching (each day of play it grows a little, up to a big youngster). */
export function babySize(days: number): number {
  return Math.min(0.78, 0.32 + 0.08 * Math.max(0, days));
}

/** It learns to fly the day after hatching. */
export function babyFlies(days: number): boolean {
  return days >= 1;
}

/** Local calendar day, e.g. "2026-12-05". */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A new day of play: one day older (any number of days away counts once, it waited for her). */
export function newDay(days: number, lastDay: string, today: string): { days: number; grew: boolean } {
  if (!lastDay || today <= lastDay) return { days, grew: false };
  return { days: days + 1, grew: true };
}

export const BABY_NAMES = ['Iskierka', 'Gwiazdek', 'Puszek', 'Malinka', 'Groszek', 'Tęczuś'];
