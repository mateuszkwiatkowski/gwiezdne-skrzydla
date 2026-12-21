import { Vector3 } from 'three';
import { T } from '../ui/strings';
import { SeaLife, type SeaFollow } from '../world/SeaLife';
import type { Adventure } from './Adventure';
import type { Extra } from './Extras';
import { fishInMouth } from './feeding';
import { BASKET_FROM_SEA, CATCH_REST, type SeaCreature, seaEncounter, SKIM_HEIGHT, skim } from './sea';
import { dragonName } from './feeding';

const tmp = new Vector3();

/**
 * The sea between the islands comes alive: dolphins jump alongside the dragon, a whale blows a
 * fountain, glowing fish light up the water at night, and flying low over the waves the dragon
 * snaps up a fish (a few go into the basket for the little dragons, the rest he eats himself).
 */
export class SeaFun implements Extra {
  readonly life: SeaLife;
  private clock = { sinceDolphins: 0, sinceWhale: 25 };
  private roll = 0;
  private skimTimer = 0;
  private rest = 0;
  private side = 1;
  private follow: SeaFollow = { x: 0, z: 0, yaw: 0 };

  constructor(private a: Adventure) {
    const { world } = a.d;
    this.life = new SeaLife(world.puffs, (x, z) => world.hm.heightAt(x, z) < -2.5 && world.hm.waterAt(x, z) <= 0);
    world.scene.add(this.life.group);
  }

  private get d() {
    return this.a.d;
  }

  private get fun() {
    return this.d.save.data.fun.sea;
  }

  start(): void {
    this.life.clear();
    this.clock = { sinceDolphins: 0, sinceWhale: 25 };
    this.skimTimer = 0;
    this.rest = 0;
  }

  private get overSea(): boolean {
    return this.d.world.env.place === 'sea';
  }

  update(dt: number): void {
    const a = this.a;
    const { world } = this.d;
    if (world.underground || !a.taming.tamed) {
      this.life.clear();
      this.life.group.visible = !world.underground;
      return;
    }
    this.life.group.visible = true;
    const flying = a.mode === 'fly';
    const f = a.flight;
    const follow = flying ? Object.assign(this.follow, { x: f.x, z: f.z, yaw: f.yaw }) : null;
    const overSea = this.overSea;
    const altitude = f.y;
    if (flying && overSea) {
      this.clock.sinceDolphins += this.life.dolphinsOn ? 0 : dt;
      this.clock.sinceWhale += this.life.whaleOn ? 0 : dt;
    }
    this.roll -= dt;
    if (follow && this.roll <= 0) {
      this.roll = 1;
      const meet = seaEncounter(this.clock, overSea, altitude, this.life.dolphinsOn || this.life.whaleOn, Math.random());
      this.side = -this.side;
      if (meet === 'dolphins') {
        this.life.startDolphins(follow, this.side);
        this.clock.sinceDolphins = -40 - Math.random() * 40;
        this.seen('dolphins');
      } else if (meet === 'whale') {
        this.life.startWhale(follow, this.side);
        this.clock.sinceWhale = -60 - Math.random() * 60;
        this.seen('whale');
      }
    }
    this.life.update(dt, a.t, follow, a.focus, world.atmosphere.stars);
    if (this.life.glowOn && (flying || a.mode === 'walk')) this.seen('glowfish');

    // Skimming the waves: a fish!
    this.rest = Math.max(0, this.rest - dt);
    const s = skim(this.skimTimer, this.rest, dt, flying && overSea && altitude < SKIM_HEIGHT);
    this.skimTimer = s.timer;
    if (s.caught) this.catchFish();
  }

  private seen(c: SeaCreature): void {
    if (this.fun.seen.includes(c)) return;
    this.fun.seen.push(c);
    const S = T.fun.sea;
    this.d.ui.toast(S.icons[c], S.first[c], S.sub);
    this.d.audio.discover();
    if (this.fun.seen.length === 3) this.a.discover('sea');
  }

  private catchFish(): void {
    const { dragon, world, ui, audio } = this.d;
    this.rest = CATCH_REST;
    dragon.headPosition(tmp);
    world.puffs.emit('splash', tmp.setY(0.2));
    fishInMouth(this.a, dragon, 1.2, 1.6);
    audio.chomp();
    this.fun.caught++;
    const q = this.a.islands.quest;
    const name = this.rider;
    const girl = this.d.family.leaderId === 'perelka';
    if (q.s.fish < BASKET_FROM_SEA) {
      q.catchFish();
      ui.toast('🐟', T.fun.sea.caughtBasket(name, girl), T.fun.sea.caughtSub);
    } else ui.toast('🐟', T.fun.sea.caughtEats(name, girl));
  }

  /** The dragon being ridden now (Węgielek, Perełka or Bursztyn). */
  private get rider(): string {
    return dragonName(this.a, this.d.family.leaderId);
  }

  hint(): string | null {
    // Once, on the first crossings: how to catch a fish.
    if (this.a.mode !== 'fly' || !this.overSea || this.fun.caught > 0) return null;
    return T.fun.sea.hintSkim(this.rider);
  }
}
