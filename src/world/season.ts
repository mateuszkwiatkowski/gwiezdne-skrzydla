/**
 * Seasons, and the shared uniforms the terrain, trees, grass and sky islands read: how snowy,
 * how much in bloom, how autumnal and how windy the world is right now. Pure logic plus uniforms.
 */
import { Uniform } from 'three';

/** The parent's setting: by the calendar, one after another each game day, or always the same. */
export type Season = 'auto' | 'cycle' | 'spring' | 'summer' | 'autumn' | 'winter';
export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASON_ORDER: SeasonName[] = ['spring', 'summer', 'autumn', 'winter'];

/** 0 = summer, 1 = full winter (eased in and out by `Winter`). */
export const SNOW = new Uniform(0);
/** 0..1 spring blossom on the trees and more flowers in the grass. */
export const BLOOM = new Uniform(0);
/** 0..1 autumn colours on the leaves and golden grass. */
export const AUTUMN = new Uniform(0);
/** 0..1 wind (0.3 is a gentle breeze, as the world always looked before the weather came). */
export const WIND = new Uniform(0.3);

/** The season from the calendar: winter Dec–Feb, spring Mar–May, summer Jun–Aug, autumn Sep–Nov. */
export function calendarSeason(date: Date = new Date()): SeasonName {
  const m = date.getMonth();
  return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

/** The season right now. `day` is the number of game days played (for 'cycle'). */
export function seasonFor(setting: Season, date: Date = new Date(), day = 0): SeasonName {
  if (setting === 'auto') return calendarSeason(date);
  if (setting === 'cycle') return SEASON_ORDER[((day % 4) + 4) % 4];
  return setting;
}

export function isWinter(season: Season, date: Date = new Date(), day = 0): boolean {
  return seasonFor(season, date, day) === 'winter';
}

/** The season uniforms by their GLSL names; spread into a material's uniforms. */
export const SEASON_UNIFORMS = { uSnow: SNOW, uBloom: BLOOM, uAutumn: AUTUMN, uWind: WIND } as const;

/** GLSL declarations matching `SEASON_UNIFORMS` (unused ones cost nothing: the compiler drops them). */
export const SEASON_GLSL = 'uniform float uSnow;\nuniform float uBloom;\nuniform float uAutumn;\nuniform float uWind;\n';
