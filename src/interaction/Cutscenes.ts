import { Vector3 } from 'three';
import { damp, dampAngle, lerp, smoothstep } from '../core/math';
import { findLandingSpot, LandingPath } from '../flight/Landing';
import type { InputState } from '../input/InputState';
import { T } from '../ui/strings';
import { POI } from '../world/island';
import { beginScene, endScene } from './scenes';
import type { Adventure } from './Adventure';

const tmp = new Vector3();
const tmp2 = new Vector3();
const look = new Vector3();

/** Short directed moments: the opening shot, sunset on the cliff and the family homecoming. */
export class Cutscenes {
  private whitePath: LandingPath | null = null;
  private landedAt = -1;
  private whiteHead = new Vector3();
  private spot = new Vector3();

  constructor(private a: Adventure) {}

  // --- opening shot -------------------------------------------------------------

  startIntro(): void {
    const a = this.a;
    const { camera, audio } = a.d;
    a.setMode('intro');
    camera.setMode('cinematic', 0.01);
    camera.cinePos.set(POI.spawn[0] + 26, 18, POI.spawn[1] + 34);
    camera.cineLook.set(POI.dragonRest[0], 2, POI.dragonRest[1]);
    camera.snapCinematic();
    audio.setMood('meet');
  }

  updateIntro(dt: number, input: InputState): void {
    const a = this.a;
    const { camera, player, dragon, ui } = a.d;
    ui.setLetterbox(true);
    dragon.intent.lookAt = null;
    dragon.intent.stance = 'lie';
    // Glide from a wide shot over the sea to behind the girl.
    const k = smoothstep(0, 5.5, a.t);
    const behind = tmp2.set(player.position.x + Math.sin(player.yaw + Math.PI) * 5.6, player.position.y + 2.6, player.position.z + Math.cos(player.yaw + Math.PI) * 5.6);
    camera.cinePos.set(lerp(POI.spawn[0] + 26, behind.x, k), lerp(18, behind.y, k), lerp(POI.spawn[1] + 34, behind.z, k));
    camera.cineLook.set(
      lerp(POI.dragonRest[0], player.position.x, k * 0.6),
      lerp(1.5, player.position.y + 1.2, k),
      lerp(POI.dragonRest[1], player.position.z - 4, k * 0.6),
    );
    camera.cineRate = 3;
    camera.updateCinematic(dt);
    a.walkPose(dt);
    // Impatient explorers can skip the opening shot by moving.
    const skip = a.t > 1.2 && (Math.abs(input.moveX) + Math.abs(input.moveY) > 0.3 || input.interact);
    if (a.t > 6 || skip) {
      endScene(a);
    }
  }

  // --- sunset viewpoint ---------------------------------------------------------------

  startSunset(): void {
    const a = this.a;
    this.a.mounts.reset();
    const { world, dragon, player } = a.d;
    const vp = world.props.cliffViewpoint;
    // Dragon comes to sit beside the girl.
    tmp.set(vp.x + Math.cos(player.yaw) * 2.6, 0, vp.z - Math.sin(player.yaw) * 2.6);
    dragon.moveTo(tmp, 3, 1);
    beginScene(a, 'sunset', { time: ['sunset', 7], blend: 2, cineRate: 0.8 });
  }

  updateSunset(dt: number): void {
    const a = this.a;
    const { player, dragon, camera, world } = a.d;
    const sun = world.atmosphere.sunDir;
    const sunYaw = Math.atan2(sun.x, sun.z);
    player.yaw = dampAngle(player.yaw, sunYaw, 2, dt);
    player.speed = 0;
    a.pose.walk = damp(a.pose.walk, 0, 6, dt);
    dragon.intent.stance = 'sit';
    dragon.intent.lookAt = tmp2.copy(player.position).add(tmp.set(sun.x * 100, 20, sun.z * 100));
    dragon.intent.mood = 1;
    const p = player.position;
    camera.cinePos.set(p.x - Math.sin(sunYaw) * 7 + Math.cos(sunYaw) * 2, p.y + 2.4, p.z - Math.cos(sunYaw) * 7 - Math.sin(sunYaw) * 2);
    camera.cineLook.set(p.x + Math.sin(sunYaw) * 30, p.y + 2, p.z + Math.cos(sunYaw) * 30);
    camera.updateCinematic(dt);
    if (a.t > 2 && a.t < 2.2) a.discover('sunset');
    if (a.t > 9) this.backToWalk(player.yaw + Math.PI);
  }

  private backToWalk(orbitYaw: number): void {
    endScene(this.a, { yaw: orbitYaw, blend: 1.5, mood: 'explore' });
  }

  // --- the family comes home ------------------------------------------------------------

  startFinale(): void {
    const a = this.a;
    this.a.mounts.reset();
    const { world, dragon, player, family } = a.d;
    family.startArrival();
    // Perełka glides in from the sky in front of the girl and lands next to Węgielek.
    const side = dragon.yaw - Math.PI / 2;
    const want = tmp.set(dragon.position.x + Math.sin(side) * 5, 0, dragon.position.z + Math.cos(side) * 5);
    // Prefer right next to him; only if that's water or a slope, use a nearby safe spot.
    let s = { x: want.x, z: want.z, y: world.hm.heightAt(want.x, want.z) };
    if (s.y < 0.8 || world.hm.slopeDegAt(s.x, s.z) > 24) s = findLandingSpot(world.hm, want.x, want.z, dragon.yaw);
    this.spot.set(s.x, s.y, s.z);
    // She comes in from the far side, so the girl sees her approach over the two dragons.
    const away = Math.atan2(s.x - player.position.x, s.z - player.position.z);
    const from = { x: s.x + Math.sin(away) * 55, y: s.y + 30, z: s.z + Math.cos(away) * 55 };
    this.whitePath = new LandingPath(from, away + Math.PI, 22, s, world.hm);
    family.white.setFlight(tmp2.set(from.x, from.y, from.z), away + Math.PI, 0, 0, 0.6, 0);
    this.landedAt = -1;
    beginScene(a, 'finale', { time: ['night', 6], blend: 1.8, cineRate: 1.4 });
  }

  updateFinale(dt: number): void {
    const a = this.a;
    const { player, dragon, camera, family, audio, ui, save } = a.d;
    const white = family.white;
    const name = save.data.settings.whiteName;
    a.stepPlayer(dt, null);
    a.walkPose(dt);
    white.headPosition(this.whiteHead);
    player.yaw = dampAngle(player.yaw, Math.atan2(white.position.x - player.position.x, white.position.z - player.position.z), 2, dt);
    dragon.intent.stance = 'stand';
    dragon.intent.lookAt = this.whiteHead;
    dragon.intent.mood = 1;
    dragon.intent.wag = 1;

    const L = this.whitePath;
    if (L && this.landedAt < 0) {
      if (L.update(dt)) {
        white.endFlight();
        white.place(L.spot.x, L.spot.z, Math.atan2(dragon.position.x - L.spot.x, dragon.position.z - L.spot.z));
        this.landedAt = a.t;
        white.play('nuzzle');
        dragon.play('nuzzle');
        audio.flap(1);
        audio.purr(4);
        audio.discover();
        ui.toast('🤍', T.quest.whiteHome(name));
      } else {
        white.setFlight(tmp.set(L.pos.x, L.pos.y, L.pos.z), L.yaw, L.pitch, 0, L.flap, 1 - L.flap);
        if (L.t > 0.9) white.overrides = { flying: 1 - smoothstep(0.9, 1, L.t) };
      }
    } else {
      white.intent.stance = 'stand';
      white.intent.lookAt = a.headPos;
      white.intent.mood = 1;
      white.intent.wag = 0.8;
    }
    white.update(dt);

    // Camera: the girl in the foreground, the family in front of her; follows Perełka while she flies.
    const p = player.position;
    const mid = tmp2.copy(this.spot).add(dragon.position).multiplyScalar(0.5);
    const dx = p.x - mid.x;
    const dz = p.z - mid.z;
    const l = Math.hypot(dx, dz) || 1;
    camera.cinePos.set(mid.x + (dx / l) * 11 + (-dz / l) * 3, Math.max(p.y, mid.y) + 3.2, mid.z + (dz / l) * 11 + (dx / l) * 3);
    look.copy(mid);
    look.y += 1.4;
    if (this.landedAt < 0) look.lerp(white.position, 0.35);
    camera.cineLook.copy(look);
    camera.updateCinematic(dt);

    if (this.landedAt >= 0) {
      const since = a.t - this.landedAt;
      if (since > 2.5 && since - dt <= 2.5) {
        for (const h of family.hatchlings) h.actor.play('hop');
        audio.happy();
      }
      if (since > 6) {
        a.director.finishFinale();
        family.comeHome();
        ui.toast('💛', T.quest.familyTogether(a.dragonName));
        this.backToWalk(player.yaw + Math.PI);
      }
    }
  }
}
