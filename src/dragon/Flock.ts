import { Vector3 } from 'three';
import { angleDiff, clamp, damp, dampAngle } from '../core/math';
import type { HeightField } from '../world/Heightmap';
import type { DragonActor } from './DragonActor';

/** Formation slots relative to the leader: x = his left, z = forward. */
const AIR_SLOTS: Array<[number, number, number]> = [
  [-7, -0.5, -5], // Perełka flies at his right wing
  [5, -1, -7],
  [-4, -1.5, -11],
  [8, -2, -12],
  [0, 1, -14],
  [-10, -2.5, -15],
  [12, 0, -3], // Bursztyn with the friend, wide on his left
  [-2, 2.5, -6], // The girl's own little dragon, close behind
];
const GROUND_SLOTS: Array<[number, number]> = [
  [-3.4, -1],
  [2.6, -2.6],
  [-2.2, -4.6],
  [3.4, -5.2],
  [0.2, -6.4],
  [-4.4, -6.8],
  [5.4, -0.6],
  [-1.4, 2.2],
];

interface Member {
  actor: DragonActor;
  slot: number;
  vel: Vector3;
  idle: number;
  fidget: number;
  lookAround: Vector3;
  lookTimer: number;
}

const tmp = new Vector3();
const target = new Vector3();

/**
 * Dragons that have joined the family follow Węgielek: they trot along on the ground, take off
 * when he does, keep formation in the air and land next to him. Arcade style, no physics.
 */
export class Flock {
  readonly members: Member[] = [];
  /** Members off on a little game of their own (chasing chickens, peeking at marmots). */
  private borrowed = new Map<DragonActor, boolean>();

  constructor(private hm: HeightField) {}

  add(actor: DragonActor, slot = this.members.length): void {
    if (this.members.some((m) => m.actor === actor)) return;
    this.members.push({ actor, slot, vel: new Vector3(), idle: 0, fidget: 2 + Math.random() * 4, lookAround: new Vector3(), lookTimer: 0 });
  }

  /**
   * Let something else steer this member for a while (it stays in the family). Normally it comes
   * back as soon as the leader takes off; `inFlight` keeps it borrowed in the air too.
   */
  borrow(actor: DragonActor, inFlight = false): void {
    this.borrowed.set(actor, inFlight);
  }

  giveBack(actor: DragonActor): void {
    this.borrowed.delete(actor);
  }

  isBorrowed(actor: DragonActor): boolean {
    return this.borrowed.has(actor);
  }

  has(actor: DragonActor): boolean {
    return this.members.some((m) => m.actor === actor);
  }

  /** In the flock, on the ground and not lent to another game: free to play. */
  ready(actor: DragonActor): boolean {
    return this.has(actor) && !this.isBorrowed(actor) && !actor.flying;
  }

  remove(actor: DragonActor): void {
    const i = this.members.findIndex((m) => m.actor === actor);
    if (i >= 0) this.members.splice(i, 1);
  }

  private slotWorld(leader: DragonActor, m: Member, air: boolean, out: Vector3): Vector3 {
    const yaw = leader.yaw;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    if (air) {
      const [x, y, z] = AIR_SLOTS[m.slot % AIR_SLOTS.length];
      return out.set(leader.position.x + x * c + z * s, leader.position.y + y, leader.position.z - x * s + z * c);
    }
    const [x, z] = GROUND_SLOTS[m.slot % GROUND_SLOTS.length];
    // Closer in when the slot would be in the water (a small sky island, a narrow beach).
    for (const k of [1, 0.6, 0.35, 0.15]) {
      out.set(leader.position.x + (x * c + z * s) * k, 0, leader.position.z + (-x * s + z * c) * k);
      out.y = this.hm.heightAt(out.x, out.z);
      if (out.y > this.hm.waterAt(out.x, out.z) + 0.3) break;
    }
    return out;
  }

  /** Put everyone straight into their slots (loading a save, starting free flight). */
  snap(leader: DragonActor): void {
    for (const m of this.members) {
      this.slotWorld(leader, m, leader.flying, target);
      m.vel.set(0, 0, 0);
      if (leader.flying) {
        m.actor.setFlight(target, leader.yaw, 0, 0, 0.4, 0.6);
        m.actor.animator.targets.flying = 1;
        m.actor.animator.targets.wingsOpen = 1;
        m.actor.animator.snap();
      } else {
        if (this.hm.heightAt(target.x, target.z) < this.hm.waterAt(target.x, target.z) + 0.3) target.copy(leader.position);
        m.actor.place(target.x, target.z, leader.yaw);
        m.actor.intent.stance = 'sit';
      }
    }
  }

  update(dt: number, leader: DragonActor, heroHead: Vector3, leaderSpeed: number): void {
    for (const m of this.members) this.updateOne(dt, m, leader, heroHead, leaderSpeed);
  }

  updateOne(dt: number, m: Member, leader: DragonActor, heroHead: Vector3, leaderSpeed: number): void {
    if (this.borrowed.has(m.actor)) {
      // Back to the family as soon as Węgielek takes off (unless kept on purpose).
      if (leader.flying && !this.borrowed.get(m.actor)) this.borrowed.delete(m.actor);
      else {
        m.actor.update(dt);
        return;
      }
    }
    if (leader.flying) this.fly(dt, leader, m, leaderSpeed);
    else if (m.actor.flying) this.land(dt, leader, m);
    else this.walk(dt, leader, m, heroHead);
    m.actor.update(dt);
  }

  private fly(dt: number, leader: DragonActor, m: Member, leaderSpeed: number): void {
    const a = m.actor;
    if (!a.flying) {
      // Hop up after him.
      m.vel.set(Math.sin(a.yaw) * 4, 9, Math.cos(a.yaw) * 4);
      a.setFlight(a.position, a.yaw, 0.4, 0, 1, 0);
    }
    this.slotWorld(leader, m, true, target);
    // Spring towards the slot, carrying the leader's own velocity.
    const lead = tmp.set(Math.sin(leader.yaw) * leaderSpeed, 0, Math.cos(leader.yaw) * leaderSpeed);
    const want = target.sub(a.position).multiplyScalar(1.4).add(lead);
    const max = Math.max(30, leaderSpeed * 1.6);
    if (want.length() > max) want.setLength(max);
    m.vel.lerp(want, 1 - Math.exp(-2.5 * dt));
    const p = a.position.clone().addScaledVector(m.vel, dt);
    const floor = this.hm.floorAt(p.x, p.z) + 2 * a.size + 1;
    if (p.y < floor) {
      p.y = floor;
      m.vel.y = Math.max(m.vel.y, 0);
    }
    this.steer(dt, a, m.vel, p, leader.yaw);
  }

  private land(dt: number, leader: DragonActor, m: Member): void {
    const a = m.actor;
    this.slotWorld(leader, m, false, target);
    const ground = Math.max(target.y, 0);
    const dx = target.x - a.position.x;
    const dz = target.z - a.position.z;
    const h = Math.hypot(dx, dz);
    // Glide towards the ground slot, losing height as it gets close.
    const wantY = ground + Math.min(a.position.y - ground, h * 0.6);
    const want = tmp.set(dx, (wantY - a.position.y) * 1.5 - 1, dz).multiplyScalar(1.2);
    if (want.length() > 16) want.setLength(16);
    m.vel.lerp(want, 1 - Math.exp(-3 * dt));
    const p = a.position.clone().addScaledVector(m.vel, dt);
    const g = this.hm.heightAt(p.x, p.z);
    if (p.y < g) p.y = g;
    if (h < 1.5 && p.y - Math.max(g, 0) < 0.6) {
      a.endFlight();
      a.place(p.x, p.z, a.yaw);
      a.play('hop');
      m.vel.set(0, 0, 0);
      return;
    }
    this.steer(dt, a, m.vel, p, leader.yaw, 0.55);
  }

  private steer(dt: number, a: DragonActor, vel: Vector3, p: Vector3, fallbackYaw: number, flare = 0): void {
    const hs = Math.hypot(vel.x, vel.z);
    const yaw = hs > 2 ? dampAngle(a.yaw, Math.atan2(vel.x, vel.z), 4, dt) : dampAngle(a.yaw, fallbackYaw, 2, dt);
    const turn = angleDiff(a.yaw, yaw) / Math.max(dt, 1e-3);
    const bank = clamp(turn * 0.35, -0.7, 0.7);
    const pitch = clamp(Math.atan2(vel.y, Math.max(4, hs)) * 0.9, -0.5, 0.6) + flare;
    const flap = clamp(vel.y / 5, 0, 1) * 0.9 + clamp((hs - 20) / 15, 0, 0.6) + 0.15;
    a.setFlight(p, yaw, damp(a.pitch, pitch, 4, dt), damp(a.roll, bank, 3, dt), clamp(flap, 0, 1), 0);
  }

  private walk(dt: number, leader: DragonActor, m: Member, heroHead: Vector3): void {
    const a = m.actor;
    this.slotWorld(leader, m, false, target);
    const d = Math.hypot(target.x - a.position.x, target.z - a.position.z);
    if (d > 90 || target.y < -0.3) {
      // Lost track (far away or slot in the water): just catch up.
      if (d > 90 && target.y > -0.3) a.place(target.x, target.z, leader.yaw);
    } else if (d > 3.2) {
      a.moveTo(target, d > 14 ? 6 : d > 6 ? 3.2 : 1.8, 0.8);
    }
    const I = a.intent;
    I.mood = 0.9;
    I.shy = 0;
    I.curious = false;
    I.eyesClosed = false;
    I.reach = 0;
    I.purr = 0;
    I.wag = a.moving ? 0.5 : 0.15;
    if (a.moving || leader.moving) m.idle = 0;
    else m.idle += dt;
    I.stance = m.idle > 40 ? 'lie' : m.idle > 6 ? 'sit' : 'stand';

    const toHero = Math.hypot(heroHead.x - a.position.x, heroHead.z - a.position.z);
    m.lookTimer -= dt;
    if (toHero < 9) I.lookAt = heroHead;
    else {
      if (m.lookTimer <= 0) {
        m.lookTimer = 1.5 + Math.random() * 3;
        const ang = a.yaw + (Math.random() - 0.5) * 2.5;
        m.lookAround.set(a.position.x + Math.sin(ang) * 6, a.position.y + Math.random() * 3, a.position.z + Math.cos(ang) * 6);
      }
      I.lookAt = m.lookAround;
    }
    // Little ones fidget: head tilts and happy hops now and then.
    m.fidget -= dt;
    if (m.fidget <= 0 && !a.busy) {
      m.fidget = 4 + Math.random() * 6;
      a.play(Math.random() < 0.5 ? 'tilt' : 'hop');
    }
  }
}
