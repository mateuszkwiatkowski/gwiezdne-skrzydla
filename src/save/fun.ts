import { cleanName } from '../core/text';
/**
 * Save data of everything added after the island adventure (save v5): winter gifts and snowmen,
 * the dragon egg and the girl's own little dragon, the sky islands' rainbow feathers, the games
 * and the photo album. Validated and upgraded like the rest of the save.
 */
import { DRAGON_IDS, type DragonId } from '../interaction/IslandQuest';
import { SEA_CREATURES, type SeaCreature } from '../interaction/sea';
import { DEN_SLOTS, isDeco, isWear, TREASURES, type DecoId, type TreasureId, type WearId } from '../interaction/treasures';
import { type Link, type MyConstellation, REGIONS, type Star, STARS_PER_REGION } from '../interaction/starDrawing';

export type EggStage = 'hidden' | 'carried' | 'warming' | 'hatched';

export interface EggSave {
  stage: EggStage;
  /** 0..1 warmth gathered by the fire. */
  warmth: number;
  /** Chosen colours (index into the baby palettes). */
  palette: number;
  name: string;
  /** Different days played since hatching (the little one grows a bit each day). */
  days: number;
  /** The last day counted (YYYY-MM-DD). */
  lastDay: string;
  /** Has been told it can fly by itself. */
  flies: boolean;
}

export interface FunSnapshot {
  gifts: { found: DragonId[]; given: DragonId[] };
  snowmen: number;
  egg: EggSave;
  /** Rainbow feathers found on the sky islands (indices). */
  feathers: number[];
  rainbow: boolean;
  /** Times the girl has seen Santa's sleigh fly over (winter evenings). */
  santaSeen: number;
  /** The girl's own present from Santa (Christmas time): not yet, under the tree, opened. */
  santaGift: 'none' | 'waiting' | 'opened';
  /** Rounds of hide-and-seek and ring flights played (no scores, just for the album). */
  hideSeek: number;
  rings: number;
  /** Photo thumbnails by subject (small JPEG data URLs). */
  photos: Record<string, string>;
  /** Who was met at sea, and fish the dragon caught skimming the waves. */
  sea: { seen: SeaCreature[]; caught: number };
  /** Tricks flown in the air (loops, barrel rolls). */
  tricks: number;
  /** Baths in the lagoon (scrubbed and brushed). */
  baths: number;
  /** Treasures found around the islands, what lies on each place in the den, and who wears what. */
  treasures: TreasureId[];
  den: (DecoId | null)[];
  worn: Record<string, WearId>;
  /** Constellations the girl drew in the night sky. */
  stars: MyConstellation[];
}

export function defaultEgg(): EggSave {
  return { stage: 'hidden', warmth: 0, palette: 0, name: '', days: 0, lastDay: '', flies: false };
}

export function defaultFun(): FunSnapshot {
  return { gifts: { found: [], given: [] }, snowmen: 0, egg: defaultEgg(), feathers: [], rainbow: false, santaSeen: 0, santaGift: 'none', hideSeek: 0, rings: 0, photos: {}, sea: { seen: [], caught: 0 }, tricks: 0, baths: 0, treasures: [], den: Array(DEN_SLOTS).fill(null), worn: {}, stars: [] };
}

const ids = (v: unknown): DragonId[] => (Array.isArray(v) ? DRAGON_IDS.filter((id) => (v as unknown[]).includes(id)) : []);
const count = (v: unknown, max = 9999): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

/** At most this many photos are kept (thumbnails are about 10 KB each). */
export const MAX_PHOTOS = 24;

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Drawn constellations: one per patch of sky, stars as [azimuth, elevation], lines between them. */
function migrateStars(raw: unknown): MyConstellation[] {
  if (!Array.isArray(raw)) return [];
  const out: MyConstellation[] = [];
  for (const c of raw.slice(0, REGIONS)) {
    if (!c || typeof c !== 'object') continue;
    const o = c as Record<string, unknown>;
    const stars = Array.isArray(o.stars) ? o.stars.filter((s): s is Star => Array.isArray(s) && s.length === 2 && finite(s[0]) && finite(s[1])).slice(0, STARS_PER_REGION) : [];
    const links = Array.isArray(o.links)
      ? o.links.filter((l): l is Link => Array.isArray(l) && l.length === 2 && l.every((i) => Number.isInteger(i) && i >= 0 && i < stars.length))
      : [];
    const region = Number.isInteger(o.region) ? (o.region as number) : -1;
    if (region < 0 || region >= REGIONS || links.length < 1 || out.some((x) => x.region === region)) continue;
    out.push({ region, stars, links, name: cleanName(o.name) || '⭐' });
  }
  return out;
}

export function migrateFun(raw: unknown): FunSnapshot {
  const base = defaultFun();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const g = (r.gifts ?? {}) as Record<string, unknown>;
  const found = ids(g.found);
  const given = ids(g.given).filter((id) => found.includes(id));
  const e = (r.egg ?? {}) as Record<string, unknown>;
  const stage = (['hidden', 'carried', 'warming', 'hatched'] as const).includes(e.stage as EggStage) ? (e.stage as EggStage) : 'hidden';
  const egg: EggSave = {
    // Carrying the egg is not saved mid-way: it waits by the fire (or where it was found).
    stage,
    warmth: typeof e.warmth === 'number' && Number.isFinite(e.warmth) ? Math.max(0, Math.min(1, e.warmth)) : 0,
    palette: count(e.palette, 5),
    name: cleanName(e.name),
    days: count(e.days, 365),
    lastDay: typeof e.lastDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.lastDay) ? e.lastDay : '',
    flies: e.flies === true,
  };
  const sea = (r.sea ?? {}) as Record<string, unknown> & { seen?: unknown[] };
  const treasures = TREASURES.map((t) => t.id).filter((id) => Array.isArray(r.treasures) && r.treasures.includes(id));
  const photos: Record<string, string> = {};
  if (r.photos && typeof r.photos === 'object') {
    for (const [k, v] of Object.entries(r.photos as Record<string, unknown>).slice(0, MAX_PHOTOS)) {
      if (typeof v === 'string' && v.startsWith('data:image/') && v.length < 60_000 && k.length < 30) photos[k] = v;
    }
  }
  return {
    gifts: { found, given },
    snowmen: count(r.snowmen),
    egg,
    feathers: Array.isArray(r.feathers) ? [...new Set(r.feathers.filter((i): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 20))] : [],
    rainbow: r.rainbow === true,
    santaSeen: count(r.santaSeen),
    santaGift: r.santaGift === 'waiting' || r.santaGift === 'opened' ? r.santaGift : 'none',
    hideSeek: count(r.hideSeek),
    rings: count(r.rings),
    photos,
    sea: { seen: SEA_CREATURES.filter((c) => Array.isArray(sea.seen) && sea.seen.includes(c)), caught: count(sea.caught) },
    tricks: count(r.tricks),
    baths: count(r.baths),
    treasures,
    den: Array.from({ length: DEN_SLOTS }, (_, i) => {
      const d = Array.isArray(r.den) ? r.den[i] : null;
      return typeof d === 'string' && isDeco(d) && treasures.includes(d) ? d : null;
    }).map((d, i, all) => (d && all.indexOf(d) === i ? d : null)),
    worn: Object.fromEntries(
      Object.entries((r.worn ?? {}) as Record<string, unknown>).filter(
        ([k, v]) => (k === 'baby' || (DRAGON_IDS as readonly string[]).includes(k)) && typeof v === 'string' && isWear(v) && treasures.includes(v),
      ),
    ) as Record<string, WearId>,
    stars: migrateStars(r.stars),
  };
}
