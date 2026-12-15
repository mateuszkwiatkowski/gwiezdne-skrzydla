import { Vector3 } from 'three';
import { clamp, damp, dampAngle, angleDiff } from '../core/math';
import type { DragonId } from '../interaction/IslandQuest';
import { HATCHLINGS, type HatchId, type Quest } from '../interaction/Quest';
import { POI } from '../world/island';
import type { World } from '../world/World';
import type { DragonActor } from './DragonActor';
import type { DragonPalette } from './DragonMaterials';
import { PALETTES } from './DragonMaterials';
import { Flock } from './Flock';
import type { MountId } from '../flight/FlightModel';

export type ActorFactory = (palette: DragonPalette, size: number) => DragonActor;

export const HATCH_SIZE = 0.5;
export const WHITE_SIZE = 0.94;
export const AMBER_SIZE = 0.82;
/** Bursztyn's place in the flock. */
export const AMBER_SLOT = 6;
/** The girl's own little dragon's place in the flock. */
export const BABY_SLOT = 7;

export interface Hatchling {
  id: HatchId;
  actor: DragonActor;
  /** Where it hides (ground position) and which way it faces. */
  home: Vector3;
  homeYaw: number;
}

type WhiteMode = 'circling' | 'greet' | 'arriving' | 'home';

const CIRCLE_C = new Vector3(70, 0, 180);
const CIRCLE_R = 150;
const tmp = new Vector3();
const tmp2 = new Vector3();

/**
 * Węgielek's family: the five hatchlings (hiding until found), Perełka the white dragon
 * (circling high over the island until the homecoming) and the flock that follows Węgielek.
 */
export class Family {
  readonly hatchlings: Hatchling[] = [];
  readonly white: DragonActor;
  /** Bursztyn, the friend's dragon (managed by the friend companion until it joins the flock). */
  readonly amber: DragonActor;
  readonly flock: Flock;
  whiteMode: WhiteMode = 'circling';
  /**
   * Which dragon the leader (the actor the girl rides) looks like now. Flying on Perełka or Bursztyn
   * swaps looks, sizes and places between the leader and that dragon, so all the riding code keeps
   * working on one actor; back on the ground the two swap back unseen.
   */
  mount: MountId = 'wegielek';
  private whiteVel = new Vector3();
  private whiteAngle = 0.6;
  private greetTimer = 0;
  private t = 0;

  /** Dragons added later (the girl's own little dragon): hidden underground like the others. */
  readonly extra: DragonActor[] = [];

  constructor(
    private world: World,
    readonly make: ActorFactory,
  ) {
    this.flock = new Flock(world.hm);
    for (const def of HATCHLINGS) {
      const actor = make(PALETTES[def.palette], HATCH_SIZE);
      actor.root.name = `hatchling-${def.id}`;
      const [home, yaw] = this.hidingSpot(def.id);
      this.hatchlings.push({ id: def.id, actor, home, homeYaw: yaw });
      world.cover.clear(home.x, home.z, 6);
      world.scene.add(actor.root);
    }
    this.white = make(PALETTES.pearl, WHITE_SIZE);
    this.white.root.name = 'perelka';
    world.scene.add(this.white.root);
    this.amber = make(PALETTES.amber, AMBER_SIZE);
    this.amber.root.name = 'bursztyn';
    world.scene.add(this.amber.root);
  }

  private hidingSpot(id: HatchId): [Vector3, number] {
    const P = this.world.props;
    const H = (x: number, z: number) => this.world.hm.heightAt(x, z);
    const at = (x: number, z: number) => new Vector3(x, H(x, z), z);
    switch (id) {
      case 'kropka': {
        // Half under the upturned boat, nose poking out towards the beach where the girl starts.
        const dx = POI.spawn[0] - POI.boat[0];
        const dz = POI.spawn[1] - POI.boat[1];
        const l = Math.hypot(dx, dz);
        return [at(POI.boat[0] + (dx / l) * 0.5, POI.boat[1] + (dz / l) * 0.5), Math.atan2(dx, dz)];
      }
      case 'pestka':
        return [at(POI.hatchValley[0], POI.hatchValley[1]), Math.atan2(POI.basketValley[0] - POI.hatchValley[0], POI.basketValley[1] - POI.hatchValley[1])];
      case 'kropelka': {
        // Right behind the waterfall curtain.
        const out = tmp.copy(P.waterfallBase).sub(P.waterfallTop).setY(0).normalize();
        const p = P.waterfallBase.clone().addScaledVector(out, 0.4);
        p.y = Math.max(H(p.x, p.z), 0.2);
        return [p, Math.atan2(out.x, out.z)];
      }
      case 'wicherek': {
        // On the cliff edge next to the cairn, looking out to sea.
        const sea = new Vector3(Math.cos(POI.cliffAngle), 0, Math.sin(POI.cliffAngle));
        const side = new Vector3(-sea.z, 0, sea.x);
        const p = P.cliffViewpoint.clone().addScaledVector(sea, 2).addScaledVector(side, -3.5);
        return [at(p.x, p.z), Math.atan2(sea.x, sea.z)];
      }
      case 'spioszek':
        return [at(POI.glade[0] + 5, POI.glade[1] + 3), 2.4];
    }
  }

  hatch(id: HatchId): Hatchling {
    return this.hatchlings.find((h) => h.id === id)!;
  }

  /** Place everyone according to the quest (new game, continue, free flight). */
  reset(quest: Quest, leader: DragonActor): void {
    this.flock.members.length = 0;
    let slot = 1;
    for (const h of this.hatchlings) {
      if (quest.isFound(h.id)) {
        this.flock.add(h.actor, slot++);
      } else {
        h.actor.root.visible = true;
        h.actor.place(h.home.x, h.home.z, h.homeYaw);
        h.actor.intent.stance = h.id === 'kropka' || h.id === 'spioszek' ? 'lie' : 'sit';
        h.actor.animator.targets.lie = h.actor.intent.stance === 'lie' ? 1 : 0;
        h.actor.animator.targets.sit = h.actor.intent.stance === 'sit' ? 1 : 0;
        h.actor.animator.snap();
      }
    }
    if (quest.finale) {
      this.whiteMode = 'home';
      this.flock.add(this.white, 0);
    } else {
      this.whiteMode = 'circling';
      const p = this.circlePoint(this.whiteAngle, tmp);
      this.white.setFlight(p, this.whiteAngle + Math.PI / 2, 0, 0, 0.3, 0.7);
      this.white.animator.targets.flying = 1;
      this.white.animator.targets.wingsOpen = 1;
      this.white.animator.snap();
    }
    this.flock.snap(leader);
  }

  /** A hatchling joins the family and runs (or flies) over to Węgielek. */
  join(id: HatchId, fly = false): void {
    const h = this.hatch(id);
    if (fly && !h.actor.flying) h.actor.setFlight(h.actor.position.clone().add(tmp.set(0, 1, 0)), h.actor.yaw, 0.4, 0, 1, 0);
    h.actor.intent.eyesClosed = false;
    this.flock.add(h.actor, 1 + this.hatchlings.indexOf(h));
  }

  /** Perełka flies alongside for a while when the girl meets her in the sky. */
  greet(): void {
    if (this.whiteMode !== 'circling') return;
    this.whiteMode = 'greet';
    this.greetTimer = 14;
    this.flock.add(this.white, 0);
  }

  /** The finale takes over Perełka. */
  startArrival(): void {
    this.flock.remove(this.white);
    this.whiteMode = 'arriving';
  }

  comeHome(): void {
    this.whiteMode = 'home';
    this.flock.add(this.white, 0);
  }

  private circlePoint(a: number, out: Vector3): Vector3 {
    return out.set(CIRCLE_C.x + Math.cos(a) * CIRCLE_R, 72 + Math.sin(a * 3) * 8, CIRCLE_C.z + Math.sin(a) * CIRCLE_R);
  }

  /** Underground only Węgielek and Bursztyn come along; the others wait outside, hidden. */
  setUnderground(on: boolean, leader: DragonActor): void {
    this.underground = on;
    leader.solid = this.amber.solid = !on;
    for (const a of [...this.hatchlings.map((h) => h.actor), this.white, ...this.extra]) a.root.visible = !on;
    if (!on) this.flock.snap(leader);
  }
  private underground = false;

  update(dt: number, quest: Quest, leader: DragonActor, heroHead: Vector3, leaderSpeed: number, cam: Vector3): void {
    this.t += dt;
    if (this.underground) {
      for (const m of this.flock.members) if (m.actor === this.amber) this.flock.updateOne(dt, m, leader, heroHead, leaderSpeed);
      return;
    }
    for (const h of this.hatchlings) {
      if (this.flock.has(h.actor)) continue;
      const far = h.actor.position.distanceTo(cam) > 230;
      h.actor.root.visible = !far;
      if (far) continue;
      this.hidden(h, quest, heroHead);
      h.actor.update(dt);
    }
    if (this.whiteMode === 'greet') {
      this.greetTimer -= dt;
      if (this.greetTimer <= 0 && leader.flying) {
        this.flock.remove(this.white);
        this.whiteMode = 'circling';
      }
    }
    if (this.whiteMode === 'circling') {
      this.circle(dt);
      this.white.update(dt);
    }
    this.flock.update(dt, leader, heroHead, leaderSpeed);
  }

  private hidden(h: Hatchling, quest: Quest, heroHead: Vector3): void {
    const a = h.actor;
    const I = a.intent;
    const d = Math.hypot(heroHead.x - a.position.x, heroHead.z - a.position.z);
    I.lookAt = d < 16 ? heroHead : null;
    I.curious = d < 12;
    I.eyesClosed = false;
    I.purr = 0;
    I.reach = 0;
    I.wag = 0;
    switch (h.id) {
      case 'kropka':
        I.stance = 'lie';
        I.mood = 0.4;
        I.shy = d < 8 ? 0.7 : 0.3;
        break;
      case 'pestka':
        I.stance = 'sit';
        I.mood = 0.15;
        I.shy = 0.2;
        if (!a.busy && Math.random() < 0.004) a.play('sniff');
        break;
      case 'kropelka':
        I.stance = 'sit';
        I.mood = 0.6;
        I.shy = 0.3;
        break;
      case 'wicherek': {
        const ready = quest.state.get('wicherek') === 'ready';
        I.stance = ready ? 'stand' : 'sit';
        I.mood = ready ? 1 : 0.35;
        I.shy = ready ? 0 : 0.45;
        I.wag = ready ? 0.8 : 0;
        if (!ready && d > 16) I.lookAt = tmp2.copy(a.position).add(tmp.set(Math.sin(h.homeYaw) * 40, 10, Math.cos(h.homeYaw) * 40));
        // Brave little flutters of the wings.
        if (ready || Math.sin(this.t * 0.7) > 0.85) a.overrides.wingsOpen = 0.35 + 0.15 * Math.sin(this.t * 9);
        break;
      }
      case 'spioszek':
        I.stance = 'lie';
        I.mood = 0.6;
        I.shy = 0;
        I.eyesClosed = true;
        I.purr = 0.25;
        I.lookAt = null;
        I.curious = false;
        break;
    }
  }

  private circle(dt: number): void {
    const a = this.white;
    this.whiteAngle += dt * (17 / CIRCLE_R);
    const target = this.circlePoint(this.whiteAngle + 0.15, tmp);
    if (!a.flying) {
      this.whiteVel.set(0, 10, 0);
      a.setFlight(a.position, a.yaw, 0.4, 0, 1, 0);
    }
    const want = target.sub(a.position).multiplyScalar(0.8);
    if (want.length() > 24) want.setLength(24);
    this.whiteVel.lerp(want, 1 - Math.exp(-1.5 * dt));
    const p = tmp2.copy(a.position).addScaledVector(this.whiteVel, dt);
    const floor = Math.max(this.world.hm.heightAt(p.x, p.z), 0) + 6;
    if (p.y < floor) p.y = floor;
    const hs = Math.hypot(this.whiteVel.x, this.whiteVel.z);
    const yaw = hs > 1 ? dampAngle(a.yaw, Math.atan2(this.whiteVel.x, this.whiteVel.z), 2, dt) : a.yaw;
    const bank = clamp((angleDiff(a.yaw, yaw) / Math.max(dt, 1e-3)) * 0.4, -0.6, 0.6);
    const flap = clamp(this.whiteVel.y / 4, 0, 1) * 0.8 + (Math.sin(this.t * 0.4) > 0.6 ? 0.5 : 0.1);
    a.setFlight(p, yaw, damp(a.pitch, clamp(this.whiteVel.y * 0.05, -0.3, 0.4), 3, dt), damp(a.roll, bank, 2, dt), flap, 0);
  }

  /** The family actor that is `id` when not swapped (null for Węgielek: that's the leader). */
  private actorFor(id: MountId): DragonActor | null {
    return id === 'perelka' ? this.white : id === 'bursztyn' ? this.amber : null;
  }

  /** Swap looks, sizes and places with the leader. Both must be standing on the ground. */
  private exchange(leader: DragonActor, other: DragonActor): void {
    const pa = leader.materials.palette;
    leader.materials.setPalette(other.materials.palette);
    other.materials.setPalette(pa);
    const sa = leader.size;
    leader.setSize(other.size);
    other.setSize(sa);
    const a = { x: leader.position.x, z: leader.position.z, yaw: leader.yaw, stance: leader.intent.stance };
    leader.place(other.position.x, other.position.z, other.yaw);
    other.place(a.x, a.z, a.yaw);
    [leader.intent.stance, other.intent.stance] = [other.intent.stance, a.stance];
    leader.animator.snap();
    other.animator.snap();
  }

  /** The girl climbs onto Perełka or Bursztyn: the leader becomes that dragon. */
  wear(id: MountId, leader: DragonActor): void {
    if (id === this.mount) return;
    this.restore(leader);
    const other = this.actorFor(id);
    if (!other) return;
    this.exchange(leader, other);
    this.mount = id;
  }

  /** Swap back so the leader is Węgielek again. `force` even mid-air (only behind a fade). */
  restore(leader: DragonActor, force = true): boolean {
    const other = this.actorFor(this.mount);
    if (!other) return true;
    // Both on the ground is enough: they swap places too, so nobody seems to move.
    const calm = (a: DragonActor) => !a.flying;
    if (!force && !(calm(leader) && calm(other))) return false;
    if (other.flying) other.endFlight();
    if (leader.flying) leader.endFlight();
    this.exchange(leader, other);
    this.mount = 'wegielek';
    return true;
  }

  /** The actor that is dragon `id` right now (looks swap while the girl flies on someone else). */
  actorOf(id: DragonId, leader: DragonActor): DragonActor {
    if (id === this.mount) return leader;
    if (id === 'wegielek') return this.actorFor(this.mount) ?? leader;
    if (id === 'perelka') return this.white;
    if (id === 'bursztyn') return this.amber;
    return this.hatch(id).actor;
  }

  /** Who the leader is right now (Węgielek unless the girl flew on someone else). */
  get leaderId(): MountId {
    return this.mount;
  }

  /** Which family member an actor is (for the feast). */
  idOf(actor: DragonActor): DragonId | null {
    const swapped = this.actorFor(this.mount);
    if (swapped && actor === swapped) return 'wegielek';
    if (actor === this.white) return 'perelka';
    if (actor === this.amber) return 'bursztyn';
    return this.hatchlings.find((h) => h.actor === actor)?.id ?? null;
  }

  /** Every dragon actor, for event wiring. */
  get all(): DragonActor[] {
    return [...this.hatchlings.map((h) => h.actor), this.white, this.amber];
  }
}
