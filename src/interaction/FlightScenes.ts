import { Vector3 } from 'three';
import { clamp, dampAngle, smoothstep } from '../core/math';
import type { FlightEnv } from '../flight/FlightModel';
import { FLIGHT_AREAS } from '../world/archipelago';
import { findLandingSpot, LandingPath } from '../flight/Landing';
import type { InputState } from '../input/InputState';
import { T } from '../ui/strings';
import { POI } from '../world/island';
import type { Adventure } from './Adventure';

const tmp = new Vector3();
const tmp2 = new Vector3();

/** Mounting, takeoff, flying, landing, dismounting, and calling the dragon from afar. */
export class FlightScenes {
  private mountFrom = new Vector3();
  private takeoffFrom = new Vector3();
  /** Seconds left of the first-flight tips: how to steer first, then how to land. */
  private firstFlightHint = 0;
  private landHintTime = 0;
  private archSide = 0;
  readonly env: FlightEnv;

  constructor(private a: Adventure) {
    const { world } = a.d;
    this.env = {
      groundAt: (x, z) => world.hm.floorAt(x, z),
      pushOut: (p, m) => world.colliders.resolveSphere(p, m),
      areas: FLIGHT_AREAS,
    };
  }

  update(dt: number, input: InputState): void {
    switch (this.a.mode) {
      case 'mounting':
        this.updateMounting(dt);
        break;
      case 'takeoff':
        this.updateTakeoff(dt);
        break;
      case 'fly':
        this.updateFly(dt, input);
        break;
      case 'landing':
        this.updateLanding(dt, input);
        break;
      case 'dismount':
        this.updateDismount(dt);
        break;
      case 'arrive':
        this.updateArrive(dt, input);
        break;
      default:
        break;
    }
  }

  startFreeFlight(): void {
    const a = this.a;
    const { player, dragon, camera } = a.d;
    const x = POI.spawn[0];
    const z = POI.spawn[1] - 20;
    const y = a.d.world.hm.floorAt(x, z) + 35;
    dragon.place(x, z, Math.PI);
    this.attachRider();
    a.flight.start(x, y, z, Math.PI, 15, 0);
    dragon.setFlight(new Vector3(x, y, z), Math.PI, 0, 0, 0.5, 0);
    dragon.animator.targets.wingsOpen = 1;
    dragon.animator.targets.flying = 1;
    dragon.animator.targets.lie = 0;
    dragon.animator.snap();
    camera.setMode('fly', 0.01);
    camera.snapFly(a.flight.x, a.flight.y, a.flight.z, a.flight.yaw);
    player.position.set(x, y, z);
    a.setMode('fly');
    a.d.audio.setMood('fly');
    this.startFlightTips();
  }

  private startFlightTips(): void {
    const ui = this.a.d.ui;
    this.landHintTime = ui.readTime(T.flight.landHint);
    this.firstFlightHint = ui.readTime(this.steerTip) + this.landHintTime;
  }

  private get steerTip(): string {
    return this.a.d.input.touch.root.classList.contains('is-touch') ? T.flight.firstFlight : T.flight.firstFlightKeys;
  }

  // --- calling ----------------------------------------------------------------------

  callDragon(dist: number): void {
    const a = this.a;
    const { dragon, player, audio, world } = a.d;
    a.pose.wave = 1;
    audio.happy();
    if (dist > 70) {
      // Too far to run: he flies over and lands next to the girl.
      const back = player.yaw + Math.PI;
      const sx = player.position.x + Math.sin(back) * 60;
      const sz = player.position.z + Math.cos(back) * 60;
      const sy = world.hm.floorAt(sx, sz) + 30;
      const near = (x: number, z: number) => Math.hypot(x - player.position.x, z - player.position.z) < 3;
      const spot = findLandingSpot(world.hm, player.position.x + Math.sin(player.yaw + 1) * 6, player.position.z + Math.cos(player.yaw + 1) * 6, player.yaw, near);
      a.landing = new LandingPath({ x: sx, y: sy, z: sz }, player.yaw, 14, spot, world.hm);
      dragon.setFlight(new Vector3(sx, sy, sz), player.yaw, 0, 0, 0.5, 0);
      a.setMode('arrive');
    } else {
      a.companion.call();
    }
  }

  private updateArrive(dt: number, input: InputState): void {
    const a = this.a;
    const { player, camera, dragon } = a.d;
    player.update(dt, input, camera.viewYaw, true);
    camera.updateWalk(dt, input, player.position, player.yaw, player.speed > 0.3);
    a.walkPose(dt);
    const L = a.landing!;
    const done = L.update(dt);
    dragon.setFlight(tmp.set(L.pos.x, L.pos.y, L.pos.z), L.yaw, L.pitch, 0, L.flap, 0);
    dragon.intent.lookAt = a.heroHead;
    if (done) {
      dragon.endFlight();
      dragon.place(L.spot.x, L.spot.z, L.yaw);
      dragon.play('hop');
      a.landing = null;
      a.setMode('walk');
    }
  }

  // --- mounting, takeoff -------------------------------------------------------------

  startMount(): void {
    const a = this.a;
    a.d.ui.setHint(null);
    this.mountFrom.copy(a.d.player.position);
    a.tamingScenes.dropFish();
    a.mounts.wearChoice();
    a.d.dragon.moveTo(null);
    a.setMode('mounting');
  }

  attachRider(): void {
    const { hero, dragon } = this.a.d;
    dragon.seat.add(hero.root);
    hero.root.position.set(0, -0.48, 0);
    hero.root.rotation.set(0, 0, 0);
  }

  detachRider(): void {
    const { hero, world } = this.a.d;
    if (hero.root.parent !== world.scene) world.scene.add(hero.root);
  }

  private updateMounting(dt: number): void {
    const a = this.a;
    const { player, dragon, camera, hero } = a.d;
    dragon.intent.stance = 'stand';
    dragon.intent.lookAt = a.heroHead;
    const k = smoothstep(0, 0.9, a.t);
    const seat = dragon.seat.getWorldPosition(tmp);
    if (a.t <= 0.9) {
      // Hop up in an arc onto the dragon's back.
      player.position.lerpVectors(this.mountFrom, seat, k);
      player.position.y += Math.sin(k * Math.PI) * 1.0 - 0.48 * k;
      player.yaw = dampAngle(player.yaw, dragon.yaw, 10, dt);
      a.pose.jump = 1;
    } else if (hero.root.parent !== dragon.seat) {
      this.attachRider();
      a.d.audio.happy();
    }
    camera.updateWalk(dt, a.d.input.state, dragon.position, dragon.yaw, true);
    if (a.t > 1.3) this.startTakeoff();
  }

  private startTakeoff(): void {
    const a = this.a;
    const { dragon, camera, audio } = a.d;
    this.takeoffFrom.copy(dragon.position);
    a.setMode('takeoff');
    camera.setMode('fly', 2.2);
    a.flight.start(dragon.position.x, dragon.position.y, dragon.position.z, dragon.yaw, 0, 0);
    audio.setMood('fly');
    a.director.onTakeoff();
  }

  private updateTakeoff(dt: number): void {
    const a = this.a;
    const { dragon, camera, audio } = a.d;
    const t = a.t;
    const fx = Math.sin(dragon.yaw);
    const fz = Math.cos(dragon.yaw);
    if (t < 0.7) {
      // Crouch and spread the wings.
      dragon.overrides = { crouch: smoothstep(0, 0.5, t), wingsOpen: smoothstep(0.1, 0.7, t), sit: 0, lie: 0 };
      dragon.intent.lookAt = null;
    } else {
      if (!dragon.flying) {
        audio.whoosh();
        audio.flap(1.2);
      }
      const k = (t - 0.7) / 1.6;
      const e = 1 - Math.pow(1 - Math.min(1, k), 2);
      const pos = tmp.copy(this.takeoffFrom).add(tmp2.set(fx * 16 * e, 11 * e, fz * 16 * e));
      const ground = a.d.world.hm.floorAt(pos.x, pos.z) + 1.5 * Math.min(1, k * 3);
      if (pos.y < ground) pos.y = ground;
      dragon.setFlight(pos, dragon.yaw, 0.45 * (1 - e), 0, 1, 0);
    }
    a.flight.x = dragon.position.x;
    a.flight.y = dragon.position.y;
    a.flight.z = dragon.position.z;
    a.flight.yaw = dragon.yaw;
    camera.updateFly(dt, a.d.input.state, { position: dragon.position, yaw: dragon.yaw, pitch: dragon.pitch, bank: 0, speed01: 0 });
    if (t > 2.3) {
      a.flight.start(dragon.position.x, dragon.position.y, dragon.position.z, dragon.yaw, 13, 3);
      a.setMode('fly');
      if (a.taming.stage === 'friends') {
        a.taming.finish();
        a.d.save.data.tamingStage = 'done';
        a.d.save.data.flightUnlocked = true;
        a.d.save.flush();
        this.startFlightTips();
      }
    }
  }

  // --- flying ---------------------------------------------------------------------

  private updateFly(dt: number, input: InputState): void {
    const a = this.a;
    const { dragon, camera, ui, world } = a.d;
    const f = a.flight;
    const climb = clamp(input.moveY + (input.up ? 1 : 0) - (input.down ? 1 : 0), -1, 1);
    f.update(dt, { steer: -input.moveX, climb, boost: input.boost }, this.env);
    if (input.interact) a.fun.tricks.tryTrick();
    dragon.setFlight(tmp.set(f.x, f.y, f.z), f.yaw, f.pitch, f.bank, f.flap, 1 - f.flap);
    dragon.intent.lookAt = null;
    // During a loop the camera rises with the dragon, a little less, so the loop shows.
    const follow = tmp2.copy(dragon.position).addScaledVector(dragon.trickOffset, 0.75);
    camera.updateFly(dt, input, { position: follow, yaw: f.yaw, pitch: f.pitch, bank: f.bank, speed01: f.speed01 });
    a.d.player.position.copy(dragon.position);

    this.firstFlightHint -= dt;
    const hints = a.d.save.data.settings.hints;
    if (f.returning) ui.setHint(T.flight.returning);
    else if (hints && this.firstFlightHint > this.landHintTime) ui.setHint(this.steerTip);
    else if (hints && this.firstFlightHint > 0) ui.setHint(T.flight.landHint);
    else ui.setHint(hints ? a.currentHint() : null);

    // Arch fly-through.
    const P = world.props;
    const side = Math.sign(f.x - P.archCentre.x);
    const inRing = Math.hypot(f.z - P.archCentre.z, (f.y - (P.archCentre.y - 15)) * 0.8) < P.archRadius + 8 && f.y < P.archCentre.y + 18;
    if (this.archSide !== 0 && side !== this.archSide && inRing) a.discover('arch');
    this.archSide = side;

    // Into the crystal caves: flying at the entrance glides straight in (or tap 💎 nearby).
    const caves = a.islands.caves;
    if (caves.flyingIn() || (input.fly && caves.flyInOffered)) {
      caves.flyIn();
      return;
    }
    if (input.fly) this.startLanding();
  }

  private startLanding(): void {
    const a = this.a;
    const { world, ui } = a.d;
    const f = a.flight;
    const spot = findLandingSpot(world.hm, f.x, f.z, f.yaw, (x, z) => world.treeBlocked(x, z));
    a.landing = new LandingPath({ x: f.x, y: f.y, z: f.z }, f.yaw, f.speed, spot, world.hm);
    ui.setHint(T.flight.landing);
    a.setMode('landing');
  }

  private updateLanding(dt: number, input: InputState): void {
    const a = this.a;
    const { dragon, camera, ui } = a.d;
    const L = a.landing!;
    const done = L.update(dt);
    dragon.setFlight(tmp.set(L.pos.x, L.pos.y, L.pos.z), L.yaw, L.pitch, 0, L.flap, 1 - L.flap);
    if (L.t > 0.9) dragon.overrides = { flying: 1 - smoothstep(0.9, 1, L.t) };
    camera.updateFly(dt, input, { position: dragon.position, yaw: L.yaw, pitch: L.pitch * 0.3, bank: 0, speed01: 0 });
    a.d.player.position.copy(dragon.position);
    if (done) {
      dragon.endFlight();
      dragon.place(L.spot.x, L.spot.z, L.yaw);
      a.d.audio.flap(1);
      a.landing = null;
      ui.setHint(null);
      this.startDismount();
    }
  }

  private startDismount(): void {
    const a = this.a;
    const { hero, dragon, player } = a.d;
    const seat = dragon.seat.getWorldPosition(new Vector3());
    this.detachRider();
    player.position.copy(seat);
    player.yaw = dragon.yaw;
    hero.root.position.copy(seat);
    this.mountFrom.copy(seat);
    a.setMode('dismount');
    a.d.audio.setMood('explore');
  }

  private updateDismount(dt: number): void {
    const a = this.a;
    const { player, dragon, camera, world } = a.d;
    const left = dragon.yaw + Math.PI / 2;
    const to = tmp.set(dragon.position.x + Math.sin(left) * 2, 0, dragon.position.z + Math.cos(left) * 2);
    to.y = world.hm.heightAt(to.x, to.z);
    const k = smoothstep(0, 0.8, a.t);
    player.position.lerpVectors(this.mountFrom, to, k);
    player.position.y += Math.sin(k * Math.PI) * 0.8;
    a.pose.jump = 1 - k;
    dragon.intent.stance = 'stand';
    dragon.intent.lookAt = a.heroHead;
    camera.updateFly(dt, a.d.input.state, { position: dragon.position, yaw: dragon.yaw, pitch: 0, bank: 0, speed01: 0 });
    if (a.t > 0.85) {
      player.place(to.x, to.z, dragon.yaw);
      camera.orbitYaw = dragon.yaw + Math.PI + 0.6;
      camera.orbitPitch = 0.3;
      camera.setMode('walk', 1.6);
      a.companion.resetIdle();
      dragon.play('hop');
      a.flyRest = 1.5;
      a.setMode('walk');
      a.director.onLanded();
    }
  }
}
