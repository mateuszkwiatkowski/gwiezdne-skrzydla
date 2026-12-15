import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { pickSubject, RING_COUNT, ringCourse, throughRing, warmthWord } from '../../src/interaction/games';

describe('hide-and-seek', () => {
  it('says warmer as the girl gets closer', () => {
    expect(warmthWord(5)).toContain('Gorąco');
    expect(warmthWord(12)).toContain('Cieplej');
    expect(warmthWord(35)).toContain('Zimno');
    expect(warmthWord(80)).toContain('Bardzo zimno');
  });
});

describe('cloud rings', () => {
  const ground = (x: number) => (x > 100 ? 60 : 5);
  it('lays out a course of rings well above the ground and not too far from home', () => {
    for (let seed = 1; seed < 20; seed++) {
      const rings = ringCourse({ x: 0, z: 0, yaw: seed }, ground, { x: 0, z: 0, r: 600 }, rng(seed));
      expect(rings).toHaveLength(RING_COUNT);
      for (const r of rings) {
        expect(r.y - ground(r.x)).toBeGreaterThan(20);
        expect(Math.hypot(r.x, r.z)).toBeLessThan(700);
      }
    }
  });

  it('counts flying close to the middle of a ring, forgivingly', () => {
    const ring = { x: 0, y: 50, z: 0, yaw: 0 };
    expect(throughRing(ring, { x: 3, y: 52, z: 1 })).toBe(true);
    expect(throughRing(ring, { x: 30, y: 50, z: 0 })).toBe(false);
  });
});

describe('photos', () => {
  it('names what is near the middle of the picture, nearest first', () => {
    expect(pickSubject([{ key: 'cow', sx: 0.1, sy: 0, dist: 12 }, { key: 'pig', sx: 0.6, sy: 0.5, dist: 10 }])).toBe('cow');
    expect(pickSubject([{ key: 'cow', sx: 0.95, sy: 0, dist: 5 }])).toBeNull();
    expect(pickSubject([{ key: 'eagle', sx: 0, sy: 0, dist: 90 }])).toBeNull();
  });
});
