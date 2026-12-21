/**
 * Hand-designed island layout. Pure functions only (no three.js), so it can be unit tested
 * and used by both rendering and gameplay.
 *
 * Coordinates: metres, +X east, -Z north, Y up. Sea level is y = 0.
 */
import { angleDiff, clamp, fbm, lerp, smoothstep } from '../core/math';

/** Half-size of the terrain square. */
export const TERRAIN_HALF = 720;
/** Beyond this radius the flight model gently turns the dragon back. */
export const WORLD_SOFT_RADIUS = 1000;

export type V2 = readonly [number, number];

export const POI = {
  spawn: [2, 398] as V2,
  spawnYaw: Math.PI, // facing north (-Z)
  dragonRest: [-9, 364] as V2,
  boat: [34, 392] as V2,
  basketBeach: [29, 386] as V2,
  basketLagoon: [-300, 40] as V2,
  basketGlade: [-140, -318] as V2,
  basketValley: [-22, 54] as V2,
  hatchValley: [-33, 66] as V2,
  lagoon: [-352, -28] as V2,
  waterfallDir: [0.45, -0.89] as V2, // from lagoon centre towards the ridge
  arch: [-468, -24] as V2,
  glade: [-150, -332] as V2,
  cliffCentre: [230, -250] as V2,
  cliffAngle: -0.83,
  valley: [0, 60] as V2,
  /** The dragon's den: a cosy nest in the meadow north of the beach. */
  den: [40, 250] as V2,
};

/** Polyline paths (walking trails), coloured into the terrain. */
export const PATHS: V2[][] = [
  [[2, 400], [8, 330], [-8, 250], [-12, 180], [12, 90], [48, 10], [100, -60], [160, -140], [215, -215], [262, -270]],
  [[12, 90], [-60, 50], [-140, 20], [-215, 0], [-262, -10]],
  [[-60, 50], [-75, -40], [-95, -140], [-128, -235], [-145, -300]],
];

/** Stream from the glade pass down to the beach. */
export const STREAM: V2[] = [
  [-118, -268], [-96, -200], [-82, -130], [-62, -60], [-48, 10], [-44, 80], [-58, 160], [-72, 240], [-86, 320], [-98, 420],
];

export interface Zone {
  id: ZoneId;
  name: string;
  centre: V2;
  radius: number;
}

export type ZoneId = 'beach' | 'valley' | 'cliffs' | 'lagoon' | 'glade' | 'jungle' | 'village' | 'mountains' | 'meadow' | 'lake';

export const ZONES: Zone[] = [
  { id: 'beach', name: 'Plaża Przyjaźni', centre: [0, 380], radius: 110 },
  { id: 'valley', name: 'Zielona Dolina', centre: [-10, 80], radius: 170 },
  { id: 'cliffs', name: 'Smocze Klify', centre: [250, -270], radius: 120 },
  { id: 'lagoon', name: 'Błękitna Laguna', centre: [-370, -30], radius: 115 },
  { id: 'glade', name: 'Ukryta Polana', centre: [-150, -332], radius: 52 },
];

export function zoneAt(x: number, z: number): Zone | null {
  let best: Zone | null = null;
  let bestD = Infinity;
  for (const zone of ZONES) {
    const d = Math.hypot(x - zone.centre[0], z - zone.centre[1]) / zone.radius;
    if (d < 1 && d < bestD) {
      best = zone;
      bestD = d;
    }
  }
  return best;
}

// --- geometry helpers --------------------------------------------------------

export function distToPolyline(x: number, z: number, line: readonly V2[]): { d: number; t: number } {
  let best = Infinity;
  let bestT = 0;
  let acc = 0;
  let total = 0;
  for (let i = 0; i < line.length - 1; i++) total += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const u = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
    const px = ax + dx * u;
    const pz = az + dz * u;
    const d = Math.hypot(x - px, z - pz);
    const segLen = Math.sqrt(len2);
    if (d < best) {
      best = d;
      bestT = (acc + segLen * u) / total;
    }
    acc += segLen;
  }
  return { d: best, t: bestT };
}

/** Radius of the coastline at a given polar angle. */
export function coastRadius(ang: number, x: number, z: number): number {
  const cliffW = sectorWeight(ang, POI.cliffAngle, 0.35, 0.8);
  const wobble = 38 * Math.sin(3 * ang + 0.7) + 20 * Math.sin(5 * ang + 2) + 26 * fbm(x / 220, z / 220, 3);
  // The cliff sector gets a calm, predictable edge; the beach a gentle bay shape.
  return 462 + wobble * (1 - cliffW * 0.8);
}

function sectorWeight(ang: number, centre: number, inner: number, outer: number): number {
  return 1 - smoothstep(inner, outer, Math.abs(angleDiff(ang, centre)));
}

// --- the height function -----------------------------------------------------

export interface SurfaceInfo {
  height: number;
  /** 0..1 weights, roughly summing to 1 on land. */
  sand: number;
  rock: number;
  path: number;
  forest: number;
  glade: number;
  stream: number;
}

const tmp: SurfaceInfo = { height: 0, sand: 0, rock: 0, path: 0, forest: 0, glade: 0, stream: 0 };

/** Terrain height at (x, z), without surface classification. */
export function heightAt(x: number, z: number): number {
  return surfaceAt(x, z, tmp).height;
}

export function surfaceAt(x: number, z: number, out: SurfaceInfo = { ...tmp }): SurfaceInfo {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const s = coastRadius(ang, x, z) - r; // positive inland
  const cliffW = sectorWeight(ang, POI.cliffAngle, 0.3, 0.75);
  const beachW = sectorWeight(ang, Math.PI / 2, 0.25, 0.85);

  // Inland rolling hills.
  let inland = 8 + 4.5 * fbm(x / 170, z / 170, 3) + 1.6 * fbm(x / 45, z / 45, 2);
  // Gentle bowl in the valley.
  const dv = Math.hypot(x - POI.valley[0], z - POI.valley[1]);
  inland -= 3.5 * (1 - smoothstep(40, 230, dv));
  // Highlands rising towards the north-east cliffs.
  const [cdx, cdz] = [230 / 340, -250 / 340];
  const along = (x - 30) * cdx + (z + 30) * cdz;
  const highW = sectorWeight(ang, POI.cliffAngle, 0.5, 1.25);
  inland += 64 * smoothstep(30, 270, along) * highW;
  // Northern ridge between cliffs and glade adds some shape to the skyline.
  inland += 16 * smoothstep(250, 380, r) * sectorWeight(ang, -1.55, 0.2, 0.6);

  // Lagoon ridge (north-east side of the lagoon), steep inner face for the waterfall.
  const [lx, lz] = POI.lagoon;
  const dL = Math.hypot(x - lx, z - lz);
  const dirDot = dL > 1 ? ((x - lx) * POI.waterfallDir[0] + (z - lz) * POI.waterfallDir[1]) / dL : 0;
  const ridgeSide = smoothstep(-0.15, 0.55, dirDot);
  inland += 30 * smoothstep(84, 98, dL) * (1 - smoothstep(120, 210, dL)) * ridgeSide;

  // Hidden glade: a flat bowl surrounded by a ring ridge with one gap facing the valley.
  const [gx, gz] = POI.glade;
  const dG = Math.hypot(x - gx, z - gz);
  const gapDot = dG > 1 ? ((x - gx) * 0.33 + (z - gz) * 0.944) / dG : 0;
  const gap = smoothstep(0.82, 0.95, gapDot);
  const ring = smoothstep(48, 80, dG) * (1 - smoothstep(86, 130, dG)) * (1 - gap);
  const gladeFloor = 1 - smoothstep(40, 56, dG);
  inland = lerp(inland, 21 + 0.6 * fbm(x / 20, z / 20, 2), gladeFloor);
  inland += 24 * ring;

  // Coast profile: beach slope near the water, blending to inland heights.
  const coastW = lerp(lerp(70, 150, beachW), 10, cliffW);
  let h: number;
  if (s >= 0) {
    const beachSlope = lerp(0.07, 0.6, cliffW);
    h = lerp(s * beachSlope, inland, smoothstep(0, coastW, s));
  } else {
    h = -Math.min(16, -s * lerp(0.09, 0.8, cliffW));
  }

  // Lagoon basin and its channel to the open sea.
  const lagoonMask = 1 - smoothstep(58, 86, dL);
  const ch = distToPolyline(x, z, [[lx, lz], [-430, -24], [-540, -20]]);
  const channelMask = 1 - smoothstep(16, 30, ch.d);
  const carve = Math.max(lagoonMask, channelMask);
  h = lerp(h, Math.min(h, -3.6 + 1.2 * fbm(x / 25, z / 25, 2) + 2.2 * smoothstep(30, 80, dL) * lagoonMask), carve);

  // Stream bed.
  const st = distToPolyline(x, z, STREAM);
  const streamMask = (1 - smoothstep(2.5, 7, st.d)) * smoothstep(0, 10, s) * (1 - gladeFloor);
  h -= 1.4 * streamMask;

  // Paths: slightly smoothed, coloured later.
  let pathD = Infinity;
  for (const p of PATHS) pathD = Math.min(pathD, distToPolyline(x, z, p).d);
  const path = (1 - smoothstep(1.2, 2.6, pathD)) * smoothstep(4, 20, s);

  // --- surface classification ---
  const sandBand = lerp(lerp(16, 85, beachW), 4, cliffW);
  let sand = 1 - smoothstep(sandBand * 0.7, sandBand, s + 6 * fbm(x / 30, z / 30, 2));
  sand = Math.max(sand, (1 - smoothstep(-1, 2.2, h)) * (1 - cliffW));
  const forestN = fbm(x / 90 + 3.1, z / 90 - 1.7, 3);
  const forest = smoothstep(0.08, 0.3, forestN) * smoothstep(30, 80, s) * (1 - gladeFloor);

  out.height = h;
  out.sand = clamp(sand, 0, 1);
  out.rock = 0; // filled from slope by the heightmap
  out.path = path * (1 - out.sand);
  out.forest = forest * (1 - out.sand);
  out.glade = gladeFloor;
  out.stream = streamMask;
  return out;
}

/** Spots where the dragon may land: dry, reasonably flat, not in the glade's trees. */
export function isLandable(height: number, slopeDeg: number): boolean {
  return height > 0.8 && slopeDeg < 24;
}
