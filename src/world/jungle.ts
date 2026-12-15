/**
 * Szmaragdowa Dżungla: a rainforest island south-east of the main island, with a jungle peak,
 * a river, and a hidden fishing village in a rock-walled bay on the far side.
 * Pure functions (no three.js). Coordinates as in island.ts.
 */
import { angleDiff, clamp, fbm, lerp, smoothstep } from '../core/math';
import { distToPolyline, type SurfaceInfo, type V2 } from './island';

export const JUNGLE_CENTRE: V2 = [1050, 700];
export const JUNGLE_HALF = 340;

const [CX, CZ] = JUNGLE_CENTRE;
const L = (u: number, w: number): V2 => [CX + u, CZ + w];

/** Local direction (from the island centre) of the hidden bay. */
const BAY_DIR: V2 = [0.73, 0.68];
const BAY_ANG = Math.atan2(BAY_DIR[1], BAY_DIR[0]);
/** Direction of the main island, where the arrival beach is. */
const BEACH_ANG = Math.atan2(-0.55, -0.83);

export const JUNGLE = {
  centre: JUNGLE_CENTRE,
  peak: L(-20, -30),
  hill: L(-110, 80),
  bay: L(128, 119),
  bayRadius: 48,
  /** Where you naturally arrive from the main island. */
  beach: L(-185, -122),
  /** Lighthouse on the headland next to the bay entrance. */
  lighthouse: L(214, 158),
  /** Flat village ground on the inland side of the bay. */
  village: L(78, 72),
  pier: L(118, 92),
  /** The river runs from the peak to the west coast. */
  river: [L(-12, 12), L(-40, 58), L(-88, 96), L(-150, 124), L(-212, 146), L(-260, 160)] as V2[],
  /** Bay entrance channel. */
  channel: [L(128, 119), L(186, 150), L(222, 200), L(270, 250)] as V2[],
};

export const JUNGLE_PATHS: V2[][] = [
  [JUNGLE.beach, L(-150, -96), L(-110, -50), L(-70, 10), L(-20, 48), L(30, 70), L(60, 74)],
  [L(-70, 10), L(-40, -20), L(-28, -18)],
];

function sector(ang: number, centre: number, inner: number, outer: number): number {
  return 1 - smoothstep(inner, outer, Math.abs(angleDiff(ang, centre)));
}

function coastRadius(ang: number, x: number, z: number): number {
  const wobble = 26 * Math.sin(3 * ang + 1.1) + 14 * Math.sin(5 * ang + 0.4) + 20 * fbm(x / 160, z / 160, 3);
  // The rock walls around the bay bulge out to the sea.
  return 248 + wobble + 46 * sector(ang, BAY_ANG, 0.25, 0.6);
}

export function jungleSurfaceAt(x: number, z: number, out: SurfaceInfo): SurfaceInfo {
  const u = x - CX;
  const w = z - CZ;
  const r = Math.hypot(u, w);
  const ang = Math.atan2(w, u);
  const s = coastRadius(ang, x, z) - r; // positive inland
  const beachW = sector(ang, BEACH_ANG, 0.3, 0.8);

  // Rolling jungle hills, the peak and a second, rounder hill.
  let inland = 7 + 5 * fbm(x / 120, z / 120, 3) + 2 * fbm(x / 35, z / 35, 2);
  const [px, pz] = JUNGLE.peak;
  const dp = Math.hypot(x - px, z - pz);
  inland += 80 * Math.exp(-((dp / 105) ** 2)) * (1 + 0.18 * fbm(x / 40, z / 40, 3));
  const [hx, hz] = JUNGLE.hill;
  inland += 28 * Math.exp(-((Math.hypot(x - hx, z - hz) / 70) ** 2));

  // The bay: rock walls on the sea side, a flat village terrace on the land side.
  const [bx, bz] = JUNGLE.bay;
  const dB = Math.hypot(x - bx, z - bz);
  const seaward = dB > 1 ? ((x - bx) * BAY_DIR[0] + (z - bz) * BAY_DIR[1]) / dB : 0;
  const outer = smoothstep(-0.35, 0.15, seaward);
  const walls = smoothstep(50, 62, dB) * (1 - smoothstep(92, 135, dB)) * outer;
  const terrace = (1 - smoothstep(105, 135, dB)) * (1 - outer);
  inland = lerp(inland, 2.6 + 0.25 * fbm(x / 18, z / 18, 2), terrace);
  inland += 30 * walls * (1 + 0.25 * fbm(x / 22, z / 22, 2));

  const coastW = lerp(30, 120, beachW);
  let h: number;
  if (s >= 0) h = lerp(s * lerp(0.35, 0.07, beachW), inland, smoothstep(0, coastW, s));
  else h = -Math.min(17, -s * lerp(0.5, 0.1, beachW));

  // Bay water and the channel out to the sea.
  const bayMask = 1 - smoothstep(JUNGLE.bayRadius - 6, JUNGLE.bayRadius + 4, dB);
  const bayFloor = -0.7 - 3.4 * (1 - smoothstep(10, JUNGLE.bayRadius - 4, dB));
  h = lerp(h, Math.min(h, bayFloor), bayMask);
  const ch = distToPolyline(x, z, JUNGLE.channel);
  const chMask = (1 - smoothstep(8, 15, ch.d)) * smoothstep(0.05, 0.2, ch.t);
  h = lerp(h, Math.min(h, -3.2), chMask);

  // River bed with a few steps (cascades) on the way down.
  const rv = distToPolyline(x, z, JUNGLE.river);
  const riverMask = (1 - smoothstep(3, 8, rv.d)) * smoothstep(2, 14, s);
  h -= 1.6 * riverMask;

  let pathD = Infinity;
  for (const p of JUNGLE_PATHS) pathD = Math.min(pathD, distToPolyline(x, z, p).d);
  const path = (1 - smoothstep(1.2, 2.6, pathD)) * smoothstep(4, 20, s) * (1 - terrace);

  const sandBand = lerp(8, 70, beachW);
  let sand = 1 - smoothstep(sandBand * 0.7, sandBand, s + 6 * fbm(x / 30, z / 30, 2));
  sand = Math.max(sand, 1 - smoothstep(-1, 1.8, h));
  // A little beach around the bay where the boats are pulled up.
  sand = Math.max(sand, (1 - smoothstep(JUNGLE.bayRadius + 1, JUNGLE.bayRadius + 9, dB)) * (1 - outer));
  const forestN = fbm(x / 70 + 1.3, z / 70 + 4.1, 3);
  const forest = smoothstep(-0.55, -0.1, forestN) * smoothstep(14, 40, s) * (1 - terrace);

  out.height = h;
  out.sand = clamp(sand, 0, 1);
  out.rock = 0;
  out.path = path * (1 - out.sand);
  out.forest = forest * (1 - out.sand);
  out.glade = terrace * (1 - out.sand);
  out.stream = riverMask;
  return out;
}
