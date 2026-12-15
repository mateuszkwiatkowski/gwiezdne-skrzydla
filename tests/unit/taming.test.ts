import { describe, expect, it } from 'vitest';
import { BONDING_TIME, EATING_TIME, PETTING_TIME, REACH_DIST, SLOW_CAP, SLOW_RADIUS, Taming } from '../../src/interaction/Taming';

function run(t: Taming, seconds: number, input: Partial<Parameters<Taming['update']>[0]> = {}) {
  const events: string[] = [];
  const dt = 1 / 30;
  for (let s = 0; s < seconds; s += dt) {
    t.update({ dt, dist: 20, speed: 0, interact: false, carryingFish: false, ...input });
    events.push(...t.events);
  }
  return events;
}

describe('taming story', () => {
  it('walks through every stage to friendship', () => {
    const t = new Taming();
    expect(t.stage).toBe('approach');
    run(t, 0.1, { dist: REACH_DIST - 0.5, speed: 1 });
    expect(t.stage).toBe('reach');
    t.update({ dt: 0.016, dist: 3, speed: 0, interact: true, carryingFish: false });
    expect(t.events).toContain('reachStart');
    expect(t.stage).toBe('bonding');
    const ev = run(t, BONDING_TIME + 0.2, { dist: 3 });
    expect(ev).toContain('touch');
    expect(t.stage).toBe('pet');
    t.update({ dt: 0.016, dist: 3, speed: 0, interact: true, carryingFish: false });
    expect(t.stage).toBe('petting');
    run(t, PETTING_TIME + 0.2, { dist: 3 });
    expect(t.stage).toBe('fish');
    run(t, 0.1, { dist: 30, carryingFish: true });
    expect(t.stage).toBe('feed');
    t.update({ dt: 0.016, dist: 3, speed: 0, interact: true, carryingFish: true });
    expect(t.stage).toBe('eating');
    const ev2 = run(t, EATING_TIME + 0.2, { dist: 3 });
    expect(ev2).toContain('friends');
    expect(t.tamed).toBe(true);
  });

  it('never punishes: running close only startles, and the story can continue', () => {
    const t = new Taming();
    const ev = run(t, 2, { dist: SLOW_RADIUS - 2, speed: 5 });
    expect(ev).toContain('startle');
    expect(t.stage).toBe('approach');
    run(t, 0.1, { dist: 2, speed: 1 });
    expect(t.stage).toBe('reach');
  });

  it('slows the girl near the shy dragon, but not after taming', () => {
    const t = new Taming();
    expect(t.speedCap(SLOW_RADIUS - 1)).toBe(SLOW_CAP);
    expect(t.speedCap(SLOW_RADIUS + 5)).toBe(Infinity);
    const tamed = new Taming('friends');
    expect(tamed.speedCap(2)).toBe(Infinity);
  });

  it('walking away from the outstretched hand just pauses the story', () => {
    const t = new Taming('reach');
    run(t, 0.1, { dist: REACH_DIST + 4 });
    expect(t.stage).toBe('approach');
  });

  it('dropping the fish goes back to looking for one', () => {
    const t = new Taming('feed');
    run(t, 0.1, { dist: 3, carryingFish: false });
    expect(t.stage).toBe('fish');
  });

  it('gives a hint for every interactive stage', () => {
    for (const s of ['approach', 'reach', 'pet', 'fish', 'feed', 'friends'] as const) {
      expect(new Taming(s).hint(5, 0)).not.toBeNull();
    }
  });
});
