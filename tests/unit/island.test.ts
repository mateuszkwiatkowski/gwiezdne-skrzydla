import { describe, expect, it } from 'vitest';
import { heightAt, POI, surfaceAt, zoneAt } from '../../src/world/island';

describe('island layout', () => {
  it('starts the girl on dry sand at the beach', () => {
    const [x, z] = POI.spawn;
    const s = surfaceAt(x, z);
    expect(s.height).toBeGreaterThan(0.6);
    expect(s.height).toBeLessThan(6);
    expect(s.sand).toBeGreaterThan(0.5);
    expect(zoneAt(x, z)?.id).toBe('beach');
  });

  it('lets the dragon rest on dry ground near the spawn', () => {
    const [x, z] = POI.dragonRest;
    expect(heightAt(x, z)).toBeGreaterThan(0.8);
    expect(Math.hypot(x - POI.spawn[0], z - POI.spawn[1])).toBeLessThan(45);
  });

  it('has a lagoon below sea level and high cliffs', () => {
    expect(heightAt(...POI.lagoon)).toBeLessThan(-1.5);
    expect(heightAt(260, -285)).toBeGreaterThan(55);
  });

  it('has a flat, raised hidden glade', () => {
    const h = heightAt(...POI.glade);
    expect(h).toBeGreaterThan(15);
    expect(Math.abs(heightAt(POI.glade[0] + 20, POI.glade[1]) - h)).toBeLessThan(3);
  });

  it('is surrounded by sea', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      expect(heightAt(Math.cos(a) * 640, Math.sin(a) * 640)).toBeLessThan(-1);
    }
  });

  it('places baskets on dry land', () => {
    for (const p of [POI.basketBeach, POI.basketLagoon, POI.basketGlade, POI.basketValley, POI.hatchValley]) {
      expect(heightAt(p[0], p[1])).toBeGreaterThan(0.5);
    }
  });
});
