/**
 * The sound of each place: the right music while walking (village, jungle, mountains or the main
 * island), rain, cave drips and gulls, the harbour bell that rings now and then, and the
 * mountain waterfall.
 */
import type { MusicMood } from '../audio/Music';
import { nearestIsland, zoneAtWorld } from '../world/archipelago';
import type { Adventure } from './Adventure';

/** Walking music for where the girl is. Pure (positions only). */
export function placeMood(x: number, z: number): MusicMood {
  if (zoneAtWorld(x, z)?.id === 'village') return 'village';
  const isl = nearestIsland(x, z);
  if (Math.hypot(x - isl.centre[0], z - isl.centre[1]) > isl.half * 0.95) return 'explore';
  return isl.id === 'jungle' ? 'jungle' : isl.id === 'alpine' ? 'mountains' : 'explore';
}

/** Moods that only depend on the place (story scenes use their own and are left alone). */
const PLACE_MOODS: readonly MusicMood[] = ['explore', 'village', 'jungle', 'mountains'];

export class IslandAmbience {
  private bellTimer = 20;

  constructor(private a: Adventure) {}

  /** Ring the harbour bell (`strikes` times), loudness by distance. */
  ringBell(strikes = 1): void {
    const { world, audio, camera } = this.a.d;
    world.village.ringBell();
    const d = world.village.bellPos.distanceTo(camera.position);
    if (d < 260) audio.islands?.harbourBell(strikes, Math.max(0.15, 1 - d / 260));
  }

  update(dt: number): void {
    const a = this.a;
    const { world, audio, dragon, player } = a.d;
    const p = a.isRiding ? dragon.position : player.position;
    if (a.mode === 'walk' && !world.underground && PLACE_MOODS.includes(audio.mood)) {
      const want = placeMood(p.x, p.z);
      if (want !== audio.mood) audio.setMood(want);
    }
    const sfx = audio.islands;
    if (sfx) {
      const v = world.village.bellPos;
      const fall = world.features.alpineFall;
      sfx.update(dt, {
        rain: world.weather.rainAmount,
        cave: world.underground,
        gulls: Math.hypot(p.x - v.x, p.z - v.z) < 160 ? 0.8 : 0,
        fall: fall && !world.underground ? Math.max(0, 1 - p.distanceTo(fall) / 90) : 0,
      });
    }
    // The harbour bell strikes now and then while the girl is around the village.
    this.bellTimer -= dt;
    if (this.bellTimer <= 0) {
      this.bellTimer = 70 + Math.random() * 50;
      if (world.village.bellPos.distanceTo(p) < 200 && !world.underground) this.ringBell(2);
    }
  }
}
