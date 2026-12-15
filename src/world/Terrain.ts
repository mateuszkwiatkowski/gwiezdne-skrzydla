import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Uniform } from 'three';
import type { TerrainStyle } from './archipelago';
import type { Heightmap } from './Heightmap';
import { terrainPalette } from './terrainPalettes';
import { noiseGlsl } from '../render/glsl';
import { SEASON_GLSL, SEASON_UNIFORMS } from './season';

const shaderNoise = /* glsl */ `
varying vec4 vSurf;
varying vec3 vWPos;
varying vec3 vWNormal;
uniform float uGlow;
${noiseGlsl('tHash', 'tNoise')}vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
varying float vAO;
// Noise projected from three sides: rock on steep cliffs keeps its pattern instead of smearing.
float triNoise(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  return tNoise(p.zy) * w.x + tNoise(p.xz) * w.y + tNoise(p.xy) * w.z;
}
`;

/** Paints the main island: sand, grass, forest floor, rock on slopes, paths and the glade. */
export function mainTerrainColor(): string {
  return /* glsl */ `
  {
    vec2 p = vWPos.xz;
    float n1 = tNoise(p * 0.05);
    float n2 = tNoise(p * 0.21);
    float n3 = tNoise(p * 0.9);
    float slope = 1.0 - clamp(vWNormal.y, 0.0, 1.0);
    float h = vWPos.y;
    float steep = smoothstep(0.2, 0.45, slope);
    n1 = mix(n1, triNoise(vWPos * 0.05, vWNormal), steep);
    n2 = mix(n2, triNoise(vWPos * 0.21, vWNormal), steep);
    n3 = mix(n3, triNoise(vWPos * 0.9, vWNormal), steep);

    vec3 grassA = srgb(vec3(0.42, 0.66, 0.27));
    vec3 grassB = srgb(vec3(0.58, 0.74, 0.31));
    vec3 grassC = srgb(vec3(0.33, 0.56, 0.25));
    vec3 grass = mix(mix(grassA, grassB, n1), grassC, n2 * 0.5);
    grass *= 0.9 + 0.2 * n3;
    // Big soft patches of lighter and darker meadow, so the island reads well from the air.
    float macro = tNoise(p * 0.011) * 0.65 + tNoise(p * 0.027 + 5.0) * 0.35;
    grass *= 0.82 + 0.34 * macro;
    grass = mix(grass, grass * vec3(1.12, 1.02, 0.7), smoothstep(0.55, 0.85, macro) * 0.5);
    // Higher meadows get a touch warmer and drier.
    grass = mix(grass, srgb(vec3(0.62, 0.68, 0.36)), smoothstep(40.0, 75.0, h) * 0.45);

    vec3 forest = mix(srgb(vec3(0.27, 0.45, 0.22)), srgb(vec3(0.36, 0.42, 0.2)), n2);
    vec3 sand = mix(srgb(vec3(0.88, 0.74, 0.5)), srgb(vec3(0.93, 0.82, 0.6)), n2);
    sand *= 0.94 + 0.08 * n3;
    vec3 wetSand = srgb(vec3(0.66, 0.55, 0.38));
    sand = mix(wetSand, sand, smoothstep(0.2, 1.4, h));
    vec3 path = mix(srgb(vec3(0.76, 0.64, 0.45)), srgb(vec3(0.68, 0.56, 0.4)), n3);
    vec3 glade = mix(srgb(vec3(0.24, 0.52, 0.42)), srgb(vec3(0.34, 0.62, 0.45)), n1);
    // Layered rock for cliffs.
    float r1 = triNoise(vWPos * 0.05, vWNormal);
    float r2 = triNoise(vWPos * 0.21, vWNormal);
    float r3 = triNoise(vWPos * 0.9, vWNormal);
    float strata = 0.5 + 0.5 * sin(h * 0.55 + r1 * 4.0 + r2 * 2.0);
    vec3 rock = mix(srgb(vec3(0.5, 0.47, 0.44)), srgb(vec3(0.68, 0.62, 0.55)), strata * 0.6 + r3 * 0.4);
    rock *= 0.85 + 0.3 * r2;
    vec3 moss = srgb(vec3(0.38, 0.5, 0.27));

    vec3 col = grass;
    col = mix(col, forest, vSurf.b);
    col = mix(col, glade, vSurf.a);
    col = mix(col, path, vSurf.g * 0.85);
    col = mix(col, sand, vSurf.r);
    float rockW = smoothstep(0.26, 0.42, slope + (n2 - 0.5) * 0.12);
    vec3 rockMossy = mix(rock, moss, (smoothstep(0.45, 0.7, r1) * 0.6 + vSurf.a * 0.5) * (1.0 - vSurf.r));
    col = mix(col, rockMossy, rockW);
    // Underwater: sand darkens with depth.
    col = mix(col, srgb(vec3(0.55, 0.62, 0.5)), smoothstep(0.0, -6.0, h) * 0.6);
    diffuseColor.rgb = col;
  }`;
}

/** Winter: snow settles on everything that faces up, except the wet beach and the sea floor. */
const SNOW_APPLY = /* glsl */ `
  {
    // Autumn: green grass and leaves on the ground turn golden.
    vec3 c0 = diffuseColor.rgb;
    float green = smoothstep(0.0, 0.06, c0.g - max(c0.r, c0.b));
    float lum = dot(c0, vec3(0.3, 0.6, 0.1));
    diffuseColor.rgb = mix(c0, vec3(lum * 1.7, lum * 1.15, lum * 0.3), clamp(uAutumn * green * 0.55, 0.0, 1.0));
  }
  {
    float sn = tNoise(vWPos.xz * 0.35) * 0.6 + tNoise(vWPos.xz * 0.07) * 0.4;
    float up = smoothstep(0.5, 0.8, vWNormal.y + (sn - 0.5) * 0.25);
    float dry = smoothstep(0.4, 1.6, vWPos.y);
    float s = clamp(uSnow * up * dry * (0.7 + 0.5 * sn), 0.0, 1.0);
    vec3 snowCol = srgb(vec3(0.9, 0.93, 0.98)) * (0.92 + 0.1 * sn);
    diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, s);
  }
`;

/** Valleys and the feet of cliffs a little darker (baked AO), and the ambient light with them. */
const AO_APPLY = /* glsl */ `
  diffuseColor.rgb *= mix(0.62, 1.0, vAO);
`;

/** Tiny glowing specks in the hidden glade, brighter at night. */
const GLADE_GLOW = /* glsl */ `
  {
    vec2 gp = vWPos.xz * 1.3;
    float sp = step(0.985, tHash(floor(gp))) * smoothstep(0.35, 0.0, length(fract(gp) - 0.5));
    totalEmissiveRadiance += vec3(0.4, 1.0, 0.8) * sp * vSurf.a * uGlow * 1.5;
  }`;

/** Cave rock: twinkling mineral specks everywhere, soft blue-green glow moss on the floor. */
const CAVE_GLOW = /* glsl */ `
  {
    vec3 gp = vWPos * 1.7;
    float sp = step(0.992, tHash(floor(gp.xz) + floor(gp.y) * 7.1)) * smoothstep(0.4, 0.0, length(fract(gp.xz) - 0.5));
    totalEmissiveRadiance += vec3(0.6, 0.8, 1.0) * sp * 1.4;
    float moss = vSurf.a * smoothstep(0.55, 0.75, tNoise(vWPos.xz * 0.6)) * (1.0 - smoothstep(0.2, 0.5, 1.0 - clamp(vWNormal.y, 0.0, 1.0)));
    totalEmissiveRadiance += vec3(0.2, 0.75, 0.6) * moss * 0.35;
  }`;

function caveColor(ceiling: boolean): string {
  return /* glsl */ `
  {
    vec2 p = vWPos.xz;
    float n1 = tNoise(p * 0.11 + vWPos.y * 0.07);
    float n2 = tNoise(p * 0.5);
    float strata = 0.5 + 0.5 * sin(vWPos.y * 1.3 + n1 * 5.0);
    // Deep blue-violet rock, a little lighter in its layers, mossy patches and a pebbly lake shore.
    vec3 rock = mix(srgb(vec3(0.17, 0.17, 0.3)), srgb(vec3(0.3, 0.27, 0.42)), strata * 0.6 + n2 * 0.4);
    rock = mix(rock, srgb(vec3(0.18, 0.36, 0.36)), vSurf.a * 0.6);
    rock = mix(rock, srgb(vec3(0.36, 0.36, 0.38)), vSurf.r * 0.6);
    diffuseColor.rgb = rock * ${ceiling ? '0.7' : '1.0'};
  }`;
}

export class Terrain {
  readonly mesh: Mesh;
  readonly material: MeshStandardMaterial;
  private glow = new Uniform(0.3);

  /** `ceiling`: seen from below (a cave roof), so the triangles face down. */
  constructor(hm: Heightmap, style: TerrainStyle = 'main', ceiling = false, ao?: Uint8Array) {
    const n = hm.size;
    const pos = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos[k * 3] = hm.minX + i * hm.cell;
        pos[k * 3 + 1] = hm.heights[k];
        pos[k * 3 + 2] = hm.minZ + j * hm.cell;
      }
    }
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let t = 0;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        const b = a + 1;
        const c = a + n;
        const d = c + 1;
        if (ceiling) idx.set([a, b, c, b, d, c], t);
        else idx.set([a, c, b, b, c, d], t);
        t += 6;
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('surf', new BufferAttribute(hm.surface, 4, true));
    geo.setAttribute('ao', new BufferAttribute(ao ?? new Uint8Array(n * n).fill(255), 1, true));
    geo.setIndex(new BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    this.material = new MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
    this.material.customProgramCacheKey = () => `terrain-${style}-${ceiling}`;
    const color = style === 'main' ? mainTerrainColor() : style === 'cave' ? caveColor(ceiling) : terrainPalette(style as 'jungle' | 'alpine');
    const glow = style === 'main' ? GLADE_GLOW : style === 'cave' ? CAVE_GLOW : '';
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uGlow = this.glow;
      Object.assign(shader.uniforms, SEASON_UNIFORMS);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 surf;\nattribute float ao;\nvarying float vAO;\nvarying vec4 vSurf;\nvarying vec3 vWPos;\nvarying vec3 vWNormal;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvSurf = surf;\nvAO = ao;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + SEASON_GLSL + shaderNoise)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + color + (style === 'cave' ? '' : SNOW_APPLY) + AO_APPLY)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glow);
    };
    this.mesh = new Mesh(geo, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.name = `terrain-${style}`;
  }

  setGlow(v: number): void {
    this.glow.value = v;
  }
}
