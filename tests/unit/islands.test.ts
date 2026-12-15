import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { CRYSTAL_COUNT, DRAGON_IDS, IslandQuest, migrateIslands, pickFriend } from '../../src/interaction/IslandQuest';
import { migrate, SAVE_VERSION } from '../../src/save/SaveSystem';

describe('islands over the sea', () => {
  it('pays one fish per riddle and feeds any dragon from the basket', () => {
    const q = new IslandQuest();
    expect(q.feed('wegielek')).toBe(false); // empty basket: nothing happens
    q.reward();
    q.reward();
    expect(q.s.fish).toBe(2);
    expect(q.feed('kropka')).toBe(true);
    expect(q.feed('kropka')).toBe(true);
    expect(q.s.fish).toBe(0);
    expect(q.isFed('kropka')).toBe(true);
    const fed = q.take().filter((e) => e.kind === 'fed');
    expect(fed.map((e) => e.kind === 'fed' && e.first)).toEqual([true, false]);
  });

  it('throws a feast once every dragon has had a fish', () => {
    const q = new IslandQuest();
    for (const id of DRAGON_IDS) {
      q.reward();
      q.feed(id);
    }
    expect(q.s.feast).toBe(true);
    expect(q.take().some((e) => e.kind === 'feast')).toBe(true);
  });

  it('frees the friend only after every crystal shines, then the festival waits for the village', () => {
    const q = new IslandQuest();
    q.freeFriend();
    expect(q.s.friendFreed).toBe(false);
    for (let i = 0; i < CRYSTAL_COUNT; i++) q.wakeCrystal(i);
    q.wakeCrystal(0);
    expect(q.s.crystals).toEqual([0, 1, 2, 3]);
    q.freeFriend();
    q.takeLightCrystal();
    expect(q.festivalReady).toBe(false); // caves first is fine: the crystal waits
    q.findVillage();
    expect(q.festivalReady).toBe(true);
    q.finishFestival();
    expect(q.festivalReady).toBe(false);
  });

  it('picks a friend of either gender with a fitting name, and keeps them', () => {
    const r = rng(3);
    const seen = new Set<boolean>();
    for (let i = 0; i < 40; i++) seen.add(pickFriend(r).girl);
    expect(seen.size).toBe(2);
    const q = new IslandQuest();
    const f = q.friend(r);
    expect(q.friend(r)).toEqual(f);
    if (f.girl) expect(['Zosia', 'Hania', 'Ola', 'Lena', 'Maja', 'Julka']).toContain(f.name);
  });

  it('upgrades a v3 save (the girl finished everything) without losing anything', () => {
    const v3 = {
      version: 3,
      tamingStage: 'done',
      tamed: true,
      flightUnlocked: true,
      discoveries: ['beach', 'glade'],
      quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [0, 1, 2] },
      settings: { dragonName: 'Nocek', whiteName: 'Śnieżka' },
    };
    const s = migrate(v3);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.quest.finale).toBe(true);
    expect(s.discoveries).toEqual(['beach', 'glade']);
    expect(s.settings.dragonName).toBe('Nocek');
    expect(s.settings.amberName).toBe('Bursztyn');
    expect(s.settings.puzzles).toBe('normal');
    expect(s.islands.fish).toBe(0);
    expect(s.islands.friend).toBeNull();
  });

  it('cleans up nonsense in stored island data', () => {
    const s = migrateIslands({ fish: -4, fed: ['wegielek', 'smok-z-bajki'], crystals: [3, 3, 9, 1], friend: { girl: 'tak', name: 5 }, puzzleLevel: 40 });
    expect(s.fish).toBe(0);
    expect(s.fed).toEqual(['wegielek']);
    expect(s.crystals).toEqual([1, 3]);
    expect(s.friend).toBeNull();
    expect(s.puzzleLevel).toBeNull();
  });
});
