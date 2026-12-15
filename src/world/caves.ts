/**
 * Kryształowe Podziemia: chambers joined by tunnels, built as two height fields (floor and
 * ceiling) that meet in solid rock. They live far from the islands (the entrance on the mountain
 * fades over to them). Pure functions (no three.js), shared by rendering, walking and tests.
 *
 * Local coordinates (u, w) around CAVE_CENTRE; heights are local, add CAVE_Y for world height.
 */
import { clamp, fbm, lerp, smoothstep } from '../core/math';
import { distToPolyline, type SurfaceInfo, type V2 } from './island';

export const CAVE_CENTRE: V2 = [5400, 0];
export const CAVE_HALF = 130;
export const CAVE_Y = 300;
/** Grid spacing of the cave height maps (fine enough for the tunnels). */
export const CAVE_CELL = 1.25;
/** Solid rock level: floor and ceiling meet here. */
const ROCK = 30;

interface Chamber {
  at: V2;
  r: number;
  floor: number;
  height: number;
}

const L = (u: number, w: number): V2 => [CAVE_CENTRE[0] + u, CAVE_CENTRE[1] + w];

export const CHAMBERS = {
  entrance: { at: L(0, 100), r: 13, floor: 2, height: 9 },
  grotto: { at: L(-42, 62), r: 15, floor: 1, height: 10 },
  lake: { at: L(-52, 2), r: 24, floor: 1, height: 15 },
  hall: { at: L(-6, -36), r: 17, floor: 3, height: 14 },
  echo: { at: L(48, -14), r: 14, floor: 4, height: 10 },
  friend: { at: L(58, -66), r: 12, floor: 4, height: 8 },
  great: { at: L(4, -92), r: 24, floor: 2, height: 24 },
} satisfies Record<string, Chamber>;

type ChamberId = keyof typeof CHAMBERS;

interface Tunnel {
  from: ChamberId;
  to: ChamberId;
  path: V2[];
}

export const TUNNELS: Tunnel[] = [
  { from: 'entrance', to: 'grotto', path: [L(0, 100), L(-18, 86), L(-42, 62)] },
  { from: 'grotto', to: 'lake', path: [L(-42, 62), L(-56, 36), L(-52, 14)] },
  { from: 'lake', to: 'hall', path: [L(-50, -12), L(-52, -22), L(-30, -34), L(-6, -36)] },
  { from: 'hall', to: 'echo', path: [L(-6, -36), L(22, -26), L(48, -14)] },
  { from: 'echo', to: 'friend', path: [L(48, -14), L(58, -40), L(58, -66)] },
  { from: 'friend', to: 'great', path: [L(58, -66), L(34, -86), L(4, -92)] },
];
const TUNNEL_R = 4.2;

/** The underground lake and the natural stone bridge across it. */
export const LAKE = { at: L(-52, 2), r: 15, level: 0.6 };
export const BRIDGE: V2[] = [L(-52, 16), L(-50, 2), L(-50, -14)];

/** Four sleeping crystals; waking each opens the crystal curtain in the next tunnel. */
export const CRYSTALS: V2[] = [L(-50, 68), L(-45, -17), L(-14, -44), L(55, -6)];
/** The curtain blocking the way on, opened by crystal i (the last one by freeing the friend). */
export const GATES: V2[] = [L(-50, 48), L(-38, -30), L(10, -30), L(56, -30), L(46, -76)];
export const FRIEND_SPOT: V2 = L(60, -71);
export const LIGHT_CRYSTAL: V2 = L(4, -92);
/** The way out (back to the mountain) and where you arrive. */
export const CAVE_EXIT: V2 = L(0, 108);
export const CAVE_ARRIVE: V2 = L(0, 99);
/** A hole in the great hall's roof: the dragons fly out through it at the end. */
export const SKYLIGHT = { at: LIGHT_CRYSTAL, r: 7 };

const ORDER: ChamberId[] = ['entrance', 'grotto', 'lake', 'hall', 'echo', 'friend', 'great'];

function local(x: number, z: number) {
  let open = 0;
  let openC = 0;
  let wf = 0;
  let wsum = 0;
  let hsum = 0;
  for (const id of ORDER) {
    const c = CHAMBERS[id];
    const d = Math.hypot(x - c.at[0], z - c.at[1]);
    // Lumpy walls: the radius wobbles with the angle.
    const rr = c.r * (1 + 0.12 * fbm(x / 9 + c.r, z / 9, 2));
    const m = 1 - smoothstep(rr - 3, rr, d);
    const mc = 1 - smoothstep(rr - 1.5, rr + 1.5, d);
    open = Math.max(open, m);
    openC = Math.max(openC, mc);
    const w = Math.max(mc, 1e-4) * Math.exp(-d / 30);
    wf += c.floor * w;
    hsum += c.height * w;
    wsum += w;
  }
  for (const t of TUNNELS) {
    const p = distToPolyline(x, z, t.path);
    const r = TUNNEL_R * (1 + 0.1 * fbm(x / 6, z / 6, 2));
    const m = 1 - smoothstep(r - 1, r, p.d);
    const mc = 1 - smoothstep(r - 0.4, r + 1.2, p.d);
    open = Math.max(open, m);
    openC = Math.max(openC, mc);
    const f = lerp(CHAMBERS[t.from].floor, CHAMBERS[t.to].floor, p.t);
    const w = Math.max(mc, 1e-4) * 3;
    wf += f * w;
    hsum += 5.5 * w;
    wsum += w;
  }
  return { open, openC, floor: wf / wsum, height: hsum / wsum };
}

/** Cave floor (local height). */
export function caveFloor(x: number, z: number): number {
  const c = local(x, z);
  let f = c.floor + 0.4 * fbm(x / 5, z / 5, 2);
  // The lake bed, with the stone bridge left standing.
  const dl = Math.hypot(x - LAKE.at[0], z - LAKE.at[1]);
  const bed = -2.5 + 0.6 * fbm(x / 7, z / 7, 2);
  const bridge = 1 - smoothstep(1.3, 2.6, distToPolyline(x, z, BRIDGE).d);
  const lake = 1 - smoothstep(LAKE.r - 3, LAKE.r, dl);
  f = lerp(f, lerp(bed, f, bridge), lake);
  return lerp(ROCK, f, c.open);
}

/** Cave ceiling (local height). */
export function caveCeiling(x: number, z: number): number {
  const c = local(x, z);
  let h = c.floor + c.height + 1.6 * fbm(x / 6 + 3, z / 6, 3);
  // The skylight: a chimney up to the open sky.
  const ds = Math.hypot(x - SKYLIGHT.at[0], z - SKYLIGHT.at[1]);
  h = lerp(h, 90, 1 - smoothstep(SKYLIGHT.r - 2, SKYLIGHT.r + 3, ds));
  return Math.min(lerp(ROCK, h, c.openC), ds < SKYLIGHT.r + 4 ? 90 : ROCK);
}

/** Surface info for the floor mesh: "sand" marks the lake shore, "special" the glow moss. */
export function caveSurfaceAt(x: number, z: number, out: SurfaceInfo): SurfaceInfo {
  const f = caveFloor(x, z);
  const dl = Math.hypot(x - LAKE.at[0], z - LAKE.at[1]);
  out.height = f + CAVE_Y;
  out.sand = 1 - smoothstep(LAKE.r - 1, LAKE.r + 4, dl);
  out.rock = 0;
  out.path = 0;
  out.forest = 0;
  out.glade = clamp(smoothstep(0.2, 0.5, fbm(x / 14 + 7, z / 14, 3)) * (f < 8 ? 1 : 0), 0, 1);
  out.stream = 0;
  return out;
}

export function caveCeilingSurfaceAt(x: number, z: number, out: SurfaceInfo): SurfaceInfo {
  out.height = caveCeiling(x, z) + CAVE_Y;
  out.sand = 0;
  out.rock = 0;
  out.path = 0;
  out.forest = 0;
  out.glade = 0;
  out.stream = 0;
  return out;
}

