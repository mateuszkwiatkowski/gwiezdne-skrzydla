import { Vector3 } from 'three';
import { smoothstep } from '../core/math';
import { LandingPath } from '../flight/Landing';
import { headingIntoCave, nearCaveMouth, walkingIntoCave } from '../world/caveApproach';
import { T } from '../ui/strings';
import { ALPINE } from '../world/alpine';
import { CAVE_ARRIVE, CHAMBERS, CRYSTALS, SKYLIGHT } from '../world/caves';
import type { Adventure, Context } from './Adventure';
import type { IslandDirector } from './IslandDirector';
import { endScene } from './scenes';

const tmp = new Vector3();
const look = new Vector3();

type Phase = 'enter' | 'exit' | 'free' | 'escape' | 'flyIn';

/**
 * Kryształowe Podziemia: going in and out, waking the four crystals, finding the friend,
 * taking the Light Crystal and flying out through the roof with both dragons.
 */
export class CaveScenes {
  phase: Phase | null = null;
  private t = 0;
  private faded = false;
  private from = new Vector3();
  private path: LandingPath | null = null;

  constructor(
    private a: Adventure,
    private isl: IslandDirector,
  ) {}

  private get d() {
    return this.a.d;
  }

  private get q() {
    return this.isl.quest;
  }

  /** Restore the caves from the save (new game, continue). */
  start(): void {
    const { world, family, dragon } = this.d;
    const cave = world.cave;
    world.setUnderground(false);
    family.setUnderground(false, dragon);
    this.q.s.crystals.forEach((i) => {
      cave.wake(i, true);
      cave.openGate(i, true);
    });
    if (this.q.s.friendFreed) cave.openGate(4, true);
    if (this.q.s.lightCrystal) cave.takeLight(true);
    this.phase = null;
  }

  /** Riding during the escape scene. */
  get riding(): boolean {
    return (this.phase === 'escape' && this.t > 0.6) || this.phase === 'flyIn';
  }

  // --- going in on the dragon, or on foot ---------------------------------------------

  /** In flight: is the dragon heading straight into the entrance? */
  flyingIn(): boolean {
    const f = this.a.flight;
    return headingIntoCave(this.d.world.cave.mouthInfo, f.x, f.y, f.z, f.yaw);
  }

  /** In flight near the entrance: the 🛬 button offers "Do jaskini" instead. */
  get flyInOffered(): boolean {
    const f = this.a.flight;
    return nearCaveMouth(this.d.world.cave.mouthInfo, f.x, f.y, f.z);
  }

  /** The game takes the reins: a smooth glide into the arch, then the fade into the caves. */
  flyIn(): void {
    const a = this.a;
    const { world } = this.d;
    const m = world.cave.mouthInfo;
    const f = a.flight;
    const spot = { x: m.x, y: m.y + 1.2, z: m.z };
    this.path = new LandingPath({ x: f.x, y: f.y, z: f.z }, f.yaw, Math.max(f.speed, 12), spot, world.hm, { x: -Math.sin(m.yaw), z: -Math.cos(m.yaw) });
    this.begin('flyIn');
  }

  /** On foot: just walk into the dark opening. */
  checkWalkIn(): void {
    const a = this.a;
    const { world, player } = this.d;
    if (a.mode !== 'walk' || world.underground || a.busy > 0 || player.speed < 0.3) return;
    const p = player.position;
    if (walkingIntoCave(world.cave.mouthInfo, p.x, p.z)) this.begin('enter');
  }

  private updateFlyIn(dt: number): void {
    const a = this.a;
    const { dragon, camera, player, ui, input } = this.d;
    const L = this.path!;
    const done = L.update(dt);
    dragon.setFlight(tmp.set(L.pos.x, L.pos.y, L.pos.z), L.yaw, L.pitch * 0.5, 0, Math.max(0.3, L.flap), 0);
    dragon.update(dt);
    player.position.copy(dragon.position);
    camera.updateFly(dt, input.state, { position: dragon.position, yaw: L.yaw, pitch: 0, bank: 0, speed01: 0 });
    if (L.t > 0.68 && !this.faded) {
      this.faded = true;
      void ui.fade(1, 0.6, '#05030a');
    }
    if (!done) return;
    a.flightScenes.detachRider();
    camera.setMode('walk', 0.01);
    this.swap(true);
    // Carry on as if the girl had walked in: fade back in, then walk.
    this.phase = 'enter';
    this.t = 0.8;
  }

  contextNear(p: Vector3): Context {
    const { world } = this.d;
    const cave = world.cave;
    if (!world.underground) {
      const near = Math.hypot(p.x - cave.mouthOut.x, p.z - cave.mouthOut.z) < 5 || Math.hypot(p.x - cave.mouth.x, p.z - cave.mouth.z) < 6;
      return near ? { kind: 'caveEnter', icon: '💎', label: T.cave.enter, run: () => this.begin('enter') } : null;
    }
    if (Math.hypot(p.x - cave.exit.x, p.z - cave.exit.z) < 4) return { kind: 'caveExit', icon: '☀️', label: T.cave.exit, run: () => this.begin('exit') };
    for (let i = 0; i < CRYSTALS.length; i++) {
      if (this.q.s.crystals.includes(i)) continue;
      if (Math.hypot(p.x - CRYSTALS[i][0], p.z - CRYSTALS[i][1]) < 4.2) return { kind: 'crystal', icon: '✨', label: T.cave.wake, run: () => this.wake(i) };
    }
    const friend = this.isl.friend;
    if (friend.state === 'lost' && this.q.allCrystals && friend.pos.distanceTo(p) < 3.6) {
      return { kind: 'friendFree', icon: '👋', label: T.cave.hello, run: () => this.begin('free') };
    }
    if (this.q.s.friendFreed && !this.q.s.lightCrystal && Math.hypot(p.x - cave.lightPos.x, p.z - cave.lightPos.z) < 4.5) {
      return { kind: 'lightCrystal', icon: '🌟', label: T.cave.take, run: () => this.takeLight() };
    }
    return null;
  }

  private begin(p: Phase): void {
    this.phase = p;
    this.t = 0;
    this.faded = false;
    this.from.copy(this.d.player.position);
    this.a.setMode('cave');
    this.d.ui.setHint(null);
    if (p === 'enter' || p === 'exit') void this.d.ui.fade(1, 0.7, '#05030a');
    if (p === 'free') this.d.ui.setLetterbox(true);
  }

  private wake(i: number): void {
    const { world, audio, dragon, ui } = this.d;
    this.q.wakeCrystal(i);
    world.cave.wake(i);
    world.cave.openGate(i);
    audio.islands?.crystal(i);
    dragon.play('hop');
    this.a.busy = 1.4;
    this.a.pose.wave = 1;
    ui.toast('💎', T.cave.woke(this.q.s.crystals.length));
    if (this.q.allCrystals) this.a.later(2.5, () => ui.toast('👂', T.cave.calling(this.isl.friendInfo())));
    this.isl.save();
  }

  private takeLight(): void {
    const { world, audio, ui } = this.d;
    this.q.takeLightCrystal();
    world.cave.takeLight();
    audio.islands?.lightCrystal();
    ui.toast('✨', T.cave.tookLight);
    this.isl.save();
    this.begin('escape');
    ui.setLetterbox(true);
  }

  // --- scenes ----------------------------------------------------------------------

  updateScene(dt: number): void {
    this.t += dt;
    switch (this.phase) {
      case 'enter':
      case 'exit':
        this.updateDoor(dt);
        break;
      case 'free':
        this.updateFree(dt);
        break;
      case 'escape':
        this.updateEscape(dt);
        break;
      case 'flyIn':
        this.updateFlyIn(dt);
        break;
      default:
        this.a.setMode('walk');
    }
  }

  /** Fade to black, swap the world, fade back in. */
  private updateDoor(dt: number): void {
    const a = this.a;
    const { player, camera } = this.d;
    a.stepPlayer(dt, null);
    a.walkPose(dt);
    camera.updateWalk(dt, this.d.input.state, player.position, player.yaw, false);
    if (this.t < 0.75 || this.faded) {
      if (this.faded && this.t > 1.6) {
        a.setMode('walk');
        this.phase = null;
      }
      return;
    }
    this.faded = true;
    this.swap(this.phase === 'enter');
  }

  /** Swap the world (cave or mountain) behind the black fade and put everyone in place. */
  private swap(going: boolean): void {
    const a = this.a;
    const { world, player, dragon, camera, family, ui, audio } = this.d;
    // Behind the black fade: whoever she flew in on, Węgielek comes along into the caves.
    a.mounts.reset();
    world.setUnderground(going);
    family.setUnderground(going, dragon);
    const friend = this.isl.friend;
    if (going) {
      const [x, z] = CAVE_ARRIVE;
      const yaw = Math.atan2(CHAMBERS.grotto.at[0] - x, CHAMBERS.grotto.at[1] - z);
      player.place(x, z, yaw);
      dragon.place(x + Math.sin(yaw + 2.4) * 3, z + Math.cos(yaw + 2.4) * 3, yaw);
      audio.setMood('cave');
    } else {
      const c = world.cave;
      player.place(c.mouthOut.x, c.mouthOut.z, c.mouthYaw);
      dragon.place(c.mouthOut.x + Math.cos(c.mouthYaw) * 3, c.mouthOut.z - Math.sin(c.mouthYaw) * 3, c.mouthYaw);
      audio.setMood('explore');
    }
    dragon.endFlight();
    family.flock.snap(dragon);
    if (friend.state === 'with') friend.placeAt(player.position.x - 1.5, player.position.z - 1, player.yaw);
    a.companion.resetIdle();
    camera.snapBehind(player.position, player.yaw);
    void ui.fade(0, 0.8, '#05030a');
  }

  /** The girl finds her friend: they jump up, Bursztyn wakes, a few words, then on together. */
  private updateFree(dt: number): void {
    const a = this.a;
    const { player, camera, family, ui, audio } = this.d;
    const friend = this.isl.friend;
    a.stepPlayer(dt, null);
    a.walkPose(dt);
    const fp = friend.pos;
    player.yaw = Math.atan2(fp.x - player.position.x, fp.z - player.position.z);
    // Side shot of both of them.
    const mid = tmp.copy(fp).add(player.position).multiplyScalar(0.5);
    const dx = fp.x - player.position.x;
    const dz = fp.z - player.position.z;
    const l = Math.hypot(dx, dz) || 1;
    camera.cinePos.set(mid.x - (dz / l) * 4.4, mid.y + 1.8, mid.z + (dx / l) * 4.4);
    camera.cineLook.set(mid.x, mid.y + 0.9, mid.z);
    if (this.t < 0.05) camera.setMode('cinematic', 1);
    camera.updateCinematic(dt);
    if (this.t > 0.6 && friend.state === 'lost') {
      friend.state = 'scene';
      audio.happy();
      a.pose.wave = 1;
      const amber = family.amber;
      amber.intent.eyesClosed = false;
      amber.intent.stance = 'stand';
      amber.play('hop');
    }
    if (friend.state === 'scene') {
      family.amber.update(dt);
    }
    if (this.t > 1.4 && !this.faded) {
      this.faded = true;
      const f = this.isl.friendInfo();
      void ui.talk.say({ icon: f.girl ? '👧' : '👦', name: f.name }, T.cave.friendLines(f, this.d.save.data.settings.amberName), [{ label: T.cave.hello, icon: '🙌', primary: true }]).then(() => {
        ui.talk.close();
        this.q.freeFriend();
        friend.join();
        this.d.world.cave.openGate(4);
        ui.toast('🙌', T.cave.freed(f));
        audio.discover();
        this.isl.save();
        this.phase = null;
        endScene(a);
      });
    }
  }

  /** Both dragons rise through the skylight, then out over the snowy peaks. */
  private updateEscape(dt: number): void {
    const a = this.a;
    const { player, dragon, camera, family, ui, audio, world } = this.d;
    const friend = this.isl.friend;
    const amber = family.amber;
    const t = this.t;
    const [sx, sz] = SKYLIGHT.at;
    const floorY = world.hm.heightAt(sx, sz);
    if (t < 0.6) {
      a.stepPlayer(dt, null);
      dragon.intent.stance = 'stand';
      dragon.moveTo(tmp.set(sx + 2, floorY, sz));
      family.flock.remove(amber);
      return;
    }
    if (!a.isRiding || dragon.seat !== this.d.hero.root.parent) {
      a.flightScenes.attachRider();
      friend.setRiding(true);
      audio.whoosh();
    }
    const k = smoothstep(0.6, 4.4, t);
    const y = floorY + 1 + k * 95;
    dragon.setFlight(tmp.set(sx + 2, y, sz), 0.3, 0.9, 0, 1, 0);
    amber.setFlight(tmp.set(sx - 2.2, y - 1.5, sz + 1), 0.3, 0.9, 0, 1, 0);
    dragon.update(dt);
    amber.update(dt);
    player.position.copy(dragon.position);
    camera.cinePos.set(sx + 9, floorY + 3, sz + 9);
    camera.cineLook.copy(look.copy(dragon.position).add(tmp.set(0, 2, 0)));
    if (t < 0.7) camera.setMode('cinematic', 0.8);
    camera.updateCinematic(dt);
    if (t > 3.3 && !this.faded) {
      this.faded = true;
      void ui.fade(1, 0.9, '#fffaf0');
    }
    if (t > 4.4) this.burstOut();
  }

  private burstOut(): void {
    const a = this.a;
    const { world, family, dragon, camera, ui, audio } = this.d;
    world.setUnderground(false);
    const [px, pz] = ALPINE.peaks[0].at;
    const x = px + 70;
    const z = pz + 50;
    const y = world.hm.floorAt(x, z) + 40;
    // Head for the jungle and its village.
    const yaw = Math.atan2(1050 - x, 700 - z);
    a.flight.start(x, y, z, yaw, 15, 4);
    dragon.setFlight(tmp.set(x, y, z), yaw, 0.2, 0, 1, 0);
    family.setUnderground(false, dragon);
    this.isl.friend.join();
    family.flock.snap(dragon);
    camera.setMode('fly', 0.01);
    camera.snapFly(x, y, z, yaw);
    ui.setLetterbox(false);
    audio.setMood('fly');
    void ui.fade(0, 1.4, '#fffaf0');
    ui.toast('🐉', this.q.s.villageFound ? T.cave.toVillage : T.cave.findVillage);
    this.phase = null;
    a.setMode('fly');
  }
}
