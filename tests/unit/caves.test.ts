import { describe, expect, it } from 'vitest';
import {
  BRIDGE,
  CAVE_ARRIVE,
  CAVE_CELL,
  CAVE_CENTRE,
  CAVE_EXIT,
  CAVE_HALF,
  caveCeiling,
  caveCeilingSurfaceAt,
  caveFloor,
  caveSurfaceAt,
  CHAMBERS,
  CRYSTALS,
  FRIEND_SPOT,
  GATES,
  LAKE,
  LIGHT_CRYSTAL,
  TUNNELS,
} from '../../src/world/caves';
import { Heightmap } from '../../src/world/Heightmap';
import type { V2 } from '../../src/world/island';

// The game walks on the sampled grids, so test those (not just the formulas).
const floorMap = new Heightmap(CAVE_CELL, caveSurfaceAt, CAVE_CENTRE, CAVE_HALF);
const ceilMap = new Heightmap(CAVE_CELL, caveCeilingSurfaceAt, CAVE_CENTRE, CAVE_HALF);
const floorAt = (x: number, z: number) => floorMap.heightAt(x, z);

/** Walkable: room to stand (2.4 m head room). */
const roomy = (p: V2, head = 2.4) => ceilMap.heightAt(...p) - floorAt(...p) > head;

function walk(path: V2[]): void {
  let prev: V2 | null = null;
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
    for (let k = 0; k <= n; k++) {
      const p: V2 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      expect(roomy(p), `head room at ${p}`).toBe(true);
      // Room to the sides too (the girl is 0.6 m wide, the tunnels must not pinch shut).
      for (const s of [-1.2, 1.2]) expect(roomy([p[0] + s, p[1]], 1.6) || roomy([p[0], p[1] + s], 1.6), `width at ${p}`).toBe(true);
      if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.01) {
        const rise = floorAt(...p) - floorAt(...prev);
        expect(rise / Math.hypot(p[0] - prev[0], p[1] - prev[1]), `slope at ${p}`).toBeLessThan(0.72);
      }
      prev = p;
    }
  }
}

describe('crystal caves', () => {
  it('can be walked from the entrance to the great hall, over the stone bridge', () => {
    for (const t of TUNNELS) walk(t.path);
    walk(BRIDGE);
  });

  it('keeps the bridge above the lake and the lake below the shore', () => {
    for (const p of BRIDGE) expect(caveFloor(...p)).toBeGreaterThan(LAKE.level + 0.1);
    expect(caveFloor(LAKE.at[0] + 8, LAKE.at[1])).toBeLessThan(LAKE.level - 1);
  });

  it('is closed rock between the chambers (walls and roof meet)', () => {
    const between: V2 = [CHAMBERS.lake.at[0] + 45, CHAMBERS.lake.at[1] + 40];
    expect(caveCeiling(...between) - caveFloor(...between)).toBeLessThan(0.5);
  });

  it('places crystals, gates, the friend and the Light Crystal in open space', () => {
    for (const p of [...CRYSTALS, ...GATES, FRIEND_SPOT, LIGHT_CRYSTAL, CAVE_ARRIVE]) expect(roomy(p, 3), `${p}`).toBe(true);
    expect(roomy(CAVE_EXIT, 2)).toBe(true);
    // The skylight opens far up over the Light Crystal.
    expect(caveCeiling(...LIGHT_CRYSTAL)).toBeGreaterThan(60);
  });
});
