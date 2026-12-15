/**
 * All islands of the world and the zones on them. Pure data and functions (no three.js),
 * shared by the terrain builder, flight (where to steer back), landing and discoveries.
 */
import { ALPINE, ALPINE_CENTRE, ALPINE_HALF, alpineSurfaceAt } from './alpine';
import { CAVE_Y, LAKE as CAVE_LAKE } from './caves';
import { surfaceAt, TERRAIN_HALF, WORLD_SOFT_RADIUS, ZONES, type SurfaceInfo, type V2, type Zone } from './island';
import { JUNGLE, JUNGLE_CENTRE, JUNGLE_HALF, jungleSurfaceAt } from './jungle';

export type IslandId = 'main' | 'jungle' | 'alpine';
export type TerrainStyle = IslandId | 'cave';

export interface Lake {
  x: number;
  z: number;
  /** Radius of the water disc (generous: the shore hides the rest). */
  r: number;
  level: number;
}

export interface IslandDef {
  id: IslandId;
  centre: V2;
  half: number;
  /** Flying further than this from the centre gently turns the dragon back. */
  soft: number;
  surfaceAt(x: number, z: number, out: SurfaceInfo): SurfaceInfo;
  /** Good landing places when nothing suitable is found near the dragon. */
  landingSpots: V2[];
  lakes: Lake[];
  /** Fog tint and density multiplier while flying over the island. */
  climate: { fog: string; fogMul: number; reach: number };
}

export const ISLANDS: IslandDef[] = [
  {
    id: 'main',
    centre: [0, 0],
    half: TERRAIN_HALF,
    soft: WORLD_SOFT_RADIUS,
    surfaceAt,
    landingSpots: [
      [-4, 372],
      [0, 70],
      [255, -268],
      [-292, 30],
      [-150, -320],
      [120, 150],
    ],
    lakes: [],
    climate: { fog: '#c6dcea', fogMul: 1, reach: 0 },
  },
  {
    id: 'jungle',
    centre: JUNGLE_CENTRE,
    half: JUNGLE_HALF,
    soft: 640,
    surfaceAt: jungleSurfaceAt,
    landingSpots: [JUNGLE.beach, JUNGLE.village],
    lakes: [],
    climate: { fog: '#b9d8c4', fogMul: 1.9, reach: 420 },
  },
  {
    id: 'alpine',
    centre: ALPINE_CENTRE,
    half: ALPINE_HALF,
    soft: 680,
    surfaceAt: alpineSurfaceAt,
    landingSpots: [ALPINE.cove, ALPINE.meadow, [ALPINE.lake.at[0] + 48, ALPINE.lake.at[1] - 20]],
    lakes: [{ x: ALPINE.lake.at[0], z: ALPINE.lake.at[1], r: ALPINE.lake.radius + 14, level: ALPINE.lake.level }],
    climate: { fog: '#d8e6f4', fogMul: 0.6, reach: 450 },
  },
];

export const ALL_LANDING_SPOTS: V2[] = ISLANDS.flatMap((i) => i.landingSpots);

/** Circles the dragon may fly in (their union); outside it is steered to the nearest one. */
export const FLIGHT_AREAS = [
  ...ISLANDS.map((i) => ({ x: i.centre[0], z: i.centre[1], r: i.soft })),
  // The sky islands south of the beach.
  { x: -160, z: 880, r: 320 },
];

export function nearestIsland(x: number, z: number): IslandDef {
  let best = ISLANDS[0];
  let bestD = Infinity;
  for (const i of ISLANDS) {
    const d = Math.hypot(x - i.centre[0], z - i.centre[1]) - i.soft;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Named places on every island (the main island's are in island.ts). */
export const ALL_ZONES: Zone[] = [
  ...ZONES,
  { id: 'jungle', name: 'Szmaragdowa Dżungla', centre: JUNGLE.centre, radius: 290 },
  { id: 'village', name: 'Ukryta Wioska', centre: JUNGLE.village, radius: 75 },
  { id: 'mountains', name: 'Wysokie Góry', centre: ALPINE.centre, radius: 330 },
  { id: 'meadow', name: 'Alpejska Łąka', centre: ALPINE.meadow, radius: 85 },
  { id: 'lake', name: 'Lodowe Jezioro', centre: ALPINE.lake.at, radius: 62 },
];

export function zoneAtWorld(x: number, z: number): Zone | null {
  let best: Zone | null = null;
  let bestD = Infinity;
  for (const zone of ALL_ZONES) {
    const d = Math.hypot(x - zone.centre[0], z - zone.centre[1]) / zone.radius;
    if (d < 1 && d < bestD) {
      bestD = d;
      best = zone;
    }
  }
  return best;
}

/** Water surface height: a lake if inside one, otherwise the sea. */
export function waterLevelAt(x: number, z: number): number {
  for (const i of ISLANDS) for (const l of i.lakes) if (Math.hypot(x - l.x, z - l.z) < l.r) return l.level;
  if (Math.hypot(x - CAVE_LAKE.at[0], z - CAVE_LAKE.at[1]) < CAVE_LAKE.r + 2) return CAVE_Y + CAVE_LAKE.level;
  return 0;
}
