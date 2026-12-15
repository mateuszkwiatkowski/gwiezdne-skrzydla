import { describe, expect, it } from 'vitest';
import { headingIntoCave, nearCaveMouth, walkingIntoCave, type Mouth } from '../../src/world/caveApproach';

// Entrance facing +Z (out of the mountain), at 40 m.
const m: Mouth = { x: 0, y: 40, z: 0, yaw: 0 };
const towards = (x: number, z: number) => Math.atan2(m.x - x, m.z - z);

describe('flying into the caves', () => {
  it('glides in when low, close and heading for the entrance from the front', () => {
    expect(headingIntoCave(m, 0, 52, 35, towards(0, 35))).toBe(true);
    // A bit to the side and not quite straight at it is still fine (forgiving).
    expect(headingIntoCave(m, 15, 45, 30, towards(15, 30) + 0.5)).toBe(true);
  });

  it('leaves you alone when flying past, too high, too far or from behind the mountain', () => {
    expect(headingIntoCave(m, 0, 52, 35, Math.PI / 2)).toBe(false); // flying past
    expect(headingIntoCave(m, 0, 90, 35, towards(0, 35))).toBe(false); // high above
    expect(headingIntoCave(m, 0, 50, 90, towards(0, 90))).toBe(false); // still far
    expect(headingIntoCave(m, 0, 60, -30, towards(0, -30))).toBe(false); // over the mountain
  });

  it('offers the 💎 button near the entrance and knows when the girl walks in', () => {
    expect(nearCaveMouth(m, 20, 70, 100)).toBe(true);
    expect(nearCaveMouth(m, 0, 60, -40)).toBe(false);
    expect(walkingIntoCave(m, 0.5, 2)).toBe(true);
    expect(walkingIntoCave(m, 0, 8)).toBe(false);
  });
});
