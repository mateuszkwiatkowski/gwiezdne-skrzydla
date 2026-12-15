import { Vector3 } from 'three';
import { clamp } from '../core/math';
import type { DragonActor } from './DragonActor';

/**
 * Behaviour of the tamed dragon on the ground: follows the girl at a comfortable distance,
 * comes running when called, sits and then lies down when she rests, and looks around.
 */
export class Companion {
  private idle = 0;
  private called = false;
  private lookAround = new Vector3();
  private lookTimer = 0;
  private target = new Vector3();
  /** Busy with something else for a moment (saying hello to a cow): don't steer him. */
  paused = false;

  call(): void {
    this.called = true;
  }

  get isCalled(): boolean {
    return this.called;
  }

  update(dt: number, dragon: DragonActor, hero: Vector3, heroYaw: number, heroSpeed: number, head: Vector3): void {
    const d = Math.hypot(dragon.position.x - hero.x, dragon.position.z - hero.z);
    const I = dragon.intent;
    I.mood = 0.85;
    I.shy = 0;
    I.curious = false;
    I.eyesClosed = false;
    I.reach = 0;
    I.purr = 0;
    I.wag = heroSpeed > 0.5 && d < 10 ? 0.4 : 0;

    if (heroSpeed > 0.3) this.idle = 0;
    else this.idle += dt;
    if (this.paused) return;

    if (this.called) {
      I.mood = 1;
      I.wag = 1;
      this.target.set(hero.x - Math.sin(heroYaw) * -2.6, 0, hero.z - Math.cos(heroYaw) * -2.6);
      dragon.moveTo(this.target, clamp(d * 0.4, 3, 6.5), 2.2);
      if (d < 3.6) {
        this.called = false;
        dragon.moveTo(null);
        dragon.play('hop');
      }
    } else if (d > 9) {
      // Follow: a little behind and to the side of the girl.
      const side = 2.5;
      this.target.set(
        hero.x - Math.sin(heroYaw) * 4 + Math.cos(heroYaw) * side,
        0,
        hero.z - Math.cos(heroYaw) * 4 - Math.sin(heroYaw) * side,
      );
      dragon.moveTo(this.target, d > 22 ? 5.5 : 3, 2.5);
    } else if (dragon.moving && d < 5) {
      dragon.moveTo(null);
    }

    I.stance = this.idle > 30 ? 'lie' : this.idle > 7 ? 'sit' : 'stand';

    // Look at the girl when she's close, otherwise glance around now and then.
    this.lookTimer -= dt;
    if (d < 14 || this.called) {
      I.lookAt = head;
    } else {
      if (this.lookTimer <= 0) {
        this.lookTimer = 2 + Math.random() * 3;
        const a = dragon.yaw + (Math.random() - 0.5) * 2.2;
        this.lookAround.set(dragon.position.x + Math.sin(a) * 10, dragon.position.y + 1 + Math.random() * 3, dragon.position.z + Math.cos(a) * 10);
      }
      I.lookAt = this.lookAround;
    }
  }

  resetIdle(): void {
    this.idle = 0;
  }
}
