import {
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
} from 'three';
import { rng, TAU } from '../core/math';
import type { Platform } from './Ground';
import { noiseGlsl } from '../render/glsl';
import { softDot } from '../render/materials';
import { SEASON_GLSL, SEASON_UNIFORMS } from './season';

export interface SkyIslandDef {
  x: number;
  z: number;
  /** Height of the grassy top. */
  y: number;
  r: number;
}

/** Floating islands high over the sea south of the beach (only reachable on a dragon). */
export const SKY_CENTRE: [number, number] = [-160, 880];
export const SKY_ISLANDS: SkyIslandDef[] = [
  { x: -160, z: 880, y: 150, r: 30 },
  { x: -95, z: 830, y: 128, r: 16 },
  { x: -230, z: 825, y: 172, r: 18 },
  { x: -120, z: 960, y: 185, r: 14 },
  { x: -235, z: 945, y: 140, r: 13 },
];

/** Top of a sky island: gently domed, with a little rim. Pure, used by gameplay and the mesh. */
export function skyTop(d: SkyIslandDef, x: number, z: number): number {
  const t = Math.hypot(x - d.x, z - d.z) / d.r;
  return d.y + 0.9 * (1 - t * t);
}

/** All the sky islands as walkable ground. */
export const SKY_PLATFORM: Platform = {
  contains: (x, z) => SKY_ISLANDS.some((d) => Math.hypot(x - d.x, z - d.z) < d.r),
  heightAt: (x, z) => {
    let h = -Infinity;
    for (const d of SKY_ISLANDS) if (Math.hypot(x - d.x, z - d.z) < d.r) h = Math.max(h, skyTop(d, x, z));
    return h;
  },
};

const fallVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fallFrag = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
${noiseGlsl('h', 'n', 'b')}void main() {
  float s = n(vec2(vUv.x * 8.0, vUv.y * 4.0 + uTime * 1.6));
  float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
  // Fades into mist as it falls.
  float fade = smoothstep(0.0, 0.6, vUv.y);
  vec3 c = mix(vec3(0.66, 0.88, 0.98), vec3(1.0), smoothstep(0.4, 0.9, s));
  gl_FragColor = vec4(c, edge * fade * (0.55 + 0.35 * s));
}`;

/**
 * The sky islands: grassy domes on rocky roots, little trees and crystals, waterfalls spilling
 * off the edges into clouds, and soft cloud banks around them.
 */
export class SkyIslands {
  readonly group = new Group();
  private falls: ShaderMaterial[] = [];
  private clouds: Sprite[] = [];
  private t = 0;

  constructor() {
    this.group.name = 'sky-islands';
    const r = rng(77);
    const grass = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    grass.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, SEASON_UNIFORMS);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + SEASON_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), uSnow * 0.85);');
    };
    const rock = new MeshStandardMaterial({ color: '#8a7f9a', roughness: 0.95, flatShading: true });
    const leaves = new MeshStandardMaterial({ color: '#4caf6a', roughness: 0.85, flatShading: true });
    const bark = new MeshStandardMaterial({ color: '#6e5038', roughness: 0.9 });
    const crystal = new MeshStandardMaterial({ color: '#b8f0ff', emissive: '#8fd8ff', emissiveIntensity: 0.8, roughness: 0.2, flatShading: true });
    for (const d of SKY_ISLANDS) {
      // Grassy top: a disc following `skyTop`, coloured with soft patches.
      const top = new CylinderGeometry(d.r, d.r * 0.96, 1.2, 40, 6, false);
      const pos = top.getAttribute('position');
      const cols = new Float32Array(pos.count * 3);
      const c = new Color();
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = pos.getY(i);
        if (y > 0) pos.setY(i, skyTop(d, d.x + x, d.z + z) - d.y);
        else pos.setY(i, -1.2);
        const k = Math.sin(x * 0.4) * Math.cos(z * 0.35) * 0.5 + 0.5;
        c.set('#7ccf5a').lerp(new Color('#a8e070'), k * 0.6);
        if (y <= 0) c.set('#7a6a58');
        cols.set([c.r, c.g, c.b], i * 3);
      }
      top.setAttribute('color', new BufferAttribute(cols, 3));
      top.computeVertexNormals();
      const topMesh = new Mesh(top, grass);
      topMesh.receiveShadow = true;
      // Rocky root hanging below, like an upside-down mountain.
      const pts: Vector2[] = [];
      const depth = d.r * 1.5;
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        pts.push(new Vector2(d.r * 0.98 * Math.pow(1 - t, 0.7) * (0.92 + r() * 0.1) + 0.3, -1.2 - depth * t));
      }
      const root = new Mesh(new LatheGeometry(pts.reverse(), 18), rock);
      const g = new Group();
      g.add(topMesh, root);
      // A few round little trees and glowing crystals.
      const trees = Math.round(d.r / 6);
      for (let k = 0; k < trees; k++) {
        const a = r() * TAU;
        const rr = d.r * (0.35 + r() * 0.5);
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const y = skyTop(d, d.x + x, d.z + z) - d.y;
        const trunk = new Mesh(new CylinderGeometry(0.18, 0.26, 2.4, 6), bark);
        trunk.position.set(x, y + 1.2, z);
        const crown = new Mesh(new ConeGeometry(1.5 + r(), 3.4, 7), leaves);
        crown.position.set(x, y + 3.6, z);
        g.add(trunk, crown);
      }
      for (let k = 0; k < 3; k++) {
        const a = r() * TAU;
        const rr = d.r * (0.2 + r() * 0.6);
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const cr = new Mesh(new ConeGeometry(0.35, 1.4, 5), crystal);
        cr.position.set(x, skyTop(d, d.x + x, d.z + z) - d.y + 0.6, z);
        cr.rotation.z = (r() - 0.5) * 0.5;
        g.add(cr);
      }
      // A waterfall spilling off the edge into the clouds below.
      const fm = new ShaderMaterial({
        vertexShader: fallVert,
        fragmentShader: fallFrag,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: { uTime: { value: 0 } },
      });
      this.falls.push(fm);
      const fallH = 40 + d.r;
      const fall = new Mesh(new PlaneGeometry(Math.max(3, d.r * 0.2), fallH), fm);
      const fa = r() * TAU;
      fall.position.set(Math.cos(fa) * (d.r + 0.4), -fallH / 2 + 0.6, Math.sin(fa) * (d.r + 0.4));
      fall.rotation.y = -fa + Math.PI / 2;
      fall.renderOrder = 2;
      g.add(fall);
      g.traverse((o) => {
        if ((o as Mesh).isMesh && o !== fall) o.castShadow = true;
      });
      g.position.set(d.x, d.y, d.z);
      this.group.add(g);
      // Cloud banks drifting under and around the island.
      for (let k = 0; k < 6; k++) {
        const s = new Sprite(new SpriteMaterial({ map: softDot(), color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }));
        const a = r() * TAU;
        const rr = d.r * (0.6 + r() * 0.9);
        s.position.set(d.x + Math.cos(a) * rr, d.y - depth * (0.4 + r() * 0.5), d.z + Math.sin(a) * rr);
        s.scale.setScalar(d.r * (1.3 + r()));
        s.userData.base = s.position.clone();
        s.userData.ph = r() * TAU;
        this.group.add(s);
        this.clouds.push(s);
      }
    }
  }

  update(dt: number, stars: number): void {
    this.t += dt;
    for (const f of this.falls) f.uniforms.uTime.value = this.t;
    const tint = new Color('#ffffff').lerp(new Color('#7a8ac0'), stars * 0.7);
    for (const s of this.clouds) {
      const b = s.userData.base as Vector3;
      s.position.set(b.x + Math.sin(this.t * 0.05 + s.userData.ph) * 6, b.y + Math.sin(this.t * 0.2 + s.userData.ph) * 1.2, b.z);
      (s.material as SpriteMaterial).color.copy(tint);
    }
  }
}
