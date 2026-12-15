import { Vector3 } from 'three';
import type { DragonActor } from '../dragon/DragonActor';
import type { Critter } from '../village/Critters';
import type { Adventure } from './Adventure';

const tmp = new Vector3();
const nose = new Vector3();

type Scene =
  | { kind: 'cow'; cow: Critter; t: number; step: 'walk' | 'sniff' | 'react'; sneeze: boolean }
  | { kind: 'peek'; kid: DragonActor; marmot: Critter; t: number; step: 'run' | 'peek' | 'pop' }
  | { kind: 'chase'; kid: DragonActor; hen: Critter; t: number };

/**
 * Little scenes between the dragons and the animals, all friendly: Węgielek says hello to a cow
 * (a sniff, then a sneeze or a lick on the nose), a little dragon plays peek-a-boo with a marmot,
 * and Pestka chases the hens round and round without ever catching one.
 */
export class AnimalPlay {
  private scene: Scene | null = null;
  private cooldown = { cow: 8, peek: 12, chase: 15 };
  private sneezeNext = true;
  private dt = 1 / 60;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  /** Stop whatever is going on (taking off, a cutscene, leaving the island). */
  stop(): void {
    const s = this.scene;
    if (!s) return;
    this.scene = null;
    if (s.kind === 'cow') {
      this.a.companion.paused = false;
      s.cow.lookAt = null;
    } else {
      this.d.family.flock.giveBack(s.kid);
      s.kid.moveTo(null);
    }
  }

  update(dt: number): void {
    const a = this.a;
    const { dragon, world } = this.d;
    this.dt = dt;
    for (const k of ['cow', 'peek', 'chase'] as const) this.cooldown[k] -= dt;
    const calm = a.mode === 'walk' && !dragon.flying && !world.underground && a.busy <= 0 && !a.companion.isCalled;
    if (!calm) {
      this.stop();
      return;
    }
    if (this.scene) this.run(dt);
    else this.look();
  }

  private look(): void {
    const { dragon, world, family, player } = this.d;
    const crit = world.critters;
    // Węgielek and a cow, close to the girl so she can watch.
    if (this.cooldown.cow <= 0 && !dragon.busy && player.position.distanceTo(dragon.position) < 18) {
      const cow = crit.around('cow', dragon.position, 14).find((c) => c.root.visible);
      if (cow) {
        this.cooldown.cow = 9999;
        this.a.companion.paused = true;
        this.scene = { kind: 'cow', cow, t: 0, step: 'walk', sneeze: this.sneezeNext };
        this.sneezeNext = !this.sneezeNext;
        cow.happy = 30;
        cow.state = 'idle';
        cow.timer = 30;
        cow.lookAt = dragon.position;
        return;
      }
    }
    const kids = family.hatchlings.filter((h) => family.flock.ready(h.actor) && !h.actor.busy);
    // Pestka and the hens.
    const pestka = kids.find((h) => h.id === 'pestka');
    if (pestka && this.cooldown.chase <= 0) {
      const hen = crit.around('chicken', pestka.actor.position, 22)[0];
      if (hen) {
        this.cooldown.chase = 9999;
        family.flock.borrow(pestka.actor);
        this.scene = { kind: 'chase', kid: pestka.actor, hen, t: 0 };
        return;
      }
    }
    // Peek-a-boo with a marmot.
    if (this.cooldown.peek <= 0) {
      for (const h of kids) {
        const marmot = crit.around('marmot', h.actor.position, 24)[0];
        if (!marmot) continue;
        this.cooldown.peek = 9999;
        family.flock.borrow(h.actor);
        this.scene = { kind: 'peek', kid: h.actor, marmot, t: 0, step: 'run' };
        return;
      }
    }
  }

  private run(dt: number): void {
    const s = this.scene!;
    s.t += dt;
    if (s.kind === 'cow') this.cow(s);
    else if (s.kind === 'peek') this.peek(s);
    else this.chase(s);
  }

  private end(kind: 'cow' | 'peek' | 'chase', wait: number): void {
    this.stop();
    this.cooldown[kind] = wait + Math.random() * wait * 0.6;
  }

  private cow(s: Extract<Scene, { kind: 'cow' }>): void {
    const { dragon, world, audio } = this.d;
    const c = s.cow.root.position;
    const yaw = s.cow.root.rotation.y;
    // In front of the cow's face, facing it.
    const fx = c.x + Math.sin(yaw) * 3.2;
    const fz = c.z + Math.cos(yaw) * 3.2;
    dragon.intent.lookAt = tmp.set(c.x + Math.sin(yaw) * 1.2, c.y + 1.2, c.z + Math.cos(yaw) * 1.2);
    dragon.intent.stance = 'stand';
    dragon.intent.curious = s.step !== 'react';
    if (s.step === 'walk') {
      dragon.moveTo(tmp.set(fx, 0, fz), 2.6, 0.8);
      if (!dragon.moving || Math.hypot(dragon.position.x - fx, dragon.position.z - fz) < 1.2) {
        dragon.moveTo(null);
        dragon.play('sniff');
        audio.islands?.animal('moo', 0, 0.8);
        s.step = 'sniff';
        s.t = 0;
      } else if (s.t > 10) this.end('cow', 30);
      return;
    }
    dragon.faceTowards(c.x, c.z, this.dt, 4);
    if (s.step === 'sniff' && s.t > 1.5) {
      s.step = 'react';
      s.t = 0;
      if (s.sneeze) dragon.play('sneeze');
      else {
        s.cow.nod = 1;
        audio.islands?.lick();
        dragon.play('nuzzle');
      }
    }
    if (s.step === 'react') {
      if (s.sneeze && s.t > 0.62 && s.t - this.dt <= 0.62) {
        dragon.headPosition(nose);
        const dir = tmp.set(Math.sin(dragon.yaw), -0.1, Math.cos(dragon.yaw));
        world.puffs.emit('sneeze', nose.addScaledVector(dir, 0.6), dir);
        s.cow.nod = -0.6;
        audio.islands?.animal('moo', 0, 1);
      }
      if (!s.sneeze && s.t > 0.8 && s.t - this.dt <= 0.8) world.puffs.emit('hearts', dragon.headPosition(nose).add(tmp.set(0, 0.6, 0)));
      if (s.t > 2.6) {
        dragon.play('hop');
        this.end('cow', 45);
      }
    }
  }

  private peek(s: Extract<Scene, { kind: 'peek' }>): void {
    const m = s.marmot;
    const home = m.home;
    const k = s.kid;
    k.intent.stance = 'stand';
    if (s.step === 'run') {
      const tx = home.x + 1.3;
      const tz = home.z + 1.3;
      k.moveTo(tmp.set(tx, 0, tz), 3, 1);
      if (!k.moving || Math.hypot(k.position.x - tx, k.position.z - tz) < 1.4) {
        k.moveTo(null);
        k.play('sniff');
        k.intent.curious = true;
        s.step = 'peek';
        s.t = 0;
      } else if (s.t > 12) this.end('peek', 30);
      return;
    }
    k.intent.lookAt = m.root.position;
    if (s.step === 'peek' && s.t > 1.8) {
      // Boo! The marmot pops up right in front of the little dragon.
      m.happy = 2.5;
      m.timer = 0;
      this.d.world.critters.onSound?.('whistle', m.root.position);
      k.play('startle');
      s.step = 'pop';
      s.t = 0;
    }
    if (s.step === 'pop' && s.t > 1.2 && s.t - this.dt <= 1.2) k.play('flutter');
    if (s.step === 'pop' && s.t > 3) this.end('peek', 35);
  }

  private chase(s: Extract<Scene, { kind: 'chase' }>): void {
    const k = s.kid;
    k.intent.stance = 'stand';
    const h = s.hen.root.position;
    // Always a step behind: never quite catching up.
    const d = Math.hypot(h.x - k.position.x, h.z - k.position.z);
    if (d > 1.6) k.moveTo(h, d > 6 ? 3 : 2.1, 1.4);
    else k.moveTo(null);
    k.intent.lookAt = h;
    k.intent.mood = 1;
    k.intent.wag = 1;
    if (s.t > 9) {
      k.play('hop');
      this.end('chase', 40);
    }
  }
}
