import { SEASON_GLSL, SEASON_UNIFORMS } from './season';
import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Uniform, type Vector3 } from 'three';
import type { Colliders } from './Colliders';
import { M } from './geometry';
import { BUILDERS, SPECIES_SIZE, type Species } from './treeShapes';

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  s: number;
  rot: number;
  species: Species;
  m?: Matrix4;
}

/** Trees that blossom in spring and turn gold and red in autumn (the others stay green all year). */
const DECIDUOUS = new Set<Species>(['oak', 'birch', 'bush']);

function windMaterial(time: Uniform, deciduous: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    Object.assign(shader.uniforms, SEASON_UNIFORMS);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\n' + SEASON_GLSL + 'varying float vTreeY;\nvarying float vTreeSeed;\nvarying float vTreeUp;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vTreeY = position.y;
      vTreeUp = normal.y;
      vTreeSeed = 0.5;
      #ifdef USE_INSTANCING
      vec3 ip = vec3(instanceMatrix[3]);
      vTreeSeed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
      float hgt = max(0.0, position.y - 1.2) * (0.5 + 1.6 * uWind);
      float sway = sin(uTime * 1.1 + ip.x * 0.11 + ip.z * 0.07) * 0.035 * hgt;
      float rustle = sin(uTime * 3.7 + position.x * 2.1 + position.z * 1.7 + ip.x) * 0.04 * step(2.5, position.y);
      transformed.x += sway + rustle;
      transformed.z += sway * 0.6 + rustle * 0.7;
      #endif`,
    );
    // Every tree its own shade of green, darker near the ground (soft contact shadow).
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTreeY;\nvarying float vTreeSeed;\nvarying float vTreeUp;\n' + SEASON_GLSL)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float leaf = step(diffuseColor.r * 1.15, diffuseColor.g);
          vec3 warm = diffuseColor.rgb * vec3(1.12, 1.04, 0.78);
          vec3 cool = diffuseColor.rgb * vec3(0.82, 0.98, 1.05);
          vec3 tint = mix(cool, warm, vTreeSeed) * (0.84 + 0.3 * fract(vTreeSeed * 7.31));
          diffuseColor.rgb = mix(diffuseColor.rgb, tint, leaf);
          ${
            deciduous
              ? `// Spring: about half the trees in pink and white blossom. Autumn: gold, orange and red.
          float blossom = step(0.45, vTreeSeed) * uBloom;
          vec3 pink = mix(vec3(1.0, 0.52, 0.66), vec3(1.0, 0.86, 0.9), fract(vTreeSeed * 3.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, pink * (0.75 + 0.25 * vTreeUp), clamp(leaf * blossom * 0.85, 0.0, 1.0));
          float pick = fract(vTreeSeed * 5.3);
          vec3 fall = pick < 0.4 ? vec3(0.95, 0.42, 0.05) : pick < 0.7 ? vec3(0.85, 0.12, 0.04) : vec3(0.95, 0.72, 0.08);
          diffuseColor.rgb = mix(diffuseColor.rgb, fall * (0.6 + 0.3 * vTreeUp), clamp(leaf * uAutumn * 0.9, 0.0, 1.0));`
              : ''
          }
          diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 1.6, vTreeY));
          // Winter: snow caps on the tops of the crowns and branches.
          float cap = smoothstep(0.3, 0.75, vTreeUp + (vTreeSeed - 0.5) * 0.2) * step(1.4, vTreeY);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.97), clamp(uSnow * cap * 0.92, 0.0, 1.0));
        }`,
      );
  };
  m.customProgramCacheKey = () => `trees-v4-${deciduous}`;
  return m;
}

/**
 * Instanced trees and plants with two levels of detail swapped by distance to the camera.
 * Trees too far away to be seen through the fog are not drawn at all.
 */
export class Trees {
  readonly meshes: InstancedMesh[] = [];
  private groups: Array<{ near: InstancedMesh; far: InstancedMesh; items: TreeInstance[] }> = [];
  private time = new Uniform(0);
  private lodTimer = 0;
  private lodDist = 110;
  private maxDist = 1500;

  constructor(
    readonly instances: TreeInstance[],
    colliders: Colliders,
  ) {
    const mats = [windMaterial(this.time, false), windMaterial(this.time, true)];
    for (const sp of Object.keys(BUILDERS) as Species[]) {
      const mat = mats[DECIDUOUS.has(sp) ? 1 : 0];
      const items = this.instances.filter((t) => t.species === sp);
      if (!items.length) continue;
      const near = new InstancedMesh(BUILDERS[sp](1), mat, items.length);
      const far = new InstancedMesh(BUILDERS[sp](0), mat, items.length);
      for (const im of [near, far]) {
        im.instanceMatrix.setUsage(DynamicDrawUsage);
        im.castShadow = im === near;
        im.receiveShadow = true;
        im.count = 0;
        this.meshes.push(im);
      }
      this.groups.push({ near, far, items });
    }
    for (const t of this.instances) {
      const size = SPECIES_SIZE[t.species];
      if (size.trunk <= 0) continue;
      colliders.addCylinder({ x: t.x, z: t.z, r: size.trunk * t.s, top: t.y + size.height * t.s });
    }
  }

  /** True if a tree trunk stands within `r` metres of (x, z). */
  blocked(x: number, z: number, r = 4): boolean {
    for (const t of this.instances) if (Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && SPECIES_SIZE[t.species].trunk > 0) return true;
    return false;
  }

  update(dt: number, time: number, cam: Vector3): void {
    this.time.value = time;
    this.lodTimer -= dt;
    if (this.lodTimer > 0) return;
    this.lodTimer = 0.4;
    const lod2 = this.lodDist * this.lodDist;
    const max2 = this.maxDist * this.maxDist;
    for (const g of this.groups) {
      let n = 0;
      let f = 0;
      // Undergrowth is too small to matter from afar.
      const lim = SPECIES_SIZE[g.items[0].species].height < 2 ? Math.min(max2, 260 * 260) : max2;
      for (const t of g.items) {
        const dx = t.x - cam.x;
        const dz = t.z - cam.z;
        const dy = t.y - cam.y;
        const d2 = dx * dx + dz * dz + dy * dy * 0.3;
        if (d2 > lim) continue;
        const m = (t.m ??= M.at(t.x, t.y, t.z, t.s, t.s, 0, t.rot));
        if (d2 < lod2) g.near.setMatrixAt(n++, m);
        else g.far.setMatrixAt(f++, m);
      }
      g.near.count = n;
      g.far.count = f;
      g.near.instanceMatrix.needsUpdate = true;
      g.far.instanceMatrix.needsUpdate = true;
      g.near.computeBoundingSphere();
      g.far.computeBoundingSphere();
    }
  }

  setLodDistance(d: number): void {
    this.lodDist = d;
  }

  setMaxDistance(d: number): void {
    this.maxDist = d;
  }
}
