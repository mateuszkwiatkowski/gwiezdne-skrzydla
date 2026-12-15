import {
  CircleGeometry,
  Color,
  DataTexture,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three';
import { noiseGlsl } from '../render/glsl';
import type { Atmosphere } from '../render/timeOfDay';
import { ISLANDS } from './archipelago';
import type { Ground } from './Ground';

const MAX_DEPTH = 25;

const vert = /* glsl */ `
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform sampler2D uDepth;
uniform vec2 uMin;
uniform vec2 uSize;
uniform float uDetail;
varying vec3 vW;
#include <common>
#include <fog_pars_fragment>

${noiseGlsl('wHash', 'wNoise')}
void main() {
  vec2 p = vW.xz;
  vec2 uvD = (p - uMin) / uSize;
  float depth = ${MAX_DEPTH.toFixed(1)};
  if (uvD.x > 0.0 && uvD.x < 1.0 && uvD.y > 0.0 && uvD.y < 1.0) depth = texture2D(uDepth, uvD).r * ${MAX_DEPTH.toFixed(1)};

  // Gentle wave normals from a few travelling sine waves plus scrolling ripples.
  vec2 g = vec2(0.0);
  float t = uTime;
  vec2 dirs[4];
  dirs[0] = normalize(vec2(1.0, 0.3)); dirs[1] = normalize(vec2(-0.4, 1.0));
  dirs[2] = normalize(vec2(0.7, -0.8)); dirs[3] = normalize(vec2(-1.0, -0.2));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDetail) break;
    float f = 0.08 * pow(1.9, float(i));
    float a = 0.35 / pow(2.1, float(i));
    float ph = dot(dirs[i], p) * f + t * (0.8 + float(i) * 0.35);
    g += dirs[i] * cos(ph) * a * f;
  }
  float e = 0.6;
  vec2 q = p * 0.35 + vec2(t * 0.25, t * 0.18);
  float r0 = wNoise(q);
  g += vec2(wNoise(q + vec2(e, 0.0)) - r0, wNoise(q + vec2(0.0, e)) - r0) * 0.12;
  // Calmer in shallow water.
  g *= mix(0.35, 1.0, smoothstep(0.0, 6.0, depth));
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));

  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 skyCol = mix(uHorizon, uSky, pow(max(R.y, 0.0), 0.5));
  // Shallow water shows a light sandy bottom, deepening quickly to blue.
  vec3 base = mix(uShallow, uDeep, smoothstep(0.4, 7.0, depth));
  base = mix(uShallow * vec3(1.12, 1.08, 0.95), base, smoothstep(0.0, 1.2, depth));
  // Dancing light on the bottom (caustics), only where it's shallow and in daylight.
  {
    vec2 cp = p * 0.45;
    float c1 = abs(wNoise(cp + vec2(t * 0.35, t * 0.21)) - wNoise(cp * 1.3 - vec2(t * 0.27, -t * 0.31)));
    float caus = pow(1.0 - smoothstep(0.0, 0.12, c1), 3.0);
    base += vec3(0.9, 1.0, 0.95) * caus * 0.16 * (1.0 - smoothstep(0.5, 5.0, depth)) * smoothstep(0.0, 0.3, uSunDir.y);
  }
  float sd = max(dot(R, uSunDir), 0.0);
  vec3 col = mix(base, skyCol, clamp(fres, 0.0, 1.0) * 0.85);
  col += uSunColor * (pow(sd, 260.0) * 5.0 + pow(sd, 24.0) * 0.18);

  // Lapping foam at the shoreline.
  float wob = wNoise(p * 0.25 + t * 0.05) * 4.0;
  float band = smoothstep(1.1, 0.0, depth) * (0.5 + 0.5 * sin(depth * 6.0 - t * 1.4 + wob));
  float foam = clamp(band * smoothstep(0.0, 0.25, depth + 0.05), 0.0, 1.0);
  col = mix(col, vec3(1.0), foam * 0.7);

  float alpha = mix(0.3, 0.95, smoothstep(0.0, 3.5, depth));
  alpha = max(alpha, foam * 0.85);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** The sea around the whole archipelago, plus flat discs for mountain lakes (same material). */
export class Water {
  readonly mesh: Mesh;
  readonly lakes: Mesh[] = [];
  private mat: ShaderMaterial;

  constructor(ground: Ground, detail: number) {
    // Depth below the local water surface, over the bounding box of all islands.
    const cell = 4;
    const minX = Math.min(...ISLANDS.map((i) => i.centre[0] - i.half));
    const minZ = Math.min(...ISLANDS.map((i) => i.centre[1] - i.half));
    const maxX = Math.max(...ISLANDS.map((i) => i.centre[0] + i.half));
    const maxZ = Math.max(...ISLANDS.map((i) => i.centre[1] + i.half));
    const w = Math.ceil((maxX - minX) / cell) + 1;
    const h = Math.ceil((maxZ - minZ) / cell) + 1;
    const data = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) {
      const z = minZ + j * cell;
      for (let i = 0; i < w; i++) {
        const x = minX + i * cell;
        const depth = ground.waterAt(x, z) - ground.heightAt(x, z);
        data[j * w + i] = Math.max(0, Math.min(255, (depth / MAX_DEPTH) * 255));
      }
    }
    const tex = new DataTexture(data, w, h, RedFormat, UnsignedByteType);
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearFilter;
    tex.needsUpdate = true;

    this.mat = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        {
          uTime: { value: 0 },
          uSunDir: { value: new Vector3(0, 1, 0) },
          uSunColor: { value: new Color(1, 1, 1) },
          uSky: { value: new Color() },
          uHorizon: { value: new Color() },
          uDeep: { value: new Color('#1f6f9a') },
          uShallow: { value: new Color('#3ccfc4') },
          uDepth: { value: null },
          uMin: { value: new Vector2(minX - cell / 2, minZ - cell / 2) },
          uSize: { value: new Vector2(w * cell, h * cell) },
          uDetail: { value: detail },
        },
      ]),
    });
    this.mat.uniforms.uDepth.value = tex;
    // Big plane; the far parts fade into fog.
    const geo = new PlaneGeometry(9000, 9000, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(geo, this.mat);
    this.mesh.name = 'water';
    this.mesh.renderOrder = 1;
    for (const isl of ISLANDS) {
      for (const l of isl.lakes) {
        const disc = new Mesh(new CircleGeometry(l.r, 48).rotateX(-Math.PI / 2), this.mat);
        disc.position.set(l.x, l.level, l.z);
        disc.name = 'lake';
        disc.renderOrder = 1;
        this.lakes.push(disc);
      }
    }
  }

  setDetail(d: number): void {
    this.mat.uniforms.uDetail.value = d;
  }

  apply(a: Atmosphere): void {
    const u = this.mat.uniforms;
    (u.uSunDir.value as Vector3).copy(a.sunDir);
    (u.uSunColor.value as Color).copy(a.sunColor).multiplyScalar(a.sunIntensity / 3);
    (u.uSky.value as Color).copy(a.zenith);
    (u.uHorizon.value as Color).copy(a.horizon);
    (u.uDeep.value as Color).copy(a.water);
    (u.uShallow.value as Color).set('#3ccfc4').lerp(a.water, a.stars * 0.5);
  }

  update(time: number): void {
    this.mat.uniforms.uTime.value = time;
  }
}
