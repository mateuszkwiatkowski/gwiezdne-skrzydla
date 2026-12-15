import { Group, Mesh, MeshStandardMaterial, CylinderGeometry, Vector3 } from 'three';
import { damp, dampAngle } from '../core/math';
import { HeroModel, type HeroPose } from '../player/HeroModel';
import { FISHER, VILLAGERS } from '../player/looks';
import type { HeightField } from '../world/Heightmap';
import { VILLAGE, type Spot } from './villageLayout';

type Role = 'fisher' | 'sweep' | 'farmer' | 'play' | 'sit';

interface Person {
  role: Role;
  model: HeroModel;
  home: Spot;
  pose: HeroPose;
  yaw: number;
  phase: number;
  pos: Vector3;
}

const pose = (): HeroPose => ({ walk: 0, speed: 0, reach: 0, pet: 0, carry: 0, ride: 0, wave: 0, jump: 0 });

/**
 * The people of the hidden village: the fisherman by the pier and a few neighbours going about
 * their day (sweeping, looking after the pigs, children playing, grandma resting). They wave at
 * The girl, and gather round the fire for the lighthouse festival.
 */
export class Villagers {
  readonly group = new Group();
  readonly people: Person[] = [];
  readonly fisher: Person;
  festival = false;

  constructor(private ground: HeightField) {
    this.group.name = 'villagers';
    this.fisher = this.add('fisher', FISHER, VILLAGE.fisher);
    VILLAGE.villagers.forEach((v, i) => this.add(v.role, VILLAGERS[i % VILLAGERS.length], v));
    // A broom for the sweeper.
    const broom = new Mesh(new CylinderGeometry(0.02, 0.02, 1.1, 5), new MeshStandardMaterial({ color: '#9a7a50' }));
    broom.position.set(0, -0.35, 0.1);
    broom.rotation.x = 0.4;
    this.people.find((p) => p.role === 'sweep')?.model.hand.add(broom);
  }

  private add(role: Role, look: typeof FISHER, home: Spot): Person {
    const model = new HeroModel(look);
    const p: Person = { role, model, home, pose: pose(), yaw: home.yaw, phase: this.people.length * 1.7, pos: new Vector3(home.x, 0, home.z) };
    p.pos.y = this.ground.heightAt(home.x, home.z);
    this.group.add(model.root);
    this.people.push(p);
    return p;
  }

  /** Where the fisherman stands, for the ✋ button and the talk camera. */
  get fisherPos(): Vector3 {
    return this.fisher.pos;
  }

  update(dt: number, time: number, hero: Vector3, cam: Vector3, talkingToFisher: boolean): void {
    const near = cam.distanceTo(this.fisher.pos) < 220;
    this.group.visible = near;
    if (!near) return;
    for (const p of this.people) {
      const P = p.pose;
      p.phase += dt;
      const dE = Math.hypot(hero.x - p.pos.x, hero.z - p.pos.z);
      let speed = 0;
      let wantYaw = p.home.yaw;
      let wave = 0;
      let sit = 0;
      let target: { x: number; z: number } = p.home;
      if (this.festival) {
        // Everyone dances round the fire.
        const fire = VILLAGE.firePit;
        const k = this.people.indexOf(p);
        const a = time * 0.35 + (k / this.people.length) * Math.PI * 2;
        target = { x: fire.x + Math.cos(a) * 4.2, z: fire.z + Math.sin(a) * 4.2 };
        speed = 1.4;
        P.jump = damp(P.jump, Math.max(0, Math.sin(time * 5 + k)) * 0.6, 8, dt);
        wave = 0.6;
      } else if (p.role === 'play') {
        const a = time * 0.6 + (p.phase % 1) * 3;
        const c = VILLAGE.firePit;
        target = { x: c.x + Math.cos(a + (p === this.people[3] ? 0 : Math.PI)) * 6, z: c.z + Math.sin(a + (p === this.people[3] ? 0 : Math.PI)) * 6 };
        speed = 3.5;
      } else if (p.role === 'sweep') {
        const s = Math.sin(time * 0.25 + p.phase);
        target = { x: p.home.x + Math.cos(p.home.yaw) * s * 3, z: p.home.z - Math.sin(p.home.yaw) * s * 3 };
        speed = 0.6;
        P.carry = damp(P.carry, 0.8, 4, dt);
      } else if (p.role === 'sit') {
        sit = 1;
      } else if (p.role === 'farmer') {
        const s = Math.sin(time * 0.15 + p.phase);
        target = { x: p.home.x + s * 2.5, z: p.home.z + Math.cos(time * 0.15) * 1.5 };
        speed = 0.8;
      }
      // Walk towards the target.
      const dx = target.x - p.pos.x;
      const dz = target.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      let moving = 0;
      if (d > 0.25 && speed > 0) {
        const step = Math.min(d, speed * dt);
        p.pos.x += (dx / d) * step;
        p.pos.z += (dz / d) * step;
        wantYaw = Math.atan2(dx, dz);
        moving = speed;
      }
      // Turn to the girl when she's close, and wave hello.
      if ((dE < 7 && !this.festival && p.role !== 'play') || (p === this.fisher && talkingToFisher)) {
        wantYaw = Math.atan2(hero.x - p.pos.x, hero.z - p.pos.z);
        if (!talkingToFisher || p !== this.fisher) wave = dE > 2.5 ? 0.7 : 0;
        moving = 0;
      }
      p.yaw = dampAngle(p.yaw, wantYaw, 5, dt);
      p.pos.y = this.ground.heightAt(p.pos.x, p.pos.z);
      P.walk = damp(P.walk, moving > 0.1 ? 1 : 0, 8, dt);
      P.speed = moving;
      P.ride = damp(P.ride, sit, 6, dt);
      P.wave = damp(P.wave, wave * (0.5 + 0.5 * Math.sin(time * 2 + p.phase)), 4, dt);
      if (!this.festival) P.jump = damp(P.jump, 0, 6, dt);
      if (p.role !== 'sweep') P.carry = damp(P.carry, 0, 4, dt);
      p.model.root.position.set(p.pos.x, p.pos.y - sit * 0.22 * p.model.look.height, p.pos.z);
      p.model.root.rotation.y = p.yaw;
      p.model.update(dt, P);
    }
  }
}
