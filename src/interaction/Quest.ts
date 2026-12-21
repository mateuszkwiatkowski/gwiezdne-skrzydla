/**
 * "Rodzina Węgielka": after the first flight the girl looks for five little dragons hidden around
 * the island, and finally Perełka (the white dragon) comes home. Pure logic, no DOM/WebGL.
 * Nothing can fail: every step can be retried, nothing is timed.
 */
import { T } from '../ui/strings';

export type HatchId = 'kropka' | 'pestka' | 'kropelka' | 'wicherek' | 'spioszek';

/** What the girl has to do to befriend a hatchling. */
export type HatchNeed = 'pet' | 'feed' | 'reveal' | 'flyWith' | 'wake';

export type HatchState = 'hidden' | 'ready' | 'found';

export interface HatchDef {
  id: HatchId;
  name: string;
  need: HatchNeed;
  zone: 'beach' | 'valley' | 'lagoon' | 'cliffs' | 'glade';
  palette: 'kropka' | 'pestka' | 'kropelka' | 'wicherek' | 'spioszek';
}

/** In the order the guide points to them (nearest to farthest from the beach). */
export const HATCHLINGS: readonly HatchDef[] = [
  { id: 'kropka', name: T.names.kropka, need: 'pet', zone: 'beach', palette: 'kropka' },
  { id: 'pestka', name: T.names.pestka, need: 'feed', zone: 'valley', palette: 'pestka' },
  { id: 'kropelka', name: T.names.kropelka, need: 'reveal', zone: 'lagoon', palette: 'kropelka' },
  { id: 'wicherek', name: T.names.wicherek, need: 'flyWith', zone: 'cliffs', palette: 'wicherek' },
  { id: 'spioszek', name: T.names.spioszek, need: 'wake', zone: 'glade', palette: 'spioszek' },
];

export const HATCH_IDS = HATCHLINGS.map((h) => h.id);

export function hatchDef(id: HatchId): HatchDef {
  return HATCHLINGS.find((h) => h.id === id)!;
}

export type QuestEvent =
  | { kind: 'found'; id: HatchId }
  | { kind: 'hungry'; id: HatchId }
  | { kind: 'brave'; id: HatchId }
  | { kind: 'family' }
  | { kind: 'whiteSeen' }
  | { kind: 'shard'; index: number; total: number }
  | { kind: 'allShards' };

/** The ✋ button action offered next to a hidden hatchling. */
export type HatchAction = 'pet' | 'feed' | 'encourage' | 'wake' | null;

export interface QuestSnapshot {
  found: HatchId[];
  whiteSeen: boolean;
  introduced: boolean;
  finale: boolean;
  shards: number[];
}

export class Quest {
  readonly state = new Map<HatchId, HatchState>();
  whiteSeen = false;
  introduced = false;
  /** The homecoming scene has been played. */
  finale = false;
  readonly shards = new Set<number>();
  readonly events: QuestEvent[] = [];

  constructor(
    readonly shardCount: number,
    snap?: Partial<QuestSnapshot>,
  ) {
    for (const id of HATCH_IDS) this.state.set(id, snap?.found?.includes(id) ? 'found' : 'hidden');
    this.whiteSeen = snap?.whiteSeen ?? false;
    this.introduced = snap?.introduced ?? false;
    this.finale = snap?.finale ?? false;
    for (const i of snap?.shards ?? []) if (i >= 0 && i < shardCount) this.shards.add(i);
  }

  snapshot(): QuestSnapshot {
    return {
      found: this.found,
      whiteSeen: this.whiteSeen,
      introduced: this.introduced,
      finale: this.finale,
      shards: [...this.shards].sort((a, b) => a - b),
    };
  }

  get found(): HatchId[] {
    return HATCH_IDS.filter((id) => this.state.get(id) === 'found');
  }

  isFound(id: HatchId): boolean {
    return this.state.get(id) === 'found';
  }

  get allFound(): boolean {
    return this.found.length === HATCH_IDS.length;
  }

  /** All five found, but the homecoming scene hasn't happened yet. */
  get finalePending(): boolean {
    return this.allFound && !this.finale;
  }

  /** The hatchling the guide points to: the first one not yet found. */
  get next(): HatchId | null {
    return HATCH_IDS.find((id) => this.state.get(id) !== 'found') ?? null;
  }

  /** Which ✋ action applies next to a hidden hatchling. */
  action(id: HatchId, carryingFish: boolean): HatchAction {
    const s = this.state.get(id);
    if (s === 'found') return null;
    switch (hatchDef(id).need) {
      case 'pet':
        return 'pet';
      case 'feed':
        return carryingFish ? 'feed' : 'pet';
      case 'flyWith':
        return s === 'ready' ? null : 'encourage';
      case 'wake':
        return 'wake';
      case 'reveal':
        return null;
    }
  }

  /** The girl used the ✋ button next to a hidden hatchling. */
  interact(id: HatchId, carryingFish: boolean): void {
    const a = this.action(id, carryingFish);
    if (!a) return;
    const need = hatchDef(id).need;
    if (need === 'feed' && a === 'pet') {
      this.events.push({ kind: 'hungry', id });
      return;
    }
    if (need === 'flyWith') {
      this.state.set(id, 'ready');
      this.events.push({ kind: 'brave', id });
      return;
    }
    this.markFound(id);
  }

  /** The girl came close enough to a hiding hatchling that pops out by itself. */
  reveal(id: HatchId): void {
    if (hatchDef(id).need === 'reveal' && this.state.get(id) === 'hidden') this.markFound(id);
  }

  /** The girl took off on Węgielek near this hatchling. */
  tookOffNear(id: HatchId): void {
    if (this.state.get(id) === 'ready') this.markFound(id);
  }

  /** Waking by calling works too (the 📣 button). */
  call(id: HatchId): void {
    if (hatchDef(id).need === 'wake' && this.state.get(id) === 'hidden') this.markFound(id);
  }

  private markFound(id: HatchId): void {
    this.state.set(id, 'found');
    this.events.push({ kind: 'found', id });
    if (this.allFound && !this.finale) this.events.push({ kind: 'family' });
  }

  seeWhite(): void {
    if (this.whiteSeen) return;
    this.whiteSeen = true;
    this.events.push({ kind: 'whiteSeen' });
  }

  finishFinale(): void {
    this.finale = true;
    this.whiteSeen = true;
  }

  collectShard(i: number): void {
    if (i < 0 || i >= this.shardCount || this.shards.has(i)) return;
    this.shards.add(i);
    this.events.push({ kind: 'shard', index: i, total: this.shards.size });
    if (this.shards.size === this.shardCount) this.events.push({ kind: 'allShards' });
  }

  get allShards(): boolean {
    return this.shards.size === this.shardCount;
  }

  /** Drain events (the director handles them once). */
  take(): QuestEvent[] {
    const e = this.events.slice();
    this.events.length = 0;
    return e;
  }
}
