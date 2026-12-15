import { describe, expect, it } from 'vitest';
import { FlightModel, outsideAreas, type FlightEnv } from '../../src/flight/FlightModel';
import { findLandingSpot, isSpotFree } from '../../src/flight/Landing';
import { ALPINE } from '../../src/world/alpine';
import { FLIGHT_AREAS, ISLANDS, nearestIsland, waterLevelAt, zoneAtWorld } from '../../src/world/archipelago';
import { Ground } from '../../src/world/Ground';
import { Heightmap } from '../../src/world/Heightmap';
import { JUNGLE } from '../../src/world/jungle';

const ground = new Ground(ISLANDS.map((d) => new Heightmap(8, d.surfaceAt, d.centre, d.half)));

describe('archipelago', () => {
  it('has three islands separated by open sea', () => {
    for (const isl of ISLANDS) {
      expect(ground.heightAt(...isl.centre)).toBeGreaterThan(1);
      // Halfway between the main island and each new one there is deep water.
      if (isl.id !== 'main') expect(ground.heightAt(isl.centre[0] / 2, isl.centre[1] / 2)).toBeLessThan(-5);
    }
  });

  it('has only free, dry landing spots in its fallback list', () => {
    for (const isl of ISLANDS) for (const s of isl.landingSpots) expect(isSpotFree(ground, s[0], s[1])).toBe(true);
  });

  it('lands on the island below, even far from its centre', () => {
    const s = findLandingSpot(ground, JUNGLE.beach[0] - 80, JUNGLE.beach[1] - 60, Math.PI / 4);
    expect(nearestIsland(s.x, s.z).id).toBe('jungle');
    expect(s.y).toBeGreaterThan(0.8);
  });

  it('hides the village in a bay behind rock walls', () => {
    expect(ground.heightAt(...JUNGLE.bay)).toBeLessThan(-2);
    expect(ground.heightAt(...JUNGLE.village)).toBeGreaterThan(1);
    expect(ground.heightAt(...JUNGLE.village)).toBeLessThan(5);
    expect(ground.slopeDegAt(...JUNGLE.village)).toBeLessThan(8);
    // Rock walls on the sea side of the bay, either side of the entrance.
    const [bx, bz] = JUNGLE.bay;
    expect(ground.heightAt(bx + 80, bz + 10)).toBeGreaterThan(18);
    expect(ground.heightAt(bx + 10, bz + 80)).toBeGreaterThan(18);
    // ...and a channel deep enough for boats.
    expect(ground.heightAt(...JUNGLE.channel[2])).toBeLessThan(-2);
  });

  it('has snowy peaks high above the meadows and a lake up in the mountains', () => {
    expect(ground.heightAt(...ALPINE.peaks[0].at)).toBeGreaterThan(170);
    expect(ground.heightAt(...ALPINE.pass)).toBeLessThan(ground.heightAt(...ALPINE.peaks[1].at) - 20);
    const [lx, lz] = ALPINE.lake.at;
    expect(waterLevelAt(lx, lz)).toBe(ALPINE.lake.level);
    expect(ground.heightAt(lx, lz)).toBeLessThan(ALPINE.lake.level - 1);
    expect(ground.floorAt(lx, lz)).toBe(ALPINE.lake.level);
    expect(isSpotFree(ground, lx, lz)).toBe(false); // no landing in the lake
    expect(zoneAtWorld(lx, lz)?.id).toBe('lake');
  });

  it('names the new places', () => {
    expect(zoneAtWorld(...JUNGLE.village)?.id).toBe('village');
    expect(zoneAtWorld(JUNGLE.centre[0] - 60, JUNGLE.centre[1] - 60)?.id).toBe('jungle');
    expect(zoneAtWorld(...ALPINE.meadow)?.id).toBe('meadow');
  });
});

describe('flying between islands', () => {
  const env: FlightEnv = { groundAt: (x, z) => ground.floorAt(x, z), areas: FLIGHT_AREAS };

  it('can fly from the main island to the jungle without being turned back', () => {
    const f = new FlightModel();
    const [jx, jz] = JUNGLE.centre;
    f.start(0, 60, 0, Math.atan2(jx, jz), 15, 0);
    for (let t = 0; t < 120 && Math.hypot(f.x - jx, f.z - jz) > 100; t += 1 / 30) {
      f.update(1 / 30, { steer: 0, climb: 0, boost: true }, env);
      expect(f.returning).toBe(false);
    }
    expect(Math.hypot(f.x - jx, f.z - jz)).toBeLessThan(110);
  });

  it('steers back to the nearest island, not to the middle of the map', () => {
    const [ax, az] = ALPINE.centre;
    const out = outsideAreas(FLIGHT_AREAS, ax - 760, az - 300);
    expect(out.excess).toBeGreaterThan(0);
    expect(out.area.x).toBe(ax);
    const f = new FlightModel();
    f.start(ax - 760, 80, az - 300, -Math.PI / 2, 18, 0); // heading west, away from everything
    for (let t = 0; t < 25; t += 1 / 30) f.update(1 / 30, { steer: 0, climb: 0, boost: false }, env);
    expect(Math.hypot(f.x - ax, f.z - az)).toBeLessThan(Math.hypot(760, 300));
  });

  it('clears the highest peak', () => {
    const f = new FlightModel();
    const [px, pz] = ALPINE.peaks[0].at;
    f.start(px - 250, 60, pz, Math.PI / 2, 18, 0);
    let minClear = Infinity;
    for (let t = 0; t < 30; t += 1 / 60) {
      f.update(1 / 60, { steer: 0, climb: -1, boost: false }, env);
      minClear = Math.min(minClear, f.y - env.groundAt(f.x, f.z));
    }
    expect(minClear).toBeGreaterThan(2);
    expect(f.x).toBeGreaterThan(px);
  });
});
