import { DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { angleDiff, clamp, damp, dampAngle, rng } from '../core/math';
import type { Colliders, Cylinder } from '../world/Colliders';
import type { HeightField } from '../world/Heightmap';
import { critterShape, type CritterKind, type CritterShape } from './critterShapes';

export type CritterSound = 'oink' | 'cluck' | 'crow' | 'quack' | 'moo' | 'bell' | 'whistle' | 'squawk';

type Behaviour = 'wander' | 'swim' | 'burrow' | 'soar';

export interface Critter {
  kind: CritterKind;
  root: Group;
  head: Group;
  wings: Group[];
  home: Vector3;
  range: number;
  behaviour: Behaviour;
  target: Vector3;
  timer: number;
  state: 'idle' | 'walk' | 'flee' | 'hidden';
  speed: number;
  /** For soaring birds: angle on the circle and height. */
  angle: number;
  height: number;
  /** 0..1, how far a marmot is out of its burrow. */
  up: number;
  /** Something to look at during a little scene (a dragon saying hello). */
  lookAt?: Vector3 | null;
  happy: number;
  soundTimer: number;
  /** Big animals block walkers (the girl and the dragons go around them). */
  collider: Cylinder | null;
  /** Head nod towards something (a cow licking a dragon's nose), 0..1. */
  nod: number;
}

const BODY: Partial<Record<CritterKind, { r: number; h: number }>> = { cow: { r: 1.1, h: 1.6 }, pig: { r: 0.5, h: 0.8 } };
const SPEED: Partial<Record<CritterKind, number>> = { pig: 0.6, chicken: 0.8, rooster: 0.8, cow: 0.45, duck: 0.5 };
const FLEE: Partial<Record<CritterKind, number>> = { pig: 3.5, chicken: 4.5, rooster: 4, duck: 6 };
const SOUND: Partial<Record<CritterKind, CritterSound>> = { pig: 'oink', chicken: 'cluck', rooster: 'cluck', duck: 'quack', cow: 'bell', marmot: 'whistle', parrot: 'squawk' };
const tmp = new Vector3();

/**
 * Animals on the new islands. Calm, simple behaviours: grazing and pecking, ambling about,
 * dashing off a little when a dragon comes close, marmots popping into their burrows,
 * ducks paddling round the bay, parrots and eagles circling. Nothing ever gets hurt.
 */
export class Critters {
  readonly group = new Group();
  readonly list: Critter[] = [];
  private shapes = new Map<CritterKind, CritterShape>();
  private mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private wingMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
  private r = rng(555);
  onSound: ((s: CritterSound, at: Vector3) => void) | null = null;
  /** Night: the rooster sleeps too. */
  night = false;

  constructor(
    private ground: HeightField,
    private colliders?: Colliders,
  ) {
    this.group.name = 'critters';
  }

  /** The rooster lifts his head and crows (first visit to the village, a new morning). */
  crow(): void {
    const r = this.list.find((c) => c.kind === 'rooster');
    if (!r) return;
    r.happy = 2;
    r.nod = -1;
    this.onSound?.('crow', r.root.position);
  }

  /** Animals of a kind within `maxD` of `p`, nearest first. */
  around(kind: CritterKind, p: Vector3, maxD: number): Critter[] {
    return this.list
      .filter((c) => c.kind === kind && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < maxD)
      .sort((a, b) => a.root.position.distanceTo(p) - b.root.position.distanceTo(p));
  }

  private shape(kind: CritterKind): CritterShape {
    let s = this.shapes.get(kind);
    if (!s) this.shapes.set(kind, (s = critterShape(kind)));
    return s;
  }

  add(kind: CritterKind, x: number, z: number, range: number, height = 0): Critter {
    const s = this.shape(kind);
    const root = new Group();
    const body = new Mesh(s.body, this.mat);
    body.castShadow = kind === 'cow' || kind === 'pig';
    const head = new Group();
    head.position.copy(s.pivot);
    const headMesh = new Mesh(s.head, this.mat);
    headMesh.position.copy(s.pivot).multiplyScalar(-1);
    head.add(headMesh);
    root.add(body, head);
    const wings: Group[] = [];
    if (s.wing && s.wingAt) {
      for (const side of [1, -1]) {
        const w = new Group();
        w.position.set(s.wingAt.x * side, s.wingAt.y, s.wingAt.z);
        const m = new Mesh(s.wing, this.wingMat);
        m.scale.x = side;
        w.add(m);
        root.add(w);
        wings.push(w);
      }
      body.castShadow = false;
    }
    const behaviour: Behaviour = kind === 'duck' ? 'swim' : kind === 'marmot' ? 'burrow' : kind === 'parrot' || kind === 'eagle' ? 'soar' : 'wander';
    const r = this.r;
    const c: Critter = {
      kind,
      root,
      head,
      wings,
      home: new Vector3(x, 0, z),
      range,
      behaviour,
      target: new Vector3(x, 0, z),
      timer: r() * 4,
      state: 'idle',
      speed: SPEED[kind] ?? 0.5,
      angle: r() * Math.PI * 2,
      height,
      up: 1,
      happy: 0,
      soundTimer: 4 + r() * 12,
      collider: null,
      nod: 0,
    };
    const size = BODY[kind];
    if (size && this.colliders) {
      c.collider = { x, z, r: size.r, top: 0 };
      this.colliders.dynamic.push(c.collider);
    }
    // Start somewhere around home.
    const a = r() * Math.PI * 2;
    const d = behaviour === 'burrow' ? 0 : Math.sqrt(r()) * range * 0.8;
    root.position.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d);
    root.position.y = this.groundY(c, root.position.x, root.position.z);
    root.rotation.y = r() * Math.PI * 2;
    this.group.add(root);
    this.list.push(c);
    return c;
  }

  private groundY(c: Critter, x: number, z: number): number {
    if (c.behaviour === 'swim') return this.ground.waterAt(x, z);
    return this.ground.heightAt(x, z);
  }

  /** The nearest animal the girl could pat (not birds in the sky). */
  nearest(p: Vector3, maxD: number): Critter | null {
    let best: Critter | null = null;
    let bestD = maxD;
    for (const c of this.list) {
      if (c.behaviour === 'soar' || c.behaviour === 'swim' || c.state === 'hidden' || !c.root.visible) continue;
      const d = Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /** The girl pats an animal: it stops, looks at her and makes its happy sound. */
  pet(c: Critter): void {
    c.happy = 2.5;
    c.state = 'idle';
    c.timer = 3;
    const s = c.kind === 'cow' ? 'moo' : SOUND[c.kind];
    if (s) this.onSound?.(s, c.root.position);
  }

  update(dt: number, time: number, cam: Vector3, threats: readonly Vector3[], hero: Vector3): void {
    for (const c of this.list) {
      const far = c.root.position.distanceTo(cam) > (c.behaviour === 'soar' ? 600 : 260);
      c.root.visible = !far;
      if (far) continue;
      c.happy = Math.max(0, c.happy - dt);
      if (c.collider) {
        c.collider.x = c.root.position.x + Math.sin(c.root.rotation.y) * 0.3;
        c.collider.z = c.root.position.z + Math.cos(c.root.rotation.y) * 0.3;
        c.collider.top = c.root.position.y + (BODY[c.kind]?.h ?? 1);
      }
      switch (c.behaviour) {
        case 'wander':
          this.wander(c, dt, time, threats, hero);
          break;
        case 'swim':
          this.swim(c, dt, time, threats);
          break;
        case 'burrow':
          this.burrow(c, dt, time, threats, hero);
          break;
        case 'soar':
          this.soar(c, dt, time);
          break;
      }
      c.soundTimer -= dt;
      if (c.soundTimer <= 0 && c.state !== 'hidden') {
        c.soundTimer = 6 + this.r() * 16;
        // The rooster crows now and then (in daytime), otherwise clucks with the hens.
        const s = c.kind === 'rooster' && this.r() < 0.35 && !this.night ? 'crow' : SOUND[c.kind];
        if (s && c.root.position.distanceTo(cam) < 60) {
          if (s === 'crow') c.nod = -1;
          this.onSound?.(s, c.root.position);
        }
      }
    }
  }

  private nearestThreat(c: Critter, threats: readonly Vector3[]): { d: number; p: Vector3 | null } {
    let d = Infinity;
    let p: Vector3 | null = null;
    for (const t of threats) {
      const dd = Math.hypot(t.x - c.root.position.x, t.z - c.root.position.z);
      if (dd < d) {
        d = dd;
        p = t;
      }
    }
    return { d, p };
  }

  private wander(c: Critter, dt: number, time: number, threats: readonly Vector3[], hero: Vector3): void {
    const pos = c.root.position;
    const th = this.nearestThreat(c, threats);
    const fleeR = FLEE[c.kind] ?? 0;
    if (th.p && th.d < fleeR && c.state !== 'flee' && c.happy <= 0) {
      // Scoot away a few metres, staying inside the home area.
      tmp.set(pos.x - th.p.x, 0, pos.z - th.p.z).normalize().multiplyScalar(fleeR + 2);
      c.target.set(pos.x + tmp.x, 0, pos.z + tmp.z);
      this.clampHome(c, c.target);
      c.state = 'flee';
      c.timer = 1.6;
      if (SOUND[c.kind] && c.kind !== 'cow') this.onSound?.(SOUND[c.kind]!, pos);
    }
    c.timer -= dt;
    if (c.state === 'idle' && c.timer <= 0) {
      const a = this.r() * Math.PI * 2;
      const d = Math.sqrt(this.r()) * c.range;
      c.target.set(c.home.x + Math.cos(a) * d, 0, c.home.z + Math.sin(a) * d);
      c.state = 'walk';
      c.timer = 12;
    }
    let moving = 0;
    if (c.state === 'walk' || c.state === 'flee') {
      const dx = c.target.x - pos.x;
      const dz = c.target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3 || c.timer <= 0) {
        c.state = 'idle';
        c.timer = 2 + this.r() * 6;
      } else {
        const sp = c.speed * (c.state === 'flee' ? 3 : 1);
        const step = Math.min(d, sp * dt);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        c.root.rotation.y = dampAngle(c.root.rotation.y, Math.atan2(dx, dz), 6, dt);
        moving = c.state === 'flee' ? 2 : 1;
      }
    }
    pos.y = this.groundY(c, pos.x, pos.z);
    // Little hops when walking (birds), a gentle sway otherwise.
    const bird = c.kind === 'chicken' || c.kind === 'rooster';
    const ph = time * (bird ? 9 : 4) + c.angle * 5;
    pos.y += moving > 0 ? Math.abs(Math.sin(ph)) * (bird ? 0.05 : 0.025) * moving : 0;
    c.root.rotation.z = moving > 0 ? Math.sin(ph) * (bird ? 0.08 : 0.04) : 0;

    // Head: peck / graze when idle, look at a dragon or the girl when they're close.
    const h = c.head;
    if (c.nod !== 0) {
      // Crowing (head up) or a lick (head forward), then back to normal.
      h.rotation.x = damp(h.rotation.x, c.nod < 0 ? -0.8 : 0.6, 10, dt);
      c.nod = c.nod < 0 ? Math.min(0, c.nod + dt * 0.8) : Math.max(0, c.nod - dt * 1.2);
      return;
    }
    const look = c.lookAt ?? (th.p && th.d < 12 ? th.p : hero.distanceTo(pos) < 6 ? hero : null);
    if (look && moving === 0 && (c.kind === 'cow' || c.happy > 0 || th.d < 12)) {
      const want = angleDiff(c.root.rotation.y, Math.atan2(look.x - pos.x, look.z - pos.z));
      h.rotation.y = damp(h.rotation.y, clamp(want, -0.9, 0.9), 4, dt);
      h.rotation.x = damp(h.rotation.x, c.happy > 0 ? Math.sin(time * 8) * 0.15 : -0.1, 5, dt);
    } else {
      h.rotation.y = damp(h.rotation.y, 0, 3, dt);
      let pitch = 0;
      if (moving === 0) {
        if (bird) pitch = Math.max(0, Math.sin(time * 3 + c.angle * 7)) > 0.7 ? 0.9 : 0.1;
        else if (c.kind === 'cow') pitch = Math.sin(time * 0.3 + c.angle) > -0.2 ? 0.75 : 0;
        else if (c.kind === 'pig') pitch = 0.3 + Math.sin(time * 1.3 + c.angle) * 0.2;
      }
      h.rotation.x = damp(h.rotation.x, pitch, bird ? 14 : 3, dt);
    }
  }

  private clampHome(c: Critter, p: Vector3): void {
    const dx = p.x - c.home.x;
    const dz = p.z - c.home.z;
    const d = Math.hypot(dx, dz);
    if (d > c.range) {
      p.x = c.home.x + (dx / d) * c.range;
      p.z = c.home.z + (dz / d) * c.range;
    }
  }

  private swim(c: Critter, dt: number, time: number, threats: readonly Vector3[]): void {
    const th = this.nearestThreat(c, threats);
    const hurry = th.d < (FLEE.duck ?? 6) ? 2.5 : 1;
    c.angle += (dt * c.speed * hurry) / Math.max(4, c.range);
    const x = c.home.x + Math.cos(c.angle) * c.range + Math.sin(c.angle * 3) * 1.5;
    const z = c.home.z + Math.sin(c.angle) * c.range;
    const pos = c.root.position;
    const yaw = Math.atan2(x - pos.x, z - pos.z);
    pos.set(x, this.groundY(c, x, z) + Math.sin(time * 2 + c.angle * 9) * 0.02, z);
    c.root.rotation.y = dampAngle(c.root.rotation.y, yaw, 4, dt);
    c.head.rotation.x = Math.sin(time * 0.7 + c.angle * 4) > 0.85 ? 1.2 : 0;
  }

  private burrow(c: Critter, dt: number, time: number, threats: readonly Vector3[], hero: Vector3): void {
    const th = this.nearestThreat(c, threats);
    const scared = th.d < 14 && c.happy <= 0;
    if (scared && c.state !== 'hidden') {
      if (c.up > 0.8) this.onSound?.('whistle', c.root.position);
      c.state = 'hidden';
      c.timer = 3 + this.r() * 2;
    } else if (c.state === 'hidden' && !scared) {
      c.timer -= dt;
      if (c.timer <= 0) c.state = 'idle';
    }
    c.up = damp(c.up, c.state === 'hidden' ? 0 : 1, c.state === 'hidden' ? 14 : 2.5, dt);
    const pos = c.root.position;
    pos.y = this.ground.heightAt(c.home.x, c.home.z) - (1 - c.up) * 0.55;
    // Standing tall and looking around (or at the girl).
    const look = hero.distanceTo(pos) < 10 ? hero : null;
    const want = look ? Math.atan2(look.x - pos.x, look.z - pos.z) : c.angle + Math.sin(time * 0.4 + c.angle) * 1.2;
    c.root.rotation.y = dampAngle(c.root.rotation.y, want, 2, dt);
    c.head.rotation.y = Math.sin(time * 1.7 + c.angle * 3) * 0.4;
  }

  private soar(c: Critter, dt: number, time: number): void {
    const parrot = c.kind === 'parrot';
    const sp = parrot ? 9 : 7;
    c.angle += (dt * sp) / c.range;
    const x = c.home.x + Math.cos(c.angle) * c.range;
    const z = c.home.z + Math.sin(c.angle) * c.range * (parrot ? 0.7 : 1);
    const ground = this.ground.floorAt(x, z);
    const y = Math.max(ground + (parrot ? 8 : 25), c.height) + Math.sin(c.angle * 2) * (parrot ? 3 : 8);
    const pos = c.root.position;
    const yaw = Math.atan2(x - pos.x, z - pos.z);
    pos.set(x, y, z);
    c.root.rotation.set(0, yaw, 0);
    c.root.rotateZ(parrot ? -0.25 : -0.35);
    const flapping = parrot || Math.sin(time * 0.35 + c.angle) > 0.7;
    const flap = flapping ? Math.sin(time * (parrot ? 16 : 6) + c.angle * 9) * (parrot ? 0.7 : 0.5) : 0.05;
    c.wings[0].rotation.z = flap;
    c.wings[1].rotation.z = -flap;
  }
}
