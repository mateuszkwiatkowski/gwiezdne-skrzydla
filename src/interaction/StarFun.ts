import { Vector3 } from 'three';
import { Constellation, skyDir } from '../render/Constellation';
import { T } from '../ui/strings';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext } from './Extras';
import { beginScene, endScene } from './scenes';
import { compact, type MyConstellation, nextRegion, regionCentre, regionStars } from './starDrawing';

const LINE_COLOURS = ['#9fd8ff', '#ffb0d8', '#b8ffcf', '#ffd76a', '#d0b8ff', '#ffc08a'];
const tmp = new Vector3();

/**
 * Stargazing from the den: night falls, the dragons settle in the nest, and the girl joins bright
 * stars into her own constellation and names it. It stays in the night sky over the islands.
 */
export class StarFun implements Extra {
  private skies = new Map<number, Constellation>();
  private scene: { t: number; region: number; phase: 'look' | 'draw' | 'admire' } | null = null;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  private get drawn(): MyConstellation[] {
    return this.d.save.data.fun.stars;
  }

  start(): void {
    for (const c of this.skies.values()) c.group.removeFromParent();
    this.skies.clear();
    for (const c of this.drawn) this.show(c);
    this.scene = null;
  }

  private show(c: MyConstellation): Constellation {
    this.skies.get(c.region)?.group.removeFromParent();
    const sky = new Constellation(c.stars, c.links, LINE_COLOURS[c.region % LINE_COLOURS.length], 0.85);
    sky.enabled = true;
    this.d.world.scene.add(sky.group);
    this.skies.set(c.region, sky);
    return sky;
  }

  update(dt: number): void {
    const { world, camera } = this.d;
    for (const c of this.skies.values()) {
      c.enabled = !world.underground;
      c.update(dt, camera.camera.position, world.atmosphere.stars, this.a.t);
    }
  }

  context(p: Vector3): ExtraContext | null {
    if (!this.a.taming.tamed || this.d.world.underground) return null;
    const den = this.a.fun.den.den;
    if (den.centre.distanceTo(p) > 2.8) return null;
    return { kind: 'extra', icon: '⭐', label: T.fun.stars.look, run: () => this.begin() };
  }

  private begin(): void {
    const { dragon } = this.d;
    const den = this.a.fun.den.den;
    this.scene = { t: 0, region: nextRegion(this.drawn), phase: 'look' };
    dragon.moveTo(tmp.copy(den.centre), 2, 0.6);
    beginScene(this.a, 'stars', { time: ['night', 3], blend: 2, cineRate: 0.7 });
  }

  /** The stargazing scene (Adventure calls this while the mode is 'stars'). */
  updateScene(dt: number): void {
    const s = this.scene;
    const a = this.a;
    const { player, camera, dragon, ui, input, audio } = this.d;
    if (!s) {
      endScene(a, { mood: 'explore' });
      return;
    }
    s.t += dt;
    a.stepPlayer(dt, null);
    a.walkPose(dt);
    const den = a.fun.den.den;
    const az = regionCentre(s.region);
    const look = skyDir(az, 44, 120).add(den.centre);
    player.yaw = Math.atan2(look.x - player.position.x, look.z - player.position.z);
    dragon.intent.stance = 'lie';
    dragon.intent.lookAt = look;
    // From low by the nest, looking up into the patch of sky.
    const back = skyDir(az + 180, 0, 5);
    camera.cinePos.copy(den.centre).add(back).add(tmp.set(0, 1.6, 0));
    camera.cineLook.copy(look);
    camera.updateCinematic(dt);
    if (s.phase === 'look' && s.t > 3) {
      s.phase = 'draw';
      input.setEnabled(false);
      const stars = regionStars(s.region);
      void ui.stars.draw(stars, az, () => audio.click()).then((r) => {
        if (!ui.pauseOpen) input.setEnabled(true);
        if (!r) {
          this.scene = null;
          return;
        }
        const c = compact(stars, r.links, s.region, r.name);
        const all = this.drawn.filter((d) => d.region !== c.region);
        all.push(c);
        this.d.save.data.fun.stars = all;
        this.show(c);
        audio.discover();
        ui.toast('⭐', T.fun.stars.made(c.name));
        a.discover('stars');
        this.d.save.flush();
        s.phase = 'admire';
        s.t = 0;
      });
    }
    if (s.phase === 'admire' && s.t > 4.5) {
      this.scene = null;
      endScene(a, { mood: 'explore' });
    }
  }
}
