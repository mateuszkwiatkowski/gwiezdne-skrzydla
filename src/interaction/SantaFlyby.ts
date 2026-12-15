import { Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { SantaSleigh } from '../world/santaSleigh';
import { giftBox } from '../world/winterDecor';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext, GuideTarget } from './Extras';
import { christmasTime, FLYBY_SECONDS, nextFlyby, planFlyby, santaSky, sleighPose, type FlybyPlan, type SleighPose } from './santa';
import { T } from '../ui/strings';

const tmp = new Vector3();
const right = new Vector3();

/** A knitted winter hat with a pompom: Santa's present for the girl. */
function beanie(): Group {
  const g = new Group();
  const wool = new MeshStandardMaterial({ color: '#e0508a', roughness: 0.95 });
  const white = new MeshStandardMaterial({ color: '#fff6f0', roughness: 0.95 });
  const dome = new Mesh(new SphereGeometry(0.195, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), wool);
  const band = new Mesh(new TorusGeometry(0.19, 0.04, 8, 20), white);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.02;
  const pompom = new Mesh(new SphereGeometry(0.07, 10, 8), white);
  pompom.position.y = 0.2;
  g.add(dome, band, pompom);
  g.position.set(0, 0.25, -0.01);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/**
 * A Christmas easter egg: on winter evenings and nights, now and then, sleigh bells jingle and
 * Santa's sleigh flies over the girl, pulled by four reindeer, leaving a trail of stardust. Nothing
 * to do but look up (and wave, or take a photo). Around Christmas Eve he comes more often and
 * leaves a present for the girl under the Christmas tree on the beach: a warm hat she then wears.
 */
export class SantaFlyby implements Extra {
  readonly sleigh = new SantaSleigh();
  private plan: FlybyPlan | null = null;
  private pose: SleighPose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0 };
  private t = 0;
  private y = 0;
  private wait = 0;
  private bellTimer = 0;
  private dustTimer = 0;
  private closest = Infinity;
  private hopped = false;
  private gift: Group;
  private giftSpot = new Vector3();
  private hat: Group;

  constructor(private a: Adventure) {
    const { world, hero } = a.d;
    this.sleigh.root.visible = false;
    world.scene.add(this.sleigh.root);
    this.gift = giftBox('#c8282c', '#f4f0ea', 0.8);
    this.gift.visible = false;
    // Under the beach Christmas tree, on the side away from the dragons' gift.
    const tree = world.winter.treeSpots[1];
    this.giftSpot.set(tree.x - 2.3, world.hm.heightAt(tree.x - 2.3, tree.z - 1.5), tree.z - 1.5);
    this.gift.position.copy(this.giftSpot);
    world.winter.group.add(this.gift);
    this.hat = beanie();
    this.hat.visible = false;
    hero.head.add(this.hat);
  }

  private get d() {
    return this.a.d;
  }

  private get fun() {
    return this.d.save.data.fun;
  }

  /** The sleigh is in the sky right now. */
  get playing(): boolean {
    return this.plan !== null;
  }

  start(): void {
    this.stop();
    this.wait = nextFlyby(true, christmasTime());
  }

  private stop(): void {
    this.plan = null;
    this.sleigh.root.visible = false;
  }

  /** Begin a fly-over now (also for tests and screenshots). */
  begin(): void {
    const { ui, save } = this.d;
    const f = this.a.focus;
    this.plan = planFlyby(f);
    this.t = 0;
    this.y = -1e9;
    this.closest = Infinity;
    this.hopped = false;
    this.sleigh.root.visible = true;
    // Only the first few times (or at Christmas), so it stays a little secret the rest of the time.
    if (save.data.fun.santaSeen < 2 || christmasTime()) this.a.later(2.5, () => ui.toast('🔔', T.fun.santa.bells));
  }

  private get skyOk(): boolean {
    const { world } = this.d;
    const m = this.a.mode;
    return santaSky(world.winter.on, world.timeOfDay) && !world.underground && (m === 'walk' || m === 'fly');
  }

  update(dt: number): void {
    const { world } = this.d;
    this.gift.visible = this.fun.santaGift === 'waiting' && world.winter.on;
    this.hat.visible = this.fun.santaGift === 'opened' && world.winter.on;
    if (!this.plan) {
      if (!this.a.taming.tamed || !this.skyOk) return;
      this.wait -= dt;
      if (this.wait <= 0) this.begin();
      return;
    }
    if (world.underground || !world.winter.on) {
      this.stop();
      this.wait = nextFlyby(false, christmasTime());
      return;
    }
    this.t += dt / FLYBY_SECONDS;
    if (this.t >= 1) {
      this.finish();
      return;
    }
    const p = sleighPose(this.plan, this.t, this.pose);
    // Never through a hill: lift over the ground below (the mountains are high).
    const ground = world.hm.floorAt(p.x, p.z);
    const want = Math.max(p.y, ground + 16);
    this.y = this.y < -1e8 ? want : this.y + (want - this.y) * Math.min(1, dt * (want > this.y ? 2.5 : 0.8));
    const y = this.y;
    const r = this.sleigh.root;
    r.position.set(p.x, y, p.z);
    r.rotation.set(0, p.yaw, p.roll, 'YXZ');
    this.sleigh.update(dt);
    const cam = this.d.camera.camera;
    const dist = r.position.distanceTo(cam.position);
    this.closest = Math.min(this.closest, dist);
    this.sleigh.wave = dist < 120 ? 1 : 0.3;
    // Bells: louder as it comes closer, from the side it's on.
    this.bellTimer -= dt;
    if (this.bellTimer <= 0) {
      this.bellTimer = 0.14 + Math.random() * 0.12;
      right.set(1, 0, 0).applyQuaternion(cam.quaternion);
      const pan = Math.max(-0.9, Math.min(0.9, tmp.copy(r.position).sub(cam.position).normalize().dot(right)));
      const fade = Math.min(1, this.t * 6, (1 - this.t) * 6);
      this.d.audio.islands?.sleighBells(Math.min(1, 220 / Math.max(60, dist)) * fade * 0.8, pan);
    }
    // Stardust trail (sparser on the low quality setting, where weather effects are off too).
    this.dustTimer -= dt;
    if (this.dustTimer <= 0) {
      this.dustTimer = world.weather.enabled ? 0.05 : 0.12;
      tmp.set(-Math.sin(p.yaw) * 2, 0.8, -Math.cos(p.yaw) * 2).add(r.position);
      world.puffs.emit('stardust', tmp);
    }
    // Close by: say hello, and the little dragons on the ground hop with joy.
    if (dist < 180) this.a.discover('santa');
    if (dist < 120 && !this.hopped) {
      this.hopped = true;
      this.d.audio.happy();
      if (!this.d.dragon.flying) for (const m of this.d.family.flock.members) if (!m.actor.flying && !m.actor.busy) m.actor.play('hop');
      if (!this.a.isRiding) this.a.pose.wave = 1;
    }
  }

  private finish(): void {
    const { ui, save, audio } = this.d;
    const seen = this.closest < 260;
    this.stop();
    this.wait = nextFlyby(false, christmasTime());
    if (!seen) return;
    save.data.fun.santaSeen++;
    if (christmasTime() && save.data.fun.santaGift === 'none') {
      save.data.fun.santaGift = 'waiting';
      audio.discover();
      this.a.later(1.5, () => ui.toast('🎅', T.fun.santa.left()));
    }
    save.markDirty();
  }

  context(p: Vector3): ExtraContext | null {
    if (this.fun.santaGift !== 'waiting' || !this.d.world.winter.on) return null;
    if (Math.hypot(p.x - this.giftSpot.x, p.z - this.giftSpot.z) > 2.4) return null;
    return { kind: 'extra', icon: '🎁', label: T.fun.santa.open, run: () => this.open(), pulse: true };
  }

  private open(): void {
    const { ui, audio, world, save } = this.d;
    save.data.fun.santaGift = 'opened';
    this.a.busy = 1;
    audio.discover();
    audio.happy();
    world.puffs.emit('sparkle', tmp.copy(this.giftSpot).setY(this.giftSpot.y + 0.8));
    ui.toast('🧶', T.fun.santa.hat(), T.fun.santa.hatSub);
    this.a.discover('santaGift');
    save.flush();
  }

  guide(): GuideTarget | null {
    if (this.plan) return { pos: this.sleigh.position, icon: '🎅', noBeacon: true };
    if (this.fun.santaGift === 'waiting' && this.d.world.winter.on && !this.d.world.underground) return { pos: this.giftSpot, icon: '🎁' };
    return null;
  }

  hint(): string | null {
    if (this.plan) return T.fun.santa.hintWave;
    if (this.fun.santaGift === 'waiting' && this.d.world.winter.on) return T.fun.santa.hintGift;
    return null;
  }
}
