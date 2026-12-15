import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { christmasTime, nextFlyby, planFlyby, santaSky, sleighPose } from '../../src/interaction/santa';
import { migrate } from '../../src/save/SaveSystem';

describe("Santa's sleigh", () => {
  it('only flies on winter evenings and nights', () => {
    expect(santaSky(true, 'night')).toBe(true);
    expect(santaSky(true, 'sunset')).toBe(true);
    expect(santaSky(true, 'day')).toBe(false);
    expect(santaSky(false, 'night')).toBe(false);
  });

  it('is Christmas time from Christmas Eve to Twelfth Night', () => {
    expect(christmasTime(new Date(2026, 11, 23))).toBe(false);
    expect(christmasTime(new Date(2026, 11, 24))).toBe(true);
    expect(christmasTime(new Date(2027, 0, 6))).toBe(true);
    expect(christmasTime(new Date(2027, 0, 7))).toBe(false);
  });

  it('comes now and then, and more often at Christmas', () => {
    const r = rng(5);
    for (let i = 0; i < 50; i++) {
      expect(nextFlyby(false, false, r)).toBeGreaterThan(200);
      expect(nextFlyby(false, true, r)).toBeLessThan(nextFlyby(false, false, () => 0));
      expect(nextFlyby(true, false, r)).toBeLessThan(100);
    }
  });

  it('flies past the girl, never right over her head, coming from far and leaving far', () => {
    const r = rng(9);
    for (let i = 0; i < 30; i++) {
      const focus = { x: 10, y: 3, z: 400 };
      const p = planFlyby(focus, r);
      let closest = Infinity;
      for (let t = 0; t <= 1; t += 0.01) {
        const s = sleighPose(p, t);
        const d = Math.hypot(s.x - focus.x, s.z - focus.z);
        closest = Math.min(closest, d);
        expect(s.y).toBeGreaterThan(focus.y + 8);
      }
      expect(closest).toBeGreaterThan(50);
      expect(closest).toBeLessThan(130);
      const a = sleighPose(p, 0);
      const b = sleighPose(p, 1);
      expect(Math.hypot(a.x - focus.x, a.z - focus.z)).toBeGreaterThan(600);
      expect(Math.hypot(b.x - focus.x, b.z - focus.z)).toBeGreaterThan(600);
    }
  });

  it('faces the way it flies', () => {
    const p = planFlyby({ x: 0, y: 0, z: 0 }, rng(2));
    const a = sleighPose(p, 0.5);
    const b = sleighPose(p, 0.51);
    const dir = Math.atan2(b.x - a.x, b.z - a.z);
    expect(Math.abs(Math.atan2(Math.sin(dir - a.yaw), Math.cos(dir - a.yaw)))).toBeLessThan(0.05);
  });

  it('remembers the sightings and the girl\'s own present in the save', () => {
    expect(migrate({}).fun).toMatchObject({ santaSeen: 0, santaGift: 'none' });
    expect(migrate({ fun: { santaSeen: 3, santaGift: 'opened' } }).fun).toMatchObject({ santaSeen: 3, santaGift: 'opened' });
    expect(migrate({ fun: { santaGift: 'stolen' } }).fun.santaGift).toBe('none');
  });
});
