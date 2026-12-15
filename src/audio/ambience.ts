import type { Vector3 } from 'three';
import type { World } from '../world/World';
import type { AudioEngine } from './AudioEngine';

/** The sound of the place: wind (stronger in windy weather), waves near the shore, birds by day. */
export class Ambience {
  private timer = 0;
  private waves = 0;

  constructor(
    private world: World,
    private audio: AudioEngine,
  ) {}

  update(dt: number, p: Vector3, flying: boolean, speed01: number): void {
    const w = this.world;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.5;
      const d = w.nearWater(p.x, p.z);
      this.waves = d === Infinity ? 0.05 : Math.max(0.05, 1 - d / 60);
    }
    const zone = w.zoneAt(p.x, p.z)?.id;
    const look = w.env.look;
    const outside = w.underground ? 0 : 1;
    const breeze = Math.max(0, look.wind - 0.3) * 0.6 * outside;
    const birds = w.timeOfDay === 'night' ? 0 : (zone === 'valley' || zone === 'glade' ? 0.8 : 0.3) * (1 - look.rain) * (w.timeOfDay === 'dawn' ? 1.3 : 1);
    this.audio.updateAmbience(dt, {
      wind: (flying ? 0.35 + speed01 * 0.65 : Math.min(0.3, Math.max(0, (p.y - 20) / 100))) + breeze,
      waves: flying ? this.waves * 0.4 : this.waves,
      birds: birds * outside,
    });
  }
}
