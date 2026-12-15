import { Vector3 } from 'three';
import type { SeasonName } from '../world/season';
import type { Adventure, PlayMode } from './Adventure';
import type { Extra } from './Extras';
import { T } from '../ui/strings';

const tmp = new Vector3();

/** Modes of free play (time and weather go on); everything else is a scene. */
const FREE_MODES = new Set<PlayMode>(['walk', 'fly', 'mounting', 'takeoff', 'landing', 'dismount', 'arrive', 'talk', 'cave']);

/**
 * Little things that go with the weather and the seasons: news when the season changes during
 * play, Kropelka hopping happily in the rain, and the dragons shaking off the drops afterwards.
 */
export class WeatherFun implements Extra {
  private season: SeasonName | null = null;
  private wet = false;
  private hopTimer = 2;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  start(): void {
    const { world, save } = this.d;
    const env = world.env;
    // Time, weather and season: where the clock was (a fine morning for a new adventure).
    env.restore(save.data.sky);
    world.settleEnvironment();
    this.season = env.season;
    env.running = false;
    this.wet = env.look.rain > 0.5;
  }

  update(dt: number): void {
    const { world, ui, family, audio } = this.d;
    const env = world.env;
    const a = this.a;
    // The clock and the weather go on in free play; the story and scenes keep it fine and still.
    const free = FREE_MODES.has(a.mode);
    env.running = a.taming.tamed && free;
    env.calm = !a.taming.tamed || !free;
    const playing = a.mode === 'walk' || a.mode === 'fly';
    if (env.season !== this.season) {
      if (this.season !== null && playing && a.taming.tamed) {
        const [icon, text] = T.fun.seasons[env.season];
        ui.toast(icon, text, T.fun.seasonSub);
      }
      this.season = env.season;
    }
    if (world.underground) return;
    const rain = env.look.rain;
    const dragons = family.flock.members.map((m) => m.actor).filter((x) => !x.flying && x.root.visible);
    // Kropelka loves the rain: she hops about in the puddles.
    if (rain > 0.6 && !world.winter.on) {
      this.hopTimer -= dt;
      if (this.hopTimer <= 0) {
        this.hopTimer = 3 + Math.random() * 4;
        const k = family.hatch('kropelka').actor;
        if (dragons.includes(k) && !k.busy) {
          k.play('hop');
          world.puffs.emit('splash', tmp.copy(k.position).setY(k.position.y + 0.1));
        }
      }
    }
    if (rain > 0.5) this.wet = true;
    else if (this.wet && rain < 0.1) {
      // The shower is over: everyone shakes the drops off.
      this.wet = false;
      if (world.winter.on) return;
      dragons.forEach((d, i) =>
        this.a.later(0.3 + i * 0.25, () => {
          if (d.busy || d.flying) return;
          d.play('flutter');
          world.puffs.emit('splash', d.headPosition(tmp).add(new Vector3(0, 0.3 * d.size, 0)));
        }),
      );
      if (dragons.length) audio.happy();
    }
  }
}
