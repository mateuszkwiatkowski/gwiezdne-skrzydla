import { T } from '../ui/strings';
import type { Adventure } from './Adventure';

/** Places and moments the girl has found (the album's list). Checked twice a second. */
export class Discoveries {
  private timer = 0;

  constructor(private a: Adventure) {}

  discover(id: string): void {
    const { save, ui, audio } = this.a.d;
    if (!save.discover(id)) return;
    ui.toast(T.placeIcons[id] ?? '✨', T.places[id] ?? id, T.discovered);
    audio.discover();
  }

  update(dt: number): void {
    const a = this.a;
    if (!a.taming.tamed && a.mode !== 'fly') return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.5;
    const { world, player } = a.d;
    if (world.underground) return;
    const riding = a.isRiding;
    const p = riding ? a.d.dragon.position : player.position;
    const z = world.zoneAt(p.x, p.z);
    if (z) this.discover(z.id);
    const P = world.props;
    if (Math.hypot(p.x - P.waterfallBase.x, p.z - P.waterfallBase.z) < (riding ? 45 : 30)) this.discover('waterfall');
    if (P.caveEntrance.distanceTo(p) < 12) this.discover('cave');
    const snow = world.features.alpineFall;
    if (snow && Math.hypot(p.x - snow.x, p.z - snow.z) < (riding ? 50 : 30)) this.discover('snowfall');
  }
}
