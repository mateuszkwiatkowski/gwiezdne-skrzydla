import { Euler, Group, type Object3D, Quaternion, Vector3 } from 'three';
import { angleDiff, clamp, damp, dampAngle, moveTowards, smoothstep } from '../core/math';
import type { Colliders, Cylinder } from '../world/Colliders';
import type { HeightField } from '../world/Heightmap';
import { DragonAnimator, type PoseTargets } from './DragonAnimator';
import type { DragonMaterialControls } from './DragonMaterials';
import { DragonPoser } from './DragonPoser';
import { DRAGON_RIG_CONFIG } from './DragonRig';
import { ACTION_DUR, applyAction, type DragonAction, type DragonEvent } from './actions';
import { TRICK_TIME, trickPose, type TrickKind } from './tricks';

export type { DragonAction, DragonEvent };

/** High-level wishes from gameplay; the actor turns them into pose targets each frame. */
export interface DragonIntent {
  stance: 'stand' | 'sit' | 'lie';
  lookAt: Vector3 | null;
  mood: number;
  shy: number;
  curious: boolean;
  eyesClosed: boolean;
  reach: number;
  purr: number;
  wag: number;
  jaw: number;
}

interface ActiveAction {
  kind: DragonAction;
  t: number;
  dur: number;
  fired: Set<string>;
}

/** The dragon in the world: transform, ground locomotion, actions and the animator. */
export class DragonActor {
  readonly root = new Group();
  readonly poser: DragonPoser;
  readonly animator: DragonAnimator;
  readonly seat: Object3D;
  readonly mouth: Object3D;
  /** Top of the head (hats, flower crowns). */
  readonly crown: Object3D;
  /** At the base of the neck (scarves). */
  readonly neck: Object3D;
  yaw = 0;
  pitch = 0;
  roll = 0;
  speed = 0;
  flying = false;
  readonly intent: DragonIntent = {
    stance: 'lie',
    lookAt: null,
    mood: 0.3,
    shy: 0,
    curious: false,
    eyesClosed: false,
    reach: 0,
    purr: 0,
    wag: 0,
    jaw: 0,
  };
  onEvent: ((e: DragonEvent) => void) | null = null;
  /** Per-frame pose overrides from cutscenes (takeoff crouch, landing flare...). Cleared after use. */
  overrides: Partial<PoseTargets> = {};

  private moveTarget: Vector3 | null = null;
  private moveSpeed = 2;
  private arriveRadius = 1;
  private action: ActiveAction | null = null;
  private prevYaw = 0;
  private turnRate = 0;
  private stepAcc = 0;
  private collider: Cylinder = { x: 0, z: 0, r: 1.05, top: 2 };
  /** In narrow cave tunnels the girl may slip past the dragons, so they stop blocking her. */
  solid = true;
  private tmp = new Vector3();
  private q = new Quaternion();
  private e = new Euler(0, 0, 0, 'YXZ');
  /** A trick in the air going on (see `tricks.ts`), and where the flight model put the dragon. */
  private trick: { kind: TrickKind; t: number } | null = null;
  private flyPos = new Vector3();
  /** How far the trick took the dragon off its flight path (the camera follows part of it). */
  readonly trickOffset = new Vector3();
  private flightTargets = { flap: 0, bank: 0, glide: 0 };

  constructor(
    model: Object3D,
    readonly materials: DragonMaterialControls,
    private hm: HeightField,
    private colliders: Colliders,
    /** Relative size (hatchlings are smaller); gameplay distances scale with it. */
    size = 1,
  ) {
    const holder = new Group();
    holder.rotation.y = DRAGON_RIG_CONFIG.yawOffset;
    this.holder = holder;
    holder.add(model);
    this.root.add(holder);
    this.root.name = 'dragon';
    this.poser = new DragonPoser(model);
    this.animator = new DragonAnimator(this.poser, materials);
    colliders.dynamic.push(this.collider);

    // Rider seat and mouth attachment points, following the chest and jaw bones.
    this.seat = this.attach('chest', new Vector3(0, DRAGON_RIG_CONFIG.seat.y, DRAGON_RIG_CONFIG.seat.z), model);
    this.mouth = this.attach('jaw', new Vector3(0, 1.36, 1.62), model);
    // Where a winter scarf sits: the base of the neck, model axes.
    const nb = this.poser.bone('neck1');
    this.neck = this.attach('neck1', nb ? nb.getWorldPosition(new Vector3()) : new Vector3(0, 1.2, 0.9), model);
    // Where a hat or a flower crown sits: on top of the head, between the horns.
    const hb = this.poser.bone('head');
    this.crown = this.attach('head', (hb ? hb.getWorldPosition(new Vector3()) : new Vector3(0, 1.6, 1.4)).add(new Vector3(0, 0.36, -0.05)), model);
    this.setSize(size);
  }

  private holder: Group;
  private _size = 1;

  /** Relative size (hatchlings are smaller); gameplay distances scale with it. */
  get size(): number {
    return this._size;
  }

  /** Grow or shrink (dragons swap looks and sizes when the girl flies on another one; a hatchling grows up). */
  setSize(s: number): void {
    this._size = s;
    this.holder.scale.setScalar(DRAGON_RIG_CONFIG.scale * s);
    this.collider.r = 1.05 * s;
    // Riders keep their own size whatever dragon they sit on.
    this.seat.scale.setScalar(1 / s);
  }

  private attach(role: 'chest' | 'jaw' | 'neck1' | 'head', modelPos: Vector3, model: Object3D): Object3D {
    const holder = new Group();
    const bone = this.poser.bone(role) ?? model;
    model.updateMatrixWorld(true);
    const inv = bone.matrixWorld.clone().invert();
    holder.position.copy(modelPos.clone().applyMatrix4(model.matrixWorld)).applyMatrix4(inv);
    const boneQ = new Quaternion();
    bone.getWorldQuaternion(boneQ);
    holder.quaternion.copy(boneQ.invert());
    bone.add(holder);
    return holder;
  }

  get position(): Vector3 {
    return this.root.position;
  }

  place(x: number, z: number, yaw: number): void {
    this.root.position.set(x, this.hm.heightAt(x, z), z);
    this.yaw = yaw;
    this.prevYaw = yaw;
    this.pitch = 0;
    this.roll = 0;
    this.speed = 0;
    this.moveTarget = null;
    this.flying = false;
    this.applyTransform(0);
  }

  moveTo(target: Vector3 | null, speed = 2, arrive = 1.2): void {
    if (!target) {
      this.moveTarget = null;
      return;
    }
    (this.moveTarget ??= new Vector3()).copy(target);
    this.moveSpeed = speed;
    this.arriveRadius = arrive;
  }

  get moving(): boolean {
    return this.moveTarget !== null;
  }

  play(kind: DragonAction): void {
    if (this.action && this.action.kind === kind) return;
    this.action = { kind, t: 0, dur: ACTION_DUR[kind], fired: new Set() };
  }

  get busy(): DragonAction | null {
    return this.action?.kind ?? null;
  }

  /** World position of the head (for cameras, hand targets, sounds). */
  headPosition(out: Vector3): Vector3 {
    const head = this.poser.bone('head');
    if (head) return head.getWorldPosition(out);
    return out.copy(this.root.position).add(this.tmp.set(0, 1.5, 1.5));
  }

  /** Drive the dragon from the flight model. */
  setFlight(pos: Vector3, yaw: number, pitch: number, bank: number, flap: number, glide: number): void {
    this.flying = true;
    this.root.position.copy(pos);
    this.flyPos.copy(pos);
    this.yaw = yaw;
    this.pitch = pitch;
    this.roll = bank;
    this.flightTargets.flap = flap;
    this.flightTargets.bank = bank;
    this.flightTargets.glide = glide;
  }

  /** A barrel roll or a loop (only in the air; the flight itself goes on underneath). */
  startTrick(kind: TrickKind): void {
    if (this.flying && !this.trick) this.trick = { kind, t: 0 };
  }

  get tricking(): boolean {
    return !!this.trick;
  }

  endFlight(): void {
    this.trick = null;
    this.flying = false;
    this.pitch = 0;
    this.roll = 0;
  }

  update(dt: number): void {
    const T = this.animator.targets;
    if (!this.flying) this.updateGround(dt);

    const yawDelta = angleDiff(this.prevYaw, this.yaw);
    this.prevYaw = this.yaw;
    this.turnRate = damp(this.turnRate, dt > 0 ? yawDelta / dt : 0, 6, dt);

    this.writeTargets(T, dt);
    this.updateAction(T, dt);
    Object.assign(T, this.overrides);
    this.overrides = {};
    this.applyTransform(dt);
    this.animator.update(dt);
    if (this.animator.downbeat) this.onEvent?.('flap');

    this.collider.x = this.root.position.x + Math.sin(this.yaw) * 0.2;
    this.collider.z = this.root.position.z + Math.cos(this.yaw) * 0.2;
    this.collider.top = this.flying || !this.solid ? -1000 : this.root.position.y + 2 * this.size;
  }

  private updateGround(dt: number): void {
    const p = this.root.position;
    let targetSpeed = 0;
    if (this.moveTarget) {
      const dx = this.moveTarget.x - p.x;
      const dz = this.moveTarget.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < this.arriveRadius) {
        this.moveTarget = null;
      } else {
        const want = Math.atan2(dx, dz);
        const diff = angleDiff(this.yaw, want);
        this.yaw += clamp(diff, -2.2 * dt, 2.2 * dt);
        const align = clamp(1 - Math.abs(diff) / 1.6, 0.15, 1);
        targetSpeed = this.moveSpeed * align * smoothstep(0, 2.5, dist - this.arriveRadius + 0.4);
      }
    } else if (this.intent.lookAt && !this.action) {
      // Turn the body to face what we're looking at if it's far to the side.
      const want = Math.atan2(this.intent.lookAt.x - p.x, this.intent.lookAt.z - p.z);
      const diff = angleDiff(this.yaw, want);
      if (Math.abs(diff) > 1.1 && this.intent.stance !== 'lie') this.yaw += clamp(diff, -0.9 * dt, 0.9 * dt);
    }
    this.speed = moveTowards(this.speed, targetSpeed, 4 * dt);
    if (this.speed > 0.01) {
      const nx = p.x + Math.sin(this.yaw) * this.speed * dt;
      const nz = p.z + Math.cos(this.yaw) * this.speed * dt;
      const out = { x: nx, z: nz };
      // Avoid trees/rocks (temporarily ignore our own collider).
      const top = this.collider.top;
      this.collider.top = -1000;
      this.colliders.resolveCircle(nx, nz, 0.9 * this.size, p.y, out);
      this.collider.top = top;
      const h = this.hm.heightAt(out.x, out.z);
      // Underground, cave walls are steep ground: don't climb them.
      const wall = this.hm.ceilingAt(p.x, p.z) < Infinity && h - p.y > 0.6 + this.speed * dt;
      if (h > this.hm.waterAt(out.x, out.z) - 0.3 && !wall) {
        p.x = out.x;
        p.z = out.z;
      }
      this.stepAcc += this.speed * dt;
      if (this.stepAcc > 0.7) {
        this.stepAcc = 0;
        this.onEvent?.('step');
      }
    }
    const ground = Math.max(this.hm.heightAt(p.x, p.z), this.hm.waterAt(p.x, p.z) - 0.2);
    p.y = damp(p.y, ground, 12, dt);
    // Align body pitch with the slope.
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const L = 1.2 * this.size;
    const hf = this.hm.heightAt(p.x + fx * L, p.z + fz * L);
    const hb = this.hm.heightAt(p.x - fx * L, p.z - fz * L);
    this.pitch = damp(this.pitch, clamp(Math.atan2(hf - hb, 2 * L), -0.35, 0.35), 6, dt);
    this.roll = damp(this.roll, 0, 6, dt);
  }

  private writeTargets(T: PoseTargets, dt: number): void {
    const I = this.intent;
    const fl = this.flying;
    T.flying = fl ? 1 : 0;
    T.walkSpeed = fl ? 0 : this.speed / this.size;
    const moving = this.speed > 0.3;
    T.sit = !fl && !moving && I.stance === 'sit' ? 1 : 0;
    T.lie = !fl && !moving && I.stance === 'lie' ? 1 : 0;
    T.mood = I.mood;
    T.shy = I.shy;
    T.eyesClosed = I.eyesClosed ? 1 : 0;
    T.reach = I.reach;
    T.purr = I.purr;
    T.wag = I.wag;
    T.jaw = I.jaw;
    T.turnRate = clamp(this.turnRate, -2, 2);
    T.headDown = 0;
    T.crouch = 0;
    T.hop = 0;
    if (fl) {
      T.wingsOpen = 1;
      T.flap = this.flightTargets.flap;
      T.bank = this.flightTargets.bank;
    } else {
      T.wingsOpen = 0;
      T.flap = 0;
      T.bank = 0;
    }
    // Curious head tilt that slowly switches sides.
    T.tilt = I.curious ? Math.sin(performance.now() / 1400) * 0.9 : damp(T.tilt, 0, 4, dt);
    // Look-at in model space.
    if (I.lookAt) {
      this.root.updateMatrixWorld();
      const local = this.root.worldToLocal(this.tmp.copy(I.lookAt));
      const dx = local.x;
      const dz = local.z - 1.0 * this.size;
      const dy = local.y - (T.lie > 0.5 ? 0.8 : 1.45) * this.size;
      T.lookYaw = Math.atan2(dx, dz);
      T.lookPitch = Math.atan2(dy, Math.max(0.5, Math.hypot(dx, dz)));
      T.lookWeight = Math.abs(T.lookYaw) < 2.2 ? 1 : 0.3;
    } else {
      T.lookWeight = 0;
    }
  }

  private updateAction(T: PoseTargets, dt: number): void {
    const a = this.action;
    if (!a) return;
    a.t += dt;
    const t = a.t;
    const once = (key: string, at: number, ev: DragonEvent) => {
      if (t >= at && !a.fired.has(key)) {
        a.fired.add(key);
        this.onEvent?.(ev);
      }
    };
    applyAction(a.kind, t, a.dur, T, once);
    if (a.t >= a.dur) this.action = null;
  }

  private applyTransform(dt: number): void {
    let pitch = this.pitch;
    let roll = this.roll;
    const tr = this.trick;
    if (tr && this.flying) {
      tr.t += dt;
      const p = trickPose(tr.kind, tr.t / TRICK_TIME[tr.kind], this.size);
      pitch += p.pitch;
      roll += p.roll;
      this.trickOffset.set(Math.sin(this.yaw) * p.forward, p.up, Math.cos(this.yaw) * p.forward);
      this.root.position.copy(this.flyPos).add(this.trickOffset);
      if (tr.t >= TRICK_TIME[tr.kind]) this.trick = null;
    } else {
      this.trick = null;
      this.trickOffset.set(0, 0, 0);
    }
    this.e.set(-pitch, this.yaw, -roll, 'YXZ');
    this.q.setFromEuler(this.e);
    this.root.quaternion.copy(this.q);
  }

  /** For takeoff/landing helpers: smoothly turn on the spot. */
  faceTowards(x: number, z: number, dt: number, rate = 3): void {
    const want = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    this.yaw = dampAngle(this.yaw, want, rate, dt);
  }
}
