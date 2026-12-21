import { describe, expect, it } from 'vitest';
import { migrateFun } from '../../src/save/fun';
import { CATCH_REST, dolphinJump, JUMP_PERIOD, seaEncounter, SKIM_TIME, skim } from '../../src/interaction/sea';

describe('life at sea', () => {
  it('meets dolphins soon over open sea, never over land or during another encounter', () => {
    expect(seaEncounter({ sinceDolphins: 10, sinceWhale: 0 }, true, 30, false, 0.2)).toBe('dolphins');
    expect(seaEncounter({ sinceDolphins: 10, sinceWhale: 0 }, false, 30, false, 0.2)).toBeNull();
    expect(seaEncounter({ sinceDolphins: 10, sinceWhale: 0 }, true, 30, true, 0.2)).toBeNull();
    expect(seaEncounter({ sinceDolphins: 0, sinceWhale: 50 }, true, 30, false, 0.9)).toBe('whale');
    // Very high up the dolphins wouldn't be seen.
    expect(seaEncounter({ sinceDolphins: 10, sinceWhale: 0 }, true, 150, false, 0.1)).toBeNull();
  });

  it('dolphins jump out in an arc and dive back in, mostly under water', () => {
    let air = 0;
    let top = 0;
    for (let t = 0; t < JUMP_PERIOD; t += 0.01) {
      const j = dolphinJump(t, 0);
      if (j.inAir) air++;
      top = Math.max(top, j.y);
    }
    expect(air / (JUMP_PERIOD / 0.01)).toBeLessThan(0.5);
    expect(top).toBeGreaterThan(1.5);
    expect(dolphinJump(0.05, 0).pitch).toBeGreaterThan(0);
    expect(dolphinJump(JUMP_PERIOD * 0.4, 0).pitch).toBeLessThan(0);
  });

  it('catches a fish after skimming the water for a moment, then rests', () => {
    let s = { timer: 0, caught: false };
    let t = 0;
    while (!s.caught && t < 5) {
      s = skim(s.timer, 0, 0.1, true);
      t += 0.1;
    }
    expect(t).toBeCloseTo(SKIM_TIME, 0);
    expect(skim(1, CATCH_REST, 0.1, true).caught).toBe(false);
    expect(skim(1, 0, 0.1, false).timer).toBe(0);
  });

  it('remembers who was met in the save, and nothing else', () => {
    const f = migrateFun({ sea: { seen: ['whale', 'shark', 'dolphins'], caught: 4 }, tricks: 3 });
    expect(f.sea).toEqual({ seen: ['dolphins', 'whale'], caught: 4 });
    expect(f.tricks).toBe(3);
    expect(migrateFun({}).sea).toEqual({ seen: [], caught: 0 });
  });
});
