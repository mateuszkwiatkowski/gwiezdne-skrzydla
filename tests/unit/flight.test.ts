import { describe, expect, it } from 'vitest';
import { FLIGHT_STYLES, FlightModel, SIMPLE_TUNING, type FlightEnv } from '../../src/flight/FlightModel';
import { findLandingSpot, isSpotFree, LandingPath } from '../../src/flight/Landing';
import { Heightmap } from '../../src/world/Heightmap';
import { POI } from '../../src/world/island';

const home = [{ x: 0, z: 0, r: 1000 }];
const flat: FlightEnv = { groundAt: () => 0, areas: home };
const hill: FlightEnv = { groundAt: (x) => (x > 100 ? 60 : 0), areas: home };

function fly(f: FlightModel, env: FlightEnv, seconds: number, input = { steer: 0, climb: 0, boost: false }) {
  let minClear = Infinity;
  for (let t = 0; t < seconds; t += 1 / 60) {
    f.update(1 / 60, input, env);
    minClear = Math.min(minClear, f.y - Math.max(0, env.groundAt(f.x, f.z)));
  }
  return minClear;
}

describe('flight model', () => {
  it('accelerates smoothly to cruise speed and holds altitude in simple mode', () => {
    const f = new FlightModel();
    f.start(0, 40, 0, 0, 5, 0);
    fly(f, flat, 8);
    expect(f.speed).toBeGreaterThan(SIMPLE_TUNING.cruise * 0.9);
    expect(Math.abs(f.y - 40)).toBeLessThan(1);
  });

  it('turns and banks into the turn', () => {
    const f = new FlightModel();
    f.start(0, 40, 0, 0, 15, 0);
    fly(f, flat, 1, { steer: 1, climb: 0, boost: false });
    expect(f.yaw).toBeGreaterThan(0.2);
    expect(f.bank).toBeGreaterThan(0.1);
  });

  it('can turn all the way around', () => {
    const f = new FlightModel();
    f.start(0, 40, 0, 0, 15, 0);
    let turned = 0;
    let prev = f.yaw;
    for (let t = 0; t < 6; t += 1 / 60) {
      f.update(1 / 60, { steer: 1, climb: 0, boost: false }, flat);
      let d = f.yaw - prev;
      if (d < -Math.PI) d += Math.PI * 2;
      if (d > Math.PI) d -= Math.PI * 2;
      turned += d;
      prev = f.yaw;
    }
    expect(turned).toBeGreaterThan(Math.PI); // a full U-turn in a few seconds
  });

  it('never touches the ground, even when diving at a cliff', () => {
    const f = new FlightModel();
    f.start(0, 15, 0, Math.PI / 2, 20, 0); // heading +X towards the 60 m cliff
    const minClear = fly(f, hill, 12, { steer: 0, climb: -1, boost: true });
    expect(minClear).toBeGreaterThan(2);
    expect(f.y).toBeGreaterThan(60);
  });

  it('steers back towards the island when flying too far', () => {
    const f = new FlightModel();
    f.start(0, 40, 980, 0, 20, 0); // heading away (+Z) near the edge
    fly(f, flat, 15);
    expect(Math.hypot(f.x, f.z)).toBeLessThan(1200);
    expect(Math.cos(f.yaw)).toBeLessThan(0.5);
  });

  it('flaps when climbing or boosting and mostly glides otherwise', () => {
    const f = new FlightModel();
    f.start(0, 40, 0, 0, 15, 0);
    fly(f, flat, 3, { steer: 0, climb: 1, boost: false });
    const climbingFlap = f.flap;
    fly(f, flat, 5);
    expect(climbingFlap).toBeGreaterThan(0.5);
    expect(f.flap).toBeLessThan(0.3);
  });
});

describe('every dragon flies its own way', () => {
  const ride = (id: keyof typeof FLIGHT_STYLES) => {
    const f = new FlightModel();
    f.style = FLIGHT_STYLES[id];
    f.start(0, 40, 0, 0, 10, 0);
    fly(f, flat, 6);
    const speed = f.speed;
    fly(f, flat, 1, { steer: 1, climb: 0, boost: false });
    return { speed, yaw: f.yaw, f };
  };

  it('Perełka glides slower with wide turns, Bursztyn is quicker and turns sharper', () => {
    const w = ride('wegielek');
    const p = ride('perelka');
    const b = ride('bursztyn');
    expect(p.speed).toBeLessThan(w.speed);
    expect(b.speed).toBeGreaterThan(w.speed);
    expect(p.yaw).toBeLessThan(w.yaw);
    expect(b.yaw).toBeGreaterThan(w.yaw);
  });

  it('keeps every dragon safely above the ground', () => {
    for (const id of ['perelka', 'bursztyn'] as const) {
      const f = new FlightModel();
      f.style = FLIGHT_STYLES[id];
      f.start(0, 20, 0, Math.PI / 2, 15, 0);
      expect(fly(f, hill, 15)).toBeGreaterThan(2);
    }
  });
});

describe('landing', () => {
  const hm = new Heightmap(8);

  it('finds a dry, flat spot ahead when over land', () => {
    const s = findLandingSpot(hm, 0, 200, Math.PI);
    expect(s.y).toBeGreaterThan(0.8);
    expect(isSpotFree(hm, s.x, s.z)).toBe(true);
  });

  it('finds land even when starting far over the sea', () => {
    const s = findLandingSpot(hm, 0, 900, 0);
    expect(hm.heightAt(s.x, s.z)).toBeGreaterThan(0.5);
  });

  it('glides down along a path that ends on the spot', () => {
    const spot = { x: POI.dragonRest[0], z: POI.dragonRest[1], y: hm.heightAt(...POI.dragonRest) };
    const path = new LandingPath({ x: 0, y: 60, z: 250 }, 0, 18, spot, hm);
    let done = false;
    let steps = 0;
    while (!done && steps++ < 2000) {
      done = path.update(1 / 60);
      expect(path.pos.y).toBeGreaterThanOrEqual(hm.heightAt(path.pos.x, path.pos.z) - 0.01);
    }
    expect(done).toBe(true);
    expect(Math.hypot(path.pos.x - spot.x, path.pos.z - spot.z)).toBeLessThan(0.5);
  });
});
