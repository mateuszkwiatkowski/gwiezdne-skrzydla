import { Vector3 } from 'three';
import { rng } from '../core/math';
import type { DragonActor } from '../dragon/DragonActor';
import { dryFlatSpot } from '../world/spots';
import { POI } from '../world/island';
import { signpost } from '../world/winterDecor';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext } from './Extras';
import { dragonName } from './feeding';
import type { HatchId } from './Quest';
import { warmthWord } from './games';
import { countDone } from './Extras';
import { T } from '../ui/strings';
import { dragonAccusative } from '../ui/polish';

const tmp = new Vector3();

interface Hider {
  id: HatchId;
  actor: DragonActor;
  spot: Vector3;
  found: boolean;
}

/**
 * Hide-and-seek with the little dragons: they run off and hide (behind trees and rocks, in a new
 * place every time), and the girl looks for them. "Cieplej / zimniej" at the top helps; no arrow,
 * no timer. Each one found jumps out happily and comes back to the family.
 */
export class HideSeek implements Extra {
  private hiders: Hider[] = [];
  private round = 0;
  private hintText: string | null = null;
  private hintTimer = 0;
  /** The hide-and-seek signpost in the Green Valley: ✋ there starts a round. */
  readonly sign: Vector3;

  constructor(private a: Adventure) {
    const { world } = a.d;
    const s = dryFlatSpot(world.hm, POI.valley[0] + 14, POI.valley[1] - 10, {
      maxR: 30,
      maxSlope: 10,
      free: (x, z) => !world.treeBlocked(x, z) && !world.colliders.blocks(x, z, 2),
    });
    this.sign = new Vector3(s.x, s.y, s.z);
    const post = signpost('🙈');
    post.position.copy(this.sign);
    post.rotation.y = Math.atan2(POI.spawn[0] - s.x, POI.spawn[1] - s.z);
    world.scene.add(post);
    world.colliders.addCylinder({ x: s.x, z: s.z, r: 0.3, top: s.y + 2 });
  }

  private get d() {
    return this.a.d;
  }

  get playing(): boolean {
    return this.hiders.length > 0;
  }

  start(): void {
    this.stop();
  }

  /** Little dragons that can play: found ones, on the ground, close by. */
  private players(): { id: HatchId; actor: DragonActor }[] {
    const { family, player } = this.d;
    return family.hatchlings
      .filter((h) => family.flock.ready(h.actor) && h.actor.position.distanceTo(player.position) < 25)
      .map((h) => ({ id: h.id, actor: h.actor }));
  }

  context(p: Vector3): ExtraContext | null {
    if (this.playing || this.d.world.underground || this.a.isRiding) return null;
    if (Math.hypot(this.sign.x - p.x, this.sign.z - p.z) > 3) return null;
    if (this.players().length < 2) return null;
    return { kind: 'extra', icon: '🙈', label: T.fun.hideSeek.start, run: () => this.begin(), pulse: true };
  }

  private begin(): void {
    const { world, family, ui, audio, player } = this.d;
    const kids = this.players();
    const r = rng(Date.now() % 100000 + this.round++ * 77);
    const used: Vector3[] = [];
    const near = (x: number, z: number) => world.treeBlocked(x, z) || world.colliders.blocks(x, z, 3);
    for (const k of kids) {
      let spot: Vector3 | null = null;
      for (let tries = 0; tries < 30 && !spot; tries++) {
        const ang = r() * Math.PI * 2;
        const dist = 18 + r() * 30;
        const s = dryFlatSpot(world.hm, player.position.x + Math.cos(ang) * dist, player.position.z + Math.sin(ang) * dist, {
          maxR: 10,
          free: (x, z) => !world.treeBlocked(x, z) && !world.colliders.blocks(x, z, 1),
        });
        // Prefer spots right behind a tree or a rock.
        const cover = near(s.x + 2.5, s.z) || near(s.x - 2.5, s.z) || near(s.x, s.z + 2.5) || near(s.x, s.z - 2.5);
        const apart = used.every((u) => Math.hypot(u.x - s.x, u.z - s.z) > 8);
        const far = Math.hypot(s.x - player.position.x, s.z - player.position.z) > 12;
        if (apart && far && (cover || tries > 20)) spot = new Vector3(s.x, s.y, s.z);
      }
      if (!spot) continue;
      used.push(spot);
      family.flock.borrow(k.actor);
      k.actor.place(spot.x, spot.z, r() * Math.PI * 2);
      k.actor.intent.stance = 'lie';
      k.actor.intent.lookAt = null;
      k.actor.animator.snap();
      world.cover.clear(spot.x, spot.z, 1.5);
      this.hiders.push({ id: k.id, actor: k.actor, spot, found: false });
    }
    if (!this.hiders.length) return;
    audio.curious();
    ui.toast('🙈', T.fun.hideSeek.hid(this.hiders.length), T.fun.hideSeek.hidSub);
    this.hintTimer = 0;
  }

  /** Taking off or a scene starting: everyone comes out and back to the family. */
  stop(): void {
    for (const h of this.hiders) this.d.family.flock.giveBack(h.actor);
    this.hiders = [];
    this.hintText = null;
  }

  update(dt: number): void {
    if (!this.playing) return;
    const a = this.a;
    if (a.mode !== 'walk' || this.d.world.underground) {
      this.stop();
      return;
    }
    const { player, world, audio, ui } = this.d;
    const p = player.position;
    let nearest = Infinity;
    for (const h of this.hiders) {
      if (h.found) continue;
      const d = Math.hypot(h.spot.x - p.x, h.spot.z - p.z);
      nearest = Math.min(nearest, d);
      // Keep still and quiet (a little peek now and then).
      h.actor.intent.stance = 'lie';
      h.actor.intent.lookAt = d < 14 ? this.a.heroHead : null;
      if (d < 3.2) {
        h.found = true;
        h.actor.play('hop');
        world.puffs.emit('sparkle', h.actor.headPosition(tmp));
        audio.happy();
        this.d.family.flock.giveBack(h.actor);
        const left = this.hiders.filter((x) => !x.found).length;
        ui.toast('🎉', T.fun.hideSeek.found(dragonAccusative(dragonName(a, h.id))), T.fun.hideSeek.left(left));
      }
    }
    if (this.hiders.every((h) => h.found)) {
      audio.discover();
      ui.toast('🙈', T.fun.hideSeek.allFound);
      countDone(this.a, 'hideSeek', 'hideSeek');
      this.hiders = [];
      this.hintText = null;
      return;
    }
    this.hintTimer -= dt;
    if (this.hintTimer <= 0) {
      this.hintTimer = 1;
      this.hintText = warmthWord(nearest);
    }
  }

  hint(): string | null {
    return this.playing ? this.hintText : null;
  }
}

