import { describe, expect, it } from 'vitest';
import { HATCH_IDS, Quest } from '../../src/interaction/Quest';
import { migrate } from '../../src/save/SaveSystem';

describe('family quest', () => {
  it('starts with everyone hidden and points to the beach first', () => {
    const q = new Quest(30);
    expect(q.found).toEqual([]);
    expect(q.next).toBe('kropka');
    expect(q.finalePending).toBe(false);
  });

  it('befriends each hatchling with its own simple action', () => {
    const q = new Quest(30);
    q.interact('kropka', false);
    expect(q.isFound('kropka')).toBe(true);

    // Pestka is hungry: petting only tells us so, a fish does it.
    expect(q.action('pestka', false)).toBe('pet');
    q.interact('pestka', false);
    expect(q.take().map((e) => e.kind)).toContain('hungry');
    expect(q.isFound('pestka')).toBe(false);
    expect(q.action('pestka', true)).toBe('feed');
    q.interact('pestka', true);
    expect(q.isFound('pestka')).toBe(true);

    // Kropelka pops out when the girl comes close; no button.
    expect(q.action('kropelka', false)).toBeNull();
    q.reveal('kropelka');
    expect(q.isFound('kropelka')).toBe(true);

    // Wicherek needs encouragement, then a flight together.
    q.tookOffNear('wicherek');
    expect(q.isFound('wicherek')).toBe(false);
    q.interact('wicherek', false);
    expect(q.state.get('wicherek')).toBe('ready');
    expect(q.action('wicherek', false)).toBeNull();
    q.tookOffNear('wicherek');
    expect(q.isFound('wicherek')).toBe(true);

    // Śpioszek wakes up with a gentle touch or a call.
    q.call('spioszek');
    expect(q.allFound).toBe(true);
    const kinds = q.take().map((e) => e.kind);
    expect(kinds).toContain('family');
    expect(q.finalePending).toBe(true);
    q.finishFinale();
    expect(q.finalePending).toBe(false);
    expect(q.whiteSeen).toBe(true);
    expect(q.next).toBeNull();
  });

  it('can be done in any order and never twice', () => {
    const q = new Quest(30);
    q.interact('spioszek', false);
    q.interact('spioszek', false);
    expect(q.take().filter((e) => e.kind === 'found')).toHaveLength(1);
    expect(q.next).toBe('kropka');
  });

  it('counts star shards once each and celebrates the last one', () => {
    const q = new Quest(3);
    q.collectShard(0);
    q.collectShard(0);
    q.collectShard(7);
    q.collectShard(1);
    expect(q.shards.size).toBe(2);
    q.collectShard(2);
    const kinds = q.take().map((e) => e.kind);
    expect(kinds.filter((k) => k === 'shard')).toHaveLength(3);
    expect(kinds).toContain('allShards');
  });

  it('round-trips through a snapshot and the save migration', () => {
    const q = new Quest(30);
    q.interact('kropka', false);
    q.seeWhite();
    q.collectShard(4);
    q.introduced = true;
    const restored = new Quest(30, migrate({ quest: q.snapshot() }).quest);
    expect(restored.found).toEqual(['kropka']);
    expect(restored.whiteSeen).toBe(true);
    expect(restored.introduced).toBe(true);
    expect([...restored.shards]).toEqual([4]);
  });

  it('upgrades v2 saves and drops junk', () => {
    const m = migrate({ tamingStage: 'done', quest: { found: ['kropka', 'smok', 'kropka'], shards: [1, 1, -2, 'x', 3.5] } });
    expect(m.quest.found).toEqual(['kropka']);
    expect(m.quest.shards).toEqual([1]);
    expect(migrate({ tamingStage: 'done' }).quest.found).toEqual([]);
    expect(migrate({}).settings.whiteName).toBe('Perełka');
    expect(HATCH_IDS).toHaveLength(5);
  });
});
