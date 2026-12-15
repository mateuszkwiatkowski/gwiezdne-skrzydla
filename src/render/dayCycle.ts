/**
 * The day going by on its own: a clock from 0 to 1 per game day (dawn at 0), the look of the sky
 * and the light at any moment, and how the weather dims and greys it. Pure (three.js maths only).
 */
import { Color } from 'three';
import { ATMOSPHERES, cloneAtmosphere, lerpAtmosphere, type Atmosphere, type TimeOfDay } from './timeOfDay';

/** Seconds of play per game day (12 min of day, 2 of sunset, 4 of night, 2 of dawn). */
export const DAY_SECONDS = 20 * 60;

/** Where each part of the day starts on the clock. */
const PHASES: Array<[number, TimeOfDay]> = [
  [0, 'dawn'],
  [0.1, 'day'],
  [0.7, 'sunset'],
  [0.8, 'night'],
];

/** The middle of each part (where scenes jump the clock to). */
export const PHASE_CENTRE: Record<TimeOfDay, number> = { dawn: 0.05, day: 0.4, sunset: 0.75, night: 0.88 };

/** A new adventure starts on a bright morning. */
export const MORNING = 0.15;

export function phaseAt(t: number): TimeOfDay {
  const x = ((t % 1) + 1) % 1;
  let p: TimeOfDay = 'dawn';
  for (const [at, name] of PHASES) if (x >= at) p = name;
  return p;
}

function withSun(a: Atmosphere, sun: [number, number, number], over: Partial<Pick<Atmosphere, 'sunIntensity' | 'exposure'>> = {}): Atmosphere {
  const c = cloneAtmosphere(a);
  c.sunDir.set(...sun).normalize();
  Object.assign(c, over);
  return c;
}

const day = ATMOSPHERES.day;
const morning = cloneAtmosphere(day);
morning.sunDir.set(-0.15, 0.42, 0.9).normalize();
morning.sunColor.set('#fff0dc');
morning.sunIntensity = 2.2;
morning.horizon.set('#d6e4f2');

/**
 * Key moments of the day. The sun rises over the sea behind the beach, climbs, and sets in the same
 * place as always (the cliff viewpoint still looks straight at it); at night the moon is up.
 */
const KEYS: Array<[number, Atmosphere]> = [
  [0, ATMOSPHERES.night],
  [0.05, ATMOSPHERES.dawn],
  [0.11, morning],
  [0.35, withSun(day, [-0.55, 0.8, 0.12], { sunIntensity: 2.5 })],
  [0.62, day],
  [0.75, ATMOSPHERES.sunset],
  [0.82, ATMOSPHERES.night],
  [1, ATMOSPHERES.night],
];

/** The sky and light at clock time `t` (smoothly blended between the key moments). */
export function atmosphereAt(t: number, out: Atmosphere): Atmosphere {
  const x = ((t % 1) + 1) % 1;
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [ta, a] = KEYS[i];
    const [tb, b] = KEYS[i + 1];
    if (x <= tb) {
      const k = (x - ta) / Math.max(1e-6, tb - ta);
      return lerpAtmosphere(out, a, b, k * k * (3 - 2 * k));
    }
  }
  return lerpAtmosphere(out, ATMOSPHERES.night, ATMOSPHERES.night, 0);
}

/** How the weather looks right now (each 0..1, eased between weather states). */
export interface WeatherLook {
  /** Clouds over the sky. */
  cover: number;
  /** Rain (or snow in winter). */
  rain: number;
  /** Mist and fog. */
  fog: number;
  /** Wind in the grass and trees. */
  wind: number;
  /** Grey, dull light under thick clouds. */
  gloom: number;
}

const grey = new Color();
const mist = new Color('#d8dde4');

/** Dim and grey the light under clouds, thicken the fog. Changes `a` in place. */
export function applyWeather(a: Atmosphere, w: WeatherLook): Atmosphere {
  const g = Math.max(0, Math.min(1, w.gloom));
  const f = Math.max(0, Math.min(1, w.fog));
  a.cover = Math.max(0, Math.min(1, w.cover));
  a.sunIntensity *= 1 - 0.8 * g;
  a.hemiIntensity *= 1 - 0.3 * g;
  const greyOf = (c: Color, k: number, darken: number) => {
    const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    grey.setRGB(l, l, l).multiplyScalar(1 - darken);
    c.lerp(grey, k);
  };
  greyOf(a.zenith, 0.75 * g, 0.2 * g);
  greyOf(a.horizon, 0.6 * g, 0.05 * g);
  greyOf(a.hemiSky, 0.5 * g, 0);
  a.sunGlow.multiplyScalar(1 - 0.8 * g);
  greyOf(a.cloudColor, 0.7 * g, 0.3 * g);
  greyOf(a.water, 0.4 * g, 0.25 * g);
  greyOf(a.fog, 0.5 * g, 0.1 * g);
  // Mist is light in daylight and dark at night.
  a.fog.lerp(grey.copy(mist).multiplyScalar(1 - 0.75 * a.stars), 0.45 * f);
  a.fogDensity *= 1 + 2.6 * f + 0.7 * g;
  a.exposure *= 1 - 0.12 * g;
  return a;
}
