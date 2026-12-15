import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Uniform,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import { rng } from '../core/math';
import { noiseGlsl } from '../render/glsl';
import { softDot } from '../render/materials';
import type { HeightField } from './Heightmap';
import { STREAM } from './island';

const flowVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const flowFrag = /* glsl */ `
uniform float uTime;
uniform float uSpeed;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uLight;
varying vec2 vUv;
varying vec3 vW;
#include <fog_pars_fragment>
${noiseGlsl('fh', 'fn', 'b')}void main() {
  vec2 uv = vUv;
  float n = fn(vec2(uv.x * 6.0, uv.y * 3.0 - uTime * uSpeed)) * 0.6 + fn(vec2(uv.x * 14.0, uv.y * 8.0 - uTime * uSpeed * 1.7)) * 0.4;
  float streak = smoothstep(0.45, 0.9, n);
  // Unlit, so it follows the daylight by hand (white foam would glow at night under the bloom).
  vec3 col = mix(uColor, vec3(1.0), streak * 0.75) * uLight;
  float edge = smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x);
  gl_FragColor = vec4(col, uOpacity * edge * (0.65 + streak * 0.35));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function flowMaterial(color: string, speed: number, opacity: number, time: Uniform): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: flowVert,
    fragmentShader: flowFrag,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: true,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      { uTime: { value: 0 }, uSpeed: { value: speed }, uColor: { value: new Color(color) }, uOpacity: { value: opacity }, uLight: { value: 1 } },
    ]),
  });
  void time;
}

/** Builds a ribbon along points (each with a width), lying on the surface or hanging (waterfall). */
function ribbon(points: Vector3[], widths: number[], side: (i: number) => Vector3): BufferGeometry {
  const n = points.length;
  const pos = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) acc += points[i].distanceTo(points[i - 1]);
    const s = side(i).multiplyScalar(widths[i] / 2);
    const a = points[i].clone().sub(s);
    const b = points[i].clone().add(s);
    pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    uv.set([0, acc / 6, 1, acc / 6], i * 4);
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface FallSpec {
  top: Vector3;
  base: Vector3;
  /** Water surface the fall drops into (sea 0 or a lake). */
  waterY: number;
  width: number;
}

/** Streams and waterfalls: the stream and lagoon fall on the main island, the snow-melt fall in the mountains. */
export class WaterFeatures {
  readonly meshes: Array<Mesh | Points> = [];
  private mats: ShaderMaterial[] = [];
  private mists: Array<{ points: Points; base: Float32Array }> = [];
  private time = new Uniform(0);
  /** Where the mountain waterfall meets the lake (for discoveries and sound). */
  alpineFall: Vector3 | null = null;

  constructor(hm: HeightField, waterfallTop: Vector3, waterfallBase: Vector3, mountain?: FallSpec) {
    // Stream: follow the polyline densely, a little above the carved bed.
    const pts: Vector3[] = [];
    for (let i = 0; i < STREAM.length - 1; i++) {
      const [ax, az] = STREAM[i];
      const [bx, bz] = STREAM[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        pts.push(new Vector3(x, 0, z));
      }
    }
    // Water surface: monotonic downhill, slightly above the lowest bed point nearby.
    let prevY = Infinity;
    for (const p of pts) {
      const y = Math.min(hm.heightAt(p.x, p.z) + 0.55, prevY);
      p.y = Math.max(y, 0.05);
      prevY = p.y;
    }
    const stream = new Mesh(
      ribbon(pts, pts.map(() => 3.2), (i) => {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(pts.length - 1, i + 1)];
        const d = b.clone().sub(a).normalize();
        return new Vector3(-d.z, 0, d.x);
      }),
      flowMaterial('#4fb8d0', 0.6, 0.75, this.time),
    );
    stream.renderOrder = 2;
    this.add(stream);

    this.addFall(hm, { top: waterfallTop, base: waterfallBase, waterY: 0, width: 9 }, '#a9e4f2', 5);
    if (mountain) this.alpineFall = this.addFall(hm, mountain, '#d4f2ff', 9);
  }

  /** A curtain from the top down to the water, hugging the rock face, with mist at its foot. */
  private addFall(hm: HeightField, f: FallSpec, color: string, seed: number): Vector3 {
    const fallPts: Vector3[] = [];
    const steps = 18;
    const out = f.base.clone().sub(f.top).setY(0).normalize();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = f.top.clone().lerp(f.base, t);
      p.y = f.top.y + (Math.max(f.waterY, f.base.y) - 0.3 - f.top.y) * t;
      // Keep in front of the face.
      const ground = hm.heightAt(p.x, p.z);
      let k = 0;
      while (ground > p.y - 0.5 && k++ < 20) {
        p.addScaledVector(out, 0.6);
      }
      p.addScaledVector(out, 1.2 + Math.sin(t * Math.PI) * 1.5);
      fallPts.push(p);
    }
    const sideDir = new Vector3(-out.z, 0, out.x);
    const fall = new Mesh(
      ribbon(fallPts, fallPts.map((_, i) => f.width + (i / steps) * f.width * 0.45), () => sideDir.clone()),
      flowMaterial(color, 1.6, 0.85, this.time),
    );
    fall.renderOrder = 2;
    this.add(fall);

    const r = rng(seed);
    const N = 220;
    const mistBase = new Float32Array(N * 3);
    const base = fallPts[fallPts.length - 1];
    for (let i = 0; i < N; i++) {
      mistBase[i * 3] = base.x + (r() - 0.5) * 14;
      mistBase[i * 3 + 1] = Math.max(f.waterY, base.y) + r() * 5;
      mistBase[i * 3 + 2] = base.z + (r() - 0.5) * 14;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(mistBase.slice(), 3));
    const mist = new Points(
      g,
      new PointsMaterial({ color: '#ffffff', size: 2.2, map: softDot(), transparent: true, opacity: 0.3, depthWrite: false, blending: AdditiveBlending }),
    );
    mist.frustumCulled = false;
    this.add(mist);
    this.mists.push({ points: mist, base: mistBase });
    return base.clone();
  }

  private add(o: Mesh | Points): void {
    this.meshes.push(o);
    const m = (o as Mesh).material;
    if (m instanceof ShaderMaterial) this.mats.push(m);
  }

  /** `light` 1 in daylight, lower at dusk and night. */
  update(time: number, light = 1): void {
    for (const m of this.mats) {
      m.uniforms.uTime.value = time;
      m.uniforms.uLight.value = light;
    }
    for (const { points, base: b } of this.mists) {
      (points.material as PointsMaterial).opacity = 0.3 * light;
      const pos = points.geometry.getAttribute('position') as BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const ph = time * 0.6 + i * 0.37;
        pos.setXYZ(i, b[i * 3] + Math.sin(ph) * 0.8, b[i * 3 + 1] + ((time * 0.8 + i * 0.13) % 5), b[i * 3 + 2] + Math.cos(ph * 0.8) * 0.8);
      }
      pos.needsUpdate = true;
    }
  }
}
