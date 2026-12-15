import { hashGlsl } from '../render/glsl';
import { tintedGlowMaterial } from '../render/materials';
/** Decorations for the crystal caves: stalactites, crystal clusters, glowing mushrooms, the lake. */
import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  FrontSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import { rng, TAU } from '../core/math';
import { CAVE_Y, CHAMBERS, LAKE, SKYLIGHT } from './caves';
import { colorize, merge } from './geometry';
import type { Heightmap } from './Heightmap';

const dummy = new Object3D();

/** Emissive in the object's own colour (works with instance colours). */
export function glowMaterial(intensity: number, opts: { transparent?: boolean; opacity?: number } = {}): MeshStandardMaterial {
  return tintedGlowMaterial({ emissiveIntensity: intensity, roughness: 0.25, metalness: 0.1, ...opts });
}

export function crystalGeo(): CylinderGeometry {
  return new CylinderGeometry(0.0, 0.32, 1.7, 6, 1).translate(0, 0.85, 0);
}

/** Scatter decorations over the open parts of the cave. */
export function buildDecor(floor: Heightmap, ceil: Heightmap): Group {
  const g = new Group();
  const r = rng(4242);
  const open = (x: number, z: number) => ceil.heightAt(x, z) - floor.heightAt(x, z);
  const span = floor.half * 2;
  const spots: Array<{ x: number; z: number; gap: number }> = [];
  for (let i = 0; i < 9000 && spots.length < 1400; i++) {
    const x = floor.minX + r() * span;
    const z = floor.minZ + r() * span;
    const gap = open(x, z);
    if (gap > 3) spots.push({ x, z, gap });
  }

  // Stalactites hang from the roof, stalagmites grow near the walls.
  const rockMat = new MeshStandardMaterial({ color: '#4a4258', roughness: 0.9 });
  const tite = new InstancedMesh(new ConeGeometry(0.35, 2.4, 7).rotateX(Math.PI).translate(0, -1.2, 0), rockMat, 260);
  const mite = new InstancedMesh(new ConeGeometry(0.4, 1.8, 7).translate(0, 0.9, 0), rockMat, 160);
  let nt = 0;
  let nm = 0;
  for (const s of spots) {
    const ds = Math.hypot(s.x - SKYLIGHT.at[0], s.z - SKYLIGHT.at[1]);
    if (ds < SKYLIGHT.r + 4) continue;
    if (nt < 260 && s.gap > 6 && r() < 0.4) {
      const k = 0.5 + r() * 1.3;
      dummy.position.set(s.x, ceil.heightAt(s.x, s.z) + 0.3, s.z);
      dummy.scale.set(k, k * (0.8 + r()), k);
      dummy.rotation.set(0, r() * TAU, 0);
      dummy.updateMatrix();
      tite.setMatrixAt(nt++, dummy.matrix);
    } else if (nm < 160 && s.gap < 7 && r() < 0.5 && Math.hypot(s.x - LAKE.at[0], s.z - LAKE.at[1]) > LAKE.r) {
      const k = 0.5 + r() * 0.9;
      dummy.position.set(s.x, floor.heightAt(s.x, s.z) - 0.2, s.z);
      dummy.scale.set(k, k * (0.7 + r()), k);
      dummy.updateMatrix();
      mite.setMatrixAt(nm++, dummy.matrix);
    }
  }
  tite.count = nt;
  mite.count = nm;
  g.add(tite, mite);

  // Glowing crystal clusters in soft pastel colours.
  const palette = ['#8fd8ff', '#ff9fe0', '#b8a8ff', '#9fffd8', '#ffe39f'].map((c) => new Color(c));
  const crystals = new InstancedMesh(crystalGeo(), glowMaterial(0.9), 420);
  let nc = 0;
  for (const s of spots) {
    if (nc >= 420) break;
    if (s.gap > 5 || r() > 0.35) continue;
    const col = palette[Math.floor(r() * palette.length)];
    const y = floor.heightAt(s.x, s.z);
    for (let k = 0; k < 4 && nc < 420; k++) {
      dummy.position.set(s.x + (r() - 0.5) * 0.8, y - 0.1, s.z + (r() - 0.5) * 0.8);
      dummy.rotation.set((r() - 0.5) * 0.9, r() * TAU, (r() - 0.5) * 0.9);
      const sc = 0.4 + r() * 0.9;
      dummy.scale.set(sc, sc * (0.8 + r() * 0.8), sc);
      dummy.updateMatrix();
      crystals.setMatrixAt(nc, dummy.matrix);
      crystals.setColorAt(nc++, col);
    }
  }
  crystals.count = nc;
  g.add(crystals);

  // Glowing mushrooms, mostly in the grotto.
  const shroom = merge([
    colorize(new CylinderGeometry(0.06, 0.08, 0.4, 6).translate(0, 0.2, 0), new Color('#e8f0e0')),
    colorize(new SphereGeometry(0.24, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.38, 0), new Color('#ffffff')),
  ]);
  const shrooms = new InstancedMesh(shroom, glowMaterial(0.55), 160);
  const sCols = ['#60e8d0', '#80b0ff', '#e080ff'].map((c) => new Color(c));
  const G = CHAMBERS.grotto;
  for (let i = 0; i < 160; i++) {
    const inGrotto = i < 110;
    const s = inGrotto ? null : spots[Math.floor(r() * spots.length)];
    const a = r() * TAU;
    const d = Math.sqrt(r()) * (G.r - 2);
    const x = s ? s.x : G.at[0] + Math.cos(a) * d;
    const z = s ? s.z : G.at[1] + Math.sin(a) * d;
    const k = 0.6 + r() * 1.8;
    dummy.position.set(x, floor.heightAt(x, z) - 0.03, z);
    dummy.rotation.set(0, r() * TAU, 0);
    dummy.scale.set(k, k, k);
    dummy.updateMatrix();
    shrooms.setMatrixAt(i, dummy.matrix);
    shrooms.setColorAt(i, sCols[i % sCols.length]);
  }
  g.add(shrooms);
  return g;
}

/** The underground lake: dark, still water with glowing fish below. */
export function buildLake(): { group: Group; fish: InstancedMesh; mat: ShaderMaterial } {
  const g = new Group();
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vP;
      ${hashGlsl('h', 'b')}      void main() {
        float r = length(vP) / ${LAKE.r.toFixed(1)};
        vec3 c = mix(vec3(0.03, 0.16, 0.2), vec3(0.08, 0.35, 0.4), smoothstep(1.0, 0.6, r));
        vec2 g = floor(vP * 2.0);
        float tw = step(0.985, h(g)) * (0.5 + 0.5 * sin(uTime * 2.0 + h(g + 1.0) * 30.0));
        c += vec3(0.5, 0.9, 1.0) * tw * 0.6;
        float ripple = 0.5 + 0.5 * sin(length(vP) * 3.0 - uTime * 1.2);
        c += ripple * 0.02;
        gl_FragColor = vec4(c, 0.88);
      }`,
  });
  const disc = new Mesh(new CircleGeometry(LAKE.r + 2, 48).rotateX(-Math.PI / 2), mat);
  disc.position.set(LAKE.at[0], CAVE_Y + LAKE.level, LAKE.at[1]);
  disc.renderOrder = 1;
  g.add(disc);
  const fishGeo = merge([new SphereGeometry(0.12, 8, 6).scale(0.6, 0.7, 2), new ConeGeometry(0.1, 0.18, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.3)]);
  const fish = new InstancedMesh(fishGeo, glowMaterial(1.6), 24);
  const cols = ['#7ff0ff', '#ffb0f0', '#b0ffb8'].map((c) => new Color(c));
  for (let i = 0; i < 24; i++) fish.setColorAt(i, cols[i % 3]);
  fish.frustumCulled = false;
  g.add(fish);
  return { group: g, fish, mat };
}

/** Daylight pouring down the skylight chimney, and a soft glow where the way out is. */
export function buildDaylight(exit: { x: number; y: number; z: number }): Group {
  const g = new Group();
  const sky = new Mesh(new CircleGeometry(SKYLIGHT.r + 2, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#dff4ff' }));
  sky.position.set(SKYLIGHT.at[0], CAVE_Y + 86, SKYLIGHT.at[1]);
  const shaft = new Mesh(
    new CylinderGeometry(SKYLIGHT.r, SKYLIGHT.r + 4, 84, 24, 1, true),
    // Seen from outside only: standing in the beam shouldn't turn the whole view beige.
    new MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0.08, blending: AdditiveBlending, depthWrite: false, side: FrontSide }),
  );
  shaft.position.set(SKYLIGHT.at[0], CAVE_Y + 44, SKYLIGHT.at[1]);
  const door = new Mesh(new CircleGeometry(3.2, 24), new MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false }));
  door.position.set(exit.x, exit.y + 2.4, exit.z);
  g.add(sky, shaft, door);
  return g;
}
