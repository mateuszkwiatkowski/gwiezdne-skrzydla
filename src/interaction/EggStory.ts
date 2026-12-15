import { Group, type Mesh, type MeshStandardMaterial, Vector3 } from 'three';
import { BABY_PALETTES } from '../dragon/DragonMaterials';
import type { DragonActor } from '../dragon/DragonActor';
import { BABY_SLOT } from '../dragon/Family';
import { ALPINE } from '../world/alpine';
import { dryFlatSpot } from '../world/spots';
import { dragonEgg } from '../world/winterDecor';
import { VILLAGE } from '../village/villageLayout';
import type { Adventure } from './Adventure';
import { BABY_NAMES, babyFlies, babySize, dayKey, newDay, warmUp } from './egg';
import type { Extra, ExtraContext, GuideTarget } from './Extras';
import { fishInMouth } from './feeding';
import { T } from '../ui/strings';

const tmp = new Vector3();
const head = new Vector3();

/**
 * The girl's own little dragon. A speckled egg waits in a nest on the mountain meadow (once the
 * dragon family is together). She carries it to the village fire pit, keeps it company until it's
 * warm, and it hatches: she picks its colours and its name. It follows her with the family and
 * grows a little every day she plays; from the next day on it flies along too.
 */
export class EggStory implements Extra {
  private nestSpot = new Vector3();
  private fireSpot = new Vector3();
  private egg: Mesh;
  private nest: Mesh;
  private eggGroup = new Group();
  private inHand: Mesh;
  baby: DragonActor | null = null;
  private time = 0;
  private hatching = 0;
  private parked = false;

  constructor(private a: Adventure) {
    const { world, hero } = a.d;
    const free = (x: number, z: number) => !world.treeBlocked(x, z) && !world.colliders.blocks(x, z, 1.5);
    const s = dryFlatSpot(world.hm, ALPINE.meadow[0] + 26, ALPINE.meadow[1] + 18, { free, maxR: 40, maxSlope: 12 });
    this.nestSpot.set(s.x, s.y, s.z);
    const f = VILLAGE.firePit;
    const fs = dryFlatSpot(world.hm, f.x + 2.4, f.z + 1.2, { maxR: 6 });
    this.fireSpot.set(fs.x, fs.y, fs.z);
    const m = dragonEgg('#7ab8f0');
    this.egg = m.egg;
    this.nest = m.nest;
    this.eggGroup.add(this.nest, this.egg);
    this.eggGroup.visible = false;
    world.scene.add(this.eggGroup);
    this.inHand = dragonEgg('#7ab8f0').egg;
    this.inHand.scale.setScalar(0.8);
    this.inHand.position.set(0, -0.35, 0.18);
    this.inHand.visible = false;
    hero.hand.add(this.inHand);
  }

  private get d() {
    return this.a.d;
  }

  private get s() {
    return this.d.save.data.fun.egg;
  }

  /** The egg turns up once the dragon family is all together. */
  private get available(): boolean {
    return this.a.taming.tamed && this.a.director.quest.finale;
  }

  start(): void {
    const s = this.s;
    if (s.stage === 'hatched') {
      const today = dayKey();
      const n = newDay(s.days, s.lastDay, today);
      const flewBefore = babyFlies(s.days);
      s.days = n.days;
      s.lastDay = today;
      this.makeBaby();
      if (n.grew) {
        const name = s.name;
        this.a.later(2.5, () => this.d.ui.toast('🐲', T.fun.egg.grew(name), T.fun.egg.newDay));
        if (!flewBefore && babyFlies(s.days)) this.a.later(3.5, () => this.d.ui.toast('🪽', T.fun.egg.flies(name)));
        this.d.save.markDirty();
      }
    } else if (this.baby) this.removeBaby();
    this.parked = false;
    this.hatching = 0;
    this.placeEgg();
  }

  private placeEgg(): void {
    const s = this.s;
    const at = s.stage === 'warming' ? this.fireSpot : this.nestSpot;
    this.eggGroup.position.copy(at);
    this.nest.visible = true;
  }

  private makeBaby(): void {
    const { family, world, dragon } = this.d;
    const pal = BABY_PALETTES[this.s.palette].palette;
    if (!this.baby) {
      this.baby = family.make(pal, babySize(this.s.days));
      this.baby.root.name = 'baby';
      world.scene.add(this.baby.root);
      family.extra.push(this.baby);
      this.baby.place(dragon.position.x - 2, dragon.position.z + 2, dragon.yaw);
    } else {
      this.baby.materials.setPalette(pal);
      this.baby.setSize(babySize(this.s.days));
    }
    family.flock.add(this.baby, BABY_SLOT);
  }

  private removeBaby(): void {
    const { family } = this.d;
    const b = this.baby!;
    family.flock.remove(b);
    family.flock.giveBack(b);
    b.root.removeFromParent();
    family.extra.splice(family.extra.indexOf(b), 1);
    this.baby = null;
  }

  get holding(): boolean {
    return this.s.stage === 'carried';
  }

  update(dt: number): void {
    this.time += dt;
    const s = this.s;
    const { world, player, family, dragon } = this.d;
    this.eggGroup.visible = this.available && (s.stage === 'hidden' || s.stage === 'warming') && !world.underground;
    this.inHand.visible = s.stage === 'carried' && !this.a.isRiding;
    world.village.warmFire = s.stage === 'warming';
    if (s.stage === 'warming') {
      const near = player.position.distanceTo(this.fireSpot) < 12 && !world.underground;
      const before = s.warmth;
      s.warmth = warmUp(s.warmth, dt, near);
      if (Math.floor(before * 4) !== Math.floor(s.warmth * 4)) this.d.save.markDirty();
      if (s.warmth >= 1 && this.hatching === 0 && this.a.mode === 'walk' && near) this.hatch();
    }
    // A warm egg wobbles more and more and glows faintly from inside.
    const w = s.stage === 'warming' ? s.warmth : 0;
    this.egg.rotation.z = Math.sin(this.time * (3 + w * 9)) * (0.03 + w * 0.18);
    (this.egg.material as MeshStandardMaterial).emissiveIntensity = w * 0.35 * (0.6 + 0.4 * Math.sin(this.time * 4));
    if (this.hatching > 0) {
      this.hatching -= dt;
      this.egg.scale.setScalar(1 + Math.max(0, this.hatching - 1) * 0.3 * Math.abs(Math.sin(this.time * 20)));
    }
    // A little one that can't fly yet waits on the ground while the others fly.
    const b = this.baby;
    if (b) {
      const flying = dragon.flying && !babyFlies(s.days);
      if (flying && !this.parked) {
        family.flock.borrow(b, true);
        b.moveTo(null);
        b.intent.stance = 'sit';
        this.parked = true;
      } else if (!dragon.flying && this.parked) {
        family.flock.giveBack(b);
        this.parked = false;
      }
      if (this.parked) b.intent.lookAt = dragon.position;
    }
  }

  context(p: Vector3): ExtraContext | null {
    if (!this.available || this.d.world.underground) return null;
    const s = this.s;
    if (s.stage === 'hidden' && Math.hypot(p.x - this.nestSpot.x, p.z - this.nestSpot.z) < 2.6)
      return { kind: 'extra', icon: '🥚', label: T.fun.egg.take, run: () => this.take(), pulse: true };
    if (s.stage === 'carried' && Math.hypot(p.x - VILLAGE.firePit.x, p.z - VILLAGE.firePit.z) < 6)
      return { kind: 'extra', icon: '🔥', label: T.fun.egg.layDown, run: () => this.layDown(), pulse: true };
    if (s.stage === 'warming' && Math.hypot(p.x - this.fireSpot.x, p.z - this.fireSpot.z) < 2.8)
      return { kind: 'extra', icon: '🥚', label: T.fun.egg.cuddle, run: () => this.cuddle() };
    const b = this.baby;
    if (b && !b.flying && this.a.islands.quest.hasFish) {
      b.headPosition(head);
      if (Math.hypot(head.x - p.x, head.z - p.z) < 2.4) return { kind: 'extra', icon: '🐟', label: T.fun.egg.feed, run: () => this.feed() };
    }
    return null;
  }

  private take(): void {
    this.s.stage = 'carried';
    this.a.busy = 0.6;
    this.d.audio.discover();
    this.d.ui.toast('🥚', T.fun.egg.found);
    this.d.save.flush();
  }

  private layDown(): void {
    this.s.stage = 'warming';
    this.placeEgg();
    this.a.busy = 0.8;
    this.d.audio.happy();
    this.d.ui.toast('🔥', T.fun.egg.laid);
    this.d.save.flush();
  }

  private cuddle(): void {
    const s = this.s;
    s.warmth = warmUp(s.warmth, 0, false, true);
    this.a.busy = 0.9;
    this.a.pose.pet = 1;
    this.d.audio.purr(1);
    this.d.world.puffs.emit('hearts', tmp.copy(this.fireSpot).setY(this.fireSpot.y + 1));
  }

  private hatch(): void {
    const { audio, world, ui, save } = this.d;
    this.hatching = 2.2;
    this.a.busy = 1e6;
    audio.curious();
    const at = tmp.copy(this.fireSpot);
    this.a.later(2.2, () => {
      world.puffs.emit('sparkle', at.clone().setY(at.y + 0.6));
      world.puffs.emit('sneeze', at.clone().setY(at.y + 0.5));
      audio.discover();
      this.eggGroup.visible = false;
      const s = this.s;
      s.stage = 'hatched';
      s.days = 0;
      s.lastDay = dayKey();
      s.name = s.name || BABY_NAMES[0];
      this.makeBaby();
      const b = this.baby!;
      b.place(at.x, at.z, Math.atan2(this.d.player.position.x - at.x, this.d.player.position.z - at.z));
      this.d.family.flock.borrow(b);
      b.play('hop');
      void ui.egg
        .ask(BABY_PALETTES, BABY_NAMES, (i) => b.materials.setPalette(BABY_PALETTES[i].palette), { palette: s.palette, name: s.name })
        .then((c) => {
          s.palette = c.palette;
          s.name = c.name;
          this.d.family.flock.giveBack(b);
          b.play('flutter');
          this.a.busy = 0.5;
          ui.toast('🐲', T.fun.egg.hello(c.name));
          this.a.discover('egg');
          save.flush();
        });
      save.flush();
    });
  }

  private feed(): void {
    const b = this.baby!;
    if (!this.a.islands.quest.spendFish()) return;
    this.d.ui.setFish(this.a.islands.quest.s.fish, true);
    b.moveTo(null);
    b.play('eat');
    fishInMouth(this.a, b, 0.8, 1.1);
    this.a.later(2.8, () => {
      b.play('flutter');
      this.d.world.puffs.emit('hearts', b.headPosition(head).add(tmp.set(0, 0.4, 0)));
    });
    this.a.busy = 1.6;
    this.a.islands.save();
  }

  guide(): GuideTarget | null {
    if (!this.available) return null;
    const s = this.s.stage;
    if (s === 'hidden') return { pos: this.nestSpot, icon: '🥚' };
    if (s === 'carried') return { pos: this.fireSpot, icon: '🔥' };
    if (s === 'warming') return { pos: this.fireSpot, icon: '🥚' };
    return null;
  }

  hint(): string | null {
    if (!this.available) return null;
    const s = this.s;
    if (s.stage === 'hidden') return T.fun.egg.hintNest;
    if (s.stage === 'carried') return T.fun.egg.hintCarry;
    if (s.stage === 'warming') {
      const near = this.d.player.position.distanceTo(this.fireSpot) < 12;
      if (!near) return T.fun.egg.hintWait;
      return s.warmth > 0.7 ? T.fun.egg.hintSoon : T.fun.egg.hintWarm;
    }
    return null;
  }
}
