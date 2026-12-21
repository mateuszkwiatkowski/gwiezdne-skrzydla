/**
 * Treasures hidden around the islands: things for the dragons to wear (a flower crown, a bow…)
 * and things to make the dragon's den cosy (a shell, a lantern…). Pure data and logic.
 */

export type WearId = 'crown' | 'bow' | 'hat' | 'star' | 'necklace' | 'flower';
export type DecoId = 'shell' | 'crystal' | 'lantern' | 'cushion' | 'flowers' | 'starlamp';
export type TreasureId = WearId | DecoId;

export interface TreasureDef {
  id: TreasureId;
  kind: 'wear' | 'deco';
  /** The zone it is hidden in, and where in it (angle from the zone's centre, fraction of its radius). */
  zone: string;
  angle: number;
  dist: number;
}

export const WEAR_IDS: WearId[] = ['crown', 'bow', 'hat', 'star', 'necklace', 'flower'];
export const DECO_IDS: DecoId[] = ['shell', 'crystal', 'lantern', 'cushion', 'flowers', 'starlamp'];

export const TREASURES: TreasureDef[] = [
  { id: 'shell', kind: 'deco', zone: 'beach', angle: 2.4, dist: 0.55 },
  { id: 'flower', kind: 'wear', zone: 'valley', angle: 4.0, dist: 0.5 },
  { id: 'crown', kind: 'wear', zone: 'glade', angle: 1.0, dist: 0.45 },
  { id: 'necklace', kind: 'wear', zone: 'lagoon', angle: 0.8, dist: 0.75 },
  { id: 'star', kind: 'wear', zone: 'cliffs', angle: 3.6, dist: 0.4 },
  { id: 'flowers', kind: 'deco', zone: 'valley', angle: 1.2, dist: 0.6 },
  { id: 'bow', kind: 'wear', zone: 'jungle', angle: 5.2, dist: 0.35 },
  { id: 'lantern', kind: 'deco', zone: 'village', angle: 2.0, dist: 0.5 },
  { id: 'cushion', kind: 'deco', zone: 'village', angle: 4.4, dist: 0.6 },
  { id: 'hat', kind: 'wear', zone: 'meadow', angle: 0.4, dist: 0.5 },
  { id: 'crystal', kind: 'deco', zone: 'lake', angle: 3.0, dist: 1.15 },
  { id: 'starlamp', kind: 'deco', zone: 'cliffs', angle: 0.6, dist: 0.6 },
];

export const isWear = (id: string): id is WearId => (WEAR_IDS as string[]).includes(id);
export const isDeco = (id: string): id is DecoId => (DECO_IDS as string[]).includes(id);

/** Places in the den for decorations. */
export const DEN_SLOTS = 6;

/**
 * Tapping a place in the den: the next found decoration that isn't already somewhere else in the
 * den (after the one there now); an empty place after the last one, so it can be cleared too.
 */
export function nextDeco(found: readonly string[], placed: readonly (DecoId | null)[], slot: number): DecoId | null {
  const here = placed[slot];
  const free = DECO_IDS.filter((d) => found.includes(d) && (d === here || !placed.includes(d)));
  if (!free.length) return null;
  const i = here ? free.indexOf(here) : -1;
  return i + 1 < free.length ? free[i + 1] : here ? null : free[0];
}

/** Every dragon that can wear something: the family, by id, and the girl's own little dragon. */
export type WearerId = string;
