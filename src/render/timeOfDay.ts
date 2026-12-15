import { Color, Vector3 } from 'three';

export type TimeOfDay = 'dawn' | 'day' | 'sunset' | 'night';

export interface Atmosphere {
  sunDir: Vector3; // towards the sun
  sunColor: Color;
  sunIntensity: number;
  hemiSky: Color;
  hemiGround: Color;
  hemiIntensity: number;
  zenith: Color;
  horizon: Color;
  sunGlow: Color;
  fog: Color;
  fogDensity: number;
  exposure: number;
  stars: number; // 0..1 star visibility
  glow: number; // boost for emissive plants and the dragon's star freckles
  cloudColor: Color;
  water: Color; // deep water tint
  /** 0..1 how much of the sky is covered by clouds (0.5 = a few fair-weather clouds). */
  cover: number;
}

function atm(a: {
  sun: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  zenith: string;
  horizon: string;
  sunGlow: string;
  fog: string;
  fogDensity: number;
  exposure: number;
  stars: number;
  glow: number;
  cloud: string;
  water: string;
  cover?: number;
}): Atmosphere {
  return {
    sunDir: new Vector3(...a.sun).normalize(),
    sunColor: new Color(a.sunColor),
    sunIntensity: a.sunIntensity,
    hemiSky: new Color(a.hemiSky),
    hemiGround: new Color(a.hemiGround),
    hemiIntensity: a.hemiIntensity,
    zenith: new Color(a.zenith),
    horizon: new Color(a.horizon),
    sunGlow: new Color(a.sunGlow),
    fog: new Color(a.fog),
    fogDensity: a.fogDensity,
    exposure: a.exposure,
    stars: a.stars,
    glow: a.glow,
    cloudColor: new Color(a.cloud),
    water: new Color(a.water),
    cover: a.cover ?? 0.5,
  };
}

export const ATMOSPHERES: Record<TimeOfDay, Atmosphere> = {
  /** Early morning: a pink sky, the sun just up over the sea behind the beach, a little mist. */
  dawn: atm({
    sun: [0.3, 0.12, 0.95],
    sunColor: '#ffb89a',
    sunIntensity: 1.5,
    hemiSky: '#e8bcd4',
    hemiGround: '#5a5868',
    hemiIntensity: 0.85,
    zenith: '#5a72bc',
    horizon: '#ffc4b4',
    sunGlow: '#ffd0b4',
    fog: '#e6cad6',
    fogDensity: 0.0006,
    exposure: 1.05,
    stars: 0.2,
    glow: 0.55,
    cloud: '#ffdce4',
    water: '#2a5a8a',
  }),
  day: atm({
    sun: [-0.45, 0.62, -0.64],
    sunColor: '#fff1d6',
    sunIntensity: 2.4,
    hemiSky: '#bcd8ff',
    hemiGround: '#6b7a4a',
    hemiIntensity: 0.95,
    zenith: '#3574d2',
    horizon: '#bcd9f2',
    sunGlow: '#fff4dc',
    fog: '#bcd6ec',
    fogDensity: 0.00036,
    exposure: 1.0,
    stars: 0,
    glow: 0.35,
    cloud: '#ffffff',
    water: '#1f6f9a',
  }),
  sunset: atm({
    sun: [-0.2, 0.12, -0.97],
    sunColor: '#ffb070',
    sunIntensity: 2.6,
    hemiSky: '#ffc4a8',
    hemiGround: '#5a4a5a',
    hemiIntensity: 0.95,
    zenith: '#4a5fa8',
    horizon: '#ffb48a',
    sunGlow: '#ffd090',
    fog: '#f0b9a0',
    fogDensity: 0.0005,
    exposure: 1.05,
    stars: 0.08,
    glow: 0.6,
    cloud: '#ffd2b8',
    water: '#2a5a8a',
  }),
  night: atm({
    sun: [0.35, 0.55, -0.6], // the moon
    sunColor: '#b8ccff',
    sunIntensity: 0.9,
    hemiSky: '#4a62a8',
    hemiGround: '#1e2a3a',
    hemiIntensity: 0.9,
    zenith: '#0d1a3e',
    horizon: '#2e4a80',
    sunGlow: '#c8d8ff',
    fog: '#25395f',
    fogDensity: 0.00055,
    exposure: 1.25,
    stars: 1,
    glow: 1.4,
    cloud: '#6a7ab0',
    water: '#12305a',
  }),
};

export function lerpAtmosphere(out: Atmosphere, a: Atmosphere, b: Atmosphere, t: number): Atmosphere {
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
  out.sunColor.copy(a.sunColor).lerp(b.sunColor, t);
  out.sunIntensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t;
  out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  out.hemiIntensity = a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * t;
  out.zenith.copy(a.zenith).lerp(b.zenith, t);
  out.horizon.copy(a.horizon).lerp(b.horizon, t);
  out.sunGlow.copy(a.sunGlow).lerp(b.sunGlow, t);
  out.fog.copy(a.fog).lerp(b.fog, t);
  out.fogDensity = a.fogDensity + (b.fogDensity - a.fogDensity) * t;
  out.exposure = a.exposure + (b.exposure - a.exposure) * t;
  out.stars = a.stars + (b.stars - a.stars) * t;
  out.glow = a.glow + (b.glow - a.glow) * t;
  out.cloudColor.copy(a.cloudColor).lerp(b.cloudColor, t);
  out.water.copy(a.water).lerp(b.water, t);
  out.cover = a.cover + (b.cover - a.cover) * t;
  return out;
}

export function cloneAtmosphere(a: Atmosphere): Atmosphere {
  return lerpAtmosphere(
    {
      ...a,
      sunDir: a.sunDir.clone(),
      sunColor: a.sunColor.clone(),
      hemiSky: a.hemiSky.clone(),
      hemiGround: a.hemiGround.clone(),
      zenith: a.zenith.clone(),
      horizon: a.horizon.clone(),
      sunGlow: a.sunGlow.clone(),
      fog: a.fog.clone(),
      cloudColor: a.cloudColor.clone(),
      water: a.water.clone(),
    },
    a,
    a,
    0,
  );
}
