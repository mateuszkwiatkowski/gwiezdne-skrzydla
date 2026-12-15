import { describe, expect, it } from 'vitest';
import { BABY_PALETTES } from '../../src/dragon/DragonMaterials';
import { BABY_NAMES, babyFlies, babySize, dayKey, newDay, WARM_SECONDS, warmUp } from '../../src/interaction/egg';

describe('the dragon egg', () => {
  it('warms up only with the girl nearby, faster with cuddles, and never past full', () => {
    expect(warmUp(0, 10, false)).toBe(0);
    expect(warmUp(0, WARM_SECONDS / 2, true)).toBeCloseTo(0.5);
    expect(warmUp(0.5, 0, false, true)).toBeGreaterThan(0.5);
    expect(warmUp(0.95, 60, true, true)).toBe(1);
  });

  it('offers six colour sets and some names', () => {
    expect(BABY_PALETTES).toHaveLength(6);
    expect(new Set(BABY_PALETTES.map((p) => p.palette.back)).size).toBe(6);
    expect(BABY_NAMES.length).toBeGreaterThanOrEqual(4);
  });
});

describe('the little dragon grows up', () => {
  it('grows a bit each new day of play, up to a big youngster, and flies from the next day', () => {
    expect(babySize(0)).toBeLessThan(babySize(1));
    expect(babySize(100)).toBeLessThan(0.8);
    expect(babyFlies(0)).toBe(false);
    expect(babyFlies(1)).toBe(true);
  });

  it('counts a new day once, however long the girl was away, and never on the same day', () => {
    expect(newDay(0, '2026-12-04', '2026-12-04')).toEqual({ days: 0, grew: false });
    expect(newDay(0, '2026-12-04', '2026-12-05')).toEqual({ days: 1, grew: true });
    expect(newDay(3, '2026-12-04', '2027-01-20')).toEqual({ days: 4, grew: true });
    expect(newDay(2, '', '2026-12-05')).toEqual({ days: 2, grew: false });
    expect(dayKey(new Date(2026, 11, 5))).toBe('2026-12-05');
  });
});
