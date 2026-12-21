import { Vector3 } from 'three';
import type { TrickKind } from '../dragon/tricks';
import { T } from '../ui/strings';
import type { Adventure } from './Adventure';
import { countDone, type Extra } from './Extras';
import { dragonName } from './feeding';

/** Tricks need some air under the wings (metres above the ground or the sea). */
export const TRICK_HEIGHT = 10;

const tmp = new Vector3();

/**
 * Tricks in the air: in flight the big ✋ button turns into ✨. A tap and the dragon does a barrel
 * roll (every third time a loop), leaving a trail of stardust; the little dragons flying along
 * copy it one after another. Just for joy: no score, no "wrong".
 */
export class TrickFun implements Extra {
  private dust = 0;
  private tooLowTold = 0;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  start(): void {}

  /** The ✨ button in flight. */
  tryTrick(): void {
    const a = this.a;
    const { dragon, world, ui, audio, family, save } = this.d;
    if (dragon.tricking) return;
    const f = a.flight;
    if (f.y - world.hm.floorAt(f.x, f.z) < TRICK_HEIGHT) {
      if (a.t > this.tooLowTold) {
        ui.toast('⬆️', T.fun.tricks.higher);
        this.tooLowTold = a.t + 8;
      }
      return;
    }
    const kind: TrickKind = save.data.fun.tricks % 3 === 2 ? 'loop' : 'roll';
    dragon.startTrick(kind);
    audio.whoosh();
    let i = 0;
    for (const m of family.flock.members) {
      if (!m.actor.flying) continue;
      const kid = m.actor;
      a.later(0.35 * ++i, () => kid.startTrick(kind));
    }
    a.later(kind === 'loop' ? 2 : 1.2, () => audio.happy());
    if (save.data.fun.tricks === 0) ui.toast('💫', T.fun.tricks.first(dragonName(a, family.leaderId)));
    countDone(a, 'tricks', 'tricks');
  }

  update(dt: number): void {
    const { dragon, world } = this.d;
    if (!dragon.tricking) return;
    this.dust -= dt;
    if (this.dust > 0) return;
    this.dust = 0.05;
    world.puffs.emit('trail', tmp.copy(dragon.position).add(new Vector3(0, 0.6 * dragon.size, 0)));
  }

  hint(): string | null {
    if (this.a.mode !== 'fly' || this.d.save.data.fun.tricks > 0 || this.a.t < 6) return null;
    return T.fun.tricks.hint;
  }
}
