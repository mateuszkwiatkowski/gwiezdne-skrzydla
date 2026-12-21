/** Where trees grow on each island: forests, groves, keeping paths, rivers and story spots clear. */
import { rng } from '../core/math';
import { ALPINE } from './alpine';
import type { IslandId } from './archipelago';
import type { Heightmap } from './Heightmap';
import { distToPolyline, POI, STREAM, type V2 } from './island';
import { JUNGLE } from './jungle';
import { VILLAGE } from '../village/villageLayout';
import type { TreeInstance } from './Trees';
import type { Species } from './treeShapes';

interface Cell {
  x: number;
  z: number;
  h: number;
  sand: number;
  path: number;
  forest: number;
  special: number;
  slope: number;
}

/** Visit a jittered grid over the island and hand each dry sample to `pick`. */
function scatter(hm: Heightmap, step: number, seed: number, minH: number, pick: (c: Cell, r: () => number) => void, inset = 20): void {
  const r = rng(seed);
  const span = hm.half * 2;
  for (let z = hm.minZ + inset; z < hm.minZ + span - inset; z += step) {
    for (let x = hm.minX + inset; x < hm.minX + span - inset; x += step) {
      const px = x + (r() - 0.5) * step * 0.9;
      const pz = z + (r() - 0.5) * step * 0.9;
      const h = hm.heightAt(px, pz);
      if (h < minH) continue;
      const k = hm.index(px, pz);
      const s = hm.surface;
      pick(
        { x: px, z: pz, h, sand: s[k * 4] / 255, path: s[k * 4 + 1] / 255, forest: s[k * 4 + 2] / 255, special: s[k * 4 + 3] / 255, slope: hm.slopeDegAt(px, pz) },
        r,
      );
    }
  }
}

const clearOf = (x: number, z: number, spots: Array<[V2, number]>) => !spots.some(([p, rad]) => Math.hypot(x - p[0], z - p[1]) < rad);

function mainTrees(hm: Heightmap, amount: number): TreeInstance[] {
  const out: TreeInstance[] = [];
  const keepClear: Array<[V2, number]> = [
    [POI.spawn, 30],
    [POI.den, 22],
    [POI.dragonRest, 26],
    [POI.boat, 12],
    [POI.basketLagoon, 8],
    [POI.basketGlade, 6],
    [POI.basketValley, 8],
    [POI.hatchValley, 9],
    [POI.glade, 34],
    [[255, -275], 30],
  ];
  scatter(hm, 6.5, 1234, 2.2, (c, r) => {
    if (c.sand > 0.15 || c.path > 0.05 || c.special > 0.3 || c.slope > 26) return;
    if (!clearOf(c.x, c.z, keepClear) || distToPolyline(c.x, c.z, STREAM).d < 5) return;
    const dGlade = Math.hypot(c.x - POI.glade[0], c.z - POI.glade[1]);
    const ringPine = dGlade > 50 && dGlade < 90 ? 0.35 : 0;
    if (r() > (c.forest * 0.55 + 0.012 + ringPine) * amount) return;
    const roll = r();
    let species: Species;
    if (c.h > 32 || ringPine > 0) species = roll < 0.8 ? 'pine' : 'bush';
    else if (c.forest > 0.4) species = roll < 0.55 ? 'oak' : roll < 0.75 ? 'pine' : roll < 0.9 ? 'birch' : 'bush';
    else species = roll < 0.4 ? 'bush' : roll < 0.75 ? 'oak' : 'birch';
    out.push({ x: c.x, y: c.h - 0.2, z: c.z, s: 0.75 + r() * 0.55, rot: r() * Math.PI * 2, species });
  }, hm.half - 560);
  // A hand-placed grove framing the meeting spot on the beach.
  for (const [x, z, sp] of [
    [-42, 340, 'oak'],
    [-50, 352, 'bush'],
    [38, 340, 'birch'],
    [46, 350, 'bush'],
    [-30, 325, 'pine'],
  ] as Array<[number, number, Species]>) {
    out.push({ x, y: hm.heightAt(x, z) - 0.2, z, s: 1, rot: x, species: sp });
  }
  return out;
}

function jungleTrees(hm: Heightmap, amount: number): TreeInstance[] {
  const out: TreeInstance[] = [];
  const V = VILLAGE;
  const spot = (s: { x: number; z: number }, r: number): [V2, number] => [[s.x, s.z], r];
  const keepClear: Array<[V2, number]> = [
    [JUNGLE.beach, 22],
    ...[...V.houses, ...V.stiltHouses, V.fisherHut].map((h) => spot(h, 7)),
    spot(V.fisher, 6),
    spot(V.firePit, 8),
    spot(V.pigPen, V.pigPen.r + 3),
    spot(V.coop, 5),
    spot(V.nets, 4),
    spot(V.pier.from, 6),
  ];
  scatter(hm, 5.5, 777, 1.4, (c, r) => {
    if (c.path > 0.05 || c.slope > 30 || !clearOf(c.x, c.z, keepClear)) return;
    if (distToPolyline(c.x, c.z, JUNGLE.river).d < 7) return;
    const roll = r();
    let species: Species | null = null;
    if (c.sand > 0.3) {
      // Palms lean over the beaches.
      if (c.h > 1.4 && roll < 0.06 * amount) species = 'palm';
    } else if (c.special > 0.3) {
      // Palms and big-leaf plants between the huts.
      if (roll < 0.035 * amount) species = 'palm';
      else if (roll < 0.06 * amount) species = 'leafy';
    } else {
      const dense = c.forest * 0.95 + 0.1;
      if (roll > dense * amount) return;
      const kind = r();
      species = kind < 0.07 ? 'kapok' : kind < 0.42 ? 'rainTree' : kind < 0.55 ? 'palm' : kind < 0.75 ? 'leafy' : kind < 0.95 ? 'fern' : 'bush';
    }
    if (!species) return;
    const big = species === 'kapok' ? 0.8 + r() * 0.5 : 0.75 + r() * 0.55;
    out.push({ x: c.x, y: c.h - 0.15, z: c.z, s: big, rot: r() * Math.PI * 2, species });
  });
  return out;
}

function alpineTrees(hm: Heightmap, amount: number): TreeInstance[] {
  const out: TreeInstance[] = [];
  const keepClear: Array<[V2, number]> = [
    [ALPINE.cove, 25],
    [ALPINE.cave, 22],
    [ALPINE.meadow, 30],
  ];
  scatter(hm, 6.5, 4321, 2, (c, r) => {
    if (c.sand > 0.2 || c.path > 0.05 || c.slope > 32 || !clearOf(c.x, c.z, keepClear)) return;
    if (Math.hypot(c.x - ALPINE.lake.at[0], c.z - ALPINE.lake.at[1]) < ALPINE.lake.radius + 8) return;
    const roll = r();
    let species: Species | null = null;
    if (c.h > 105) return;
    if (c.h > 78) species = roll < 0.05 * amount ? 'dwarf' : null;
    else if (c.special > 0.4) species = roll < 0.008 * amount ? 'spruce' : null;
    else if (roll < (c.forest * 0.6 + 0.02) * amount) species = r() < 0.85 ? 'spruce' : 'dwarf';
    if (!species) return;
    out.push({ x: c.x, y: c.h - 0.2, z: c.z, s: 0.7 + r() * 0.6, rot: r() * Math.PI * 2, species });
  });
  return out;
}

export function placeTrees(id: IslandId, hm: Heightmap, amount: number): TreeInstance[] {
  if (id === 'jungle') return jungleTrees(hm, amount);
  if (id === 'alpine') return alpineTrees(hm, amount);
  return mainTrees(hm, amount);
}
