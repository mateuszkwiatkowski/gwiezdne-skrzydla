/** Mikołajki: one gift for every dragon, hidden around the islands. Pure logic, unit tested. */
import { T } from '../ui/strings';
import { DRAGON_IDS, type DragonId } from './IslandQuest';

const ICONS: Record<DragonId, string> = { wegielek: '⭐', kropka: '🔔', pestka: '🐟', kropelka: '🦆', wicherek: '🪁', spioszek: '💤', perelka: '🐚', bursztyn: '🥁' };

/** What each dragon finds in its parcel (the words are in `T.presents`), with an emoji. */
export const PRESENTS = Object.fromEntries(DRAGON_IDS.map((id) => [id, { what: T.presents[id], icon: ICONS[id] }])) as Record<DragonId, { what: string; icon: string }>;

export class Gifts {
  readonly found = new Set<DragonId>();
  readonly given = new Set<DragonId>();

  constructor(s?: { found: DragonId[]; given: DragonId[] }) {
    for (const id of s?.found ?? []) this.found.add(id);
    for (const id of s?.given ?? []) if (this.found.has(id)) this.given.add(id);
  }

  /** Picked up, not yet given. */
  get carrying(): DragonId[] {
    return DRAGON_IDS.filter((id) => this.found.has(id) && !this.given.has(id));
  }

  /** Still lying somewhere. */
  get hidden(): DragonId[] {
    return DRAGON_IDS.filter((id) => !this.found.has(id));
  }

  get allGiven(): boolean {
    return this.given.size === DRAGON_IDS.length;
  }

  pick(id: DragonId): boolean {
    if (this.found.has(id)) return false;
    this.found.add(id);
    return true;
  }

  /** Give the dragon its gift (only if the girl has it with her). */
  give(id: DragonId): boolean {
    if (!this.found.has(id) || this.given.has(id)) return false;
    this.given.add(id);
    return true;
  }

  snapshot(): { found: DragonId[]; given: DragonId[] } {
    return { found: DRAGON_IDS.filter((id) => this.found.has(id)), given: DRAGON_IDS.filter((id) => this.given.has(id)) };
  }
}
