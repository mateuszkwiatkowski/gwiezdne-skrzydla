/** Where the guide arrow points for the island adventure, and what the album shows about it. */
import { Vector3 } from 'three';
import { PALETTES } from '../dragon/DragonMaterials';
import type { AlbumIslands } from '../ui/Album';
import { T } from '../ui/strings';
import { JUNGLE } from '../world/jungle';
import { CRYSTALS, FRIEND_SPOT } from '../world/caves';
import { VILLAGE } from '../village/villageLayout';
import type { Adventure } from './Adventure';
import type { IslandDirector } from './IslandDirector';
import { CRYSTAL_COUNT, DRAGON_IDS } from './IslandQuest';

const target = new Vector3();

export function islandGuide(isl: IslandDirector, a: Adventure): { pos: Vector3; icon: string } | null {
  const q = isl.quest.s;
  const { world } = a.d;
  if (world.underground) {
    const next = CRYSTALS.findIndex((_, i) => !q.crystals.includes(i));
    if (next >= 0) return { pos: target.set(CRYSTALS[next][0], 0, CRYSTALS[next][1]), icon: '💎' };
    if (!q.friendFreed) return { pos: target.set(FRIEND_SPOT[0], 0, FRIEND_SPOT[1]), icon: '👋' };
    if (!q.lightCrystal) return { pos: target.copy(world.cave.lightPos), icon: '🌟' };
    return null;
  }
  if (q.lightCrystal && !q.festival) {
    // Hidden until found: point at the jungle island, not straight at the village.
    if (!q.villageFound) return { pos: target.set(JUNGLE.centre[0], 0, JUNGLE.centre[1]), icon: '🌴' };
    return { pos: target.set(VILLAGE.firePit.x, 0, VILLAGE.firePit.z), icon: '🏮' };
  }
  if (!q.villageFound) {
    const p = a.focus;
    const near = Math.hypot(p.x - JUNGLE.centre[0], p.z - JUNGLE.centre[1]) < 300;
    return near ? null : { pos: target.set(JUNGLE.centre[0], 0, JUNGLE.centre[1]), icon: '🌴' };
  }
  if (!q.metFisher) return { pos: target.set(VILLAGE.fisher.x, 0, VILLAGE.fisher.z), icon: '🎣' };
  if (!q.friendFreed) return { pos: target.copy(world.cave.mouthOut), icon: '💎' };
  return null;
}

export function islandAlbum(isl: IslandDirector, a: Adventure): AlbumIslands {
  const q = isl.quest.s;
  const s = a.d.save.data.settings;
  const friend = isl.friendInfo();
  return {
    village: q.villageFound,
    fishermanMet: q.metFisher,
    crystals: q.crystals.length,
    crystalTotal: CRYSTAL_COUNT,
    friend: q.friendFreed ? friend.name : null,
    friendGirl: friend.girl,
    amber: { name: s.amberName, palette: PALETTES.amber, found: q.friendFreed, where: T.places.cave ?? '', icon: '💎' },
    fed: DRAGON_IDS.filter((id) => q.fed.includes(id)).length,
    fedTotal: DRAGON_IDS.length,
    feast: q.feast,
    festival: q.festival,
  };
}
