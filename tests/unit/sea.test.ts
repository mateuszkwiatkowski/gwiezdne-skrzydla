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

describe('tricks in the air', async () => {
  const { trickPose, TRICK_TIME } = await import('../../src/dragon/tricks');
  it('a loop goes up and over and ends back on the flight path, nose all the way round', () => {
    const mid = trickPose('loop', 0.5);
    expect(mid.up).toBeGreaterThan(8);
    expect(mid.pitch).toBeCloseTo(Math.PI, 5);
    const end = trickPose('loop', 1);
    expect(end.up).toBeCloseTo(0, 5);
    expect(end.forward).toBeCloseTo(0, 5);
    expect(end.pitch).toBeCloseTo(Math.PI * 2, 5);
  });
  it('a barrel roll turns once round and never dips below the path', () => {
    for (let u = 0; u <= 1; u += 0.05) expect(trickPose('roll', u).up).toBeGreaterThanOrEqual(0);
    expect(trickPose('roll', 1).roll).toBeCloseTo(Math.PI * 2, 5);
    expect(TRICK_TIME.roll).toBeLessThan(TRICK_TIME.loop);
  });
});

describe('bath time', async () => {
  const { careStep, SCRUBS, BRUSHES } = await import('../../src/interaction/CareFun');
  it('scrubs first, then brushes, then it is done', () => {
    const steps = Array.from({ length: SCRUBS + BRUSHES + 1 }, (_, i) => careStep(i));
    expect(steps.slice(0, SCRUBS).every((s) => s === 'scrub')).toBe(true);
    expect(steps.slice(SCRUBS, SCRUBS + BRUSHES).every((s) => s === 'brush')).toBe(true);
    expect(steps.at(-1)).toBeNull();
  });
});

describe('treasures and the den', async () => {
  const { nextDeco, TREASURES, WEAR_IDS, DECO_IDS } = await import('../../src/interaction/treasures');
  it('hides every treasure once, half to wear and half for the den', () => {
    expect(new Set(TREASURES.map((t) => t.id)).size).toBe(TREASURES.length);
    expect(TREASURES.filter((t) => t.kind === 'wear').map((t) => t.id).sort()).toEqual([...WEAR_IDS].sort());
    expect(TREASURES.filter((t) => t.kind === 'deco').map((t) => t.id).sort()).toEqual([...DECO_IDS].sort());
  });
  it('a tap on a place puts the next free decoration there, then clears it', () => {
    const found = ['shell', 'lantern', 'crown'];
    const placed: (null | 'shell' | 'lantern')[] = [null, null, null, null, null, null];
    expect(nextDeco(found, placed, 0)).toBe('shell');
    placed[0] = 'shell';
    expect(nextDeco(found, placed, 1)).toBe('lantern');
    expect(nextDeco(found, placed, 0)).toBe('lantern');
    placed[1] = 'lantern';
    // Nothing else free: the shell's place clears.
    expect(nextDeco(found, placed, 0)).toBeNull();
    expect(nextDeco([], [null, null, null, null, null, null], 2)).toBeNull();
  });
  it('the save keeps only found things in the den and on the dragons', async () => {
    const { migrateFun } = await import('../../src/save/fun');
    const f = migrateFun({ treasures: ['shell', 'crown', 'nope'], den: ['shell', 'shell', 'lantern'], worn: { wegielek: 'crown', kropka: 'hat', nobody: 'crown' } });
    expect(f.treasures).toEqual(['shell', 'crown']);
    expect(f.den).toEqual(['shell', null, null, null, null, null]);
    expect(f.worn).toEqual({ wegielek: 'crown' });
  });
});

describe('drawing a constellation', async () => {
  const { regionStars, tapStar, compact, nextRegion, REGIONS, STARS_PER_REGION } = await import('../../src/interaction/starDrawing');
  it('each patch of sky has well spread stars, the same every time, away from the dragon in the north', () => {
    for (let r = 0; r < REGIONS; r++) {
      const s = regionStars(r);
      expect(s).toHaveLength(STARS_PER_REGION);
      expect(regionStars(r)).toEqual(s);
      for (const [az] of s) expect(((az % 360) + 360) % 360).toBeGreaterThan(30);
    }
  });
  it('tapping stars draws lines one after another, without doubles', () => {
    let st = tapStar([], null, 0);
    st = tapStar(st.links, st.picked, 3);
    st = tapStar(st.links, st.picked, 5);
    st = tapStar(st.links, st.picked, 3);
    expect(st.links).toEqual([[0, 3], [3, 5]]);
    expect(tapStar(st.links, 3, 3).picked).toBeNull();
  });
  it('keeps only the joined stars, and fills the sky patch by patch', () => {
    const stars = regionStars(2);
    const c = compact(stars, [[4, 9], [9, 1]], 2, 'Łódka');
    expect(c.stars).toEqual([stars[1], stars[4], stars[9]]);
    expect(c.links).toEqual([[1, 2], [2, 0]]);
    expect(nextRegion([c])).toBe(0);
    expect(nextRegion(Array.from({ length: REGIONS }, (_, i) => ({ ...c, region: i })))).toBe(0);
  });
});
