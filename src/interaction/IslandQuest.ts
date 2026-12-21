import { cleanName } from '../core/text';
/**
 * "Wyspy za morzem": the jungle village with the fisherman's riddles and the fish basket,
 * feeding every dragon ("Smocza uczta"), the crystal caves under the mountains, the friend
 * who got lost there, and the lighthouse festival. Pure logic, no DOM/WebGL. Nothing is timed,
 * nothing can be lost, any order works.
 */
import { HATCH_IDS, type HatchId } from './Quest';

export type DragonId = 'wegielek' | HatchId | 'perelka' | 'bursztyn';
export const DRAGON_IDS: readonly DragonId[] = ['wegielek', ...HATCH_IDS, 'perelka', 'bursztyn'];

export const CRYSTAL_COUNT = 4;

export interface Friend {
  girl: boolean;
  name: string;
}

export interface IslandSnapshot {
  /** Fish in the girl's basket (from the fisherman). */
  fish: number;
  /** Dragons fed at least once with a fish from the basket. */
  fed: DragonId[];
  feast: boolean;
  puzzleLevel: number | null;
  solved: number;
  villageFound: boolean;
  metFisher: boolean;
  crystals: number[];
  friendFreed: boolean;
  lightCrystal: boolean;
  festival: boolean;
  friend: Friend | null;
}

export type IslandEvent =
  | { kind: 'fish'; total: number }
  | { kind: 'fed'; id: DragonId; first: boolean }
  | { kind: 'feast' }
  | { kind: 'village' }
  | { kind: 'crystal'; index: number; total: number }
  | { kind: 'allCrystals' }
  | { kind: 'friendFreed' }
  | { kind: 'lightCrystal' }
  | { kind: 'festival' };

const GIRLS = ['Zosia', 'Hania', 'Ola', 'Lena', 'Maja', 'Julka'];
const BOYS = ['Staś', 'Antek', 'Kuba', 'Franek', 'Jaś', 'Tymek'];

/** A friend with a random gender and a fitting name, so every adventure is a little different. */
export function pickFriend(r: () => number = Math.random): Friend {
  const girl = r() < 0.5;
  const names = girl ? GIRLS : BOYS;
  return { girl, name: names[Math.floor(r() * names.length)] };
}

export function defaultIslands(): IslandSnapshot {
  return {
    fish: 0,
    fed: [],
    feast: false,
    puzzleLevel: null,
    solved: 0,
    villageFound: false,
    metFisher: false,
    crystals: [],
    friendFreed: false,
    lightCrystal: false,
    festival: false,
    friend: null,
  };
}

/** Validate whatever came from storage. Never throws. */
export function migrateIslands(raw: unknown): IslandSnapshot {
  const d = defaultIslands();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const bool = (v: unknown) => v === true;
  const f = r.friend as Record<string, unknown> | null | undefined;
  const friend: Friend | null =
    f && typeof f === 'object' && typeof f.girl === 'boolean' && cleanName(f.name)
      ? { girl: f.girl, name: cleanName(f.name) }
      : null;
  return {
    fish: typeof r.fish === 'number' && Number.isFinite(r.fish) ? Math.max(0, Math.min(99, Math.floor(r.fish))) : 0,
    fed: Array.isArray(r.fed) ? DRAGON_IDS.filter((id) => (r.fed as unknown[]).includes(id)) : [],
    feast: bool(r.feast),
    puzzleLevel: typeof r.puzzleLevel === 'number' && r.puzzleLevel >= 1 && r.puzzleLevel <= 6 ? r.puzzleLevel : null,
    solved: typeof r.solved === 'number' && r.solved >= 0 ? Math.floor(r.solved) : 0,
    villageFound: bool(r.villageFound),
    metFisher: bool(r.metFisher),
    crystals: Array.isArray(r.crystals)
      ? [...new Set(r.crystals.filter((i): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < CRYSTAL_COUNT))].sort()
      : [],
    friendFreed: bool(r.friendFreed),
    lightCrystal: bool(r.lightCrystal),
    festival: bool(r.festival),
    friend,
  };
}

export class IslandQuest {
  s: IslandSnapshot;
  readonly events: IslandEvent[] = [];

  constructor(snap?: IslandSnapshot) {
    this.s = snap ? structuredClone(snap) : defaultIslands();
  }

  snapshot(): IslandSnapshot {
    return structuredClone(this.s);
  }

  /** The friend is picked the first time anyone talks about them, then stays the same. */
  friend(r: () => number = Math.random): Friend {
    return (this.s.friend ??= pickFriend(r));
  }

  findVillage(): void {
    if (this.s.villageFound) return;
    this.s.villageFound = true;
    this.events.push({ kind: 'village' });
  }

  /** A riddle solved: one more fish in the basket. */
  reward(): void {
    this.s.fish++;
    this.s.solved++;
    this.events.push({ kind: 'fish', total: this.s.fish });
  }

  /** The dragon caught a fish skimming the sea: one more in the basket. */
  catchFish(): void {
    this.s.fish = Math.min(99, this.s.fish + 1);
    this.events.push({ kind: 'fish', total: this.s.fish });
  }

  get hasFish(): boolean {
    return this.s.fish > 0;
  }

  /** Feed a dragon from the basket. Returns false when the basket is empty. */
  feed(id: DragonId): boolean {
    if (this.s.fish <= 0) return false;
    this.s.fish--;
    this.markFed(id);
    return true;
  }

  /** Take one fish from the basket for someone outside the family list (the girl's own little dragon). */
  spendFish(): boolean {
    if (this.s.fish <= 0) return false;
    this.s.fish--;
    return true;
  }

  /** A dragon got a fish from somewhere else (a story basket): it still counts for the feast. */
  noteFed(id: DragonId): void {
    this.markFed(id);
  }

  private markFed(id: DragonId): void {
    const first = !this.s.fed.includes(id);
    if (first) this.s.fed.push(id);
    this.events.push({ kind: 'fed', id, first });
    if (!this.s.feast && DRAGON_IDS.every((d) => this.s.fed.includes(d))) {
      this.s.feast = true;
      this.events.push({ kind: 'feast' });
    }
  }

  isFed(id: DragonId): boolean {
    return this.s.fed.includes(id);
  }

  wakeCrystal(i: number): void {
    if (i < 0 || i >= CRYSTAL_COUNT || this.s.crystals.includes(i)) return;
    this.s.crystals.push(i);
    this.s.crystals.sort();
    this.events.push({ kind: 'crystal', index: i, total: this.s.crystals.length });
    if (this.s.crystals.length === CRYSTAL_COUNT) this.events.push({ kind: 'allCrystals' });
  }

  get allCrystals(): boolean {
    return this.s.crystals.length === CRYSTAL_COUNT;
  }

  /** The friend can only be reached once every crystal shines. */
  freeFriend(): void {
    if (this.s.friendFreed || !this.allCrystals) return;
    this.s.friendFreed = true;
    this.events.push({ kind: 'friendFreed' });
  }

  takeLightCrystal(): void {
    if (this.s.lightCrystal || !this.s.friendFreed) return;
    this.s.lightCrystal = true;
    this.events.push({ kind: 'lightCrystal' });
  }

  /** The festival waits for both: the Light Crystal and a visit to the village. */
  get festivalReady(): boolean {
    return this.s.lightCrystal && this.s.villageFound && !this.s.festival;
  }

  finishFestival(): void {
    if (this.s.festival) return;
    this.s.festival = true;
    this.events.push({ kind: 'festival' });
  }

  take(): IslandEvent[] {
    const e = this.events.slice();
    this.events.length = 0;
    return e;
  }
}
