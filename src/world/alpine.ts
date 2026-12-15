/**
 * Wysokie Góry: a mountain island north-west of the main island. Snowy peaks with a pass to fly
 * through, alpine meadows with cows and marmots, a glacial lake, and the cave entrance to the
 * crystal caves. Pure functions (no three.js). Coordinates as in island.ts.
 */
import { angleDiff, clamp, fbm, lerp, smoothstep } from '../core/math';
import { distToPolyline, type SurfaceInfo, type V2 } from './island';

export const ALPINE_CENTRE: V2 = [-980, -820];
export const ALPINE_HALF = 400;

const [CX, CZ] = ALPINE_CENTRE;
const L = (u: number, w: number): V2 => [CX + u, CZ + w];

/** Direction of the main island: the gentle side with the meadows and the pebble cove. */
const COVE_ANG = Math.atan2(0.64, 0.77);

export interface Peak {
  at: V2;
  height: number;
  radius: number;
}

export const ALPINE = {
  centre: ALPINE_CENTRE,
  peaks: [
    { at: L(-40, -70), height: 200, radius: 235 },
    { at: L(112, -132), height: 150, radius: 185 },
    { at: L(-160, 40), height: 118, radius: 165 },
  ] as Peak[],
  /** The saddle between the two highest peaks. */
  pass: L(36, -101),
  lake: { at: L(70, 72), radius: 36, level: 38 },
  meadow: L(150, 60),
  cove: L(212, 170),
  /** Snow-melt waterfall down the steep face into the lake (direction from the lake, distances). */
  snowFall: { angle: 3.3, top: 100, base: 44 },
  /** Mouth of the crystal caves, at the foot of the big peak. */
  cave: L(42, -2),
};

export const ALPINE_PATHS: V2[][] = [
  [ALPINE.cove, L(190, 140), L(165, 100), L(140, 70), L(112, 58), L(92, 40), L(66, 14), L(48, 2)],
  [L(112, 58), L(110, 82), L(105, 100)],
];

function sector(ang: number, centre: number, inner: number, outer: number): number {
  return 1 - smoothstep(inner, outer, Math.abs(angleDiff(ang, centre)));
}

function coastRadius(ang: number, x: number, z: number): number {
  const wobble = 30 * Math.sin(4 * ang + 0.3) + 18 * Math.sin(7 * ang + 1.9) + 26 * fbm(x / 140, z / 140, 3);
  return 300 + wobble;
}

/** Height of the mountains alone (before coast and lake shaping). */
function mountains(x: number, z: number): number {
  let m = 0;
  for (const p of ALPINE.peaks) {
    const dx = x - p.at[0];
    const dz = z - p.at[1];
    const d = Math.hypot(dx, dz);
    const k = Math.max(0, 1 - d / p.radius);
    // Ridges radiate from the summit with gullies between them; craggy noise grows towards the top.
    const arms = 0.5 + 0.5 * Math.cos(5 * Math.atan2(dz, dx) + 2.2 * fbm(x / 90, z / 90, 2) + p.height);
    const crag = 1 - Math.abs(fbm(x / 45 + p.height, z / 45, 3));
    const shape = Math.pow(k, 1.3) * (0.72 + 0.2 * arms * (1 - k * 0.5) + 0.22 * crag * k);
    m = Math.max(m, p.height * shape);
  }
  return m;
}

export function alpineSurfaceAt(x: number, z: number, out: SurfaceInfo): SurfaceInfo {
  const u = x - CX;
  const w = z - CZ;
  const r = Math.hypot(u, w);
  const ang = Math.atan2(w, u);
  const s = coastRadius(ang, x, z) - r;
  const coveW = sector(ang, COVE_ANG, 0.22, 0.55);

  // A raised plateau (meadows up high) with the peaks on top.
  let inland = 18 + 6 * fbm(x / 110, z / 110, 3) + 1.5 * fbm(x / 30, z / 30, 2) + 20 * (1 - smoothstep(110, 270, r));
  inland = Math.max(inland, 14 + mountains(x, z));

  // Glacial lake in a little bowl, with a gentle shore all around.
  const { at, radius, level } = ALPINE.lake;
  const dl = Math.hypot(x - at[0], z - at[1]);
  const shore = level + 0.6 + Math.max(0, dl - radius) * 0.18;
  inland = lerp(inland, Math.min(inland, shore), 1 - smoothstep(radius + 10, radius + 70, dl));
  const bed = level - 0.8 - 4 * (1 - smoothstep(4, radius - 4, dl));
  inland = lerp(inland, bed, 1 - smoothstep(radius - 6, radius, dl));

  const coastW = lerp(18, 90, coveW);
  let h: number;
  if (s >= 0) h = lerp(s * lerp(1.1, 0.09, coveW), inland, smoothstep(0, coastW, s));
  else h = -Math.min(18, -s * lerp(1.2, 0.12, coveW));

  let pathD = Infinity;
  for (const p of ALPINE_PATHS) pathD = Math.min(pathD, distToPolyline(x, z, p).d);
  const path = (1 - smoothstep(1.1, 2.4, pathD)) * smoothstep(3, 14, s);

  // Pebbles at the water's edge, spruce forest on the mid slopes, meadows on the gentle side.
  let sand = 1 - smoothstep(lerp(3, 26, coveW) * 0.7, lerp(3, 26, coveW), s + 4 * fbm(x / 25, z / 25, 2));
  sand = Math.max(sand, 1 - smoothstep(-1, 1.6, h));
  sand = Math.max(sand, (1 - smoothstep(radius - 1, radius + 4, dl)) * smoothstep(radius - 6, radius - 1, dl));
  const forestN = fbm(x / 60 - 2.1, z / 60 + 3.3, 3);
  const forest = smoothstep(0, 0.25, forestN) * smoothstep(22, 32, h) * (1 - smoothstep(70, 95, h)) * smoothstep(10, 30, s);
  const meadowSide = sector(ang, COVE_ANG, 0.6, 1.4);
  const meadow = meadowSide * smoothstep(12, 30, s) * smoothstep(18, 26, h) * (1 - smoothstep(65, 85, h));

  out.height = h;
  out.sand = clamp(sand, 0, 1);
  out.rock = 0;
  out.path = path * (1 - out.sand);
  out.forest = forest * (1 - out.sand) * (1 - meadow * 0.8);
  out.glade = meadow * (1 - out.sand) * (1 - path);
  out.stream = 0;
  return out;
}
