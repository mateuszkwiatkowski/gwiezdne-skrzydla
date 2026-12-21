import { BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three';
import { softDot } from '../render/materials';

export type PuffKind = 'sneeze' | 'splash' | 'hearts' | 'sparkle' | 'sparks' | 'stardust' | 'spout' | 'trail' | 'bubbles';

interface Style {
  colors: string[];
  count: number;
  speed: number;
  up: number;
  gravity: number;
  life: number;
  size: number;
  spread: number;
}

const STYLES: Record<PuffKind, Style> = {
  // A soft grey-white "pff!" cloud from the nose.
  sneeze: { colors: ['#ffffff', '#e8ecf4', '#d8dde8'], count: 22, speed: 2.2, up: 0.6, gravity: -0.4, life: 1.4, size: 0.9, spread: 0.5 },
  // Water drops flying up and falling back.
  splash: { colors: ['#9fe8ff', '#d8f8ff', '#5fc8f0'], count: 26, speed: 2.6, up: 3.2, gravity: 7, life: 1.1, size: 0.35, spread: 1 },
  hearts: { colors: ['#ff8fb8', '#ffb0d0', '#ff6fa0'], count: 10, speed: 0.6, up: 1.4, gravity: -0.3, life: 1.8, size: 0.45, spread: 0.6 },
  sparkle: { colors: ['#ffe08a', '#fff4c8', '#ffd060'], count: 20, speed: 1.6, up: 1.2, gravity: 0.6, life: 1.2, size: 0.35, spread: 1 },
  // The glittering trail behind Santa's sleigh.
  stardust: { colors: ['#ffe08a', '#ffffff', '#ffd060', '#bfe8ff'], count: 3, speed: 0.4, up: -0.3, gravity: 0.4, life: 2.2, size: 0.5, spread: 1.4 },
  // Soap bubbles from the sponge, floating up slowly.
  bubbles: { colors: ['#ffffff', '#d8f4ff', '#ffd8f4', '#e8ffd8'], count: 14, speed: 0.6, up: 1, gravity: -0.25, life: 2.6, size: 0.7, spread: 1 },
  // A whale's fountain: a tall white plume that falls back as spray.
  spout: { colors: ['#ffffff', '#e6f6ff', '#bfe6ff'], count: 46, speed: 0.9, up: 9.5, gravity: 7.5, life: 1.9, size: 0.75, spread: 0.6 },
  // The glittering trail of a trick in the air (loop, barrel roll).
  trail: { colors: ['#ffe08a', '#ffffff', '#bfe8ff', '#ffb8e8'], count: 5, speed: 0.6, up: 0, gravity: 0.3, life: 1.8, size: 0.7, spread: 1.6 },
  // Little sparks rising from the festival fire.
  sparks: { colors: ['#ffb040', '#ffd070', '#ff8030'], count: 6, speed: 0.5, up: 3.2, gravity: -0.4, life: 2.2, size: 0.28, spread: 0.6 },
};

const MAX = 400;
const tmpC = new Color();

/**
 * Tiny one-shot particle bursts: a dragon's sneeze, a splash, hearts, sparkles, fire sparks.
 * One pool, one draw call; particles live a second or two.
 */
export class Puffs {
  readonly points: Points;
  private pos = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private alpha = new Float32Array(MAX);
  private size = new Float32Array(MAX);
  private age = new Float32Array(MAX).fill(1);
  private life = new Float32Array(MAX).fill(1);
  private grav = new Float32Array(MAX);
  private baseSize = new Float32Array(MAX);
  private next = 0;
  private live = 0;

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pos, 3));
    g.setAttribute('color', new BufferAttribute(this.col, 3));
    g.setAttribute('alpha', new BufferAttribute(this.alpha, 1));
    g.setAttribute('psize', new BufferAttribute(this.size, 1));
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: { uMap: { value: softDot() } },
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute float alpha;
        attribute float psize;
        varying vec3 vC;
        varying float vA;
        void main() {
          vC = color;
          vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = psize * 420.0 / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vC;
        varying float vA;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC, a);
        }`,
    });
    this.points = new Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  /** Burst at `at`, blowing towards `dir` (optional, e.g. where the nose points). */
  emit(kind: PuffKind, at: Vector3, dir?: Vector3): void {
    const s = STYLES[kind];
    for (let n = 0; n < s.count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const r = () => Math.random() - 0.5;
      this.pos.set([at.x + r() * s.spread * 0.4, at.y + r() * s.spread * 0.4, at.z + r() * s.spread * 0.4], i * 3);
      const dx = (dir?.x ?? 0) * s.speed + r() * s.speed * s.spread;
      const dz = (dir?.z ?? 0) * s.speed + r() * s.speed * s.spread;
      const dy = (dir?.y ?? 0) * s.speed + s.up * (0.6 + Math.random() * 0.6);
      this.vel.set([dx, dy, dz], i * 3);
      tmpC.set(s.colors[n % s.colors.length]);
      this.col.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
      this.age[i] = 0;
      this.life[i] = s.life * (0.7 + Math.random() * 0.6);
      this.grav[i] = s.gravity;
      this.baseSize[i] = s.size * (0.7 + Math.random() * 0.6);
    }
    this.live = Math.min(MAX, this.live + s.count + 20);
  }

  update(dt: number): void {
    if (this.live <= 0) {
      this.points.visible = false;
      return;
    }
    this.points.visible = true;
    let alive = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.age[i] >= this.life[i]) {
        this.alpha[i] = 0;
        continue;
      }
      alive++;
      this.age[i] += dt;
      const k = this.age[i] / this.life[i];
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      const drag = Math.exp(-1.5 * dt);
      this.vel[i * 3] *= drag;
      this.vel[i * 3 + 2] *= drag;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = Math.min(1, k * 8) * (1 - k);
      this.size[i] = this.baseSize[i] * (0.6 + k * 0.8);
    }
    this.live = alive;
    const g = this.points.geometry;
    for (const n of ['position', 'alpha', 'psize', 'color']) (g.getAttribute(n) as BufferAttribute).needsUpdate = true;
  }
}
