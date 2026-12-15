import { describe, expect, it } from 'vitest';
import { FEATHERS, featherAt } from '../../src/interaction/feathers';
import { outsideAreas } from '../../src/flight/FlightModel';
import { FLIGHT_AREAS } from '../../src/world/archipelago';
import { SKY_ISLANDS, SKY_PLATFORM, skyTop } from '../../src/world/SkyIslands';

describe('sky islands', () => {
  it('are walkable ground high above the sea, and nowhere else', () => {
    for (const d of SKY_ISLANDS) {
      expect(SKY_PLATFORM.contains(d.x, d.z)).toBe(true);
      expect(SKY_PLATFORM.heightAt(d.x, d.z)).toBeCloseTo(skyTop(d, d.x, d.z));
      expect(skyTop(d, d.x, d.z)).toBeGreaterThan(100);
    }
    expect(SKY_PLATFORM.contains(0, 0)).toBe(false);
  });

  it('can be reached by flying (inside the flight areas)', () => {
    for (const d of SKY_ISLANDS) expect(outsideAreas(FLIGHT_AREAS, d.x, d.z).excess).toBeLessThan(0);
  });

  it('has seven feathers of different colours, all in the air or on an island, all reachable', () => {
    expect(FEATHERS).toHaveLength(7);
    expect(new Set(FEATHERS.map((f) => f.color)).size).toBe(7);
    for (const f of FEATHERS) {
      const p = featherAt(f);
      expect(p.y).toBeGreaterThan(100);
      expect(outsideAreas(FLIGHT_AREAS, p.x, p.z).excess).toBeLessThan(0);
      if (f.island >= 0) expect(SKY_PLATFORM.contains(p.x, p.z)).toBe(true);
    }
  });
});
