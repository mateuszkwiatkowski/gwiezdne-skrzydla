import { describe, expect, it } from 'vitest';
import { Gifts, PRESENTS } from '../../src/interaction/gifts';
import { DRAGON_IDS } from '../../src/interaction/IslandQuest';
import { migrate } from '../../src/save/SaveSystem';
import { genitive } from '../../src/ui/polish';
import { isWinter } from '../../src/world/season';

describe('winter', () => {
  it('comes by itself from December to February on "auto"', () => {
    expect(isWinter('auto', new Date(2026, 11, 6))).toBe(true);
    expect(isWinter('auto', new Date(2027, 1, 20))).toBe(true);
    expect(isWinter('auto', new Date(2027, 6, 1))).toBe(false);
    expect(isWinter('summer', new Date(2026, 11, 6))).toBe(false);
    expect(isWinter('winter', new Date(2027, 6, 1))).toBe(true);
  });
});

describe('Mikołajki gifts', () => {
  it('has a present for every dragon', () => {
    for (const id of DRAGON_IDS) expect(PRESENTS[id].what.length).toBeGreaterThan(3);
  });

  it('a gift is found first, then given to its own dragon, once', () => {
    const g = new Gifts();
    expect(g.give('kropka')).toBe(false);
    expect(g.pick('kropka')).toBe(true);
    expect(g.pick('kropka')).toBe(false);
    expect(g.carrying).toEqual(['kropka']);
    expect(g.give('kropka')).toBe(true);
    expect(g.give('kropka')).toBe(false);
    expect(g.carrying).toEqual([]);
    for (const id of DRAGON_IDS) {
      g.pick(id);
      g.give(id);
    }
    expect(g.allGiven).toBe(true);
    expect(new Gifts(g.snapshot()).allGiven).toBe(true);
  });

  it('says "dla Kropki, dla Węgielka" correctly', () => {
    expect(genitive('Kropka')).toBe('Kropki');
    expect(genitive('Węgielek')).toBe('Węgielka');
    expect(genitive('Perełka')).toBe('Perełki');
    expect(genitive('Pestka')).toBe('Pestki');
    expect(genitive('Kropelka')).toBe('Kropelki');
    expect(genitive('Bursztyn')).toBe('Bursztyna');
    expect(genitive('Śpioszek')).toBe('Śpioszka');
  });
});

describe('save v5', () => {
  it('upgrades a v4 save with everything new switched off, keeping the progress', () => {
    const m = migrate({ version: 4, tamingStage: 'done', tamed: true, flightUnlocked: true, islands: { festival: true } });
    expect(m.version).toBe(6);
    expect(m.islands.festival).toBe(true);
    expect(m.settings.season).toBe('auto');
    expect(m.fun.gifts).toEqual({ found: [], given: [] });
    expect(m.fun.egg.stage).toBe('hidden');
    expect(m.fun.feathers).toEqual([]);
  });

  it('cleans up broken values', () => {
    const m = migrate({ fun: { gifts: { found: ['kropka', 'smok'], given: ['pestka', 'kropka'] }, egg: { stage: 'boiled', palette: 99, name: 7 }, feathers: [1, 1, -2, 'x', 3], photos: { cow: 'http://x', pig: 'data:image/jpeg;base64,AAA' } } });
    expect(m.fun.gifts).toEqual({ found: ['kropka'], given: ['kropka'] });
    expect(m.fun.egg.stage).toBe('hidden');
    expect(m.fun.egg.palette).toBe(5);
    expect(m.fun.egg.name).toBe('');
    expect(m.fun.feathers).toEqual([1, 3]);
    expect(Object.keys(m.fun.photos)).toEqual(['pig']);
  });
});
