import { SEASON_GLSL, SEASON_UNIFORMS } from './season';
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  Uniform,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three';
import { rng } from '../core/math';
import type { IslandId } from './archipelago';
import type { Heightmap } from './Heightmap';

/**
 * Grass and flowers drawn entirely on the GPU in a ring around the camera. Each instance has a
 * fixed world position (wrapping as the camera moves), reads terrain height and a density mask
 * from textures, and sways in the wind. Costs no CPU per frame and very little memory.
 */

export interface CoverTextures {
  height: DataTexture;
  mask: DataTexture; // R grass, G flowers, B glade glow
}

export function makeCoverTextures(hm: Heightmap, style: IslandId = 'main'): CoverTextures {
  const n = hm.size;
  const height = new DataTexture(hm.heights, n, n, RedFormat, FloatType);
  height.magFilter = NearestFilter;
  height.minFilter = NearestFilter;
  height.needsUpdate = true;
  const mask = new Uint8Array(n * n * 4);
  const nrm: [number, number, number] = [0, 1, 0];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const x = hm.minX + i * hm.cell;
      const z = hm.minZ + j * hm.cell;
      const h = hm.heights[k];
      const sand = hm.surface[k * 4] / 255;
      const path = hm.surface[k * 4 + 1] / 255;
      const forest = hm.surface[k * 4 + 2] / 255;
      const glade = hm.surface[k * 4 + 3] / 255;
      const stream = hm.stream[k] / 255;
      hm.normalAt(x, z, nrm);
      const flat = Math.min(1, Math.max(0, (nrm[1] - 0.8) / 0.12));
      const dry = h > 0.9 ? 1 : 0;
      // No grass on snow and bare rock up in the mountains, nor on the village's trodden ground.
      const high = style === 'alpine' ? 1 - Math.min(1, Math.max(0, (h - 80) / 22)) : 1;
      const yard = style === 'jungle' ? 1 - glade * 0.85 : 1;
      const grass = (1 - sand) * (1 - path * 0.95) * flat * dry * (1 - stream * 0.8) * (1 - forest * 0.35) * high * yard;
      // A little beach grass on the dunes at the top of the beach.
      const dune = style === 'main' ? sand * (h > 4.2 ? 0.05 : 0) * flat : 0;
      // Flowers: meadows everywhere on the main island, mostly the alpine meadows up north.
      const flowerW = style === 'alpine' ? 0.25 + glade * 0.9 : style === 'jungle' ? 0.35 * yard : 1;
      const meadow = (1 - forest) * (1 - sand) * (1 - path) * flat * dry * high * flowerW;
      mask[k * 4] = Math.min(1, grass + dune) * 255;
      mask[k * 4 + 1] = Math.min(1, meadow) * 255;
      mask[k * 4 + 2] = style === 'main' ? glade * 255 : 0;
      mask[k * 4 + 3] = dune > grass ? 255 : 0;
    }
  }
  const maskTex = new DataTexture(mask, n, n, RGBAFormat, UnsignedByteType);
  maskTex.magFilter = LinearFilter;
  maskTex.minFilter = LinearFilter;
  maskTex.needsUpdate = true;
  return { height, mask: maskTex };
}

function grassClump(): BufferGeometry {
  // Three tapered, slightly curved blades per clump. Vertex colour: dark base -> light tip.
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const r = rng(7);
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + r() * 0.8;
    const ox = Math.cos(a) * 0.08;
    const oz = Math.sin(a) * 0.08;
    const lean = 0.12 + r() * 0.15;
    const w = 0.028 + r() * 0.012;
    const hgt = 0.36 + r() * 0.22;
    const base = pos.length / 3;
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ww = w * (1 - t * 0.85);
      const bend = lean * t * t;
      const cx = ox + Math.cos(a) * bend;
      const cz = oz + Math.sin(a) * bend;
      const px = -Math.sin(a) * ww;
      const pz = Math.cos(a) * ww;
      pos.push(cx - px, t * hgt, cz - pz, cx + px, t * hgt, cz + pz);
      const c = 0.45 + t * 0.55;
      col.push(c, c, c, c, c, c);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = base + s * 2;
      idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  return g;
}

function flowerGeo(): BufferGeometry {
  // Stem + a small 5-petal star facing up. Colour attribute: stem green-ish marker (r<0) vs petals.
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const stemH = 0.3;
  // stem (crossed quads)
  for (const a of [0, Math.PI / 2]) {
    const b = pos.length / 3;
    const dx = Math.cos(a) * 0.01;
    const dz = Math.sin(a) * 0.01;
    pos.push(-dx, 0, -dz, dx, 0, dz, -dx, stemH, -dz, dx, stemH, dz);
    col.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const c0 = pos.length / 3;
  pos.push(0, stemH + 0.01, 0);
  col.push(2, 2, 2); // centre marker
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.11 : 0.05;
    pos.push(Math.cos(a) * r, stemH, Math.sin(a) * r);
    col.push(1, 1, 1);
  }
  for (let i = 0; i < 10; i++) idx.push(c0, c0 + 1 + i, c0 + 2 + i);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  return g;
}

const commonVertex = /* glsl */ `
attribute vec2 aOffset;
uniform vec3 uCam;
uniform float uR;
uniform vec2 uMin;
uniform float uSpan;
uniform float uCell;
uniform float uTime;
uniform sampler2D uHeight;
uniform sampler2D uMask;
${SEASON_GLSL}varying vec3 vTint;
varying float vGlow;
varying float vFar;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
float gHeight(vec2 w) {
  vec2 g = (w - uMin) / uCell;
  vec2 i = floor(g);
  vec2 f = g - i;
  ivec2 ii = ivec2(i);
  float a = texelFetch(uHeight, ii, 0).r;
  float b = texelFetch(uHeight, ii + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeight, ii + ivec2(0, 1), 0).r;
  float d = texelFetch(uHeight, ii + ivec2(1, 1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/** Grass tints and flower colours per island (GLSL). */
const TINTS: Record<IslandId, { grass: string; flowers: string }> = {
  main: {
    grass: 'mix(vec3(0.32, 0.55, 0.2), vec3(0.5, 0.68, 0.24), h2)',
    flowers: 'pick < 0.3 ? vec3(1.0, 0.85, 0.25) : pick < 0.55 ? vec3(1.0, 1.0, 0.95) : pick < 0.8 ? vec3(1.0, 0.55, 0.7) : vec3(0.55, 0.65, 1.0)',
  },
  jungle: {
    grass: 'mix(vec3(0.2, 0.5, 0.18), vec3(0.36, 0.64, 0.2), h2)',
    flowers: 'pick < 0.35 ? vec3(1.0, 0.35, 0.3) : pick < 0.6 ? vec3(1.0, 0.55, 0.1) : pick < 0.85 ? vec3(0.95, 0.3, 0.75) : vec3(1.0, 0.95, 0.4)',
  },
  alpine: {
    grass: 'mix(vec3(0.4, 0.6, 0.24), vec3(0.56, 0.7, 0.28), h2)',
    // Edelweiss white, gentian blue, buttercup yellow, alpine rose.
    flowers: 'pick < 0.3 ? vec3(0.98, 0.98, 0.92) : pick < 0.55 ? vec3(0.25, 0.4, 1.0) : pick < 0.8 ? vec3(1.0, 0.88, 0.2) : vec3(0.95, 0.4, 0.6)',
  },
};

function coverMaterial(kind: 'grass' | 'flower', u: Record<string, Uniform>, style: IslandId): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    vertexColors: true,
    roughness: kind === 'grass' ? 0.85 : 0.7,
    side: DoubleSide,
  });
  // Both kinds share the same onBeforeCompile source; keep their programs apart.
  m.customProgramCacheKey = () => `cover-${kind}-${style}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + commonVertex)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace(
        '#include <begin_vertex>',
        `
        vec2 span = vec2(2.0 * uR);
        vec2 wp = aOffset + span * floor((uCam.xz - aOffset) / span + 0.5);
        float h1 = gHash(wp);
        float h2 = gHash(wp + 7.13);
        vec2 muv = (wp - uMin) / uSpan;
        vec4 mask = texture2D(uMask, muv);
        // Spring brings more flowers (and wider patches of them), autumn fewer.
        float density = ${kind === 'grass' ? 'mask.r' : 'mask.g * smoothstep(0.35 - 0.25 * uBloom, 0.75, gHash(floor(wp / 9.0))) * (1.0 + 0.7 * uBloom) * (1.0 - 0.6 * uAutumn)'};
        float keep = step(h1, density);
        float d = length(wp - uCam.xz);
        float fade = 1.0 - smoothstep(uR * 0.55, uR * 0.95, d);
        float s = keep * fade * (0.65 + h2 * 0.7) * ${kind === 'grass' ? '(mask.a > 0.5 ? 1.25 : 1.0)' : '1.0'};
        // Winter: short frosty tufts poking through the snow, and no flowers.
        s *= ${kind === 'grass' ? '1.0 - 0.55 * uSnow' : '1.0 - uSnow'};
        float gh = gHeight(wp);
        if (gh < 0.6) s = 0.0;
        float ang = h1 * 6.2831;
        vec3 p = position;
        p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
        p *= s;
        // Far away blades are thinner than a pixel: let them sway less so they don't shimmer.
        vFar = smoothstep(uR * 0.25, uR * 0.75, d);
        float wind = (0.5 + 1.6 * uWind) * (sin(uTime * 1.6 + wp.x * 0.31 + wp.y * 0.23) * 0.6 + sin(uTime * 2.7 + wp.x * 0.83 - wp.y * 0.4) * 0.3) * (1.0 - 0.75 * vFar);
        p.x += wind * position.y * position.y * 0.22 * s;
        p.z += wind * position.y * position.y * 0.12 * s;
        vec3 transformed = p + vec3(wp.x, gh, wp.y);
        vGlow = mask.b;
        ${
          kind === 'grass'
            ? `vec3 base = ${TINTS[style].grass};
               base = mix(base, vec3(0.75, 0.72, 0.42), mask.a);
               base = mix(base, vec3(0.22, 0.55, 0.48), mask.b);
               base = mix(base, vec3(0.72, 0.62, 0.3), uAutumn * 0.55);
               base = mix(base, vec3(0.62, 0.7, 0.62), uSnow * 0.7);
               vTint = base;`
            : `float pick = gHash(wp + 3.3);
               vec3 c = ${TINTS[style].flowers};
               c = mix(c, vec3(0.5, 1.0, 0.9), mask.b);
               vTint = color.r < 0.5 ? vec3(0.3, 0.55, 0.2) : (color.r > 1.5 ? vec3(1.0, 0.8, 0.2) : c);
               // Distant petals soften towards the meadow green instead of popping as coloured specks.
               vTint = mix(vTint, vec3(0.45, 0.62, 0.3), vFar * 0.6);`
        }
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vGlow;\nvarying float vFar;\nuniform float uGlowAmt;')
      // Blades are double sided but should be lit like the ground: don't flip back-face normals.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // With MSAA the colour can be sampled just outside a blade or petal, where the interpolated
         // tint goes slightly negative: pow() of that is NaN, which the bloom blew up into sparkles.
         vec3 tint = clamp(vTint, 0.0, 1.0);
         diffuseColor.rgb = pow(tint, vec3(2.2)) * ${
           kind === 'grass'
             ? // Dark base, light tip up close; one even shade far away (no flickering stripes).
               'mix(vColor.r, 0.82, vFar)'
             : '1.0'
         };`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += pow(tint, vec3(2.2)) * clamp(vGlow, 0.0, 1.0) * uGlowAmt * ${kind === 'grass' ? '0.25' : '1.2'};`,
      )
      // Fully matte: the blades' fixed upward normal catches the sun at grazing angles far away,
      // and those tiny highlights turned into flickering sparkles under the bloom.
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);\nreflectedLight.indirectSpecular = vec3(0.0);',
      );
  };
  return m;
}

function offsets(count: number, span: number, seed: number): Float32Array {
  // Jittered grid gives even coverage without visible rows.
  const side = Math.ceil(Math.sqrt(count));
  const cell = span / side;
  const r = rng(seed);
  const out = new Float32Array(side * side * 2);
  let k = 0;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      out[k++] = (i + r()) * cell;
      out[k++] = (j + r()) * cell;
    }
  }
  return out;
}

export class GroundCover {
  readonly grass: Mesh;
  readonly flowers: Mesh;
  private uniforms: Record<string, Uniform>;

  /** Remove grass and flowers in a circle (so small creatures stay visible). */
  clear(x: number, z: number, radius: number): void {
    const tex = this.uniforms.uMask.value as DataTexture;
    const data = tex.image.data as Uint8Array;
    const n = this.hm.size;
    for (let j = 0; j < n; j++) {
      const wz = this.hm.minZ + j * this.hm.cell;
      if (Math.abs(wz - z) > radius + this.hm.cell) continue;
      for (let i = 0; i < n; i++) {
        const wx = this.hm.minX + i * this.hm.cell;
        const d = Math.hypot(wx - x, wz - z);
        if (d > radius + this.hm.cell) continue;
        const k = Math.min(1, Math.max(0, (d - radius * 0.6) / (radius * 0.6)));
        const idx = (j * n + i) * 4;
        data[idx] = Math.round(data[idx] * k * 0.5);
        data[idx + 1] = Math.round(data[idx + 1] * k);
      }
    }
    tex.needsUpdate = true;
  }

  constructor(
    private hm: Heightmap,
    tex: CoverTextures,
    grassRadius: number,
    density: number,
    style: IslandId = 'main',
  ) {
    this.uniforms = {
      uCam: new Uniform(new Vector3()),
      uR: new Uniform(grassRadius),
      uMin: new Uniform(new Vector2(hm.minX, hm.minZ)),
      uSpan: new Uniform(hm.half * 2),
      uCell: new Uniform(hm.cell),
      uTime: new Uniform(0),
      uHeight: new Uniform(tex.height),
      uMask: new Uniform(tex.mask),
      uGlowAmt: new Uniform(0.3),
      ...SEASON_UNIFORMS,
    };
    const span = grassRadius * 2;
    const grassCount = Math.floor((span * span) / (0.42 * 0.42 / density));
    this.grass = this.build(grassClump(), offsets(grassCount, span, 11), coverMaterial('grass', this.uniforms, style));
    const flowerU = { ...this.uniforms, uR: new Uniform(grassRadius * 1.3) };
    const fspan = grassRadius * 2.6;
    this.flowers = this.build(flowerGeo(), offsets(Math.floor((fspan * fspan) / (2.2 / density)), fspan, 23), coverMaterial('flower', flowerU, style));
    this.flowerR = flowerU.uR;
  }
  private flowerR: Uniform;

  private build(geo: BufferGeometry, offs: Float32Array, mat: MeshStandardMaterial): Mesh {
    const ig = new InstancedBufferGeometry();
    ig.index = geo.index;
    ig.setAttribute('position', geo.getAttribute('position'));
    ig.setAttribute('color', geo.getAttribute('color'));
    ig.setAttribute('aOffset', new InstancedBufferAttribute(offs, 2));
    ig.instanceCount = offs.length / 2;
    const mesh = new Mesh(ig, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  update(time: number, cam: Vector3, glow: number): void {
    (this.uniforms.uCam.value as Vector3).copy(cam);
    this.uniforms.uTime.value = time;
    this.uniforms.uGlowAmt.value = glow;
    // Hide when flying high: blades would be sub-pixel anyway.
    // Only the island under the camera draws its cover.
    const m = this.hm.half + 120;
    const cx = this.hm.minX + this.hm.half;
    const cz = this.hm.minZ + this.hm.half;
    const near = Math.abs(cam.x - cx) < m && Math.abs(cam.z - cz) < m;
    const h = cam.y - Math.max(0, this.hm.heightAt(cam.x, cam.z));
    this.grass.visible = near && h < 120;
    this.flowers.visible = near && h < 160;
    void this.flowerR;
  }
}
