import { Vector3 } from 'three';
import { T } from '../ui/strings';
import type { Adventure } from './Adventure';
import { countDone, type Extra, type ExtraContext } from './Extras';

/** Scrubs with the sponge, then strokes with the brush. */
export const SCRUBS = 4;
export const BRUSHES = 3;
/** Seconds after a bath before the next one is offered (petting him comes first meanwhile). */
const AGAIN_AFTER = 120;

const tmp = new Vector3();

export type CareStep = 'scrub' | 'brush';

/** Which step of the bath comes next after `done` taps (pure). */
export function careStep(done: number): CareStep | null {
  if (done < SCRUBS) return 'scrub';
  if (done < SCRUBS + BRUSHES) return 'brush';
  return null;
}

/**
 * Bath time in the lagoon: a few scrubs with a bubbly sponge, the
 * dragon shakes the water off (everyone gets splashed), then a few strokes with the brush until
 * his scales sparkle. He purrs the whole time.
 */
export class CareFun implements Extra {
  private done = 0;
  private rest = 0;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  start(): void {
    this.done = 0;
    this.rest = 0;
  }

  update(dt: number): void {
    this.rest = Math.max(0, this.rest - dt);
    // Walked away mid-bath: start again next time.
    if (this.done > 0 && this.a.distToDragon() > 9) this.done = 0;
  }

  private get place(): boolean {
    const { world, player } = this.d;
    const z = world.zoneAt(player.position.x, player.position.z)?.id;
    return z === 'lagoon';
  }

  context(): ExtraContext | null {
    const a = this.a;
    // Holding a fish means feeding someone: the bath waits.
    if (this.rest > 0 || (this.done === 0 && a.carrying) || a.distToDragon() > (this.done > 0 ? 6 : 4.2) || (this.done === 0 && this.d.dragon.busy) || !this.place) return null;
    // A hidden little dragon right here comes first (finding them is the story).
    if (this.done === 0 && a.director.contextNear(this.d.player.position, a.carrying, a.distToDragon())?.kind === 'hatch') return null;
    const step = careStep(this.done);
    if (!step) return null;
    const C = T.fun.care;
    if (step === 'scrub') return { kind: 'extra', icon: '🧽', label: this.done === 0 ? C.bath : C.scrub, run: () => this.scrub(), pulse: this.done > 0 };
    return { kind: 'extra', icon: '🪮', label: C.brush, run: () => this.brush(), pulse: true };
  }

  private face(): void {
    const { player, dragon } = this.d;
    dragon.headPosition(tmp);
    player.yaw = Math.atan2(tmp.x - player.position.x, tmp.z - player.position.z);
    dragon.moveTo(null);
    this.a.busy = 0.7;
  }

  private body(): Vector3 {
    const { dragon } = this.d;
    return tmp.copy(dragon.position).add(new Vector3((Math.random() - 0.5) * 1.6, 1.4 * dragon.size, (Math.random() - 0.5) * 1.6));
  }

  private scrub(): void {
    const { dragon, world, audio, ui } = this.d;
    this.face();
    if (this.done === 0) ui.toast('🫧', T.fun.care.start(this.d.save.data.settings.dragonName));
    this.done++;
    world.puffs.emit('bubbles', this.body());
    world.puffs.emit('bubbles', this.body());
    dragon.play(this.done % 2 ? 'tilt' : 'nuzzle');
    audio.purr(1.2);
    if (this.done === SCRUBS) {
      // All soapy: a big shake, and everyone nearby gets splashed.
      this.a.later(0.9, () => {
        dragon.play('flutter');
        for (let i = 0; i < 4; i++) world.puffs.emit('splash', this.body());
        ui.toast('💦', T.fun.care.shake(this.d.save.data.settings.dragonName));
      });
      this.a.busy = 1.8;
    }
  }

  private brush(): void {
    const { dragon, world, audio, ui, save } = this.d;
    this.face();
    this.done++;
    world.puffs.emit('sparkle', this.body());
    audio.purr(1.6);
    if (careStep(this.done)) return;
    // Clean and shiny.
    this.done = 0;
    this.rest = AGAIN_AFTER;
    this.a.later(0.6, () => {
      dragon.play('hop');
      for (let i = 0; i < 3; i++) world.puffs.emit('sparkle', this.body());
      audio.happy();
      ui.toast('✨', T.fun.care.shiny(save.data.settings.dragonName));
    });
    countDone(this.a, 'baths', 'bath');
  }

  hint(): string | null {
    return this.done > 0 && careStep(this.done) === 'brush' ? T.fun.care.hintBrush : null;
  }
}
