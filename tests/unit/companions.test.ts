import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { ACTION_DUR } from '../../src/dragon/actions';
import { FEED_REACTIONS } from '../../src/dragon/feedReactions';
import { friendLines, pickFriendLine, type FriendTalkState } from '../../src/interaction/friendTalk';
import { defaultIslands, DRAGON_IDS } from '../../src/interaction/IslandQuest';

const base = (over: Partial<FriendTalkState> = {}): FriendTalkState => ({
  place: 'main',
  flying: false,
  night: false,
  near: null,
  islands: { ...defaultIslands(), crystals: [0, 1, 2, 3], friendFreed: true },
  amber: 'Bursztyn',
  dragon: 'Węgielek',
  ...over,
});

describe('every dragon eats its own way', () => {
  it('has a reaction for each of the eight dragons, all using real actions', () => {
    for (const id of DRAGON_IDS) {
      const r = FEED_REACTIONS[id];
      expect(r, id).toBeDefined();
      expect(ACTION_DUR[r.first]).toBeGreaterThan(0);
      if (r.then) expect(ACTION_DUR[r.then]).toBeGreaterThan(0);
    }
    const routines = new Set(DRAGON_IDS.map((id) => `${FEED_REACTIONS[id].first}/${FEED_REACTIONS[id].then}/${FEED_REACTIONS[id].puff}`));
    expect(routines.size).toBe(DRAGON_IDS.length);
  });
});

describe('the friend says something that fits', () => {
  const girl = { girl: true, name: 'Hania' };
  const boy = { girl: false, name: 'Staś' };

  it('points to what is next, first of all', () => {
    expect(friendLines(girl, base())[0]).toContain('wioska');
    const withCrystal = base({ islands: { ...base().islands, villageFound: true, metFisher: true, lightCrystal: true } });
    expect(friendLines(girl, withCrystal)[0]).toContain('latarni');
    const fish = base({ islands: { ...base().islands, villageFound: true, metFisher: true, fish: 2 } });
    expect(friendLines(girl, fish).join(' ')).toContain('Bursztyn chętnie zje rybkę');
  });

  it("speaks in the friend's own grammatical gender", () => {
    const sea = base({ place: 'sea', flying: true });
    expect(friendLines(girl, sea).join(' ')).toContain('taka szczęśliwa');
    expect(friendLines(boy, sea).join(' ')).toContain('taki szczęśliwy');
    expect(friendLines(boy, base()).join(' ')).toContain('Sam bym stamtąd nie wyszedł');
  });

  it('notices the animals and the place', () => {
    expect(friendLines(boy, base({ place: 'mountains', near: 'marmot' })).join(' ')).toContain('Świstak');
    expect(friendLines(boy, base({ place: 'village', near: 'chicken' })).join(' ')).toContain('Pestce');
  });

  it('talks about the snow, the sky islands and the girl\'s own little dragon', () => {
    const all = friendLines(girl, base({ winter: true, rainbow: false, baby: 'Malinka', islands: { ...base().islands, festival: true } })).join(' ');
    expect(all).toContain('bałwana');
    expect(all).toContain('tęczowych piór');
    expect(all).toContain('Malinka');
  });

  it('never repeats the same line twice in a row', () => {
    const r = rng(4);
    let last: string | null = null;
    for (let i = 0; i < 50; i++) {
      const l = pickFriendLine(girl, base({ place: 'jungle' }), last, r);
      expect(l).not.toBe(last);
      last = l;
    }
  });
});

describe('music for each place', () => {
  it('plays the village, jungle and mountain tunes in the right places', async () => {
    const { placeMood } = await import('../../src/interaction/islandAmbience');
    const { JUNGLE } = await import('../../src/world/jungle');
    const { ALPINE } = await import('../../src/world/alpine');
    expect(placeMood(...JUNGLE.village)).toBe('village');
    expect(placeMood(JUNGLE.centre[0] - 60, JUNGLE.centre[1] - 60)).toBe('jungle');
    expect(placeMood(...ALPINE.meadow)).toBe('mountains');
    expect(placeMood(0, 300)).toBe('explore');
  });
});
