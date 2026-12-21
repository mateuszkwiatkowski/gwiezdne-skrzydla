import { TREASURES } from './treasures';
import { BABY_PALETTES } from '../dragon/DragonMaterials';
import type { AlbumFun } from '../ui/albumFun';
import type { Adventure } from './Adventure';
import { FEATHERS } from './feathers';
import { DRAGON_IDS } from './IslandQuest';
import { PHOTO_SUBJECTS } from './PhotoCamera';
import { SEA_CREATURES } from './sea';
import { T } from '../ui/strings';

/** What the album shows about the newer adventures. */
export function funAlbum(a: Adventure): AlbumFun {
  const f = a.d.save.data.fun;
  const egg = f.egg;
  return {
    winter: a.d.world.winter.on,
    giftsGiven: f.gifts.given.length,
    giftsTotal: DRAGON_IDS.length,
    snowmen: f.snowmen,
    baby: egg.stage === 'hatched' ? { name: egg.name, palette: BABY_PALETTES[egg.palette].palette, days: egg.days } : null,
    eggFound: egg.stage !== 'hidden',
    feathers: FEATHERS.map((ft, i) => ({ color: ft.color, found: f.feathers.includes(i) })),
    rainbow: f.rainbow,
    hideSeek: f.hideSeek,
    rings: f.rings,
    sea: SEA_CREATURES.map((c) => ({ icon: T.fun.sea.icons[c], name: T.fun.sea.names[c], seen: f.sea.seen.includes(c) })),
    caught: f.sea.caught,
    tricks: f.tricks,
    baths: f.baths,
    treasures: f.treasures.length,
    stars: f.stars.map((c) => c.name),
    treasuresTotal: TREASURES.length,
    photos: Object.entries(PHOTO_SUBJECTS).map(([key, s]) => ({ key, label: a.fun.photo.label(key), icon: s.icon, img: f.photos[key] ?? null })),
  };
}
