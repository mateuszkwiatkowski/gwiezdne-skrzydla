/**
 * Drawing your own constellation: a patch of the night sky with a dozen bright stars; tap one star,
 * then another, and a line joins them. Pure logic (the panel draws it, the sky shows it).
 */
import { rng } from '../core/math';

export type Star = [number, number]; // [azimuth°, elevation°]
export type Link = [number, number];

export interface MyConstellation {
  /** Which patch of the sky (each drawing gets its own). */
  region: number;
  stars: Star[];
  links: Link[];
  name: string;
}

/** Patches of sky, away from the dragon constellation in the north (azimuth around 0°). */
export const REGIONS = 6;
export const STARS_PER_REGION = 12;
/** Width and height of a patch (degrees of azimuth and elevation). */
export const SPAN_AZ = 44;
export const EL_LO = 24;
export const EL_HI = 60;

export const regionCentre = (region: number): number => 60 + (region % REGIONS) * 48;

/** The stars of a patch: spread out (never too close to tap), the same every time. */
export function regionStars(region: number): Star[] {
  const r = rng(1000 + region * 17);
  const c = regionCentre(region);
  const out: Star[] = [];
  for (let k = 0; out.length < STARS_PER_REGION && k < 500; k++) {
    const s: Star = [c - SPAN_AZ / 2 + 3 + r() * (SPAN_AZ - 6), EL_LO + 3 + r() * (EL_HI - EL_LO - 6)];
    if (out.every(([a, e]) => Math.hypot(a - s[0], e - s[1]) > 7)) out.push(s);
  }
  return out;
}

/**
 * A tap on star `i`: with nothing picked it gets picked; tapping the picked star again lets go;
 * another star joins the two with a line (once) and becomes the picked one, so lines can be drawn
 * one after another without lifting the finger.
 */
export function tapStar(links: Link[], picked: number | null, i: number): { links: Link[]; picked: number | null } {
  if (picked === null) return { links, picked: i };
  if (picked === i) return { links, picked: null };
  const has = links.some(([a, b]) => (a === picked && b === i) || (a === i && b === picked));
  return { links: has ? links : [...links, [picked, i]], picked: i };
}

/** The next free patch of sky (after all six are drawn, the oldest is drawn over). */
export function nextRegion(drawn: readonly MyConstellation[]): number {
  for (let i = 0; i < REGIONS; i++) if (!drawn.some((c) => c.region === i)) return i;
  return drawn[0]?.region ?? 0;
}

/** Only the stars that are joined, renumbered (what is saved and shown in the sky). */
export function compact(stars: Star[], links: Link[], region: number, name: string): MyConstellation {
  const used = [...new Set(links.flat())].sort((a, b) => a - b);
  const map = new Map(used.map((s, k) => [s, k]));
  return { region, stars: used.map((i) => stars[i]), links: links.map(([a, b]) => [map.get(a)!, map.get(b)!]), name };
}

export const NAME_IDEAS = ['Wielki Smok', 'Mała Rybka', 'Latawiec', 'Kot na płocie', 'Gwiezdny Domek', 'Skrzydło', 'Korona', 'Łódka'];
