import { Vector3 } from 'three';
import { damp, dampAngle, lerp, smoothstep } from '../core/math';
import { T } from '../ui/strings';
import type { Adventure } from './Adventure';
import { feedDragon, fishInMouth } from './feeding';
import { BONDING_TIME, PETTING_TIME } from './Taming';
import { beginScene, endScene } from './scenes';

const tmp = new Vector3();
const tmp2 = new Vector3();

/** The first-meeting story on the ground: reaching out, petting, fish and feeding. */
export class TamingScenes {
  constructor(private a: Adventure) {}

  handleEvents(): void {
    const a = this.a;
    const { dragon, audio, ui, save, world } = a.d;
    for (const e of a.taming.events) {
      switch (e) {
        case 'startle':
          dragon.play('startle');
          break;
        case 'curious':
          dragon.play('tilt');
          break;
        case 'reachStart':
          this.startBonding();
          break;
        case 'pet':
          this.startPetting();
          break;
        case 'wantsFish':
          dragon.play('hop');
          ui.setLetterbox(false);
          break;
        case 'feed':
          this.giveFishToDragon();
          break;
        case 'friends':
          save.data.tamed = true;
          dragon.play('hop');
          audio.discover();
          ui.toast('💛', `${a.dragonName} jest Twoim przyjacielem!`);
          audio.setMood('explore');
          world.life.sparkleOn = false;
          break;
        case 'touch':
          break;
      }
    }
    if (a.taming.events.length) {
      save.data.tamingStage = a.taming.stage;
      save.data.pets = a.taming.pets;
      save.flush();
    }
  }

  applyFeel(dist: number): void {
    const a = this.a;
    const { dragon, player } = a.d;
    const f = a.taming.feel(dist);
    const I = dragon.intent;
    I.stance = f.stance;
    I.mood = f.mood;
    I.shy = f.shy;
    I.curious = f.curious;
    I.eyesClosed = f.eyesClosed;
    I.purr = f.purr;
    I.reach = f.reach;
    I.wag = f.mood > 0.85 ? 0.5 : 0;
    I.lookAt = f.watch ? (a.carrying ? a.handWorld() : a.heroHead) : null;
    if (f.follow && dist > 6 && !dragon.busy) {
      tmp.set(player.position.x, 0, player.position.z);
      dragon.moveTo(tmp, dist > 14 ? 4 : 2.2, 3.5);
    } else if (!f.follow) {
      dragon.moveTo(null);
    }
  }

  // --- the meeting moment -------------------------------------------------------

  private startBonding(): void {
    const a = this.a;
    const { dragon, player, camera } = a.d;
    beginScene(a, 'bonding');
    // Step to a spot right in front of the dragon's face.
    const fx = Math.sin(dragon.yaw);
    const fz = Math.cos(dragon.yaw);
    const to = new Vector3(dragon.position.x + fx * 3.3, 0, dragon.position.z + fz * 3.3);
    to.y = a.d.world.hm.heightAt(to.x, to.z);
    a.autoWalk = { from: player.position.clone(), to, face: dragon.position.clone(), t: 0, dur: 1.0 };
    camera.setMode('cinematic', 1.6);
    camera.cineRate = 1.2;
  }

  updateBonding(dt: number): void {
    const a = this.a;
    const { dragon, player, camera, audio, world } = a.d;
    a.stepPlayer(dt, null);
    player.yaw = dampAngle(player.yaw, Math.atan2(dragon.position.x - player.position.x, dragon.position.z - player.position.z), 6, dt);
    a.pose.walk = damp(a.pose.walk, player.speed > 0.1 ? 1 : 0, 8, dt);
    a.pose.speed = player.speed;
    a.pose.reach = damp(a.pose.reach, a.t > 0.9 ? 1 : 0, 3, dt);

    a.taming.update({ dt, dist: a.distToDragon(), speed: 0, interact: false, carryingFish: false });
    for (const e of a.taming.events) {
      if (e === 'touch') {
        audio.sparkle();
        audio.purr(3);
        world.life.sparkleOn = true;
        world.life.sparkleTarget.copy(a.handWorld()).add(tmp.set(0, -0.3, 0));
      }
    }
    const f = a.taming.feel(2.9);
    const I = dragon.intent;
    I.stance = 'sit';
    I.mood = f.mood;
    I.shy = f.shy;
    I.curious = f.curious;
    I.eyesClosed = f.eyesClosed;
    I.purr = f.purr;
    I.reach = f.reach;
    // First he looks into her eyes, then at the offered hand.
    I.lookAt = a.taming.stageTime < BONDING_TIME * 0.3 ? a.heroHead : a.handWorld();

    // Camera: a low side shot framing both faces, slowly pushing in.
    const mid = tmp.copy(a.heroHead).add(a.headPos).multiplyScalar(0.5);
    const dx = a.headPos.x - a.heroHead.x;
    const dz = a.headPos.z - a.heroHead.z;
    const len = Math.hypot(dx, dz) || 1;
    const push = lerp(4.6, 3.4, smoothstep(0, BONDING_TIME, a.taming.stageTime));
    camera.cinePos.set(mid.x + (-dz / len) * push, mid.y + 0.15, mid.z + (dx / len) * push);
    camera.cineLook.copy(mid).add(tmp2.set(0, -0.1, 0));
    camera.updateCinematic(dt);

    if (a.taming.stage !== 'bonding') {
      this.handleEvents();
      world.life.sparkleOn = false;
      endScene(a, { yaw: player.yaw + Math.PI / 2 + 0.4, pitch: 0.2, blend: 1.6 });
    }
  }

  private startPetting(): void {
    const { dragon, audio } = this.a.d;
    this.a.busy = PETTING_TIME;
    this.walkToHead(0.5);
    dragon.play('nuzzle');
    audio.purr(PETTING_TIME);
  }

  private walkToHead(dur: number): void {
    const a = this.a;
    const { dragon, player } = a.d;
    const fx = Math.sin(dragon.yaw);
    const fz = Math.cos(dragon.yaw);
    const to = new Vector3(dragon.position.x + fx * 3.25, 0, dragon.position.z + fz * 3.25);
    // Approach from whichever side the girl is on.
    if (tmp.copy(player.position).sub(to).length() > 0.5) {
      to.x += (player.position.x - to.x) * 0.25;
      to.z += (player.position.z - to.z) * 0.25;
    }
    to.y = a.d.world.hm.heightAt(to.x, to.z);
    a.autoWalk = { from: player.position.clone(), to, face: a.headPos.clone(), t: 0, dur };
  }

  petFree(): void {
    const a = this.a;
    a.taming.pets++;
    a.d.save.data.pets = a.taming.pets;
    a.companion.resetIdle();
    a.d.dragon.moveTo(null);
    this.startPetting();
  }

  // --- fish -----------------------------------------------------------------------

  takeFish(): void {
    const a = this.a;
    a.handFish = true;
    a.d.audio.sparkle();
    a.d.world.life.sparkleOn = false;
  }

  /** Put the story fish away (e.g. when climbing onto the dragon). */
  dropFish(): void {
    this.a.handFish = false;
  }

  /** Golden sparkles over the beach basket (the only one while taming). */
  pointAtNearestBasket(): void {
    const { world } = this.a.d;
    world.life.sparkleOn = true;
    world.life.sparkleTarget.copy(world.props.baskets[0].pos);
  }

  private giveFishToDragon(): void {
    const a = this.a;
    const { dragon } = a.d;
    a.useFish('wegielek');
    this.walkToHead(0.4);
    dragon.moveTo(null);
    dragon.play('eat');
    // A fish appears in the dragon's mouth for the bite.
    fishInMouth(this.a, dragon, 1.3, 1.1);
    a.d.save.data.fishFed++;
  }

  /** Tamed: Węgielek enjoys his fish in his own way (tossing it up and catching it). */
  feedFree(): void {
    const a = this.a;
    a.companion.resetIdle();
    this.walkToHead(0.4);
    a.d.dragon.moveTo(null);
    feedDragon(a, a.d.dragon, 'wegielek', 1.3);
    a.d.save.data.fishFed++;
  }

  hint(): string {
    return T.hints.fly(this.a.dragonName);
  }
}
