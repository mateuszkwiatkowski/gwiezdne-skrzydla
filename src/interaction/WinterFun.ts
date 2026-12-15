import { Group, type Object3D, Vector3 } from 'three';
import type { DragonActor } from '../dragon/DragonActor';
import type { DragonPalette } from '../dragon/DragonMaterials';
import { ALPINE } from '../world/alpine';
import { ISLANDS } from '../world/archipelago';
import { POI } from '../world/island';
import { dryFlatSpot } from '../world/spots';
import { giftBox, scarf, Snowman } from '../world/winterDecor';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext, GuideTarget } from './Extras';
import { dragonName } from './feeding';
import { FEED_REACTIONS } from '../dragon/feedReactions';
import { Gifts, PRESENTS } from './gifts';
import { DRAGON_IDS, type DragonId } from './IslandQuest';
import { countDone, nearestGuide } from './Extras';
import { T } from '../ui/strings';

const tmp = new Vector3();
const head = new Vector3();

interface Scarf {
  actor: DragonActor;
  mesh: Group;
  palette: DragonPalette | null;
}

/**
 * Winter fun: the Mikołajki gifts (one for each dragon, hidden around the islands; pick it up
 * and give it to its dragon), snowmen to build (the dragons help and dance round them), and
 * warm scarves for everyone. Only while it's winter (Settings → Pora roku, or the calendar).
 */
export class WinterFun implements Extra {
  gifts = new Gifts();
  private boxes = new Map<DragonId, Group>();
  private spots = new Map<DragonId, Vector3>();
  private inHand: Group;
  private snowmen: { man: Snowman; at: Vector3 }[] = [];
  private scarves: Scarf[] = [];
  private time = 0;
  private dance = 0;
  private built = false;

  constructor(private a: Adventure) {
    this.inHand = giftBox('#e0383e', '#ffd34a', 0.34);
    this.inHand.position.set(0, -0.12, 0.12);
    this.inHand.visible = false;
    a.d.hero.hand.add(this.inHand);
  }

  private get d() {
    return this.a.d;
  }

  get on(): boolean {
    return this.d.world.winter.on;
  }

  /** Gifts, snowmen and scarves are built once, the first time they're needed. */
  private build(): void {
    if (this.built) return;
    this.built = true;
    const { world, family, dragon } = this.d;
    const g = world.winter.group;
    const free = (x: number, z: number) => !world.treeBlocked(x, z) && !world.colliders.blocks(x, z, 1.5);
    const [beachTree, villageTree] = [world.winter.treeSpots[1], world.winter.treeSpots[0]];
    const jungle = ISLANDS.find((i) => i.id === 'jungle')!.landingSpots[0];
    const where: Record<DragonId, [number, number]> = {
      // Under the Christmas trees, and in the places the dragons love.
      wegielek: [beachTree.x + 2.2, beachTree.z + 1.4],
      kropka: [POI.valley[0] + 6, POI.valley[1] + 4],
      pestka: [world.props.cliffViewpoint.x - 6, world.props.cliffViewpoint.z + 4],
      kropelka: [POI.lagoon[0] + 70, POI.lagoon[1] + 10],
      wicherek: [POI.glade[0] + 8, POI.glade[1] + 6],
      spioszek: [villageTree.x + 2.2, villageTree.z + 1.4],
      perelka: [ALPINE.meadow[0] + 10, ALPINE.meadow[1] - 6],
      bursztyn: [jungle[0] + 6, jungle[1] + 6],
    };
    const all = [dragon, ...family.all];
    for (const id of DRAGON_IDS) {
      const s = dryFlatSpot(world.hm, where[id][0], where[id][1], { free, maxR: 30 });
      const pal = this.paletteOf(id, all);
      const box = giftBox(pal.membrane, pal.starA);
      box.position.set(s.x, s.y, s.z);
      box.rotation.y = s.x * 0.7;
      g.add(box);
      this.boxes.set(id, box);
      this.spots.set(id, new Vector3(s.x, s.y, s.z));
      world.cover.clear(s.x, s.z, 2);
    }
    for (const [x, z] of [
      [POI.spawn[0] + 14, POI.spawn[1] - 22],
      [ALPINE.meadow[0] - 12, ALPINE.meadow[1] + 8],
    ]) {
      const s = dryFlatSpot(world.hm, x, z, { free, maxR: 25, maxSlope: 10 });
      const man = new Snowman();
      man.group.position.set(s.x, s.y, s.z);
      g.add(man.group);
      this.snowmen.push({ man, at: man.group.position });
    }
    for (const actor of all) {
      const mesh = scarf('#e0383e', '#ffffff');
      mesh.rotation.x = -1.2;
      mesh.position.set(0, -0.05, 0.05);
      actor.neck.add(mesh);
      this.scarves.push({ actor, mesh, palette: null });
    }
  }

  private paletteOf(id: DragonId, all: DragonActor[]): DragonPalette {
    const { family, dragon } = this.d;
    const actor = family.actorOf(id, dragon);
    return (all.includes(actor) ? actor : dragon).materials.palette;
  }

  start(): void {
    this.gifts = new Gifts(this.d.save.data.fun.gifts);
    this.build();
    this.snowmen.forEach((s) => (s.man.progress = 0));
    this.dance = 0;
  }

  private save(): void {
    const fun = this.d.save.data.fun;
    fun.gifts = this.gifts.snapshot();
    this.d.save.flush();
  }

  update(dt: number): void {
    this.time += dt;
    const { world } = this.d;
    // The season itself is run by the world's environment (see `Environment`).
    const snowy = world.winter.on;
    for (const [id, box] of this.boxes) {
      box.visible = snowy && !this.gifts.found.has(id);
      if (box.visible) box.position.y = this.spots.get(id)!.y + Math.max(0, Math.sin(this.time * 2 + box.position.x)) * 0.12;
    }
    this.inHand.visible = snowy && this.gifts.carrying.length > 0 && !this.a.isRiding;
    for (const s of this.scarves) {
      s.mesh.visible = snowy && s.actor.root.visible;
      const p = s.actor.materials.palette;
      if (p !== s.palette) {
        s.palette = p;
        // Knitted in the dragon's star colour, with white stripes (bright against any body).
        const [ring, stripe] = s.mesh.children as Array<Object3D & { material: { color: { set(c: string): void } } }>;
        ring.material.color.set(p.starA);
        stripe.material.color.set(p.starA === '#ffeb99' ? '#e0383e' : '#ffffff');
      }
    }
    for (const s of this.snowmen) s.man.update(dt);
    // Everyone dances round a finished snowman for a little while.
    if (this.dance > 0) {
      this.dance -= dt;
      const { family } = this.d;
      for (const m of family.flock.members) if (!m.actor.busy && !m.actor.flying && Math.random() < dt * 0.8) m.actor.play('hop');
    }
  }

  get holding(): boolean {
    return this.on && this.gifts.carrying.length > 0;
  }

  context(p: Vector3): ExtraContext | null {
    if (!this.on || this.d.world.underground) return null;
    for (const id of this.gifts.hidden) {
      const s = this.spots.get(id)!;
      if (Math.hypot(s.x - p.x, s.z - p.z) < 2.6) return { kind: 'extra', icon: '🎁', label: T.fun.winter.take, run: () => this.pick(id), pulse: true };
    }
    const carrying = this.gifts.carrying;
    if (carrying.length) {
      const { family, dragon } = this.d;
      for (const id of carrying) {
        const actor = family.actorOf(id, dragon);
        if (!actor.root.visible || actor.flying) continue;
        actor.headPosition(head);
        const d = Math.min(Math.hypot(head.x - p.x, head.z - p.z), Math.hypot(actor.position.x - p.x, actor.position.z - p.z) + 0.6 * actor.size);
        if (d < 3.6) return { kind: 'extra', icon: '🎁', label: T.fun.winter.give, run: () => this.give(id, actor), pulse: true };
      }
    }
    for (const s of this.snowmen) {
      if (Math.hypot(s.at.x - p.x, s.at.z - p.z) < 3.4) {
        const done = s.man.progress >= 4;
        return { kind: 'extra', icon: '⛄', label: done ? T.fun.winter.again : T.fun.winter.snowman, run: () => this.snowball(s) };
      }
    }
    return null;
  }

  private pick(id: DragonId): void {
    const { ui, audio, world } = this.d;
    if (!this.gifts.pick(id)) return;
    this.a.busy = 0.6;
    world.puffs.emit('sparkle', tmp.copy(this.spots.get(id)!).setY(this.spots.get(id)!.y + 0.6));
    audio.discover();
    ui.toast('🎁', T.fun.winter.giftFor(dragonName(this.a, id)), T.fun.winter.tag);
    this.save();
  }

  private give(id: DragonId, actor: DragonActor): void {
    const { ui, audio, world } = this.d;
    if (!this.gifts.give(id)) return;
    this.a.busy = 1.2;
    actor.moveTo(null);
    actor.play('hop');
    const then = FEED_REACTIONS[id].then;
    this.a.later(1.4, () => {
      if (then) actor.play(then);
      world.puffs.emit('hearts', actor.headPosition(head).add(tmp.set(0, 0.5 * actor.size, 0)));
    });
    world.puffs.emit('sparkle', actor.headPosition(head));
    audio.happy();
    const present = PRESENTS[id];
    ui.toast(present.icon, T.fun.winter.unwrapped(dragonName(this.a, id), present.what), T.fun.winter.unwrappedSub);
    if (this.gifts.allGiven) {
      this.a.later(1.2, () => {
        ui.toast('🎅', T.fun.winter.allGiven);
        audio.discover();
        this.a.discover('mikolajki');
      });
    }
    this.save();
  }

  private snowball(s: { man: Snowman; at: Vector3 }): void {
    const { world, audio, dragon, ui } = this.d;
    this.a.busy = 0.7;
    if (s.man.progress >= 4) {
      s.man.progress = 0;
      return;
    }
    s.man.progress += 1;
    world.puffs.emit('sneeze', tmp.copy(s.at).setY(s.at.y + 0.4 + s.man.progress * 0.5), tmp.clone().set(0, 0.5, 0));
    audio.step(true);
    // Węgielek comes over to help (and have a sniff).
    if (!dragon.flying && dragon.position.distanceTo(s.at) < 20) {
      dragon.moveTo(tmp.copy(s.at).add(new Vector3(2.4, 0, 1.6)), 2.4, 1.2);
      dragon.play('sniff');
    }
    if (s.man.progress >= 4) {
      audio.discover();
      ui.toast('⛄', T.fun.winter.snowmanDone);
      world.puffs.emit('sparkle', tmp.copy(s.at).setY(s.at.y + 2.5));
      this.dance = 6;
      countDone(this.a, 'snowmen', 'snowman');
    }
  }

  guide(): GuideTarget | null {
    if (!this.on || this.gifts.allGiven || this.d.world.underground) return null;
    const { family, dragon } = this.d;
    // Gifts in hand go to their dragons first; then the nearest gift still hidden.
    const f = this.a.focus;
    const owners = this.gifts.carrying.map((id) => family.actorOf(id, dragon)).filter((d) => d.root.visible);
    return (
      nearestGuide(f, owners.map((d) => d.position), '🎁') ??
      nearestGuide(f, this.gifts.hidden.map((id) => this.spots.get(id)!), '🎁')
    );
  }

  hint(): string | null {
    if (!this.on || this.gifts.allGiven) return null;
    const c = this.gifts.carrying;
    if (c.length) return T.fun.winter.hintGive(dragonName(this.a, c[0]));
    if (this.gifts.found.size === 0) return T.fun.winter.hintFind;
    return null;
  }
}
