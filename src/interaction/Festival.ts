import { Vector3 } from 'three';
import { dampAngle } from '../core/math';
import { T } from '../ui/strings';
import { VILLAGE } from '../village/villageLayout';
import type { Adventure } from './Adventure';
import type { IslandDirector } from './IslandDirector';
import { beginScene, endScene } from './scenes';

const tmp = new Vector3();

/**
 * Święto latarni: the girl brings the Light Crystal to the village. Night falls, the lighthouse
 * lights up again, everyone dances round the fire, and the fisherman hugs his grandchild.
 */
export class Festival {
  private talked = false;
  private lit = false;

  constructor(
    private a: Adventure,
    private isl: IslandDirector,
  ) {}

  private get d() {
    return this.a.d;
  }

  /** Lanterns and dancing whenever it's night after the festival happened. */
  applyAmbient(): void {
    const { world } = this.d;
    const on = this.isl.quest.s.festival && world.timeOfDay === 'night';
    world.village.festival = on;
    world.villagers.festival = on;
  }

  /** Start when the girl walks into the village with the Light Crystal. */
  check(): void {
    const a = this.a;
    if (!this.isl.quest.festivalReady || a.mode !== 'walk' || a.busy > 0 || this.d.world.underground) return;
    const p = this.d.player.position;
    const f = VILLAGE.firePit;
    if (Math.hypot(p.x - f.x, p.z - f.z) < 45) this.start();
  }

  start(): void {
    this.a.mounts.reset();
    this.talked = false;
    this.lit = false;
    beginScene(this.a, 'festival', { time: ['night', 5], blend: 1.6, cineRate: 1.2 });
  }

  update(dt: number): void {
    const a = this.a;
    const { world, player, camera, ui, audio, dragon } = this.d;
    const t = a.t;
    a.stepPlayer(dt, null);
    a.walkPose(dt);
    const lh = world.village.lighthouseTop;
    const fire = world.village.firePit;
    dragon.intent.stance = 'sit';
    dragon.intent.mood = 1;
    dragon.intent.lookAt = t < 5 ? lh : fire;

    if (t < 5.5) {
      // From the village terrace up to the lighthouse on the rocks.
      const v = VILLAGE.bay;
      camera.cinePos.set(fire.x + (fire.x - v[0]) * 0.1, fire.y + 6, fire.z + (fire.z - v[1]) * 0.1);
      camera.cineLook.copy(lh);
      player.yaw = dampAngle(player.yaw, Math.atan2(lh.x - player.position.x, lh.z - player.position.z), 2, dt);
    } else {
      // Round the fire, everyone together.
      const ang = 0.6 + (t - 5.5) * 0.08;
      camera.cinePos.set(fire.x + Math.sin(ang) * 15, fire.y + 5.5, fire.z + Math.cos(ang) * 15);
      camera.cineLook.copy(tmp.copy(fire).setY(fire.y + 1.2));
      player.yaw = dampAngle(player.yaw, Math.atan2(fire.x - player.position.x, fire.z - player.position.z), 2, dt);
    }
    camera.updateCinematic(dt);

    if (t > 3 && !this.lit) {
      this.lit = true;
      world.village.setLit(true);
      this.isl.ambience.ringBell(3);
      audio.islands?.lightCrystal();
      audio.discover();
      ui.toast('🏮', T.festival.lit);
    }
    if (t > 5.5) {
      world.village.festival = true;
      world.villagers.festival = true;
      const friend = this.isl.friend;
      if (friend.state === 'with') friend.placeAt(VILLAGE.fisher.x + 1.2, VILLAGE.fisher.z + 0.8, VILLAGE.fisher.yaw);
    }
    if (t > 8 && !this.talked) {
      this.talked = true;
      const f = this.isl.friendInfo();
      const F = T.fisher;
      void ui.talk.say({ icon: F.icon, name: F.name }, T.festival.lines(f), [{ label: T.festival.hurray, icon: '🎉', primary: true }]).then(() => this.finish());
    }
  }

  private finish(): void {
    const a = this.a;
    const { ui, audio } = this.d;
    ui.talk.close();
    this.d.world.village.decor.releaseSkyLanterns();
    this.isl.quest.finishFestival();
    this.isl.save();
    ui.toast('🎉', T.festival.done);
    audio.happy();
    endScene(a, { blend: 1.5, mood: 'explore' });
    this.applyAmbient();
  }
}
