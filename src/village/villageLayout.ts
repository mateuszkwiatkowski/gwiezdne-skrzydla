/**
 * Where everything in the hidden village goes: houses on the terrace, stilt houses at the water's
 * edge, the pier with the fisherman, the pens, the lighthouse on the rock wall. Pure (no three.js).
 * Positions are polar around the bay: `a` is the angle away from "straight inland", `r` the distance.
 */
import { JUNGLE } from '../world/jungle';
import type { V2 } from '../world/island';

export interface Spot {
  x: number;
  z: number;
  /** Facing (yaw, +Z forward). */
  yaw: number;
}

const [BX, BZ] = JUNGLE.bay;
/** Straight inland from the bay (towards the jungle peak). */
const INLAND = Math.atan2(-0.68, -0.73);

/** A spot on the village terrace, facing the bay. */
export function bayAt(a: number, r: number): Spot {
  const ang = INLAND + a;
  const x = BX + Math.cos(ang) * r;
  const z = BZ + Math.sin(ang) * r;
  return { x, z, yaw: Math.atan2(BX - x, BZ - z) };
}

export const PIER_A = 0.32;

export const VILLAGE = {
  bay: JUNGLE.bay as V2,
  houses: [-0.95, -0.66, -0.38, 0.08, 0.5, 0.86].map((a, i) => ({ ...bayAt(a, 74 + (i % 2) * 10), stilts: false })),
  stiltHouses: [-0.82, -0.42, -0.12, 0.74].map((a) => ({ ...bayAt(a, 46.5), stilts: true })),
  pier: { from: bayAt(PIER_A, 55), to: bayAt(PIER_A, 21) },
  /** The fisherman waits at the land end of the pier, by his hut. */
  fisher: bayAt(PIER_A + 0.09, 58),
  fisherHut: { ...bayAt(PIER_A + 0.3, 66), stilts: false },
  boats: [
    { ...bayAt(PIER_A - 0.13, 33), afloat: true },
    { ...bayAt(PIER_A + 0.14, 28), afloat: true },
    { ...bayAt(-1.0, 52), afloat: false },
    { ...bayAt(-0.48, 51), afloat: false },
  ],
  nets: bayAt(-0.06, 60),
  firePit: bayAt(-0.12, 90),
  pigPen: { ...bayAt(-0.62, 104), r: 7 },
  coop: bayAt(0.24, 103),
  chickens: bayAt(0.12, 96),
  lanterns: [-1.0, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1.0].map((a) => bayAt(a, 55)),
  villagers: [
    { ...bayAt(-0.4, 66), role: 'sweep' as const },
    { ...bayAt(-0.62, 96), role: 'farmer' as const },
    { ...bayAt(-0.2, 86), role: 'play' as const },
    { ...bayAt(-0.05, 86), role: 'play' as const },
    { ...bayAt(0.55, 72), role: 'sit' as const },
  ],
};

/**
 * The lighthouse stands on the rock wall next to the bay entrance: the flattest high spot there.
 * `height` and `slope` are the ground queries.
 */
export function lighthouseSpot(height: (x: number, z: number) => number, slope: (x: number, z: number) => number): Spot {
  const entrance = Math.atan2(JUNGLE.channel[1][1] - BZ, JUNGLE.channel[1][0] - BX);
  let best: Spot = { x: JUNGLE.lighthouse[0], z: JUNGLE.lighthouse[1], yaw: 0 };
  let bestScore = -Infinity;
  for (const da of [-0.9, -0.75, -0.6, -0.45, 0.45, 0.6, 0.75, 0.9]) {
    for (let r = 62; r <= 110; r += 4) {
      const ang = entrance + da;
      const x = BX + Math.cos(ang) * r;
      const z = BZ + Math.sin(ang) * r;
      const h = height(x, z);
      if (h < 14) continue;
      const score = h * 0.3 - slope(x, z) * 1.2 - Math.abs(da) * 10;
      if (score > bestScore) {
        bestScore = score;
        best = { x, z, yaw: Math.atan2(BX - x, BZ - z) };
      }
    }
  }
  return best;
}
