import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { damp, dampAngle, rng } from '../core/math';
import { dolphinJump } from '../interaction/sea';
import { softDot } from '../render/materials';
import { colorize, M, merge, transformed } from './geometry';
import type { Puffs } from './Puffs';

const C = (hex: string) => new Color(hex);
/** Back colour, a lighter belly below. */
const shaded = (back: string, belly: string) => {
  const b = C(back);
  const l = C(belly);
  return (_p: Vector3, n: Vector3) => b.clone().lerp(l, Math.min(1, Math.max(0, -n.y * 1.4 + 0.3)));
};
const ellipsoid = (sx: number, sy: number, sz: number, x: number, y: number, z: number, col: Color | ((p: Vector3, n: Vector3) => Color), seg = 14) =>
  colorize(transformed(new SphereGeometry(1, seg, Math.max(6, seg - 4)), M.at(x, y, z).multiply(M.at(0, 0, 0).makeScale(sx, sy, sz))), col);

/** A friendly dolphin, about 2.4 m long, facing +Z, waterline at y = 0. */
function dolphinGeo(): BufferGeometry {
  const skin = shaded('#5f86ad', '#d9e6f0');
  const fin = C('#55799c');
  return merge([
    ellipsoid(0.36, 0.38, 1.2, 0, 0, 0, skin),
    ellipsoid(0.32, 0.32, 0.5, 0, 0.06, 0.85, skin),
    ellipsoid(0.11, 0.1, 0.34, 0, -0.04, 1.42, skin, 10),
    colorize(transformed(new ConeGeometry(0.2, 0.55, 6), M.at(0, 0.42, -0.15, 1, 1, -0.5)), fin),
    ellipsoid(0.5, 0.05, 0.2, 0, 0.02, -1.25, fin, 10),
    ellipsoid(0.3, 0.04, 0.12, 0.33, -0.15, 0.35, fin, 8),
    ellipsoid(0.3, 0.04, 0.12, -0.33, -0.15, 0.35, fin, 8),
    // Big friendly eyes with a sparkle.
    ellipsoid(0.07, 0.08, 0.06, 0.26, 0.12, 1.0, C('#14181f'), 8),
    ellipsoid(0.07, 0.08, 0.06, -0.26, 0.12, 1.0, C('#14181f'), 8),
    ellipsoid(0.025, 0.025, 0.02, 0.3, 0.16, 1.04, C('#ffffff'), 6),
    ellipsoid(0.025, 0.025, 0.02, -0.3, 0.16, 1.04, C('#ffffff'), 6),
  ]);
}

/** A big gentle whale, about 11 m long (without the tail, which moves on its own). */
function whaleGeo(): { body: BufferGeometry; tail: BufferGeometry } {
  const skin = shaded('#36527a', '#c9d6e4');
  return {
    body: merge([
      ellipsoid(2.1, 1.6, 5.6, 0, 0, 0, skin, 18),
      ellipsoid(1.95, 1.45, 2.6, 0, -0.05, 3.1, skin, 16),
      // A gentle smile along the jaw.
      ellipsoid(1.98, 0.06, 2.2, 0, -0.35, 3.3, C('#1f3352'), 14),
      ellipsoid(0.9, 0.12, 0.5, 2.0, -0.7, 2.0, C('#2f4a70'), 10),
      ellipsoid(0.9, 0.12, 0.5, -2.0, -0.7, 2.0, C('#2f4a70'), 10),
      ellipsoid(0.16, 0.18, 0.12, 1.75, 0.35, 3.6, C('#101520'), 8),
      ellipsoid(0.16, 0.18, 0.12, -1.75, 0.35, 3.6, C('#101520'), 8),
      ellipsoid(0.05, 0.05, 0.04, 1.85, 0.42, 3.66, C('#ffffff'), 6),
      ellipsoid(0.05, 0.05, 0.04, -1.85, 0.42, 3.66, C('#ffffff'), 6),
    ]),
    tail: merge([ellipsoid(0.5, 0.45, 1.6, 0, 0, -1.2, skin, 12), ellipsoid(2.0, 0.12, 0.7, 0, 0, -2.6, C('#2f4a70'), 12)]),
  };
}

interface Pod {
  pos: Vector3;
  yaw: number;
  t: number;
  side: number;
  life: number;
  wasUp: boolean[];
}

interface WhaleState {
  pos: Vector3;
  yaw: number;
  t: number;
  spouts: number;
}

/** Where the dragon is flying (the dolphins swim alongside). */
export interface SeaFollow {
  x: number;
  z: number;
  yaw: number;
}

const POD = 3;
const POD_LIFE = 22;
const WHALE_LIFE = 16;
const GLOW = 150;
const tmp = new Vector3();
/** The glowing shoals repeat every TILE metres, so they are always around the camera. */
const TILE = 150;
const wrap = (d: number) => ((((d + TILE / 2) % TILE) + TILE) % TILE) - TILE / 2;

/**
 * The sea's own life between the islands: a pod of dolphins jumping alongside the dragon, a whale
 * that surfaces and blows a fountain, and at night shoals of glowing fish under the surface.
 * Nothing chases, nothing bites: the sea is friendly.
 */
export class SeaLife {
  readonly group = new Group();
  private dolphins: Mesh[] = [];
  private whale: Group;
  private whaleTail: Group;
  private pod: Pod | null = null;
  private whaleState: WhaleState | null = null;
  private glow: Points;
  private glowOffsets: Float32Array;
  private glowMat: PointsMaterial;
  private glowTimer = 0;
  private glowColors: Float32Array;
  private glowBase: Color[] = [];

  constructor(
    private puffs: Puffs,
    private isSea: (x: number, z: number) => boolean,
  ) {
    this.group.name = 'sea-life';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });
    const dg = dolphinGeo();
    for (let i = 0; i < POD; i++) {
      const m = new Mesh(dg, mat);
      m.rotation.order = 'YXZ';
      m.scale.setScalar(i === POD - 1 ? 0.95 : 1.35);
      m.visible = false;
      m.castShadow = true;
      this.dolphins.push(m);
      this.group.add(m);
    }
    const wg = whaleGeo();
    this.whale = new Group();
    this.whale.rotation.order = 'YXZ';
    this.whale.add(new Mesh(wg.body, mat));
    this.whaleTail = new Group();
    this.whaleTail.position.set(0, 0, -4.6);
    this.whaleTail.add(new Mesh(wg.tail, mat));
    this.whale.add(this.whaleTail);
    this.whale.visible = false;
    this.group.add(this.whale);

    // Glowing fish: points on the water around the camera, lit only at night over open sea.
    const r = rng(41);
    this.glowOffsets = new Float32Array(GLOW * 3);
    this.glowColors = new Float32Array(GLOW * 3);
    const palette = ['#5ff0e0', '#7ab8ff', '#c49bff', '#8affc8'].map(C);
    // Shoals: a few clusters of fish in a tile of sea that repeats around the camera.
    const centres = Array.from({ length: 9 }, () => [r() * TILE, r() * TILE]);
    for (let i = 0; i < GLOW; i++) {
      const shoal = i % centres.length;
      const [cx, cz] = centres[shoal];
      this.glowOffsets.set([cx + (r() - 0.5) * 14, r() * 6, cz + (r() - 0.5) * 14], i * 3);
      this.glowBase.push(palette[shoal % palette.length]);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(GLOW * 3), 3));
    g.setAttribute('color', new BufferAttribute(this.glowColors, 3));
    this.glowMat = new PointsMaterial({ size: 2.4, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 });
    this.glow = new Points(g, this.glowMat);
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 2;
    this.group.add(this.glow);
  }

  get dolphinsOn(): boolean {
    return !!this.pod;
  }

  get whaleOn(): boolean {
    return !!this.whaleState;
  }

  /** The glowing fish are lit (night, open sea). */
  get glowOn(): boolean {
    return this.glowMat.opacity > 0.4;
  }

  /** A dolphin above the water right now (for photos), or null. */
  dolphinAbove(): Vector3 | null {
    return this.dolphins.find((d) => d.visible && d.position.y > -0.5)?.position ?? null;
  }

  whalePos(): Vector3 | null {
    return this.whaleState ? this.whale.position : null;
  }

  /** Dolphins come up beside the dragon (`side` -1 left, +1 right). */
  startDolphins(follow: SeaFollow, side: number): void {
    const fx = Math.sin(follow.yaw);
    const fz = Math.cos(follow.yaw);
    const pos = new Vector3(follow.x + fz * side * 16 + fx * 90, 0, follow.z - fx * side * 16 + fz * 90);
    this.pod = { pos, yaw: follow.yaw, t: 0, side, life: POD_LIFE, wasUp: this.dolphins.map(() => false) };
  }

  /** A whale surfaces ahead, a little to one side. */
  startWhale(follow: SeaFollow, side: number): void {
    const fx = Math.sin(follow.yaw);
    const fz = Math.cos(follow.yaw);
    const pos = new Vector3(follow.x + fx * 70 + fz * side * 28, -6, follow.z + fz * 70 - fx * side * 28);
    this.whaleState = { pos, yaw: follow.yaw + side * 0.9, t: 0, spouts: 0 };
  }

  /** Everyone dives away (landing, a scene, the caves). */
  clear(): void {
    this.pod = null;
    this.whaleState = null;
    for (const d of this.dolphins) d.visible = false;
    this.whale.visible = false;
  }

  update(dt: number, time: number, follow: SeaFollow | null, focus: Vector3, night: number): void {
    this.updatePod(dt, follow);
    this.updateWhale(dt);
    this.updateGlow(dt, time, focus, night);
  }

  private updatePod(dt: number, follow: SeaFollow | null): void {
    const p = this.pod;
    if (!p) return;
    p.t += dt;
    const leaving = p.t > p.life;
    if (follow && !leaving) {
      // Swim alongside, a little ahead: they keep up with the dragon (dolphins are fast!).
      const fx = Math.sin(follow.yaw);
      const fz = Math.cos(follow.yaw);
      tmp.set(follow.x + fz * p.side * 16 + fx * 70, 0, follow.z - fx * p.side * 16 + fz * 70);
      p.pos.x = damp(p.pos.x, tmp.x, 1.4, dt);
      p.pos.z = damp(p.pos.z, tmp.z, 1.4, dt);
      p.yaw = dampAngle(p.yaw, follow.yaw, 2, dt);
    } else {
      p.pos.x += Math.sin(p.yaw) * 9 * dt;
      p.pos.z += Math.cos(p.yaw) * 9 * dt;
    }
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    let anyUp = false;
    this.dolphins.forEach((d, i) => {
      const lateral = (i - 1) * 2.6;
      const back = -i * 2.2;
      const j = dolphinJump(p.t, i * 0.31, 2.8);
      // The last jump of each dolphin before leaving still finishes; then they stay under.
      const y = leaving && !p.wasUp[i] ? -2 : j.y;
      d.position.set(p.pos.x + fz * lateral + fx * back, y, p.pos.z - fx * lateral + fz * back);
      d.rotation.set(-j.pitch, p.yaw, 0);
      d.visible = y > -1.5;
      const up = j.inAir && y > -1;
      if (up !== p.wasUp[i]) this.puffs.emit('splash', tmp.set(d.position.x, 0.1, d.position.z));
      p.wasUp[i] = up;
      anyUp ||= up;
    });
    if (leaving && !anyUp) {
      this.pod = null;
      for (const d of this.dolphins) d.visible = false;
    }
  }

  private updateWhale(dt: number): void {
    const w = this.whaleState;
    if (!w) return;
    w.t += dt;
    const t = w.t;
    w.pos.x += Math.sin(w.yaw) * 1.6 * dt;
    w.pos.z += Math.cos(w.yaw) * 1.6 * dt;
    // Rise, rest at the surface blowing fountains, then a slow dive with the tail up high.
    const rise = Math.min(1, t / 3);
    const dive = Math.max(0, (t - 11) / 4);
    w.pos.y = -6 + rise * 5.3 - dive * dive * 7;
    this.whale.position.copy(w.pos);
    this.whale.rotation.set(dive * 0.55, w.yaw, Math.sin(t * 0.6) * 0.04);
    this.whaleTail.rotation.x = -dive * 1.1 + Math.sin(t * 1.3) * 0.12;
    this.whale.visible = true;
    const spoutAt = [4, 6.8, 9.5];
    if (w.spouts < spoutAt.length && t > spoutAt[w.spouts]) {
      w.spouts++;
      tmp.set(w.pos.x + Math.sin(w.yaw) * 2.8, w.pos.y + 1.9, w.pos.z + Math.cos(w.yaw) * 2.8);
      this.puffs.emit('spout', tmp);
    }
    if (t > WHALE_LIFE) {
      this.whaleState = null;
      this.whale.visible = false;
    }
  }

  private updateGlow(dt: number, time: number, focus: Vector3, night: number): void {
    const want = this.isSea(focus.x, focus.z) ? night : 0;
    this.glowMat.opacity = damp(this.glowMat.opacity, want, 1.2, dt);
    this.glow.visible = this.glowMat.opacity > 0.01;
    if (!this.glow.visible) return;
    const pos = this.glow.geometry.getAttribute('position') as BufferAttribute;
    const o = this.glowOffsets;
    // Fish over land would glow in the grass: check where they are now and then, not every frame.
    this.glowTimer -= dt;
    const recolour = this.glowTimer <= 0;
    if (recolour) this.glowTimer = 0.5;
    for (let i = 0; i < GLOW; i++) {
      const a = time * 0.12 + o[i * 3 + 1];
      const x = focus.x + wrap(o[i * 3] - focus.x) + Math.cos(a) * 3;
      const z = focus.z + wrap(o[i * 3 + 2] - focus.z) + Math.sin(a) * 3;
      pos.setXYZ(i, x, 0.08, z);
      if (recolour) {
        const c = this.isSea(x, z) ? this.glowBase[i] : null;
        this.glowColors.set(c ? [c.r, c.g, c.b] : [0, 0, 0], i * 3);
      }
    }
    pos.needsUpdate = true;
    if (recolour) (this.glow.geometry.getAttribute('color') as BufferAttribute).needsUpdate = true;
  }
}
