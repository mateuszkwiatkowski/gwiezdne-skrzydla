/**
 * Changing weather: one state at a time for a few minutes (clear, a few clouds, cloudy, rain,
 * morning mist), chosen by where the girl is and the season. No storms, no lightning: rain is gentle
 * and always passes, usually with a rainbow afterwards. Pure logic, unit tested.
 */
import type { WeatherLook } from '../render/dayCycle';
import type { TimeOfDay } from '../render/timeOfDay';
import type { SeasonName } from './season';

export type Sky = 'clear' | 'fair' | 'cloudy' | 'rain' | 'fog';

export const LOOKS: Record<Sky, WeatherLook> = {
  clear: { cover: 0.25, rain: 0, fog: 0, wind: 0.2, gloom: 0 },
  fair: { cover: 0.5, rain: 0, fog: 0, wind: 0.35, gloom: 0.05 },
  cloudy: { cover: 0.85, rain: 0, fog: 0.15, wind: 0.5, gloom: 0.45 },
  rain: { cover: 1, rain: 1, fog: 0.3, wind: 0.6, gloom: 0.75 },
  fog: { cover: 0.55, rain: 0, fog: 1, wind: 0.05, gloom: 0.2 },
};

export type Place = 'main' | 'jungle' | 'alpine' | 'sea';

export interface WeatherState {
  sky: Sky;
  /** Seconds until the weather changes. */
  left: number;
}

/** Every adventure starts with a few minutes of fine weather. */
export function startWeather(r: () => number = Math.random): WeatherState {
  return { sky: 'clear', left: 150 + r() * 90 };
}

/** How likely each next state is, from the current one. */
function weights(from: Sky, place: Place, season: SeasonName, phase: TimeOfDay): Record<Sky, number> {
  const w: Record<Sky, number> = { clear: 0, fair: 0, cloudy: 0, rain: 0, fog: 0 };
  switch (from) {
    case 'clear':
      Object.assign(w, { fair: 4, clear: 1, cloudy: 0.5 });
      break;
    case 'fair':
      Object.assign(w, { clear: 2, cloudy: 2, fair: 1 });
      break;
    case 'cloudy':
      Object.assign(w, { rain: 2, fair: 2, cloudy: 0.5 });
      break;
    case 'rain':
      // Rain always passes: it clears up (rainbow!) or stays grey for a while.
      Object.assign(w, { fair: 3, cloudy: 1 });
      break;
    case 'fog':
      Object.assign(w, { clear: 2, fair: 2 });
      break;
  }
  // Morning mist only around dawn, mostly over the islands' valleys.
  if (phase === 'dawn' && from !== 'rain') w.fog += place === 'sea' ? 0.5 : 2;
  // The jungle gets warm showers, the mountains more clouds; the sea is breezy and bright.
  if (place === 'jungle') w.rain *= 1.8;
  if (place === 'alpine') w.cloudy *= 1.5;
  if (place === 'sea') w.clear *= 1.4;
  if (season === 'summer') {
    w.rain *= 0.6;
    w.clear *= 1.4;
  }
  if (season === 'autumn') {
    w.rain *= 1.5;
    w.fog *= 1.6;
    w.cloudy *= 1.3;
  }
  if (season === 'spring') w.rain *= 1.2;
  return w;
}

/** How long a state lasts (rain is shorter than fine weather). */
export function duration(sky: Sky, r: () => number = Math.random): number {
  switch (sky) {
    case 'clear':
      return 150 + r() * 150;
    case 'fair':
      return 120 + r() * 120;
    case 'cloudy':
      return 60 + r() * 60;
    case 'rain':
      return 50 + r() * 50;
    case 'fog':
      return 60 + r() * 50;
  }
}

/** The next weather. */
export function nextWeather(from: Sky, place: Place, season: SeasonName, phase: TimeOfDay, r: () => number = Math.random): WeatherState {
  const w = weights(from, place, season, phase);
  const total = Object.values(w).reduce((s, v) => s + v, 0);
  let roll = r() * total;
  let sky: Sky = 'fair';
  for (const k of Object.keys(w) as Sky[]) {
    roll -= w[k];
    if (roll < 0) {
      sky = k;
      break;
    }
  }
  return { sky, left: duration(sky, r) };
}

/** Run the weather for `dt` seconds. */
export function stepWeather(s: WeatherState, dt: number, place: Place, season: SeasonName, phase: TimeOfDay, r: () => number = Math.random): WeatherState {
  const left = s.left - dt;
  if (left > 0) return { sky: s.sky, left };
  return nextWeather(s.sky, place, season, phase, r);
}

/** Ease the look towards a state (rain fades in and out over some seconds, clouds slower). */
export function easeLook(cur: WeatherLook, to: WeatherLook, dt: number, fast = false): WeatherLook {
  const k = (rate: number) => 1 - Math.exp(-(fast ? rate * 6 : rate) * dt);
  cur.cover += (to.cover - cur.cover) * k(0.05);
  cur.gloom += (to.gloom - cur.gloom) * k(0.06);
  cur.fog += (to.fog - cur.fog) * k(0.06);
  cur.wind += (to.wind - cur.wind) * k(0.1);
  // Rain only starts once the clouds have gathered, and stops before they go.
  const rainTo = to.rain * Math.min(1, Math.max(0, (cur.cover - 0.7) / 0.25));
  cur.rain += (rainTo - cur.rain) * k(0.12);
  return cur;
}
