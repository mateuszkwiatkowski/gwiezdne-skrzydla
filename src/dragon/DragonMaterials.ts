import { Color, DoubleSide, type Material, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D, Uniform } from 'three';
import { hashGlsl } from '../render/glsl';
import { DRAGON_RIG_CONFIG } from './DragonRig';
import { T } from '../ui/strings';

/** Shared uniforms the animator drives (pupil size, glow of the star freckles). */
export interface DragonMaterialControls {
  pupil: Uniform<number>; // 0 = narrow, 1 = wide and round
  glow: Uniform<number>; // star freckle brightness
  happy: Uniform<number>; // sparkle in the eyes
  /** The colours worn now. */
  palette: DragonPalette;
  /** Recolour the dragon (two dragons swap looks when the girl flies on another one). */
  setPalette(p: DragonPalette): void;
}

/** Everything a palette drives, shared by the dragon's materials so it can be changed later. */
interface PaletteSlots {
  back: Uniform<Color>;
  belly: Uniform<Color>;
  sheen: Color;
  membrane: Color;
  membraneSheen: Color;
  starA: Uniform<Color>;
  starB: Uniform<Color>;
  irisIn: Uniform<Color>;
  irisOut: Uniform<Color>;
  irisRim: Uniform<Color>;
  horn: Color;
}

function slotsFor(p: DragonPalette): PaletteSlots {
  return {
    back: new Uniform(new Color(p.back)),
    belly: new Uniform(new Color(p.belly)),
    sheen: new Color(p.sheen),
    membrane: new Color(p.membrane),
    membraneSheen: new Color(p.membraneSheen),
    starA: new Uniform(new Color(p.starA)),
    starB: new Uniform(new Color(p.starB)),
    irisIn: new Uniform(new Color(p.irisInner)),
    irisOut: new Uniform(new Color(p.irisOuter)),
    irisRim: new Uniform(new Color(p.irisRim)),
    horn: new Color(p.horn),
  };
}

function fillSlots(s: PaletteSlots, p: DragonPalette): void {
  s.back.value.set(p.back);
  s.belly.value.set(p.belly);
  s.sheen.set(p.sheen);
  s.membrane.set(p.membrane);
  s.membraneSheen.set(p.membraneSheen);
  s.starA.value.set(p.starA);
  s.starB.value.set(p.starB);
  s.irisIn.value.set(p.irisInner);
  s.irisOut.value.set(p.irisOuter);
  s.irisRim.value.set(p.irisRim);
  s.horn.set(p.horn);
}

/**
 * Colours of one dragon. The bundled model is shared by all dragons in the game;
 * each gets its own palette (passed as uniforms, so they can share shader programs).
 */
export interface DragonPalette {
  back: string;
  belly: string;
  sheen: string;
  membrane: string;
  membraneSheen: string;
  starA: string;
  starB: string;
  irisInner: string;
  irisOuter: string;
  irisRim: string;
  horn: string;
}

export const PALETTES = {
  /** Węgielek: graphite and navy with amber eyes. */
  coal: {
    back: '#292b40',
    belly: '#575e80',
    sheen: '#2c3f8c',
    membrane: '#1f2758',
    membraneSheen: '#5a6fd0',
    starA: '#8cc0ff',
    starB: '#ffeb99',
    irisInner: '#ffcc47',
    irisOuter: '#d96b14',
    irisRim: '#592405',
    horn: '#e2dcef',
  },
  /** Perełka: pearl white with lilac wings, golden horns and violet eyes. */
  pearl: {
    back: '#d9d6e3',
    belly: '#f4f1f6',
    sheen: '#ffd9f0',
    membrane: '#b9b0dc',
    membraneSheen: '#fff0fa',
    starA: '#ffd36e',
    starB: '#ff9fd0',
    irisInner: '#d9b8ff',
    irisOuter: '#7a4fc8',
    irisRim: '#2e1659',
    horn: '#e8c77a',
  },
  // Hatchlings: each takes a little after one of the parents.
  kropka: {
    back: '#e3dee9',
    belly: '#fbf8fc',
    sheen: '#cfeef5',
    membrane: '#7fc8d8',
    membraneSheen: '#e0fbff',
    starA: '#fff2a8',
    starB: '#ffffff',
    irisInner: '#ffcc47',
    irisOuter: '#d96b14',
    irisRim: '#592405',
    horn: '#e8c77a',
  },
  pestka: {
    back: '#2c3631',
    belly: '#647f69',
    sheen: '#4f8c5f',
    membrane: '#2f6e47',
    membraneSheen: '#a8f0c0',
    starA: '#d6ff8c',
    starB: '#fff6a8',
    irisInner: '#d9b8ff',
    irisOuter: '#7a4fc8',
    irisRim: '#2e1659',
    horn: '#e2dcef',
  },
  kropelka: {
    back: '#8fa6bd',
    belly: '#e1edf6',
    sheen: '#a8e8ff',
    membrane: '#2f9fb3',
    membraneSheen: '#c8fbff',
    starA: '#ffffff',
    starB: '#9ff0ff',
    irisInner: '#ffcc47',
    irisOuter: '#d96b14',
    irisRim: '#592405',
    horn: '#f0f4ff',
  },
  wicherek: {
    back: '#24263a',
    belly: '#555b7d',
    sheen: '#3a4a9c',
    membrane: '#a87a1f',
    membraneSheen: '#ffe6a0',
    starA: '#fff4c8',
    starB: '#ffffff',
    irisInner: '#d9b8ff',
    irisOuter: '#7a4fc8',
    irisRim: '#2e1659',
    horn: '#e2dcef',
  },
  spioszek: {
    back: '#dccfe3',
    belly: '#fbf2f7',
    sheen: '#ffd0e8',
    membrane: '#e897ba',
    membraneSheen: '#fff0f8',
    starA: '#ffd36e',
    starB: '#ffffff',
    irisInner: '#ffcc47',
    irisOuter: '#d96b14',
    irisRim: '#592405',
    horn: '#e8c77a',
  },
  /** Bursztyn, the friend's dragon (original): copper and honey, turquoise stars and sea-glass eyes. */
  amber: {
    back: '#8a4a22',
    belly: '#e8b070',
    sheen: '#ffb050',
    membrane: '#c8701e',
    membraneSheen: '#ffe0a0',
    starA: '#6ff0e0',
    starB: '#c8fff4',
    irisInner: '#b8fff0',
    irisOuter: '#1f9a8a',
    irisRim: '#0c3a36',
    horn: '#f4e2c0',
  },
  /** Cloud dragons of the sky islands (original): misty white and sky blue, rainbow stars. */
  cloud: {
    back: '#c8d8ec',
    belly: '#f4f8ff',
    sheen: '#d0f0ff',
    membrane: '#a8c8f0',
    membraneSheen: '#ffffff',
    starA: '#ff9fd0',
    starB: '#a8fff0',
    irisInner: '#e0f4ff',
    irisOuter: '#5a8ad0',
    irisRim: '#1a3060',
    horn: '#ffffff',
  },
} satisfies Record<string, DragonPalette>;

/** The girl's own little dragon: six colour sets to choose from when it hatches (all original). */
export const BABY_PALETTES: { name: string; palette: DragonPalette }[] = [
  {
    name: T.names.babyColours[0],
    palette: { back: '#5d9be0', belly: '#d8ecff', sheen: '#bfe2ff', membrane: '#8cc4ff', membraneSheen: '#ffffff', starA: '#ffffff', starB: '#ffe07a', irisInner: '#fff2a8', irisOuter: '#2f74c8', irisRim: '#123a6a', horn: '#f4f0ff' },
  },
  {
    name: T.names.babyColours[1],
    palette: { back: '#d65a8c', belly: '#ffd6e6', sheen: '#ffb0d0', membrane: '#f08cb4', membraneSheen: '#fff0f6', starA: '#fff4a0', starB: '#ffffff', irisInner: '#d8fff0', irisOuter: '#2aa08a', irisRim: '#0c3a36', horn: '#fff0d8' },
  },
  {
    name: T.names.babyColours[2],
    palette: { back: '#3fae8c', belly: '#d9f7e8', sheen: '#a8ffe0', membrane: '#7ad8b8', membraneSheen: '#f0fff8', starA: '#fff3a0', starB: '#ff9fd0', irisInner: '#ffe0a8', irisOuter: '#c86a1e', irisRim: '#4a2208', horn: '#f4efe0' },
  },
  {
    name: T.names.babyColours[3],
    palette: { back: '#e8a92a', belly: '#fff2c4', sheen: '#ffe08a', membrane: '#f4c85a', membraneSheen: '#fffbe8', starA: '#ff7a5a', starB: '#ffffff', irisInner: '#c8f0ff', irisOuter: '#3a7ac8', irisRim: '#10305a', horn: '#fff6e0' },
  },
  {
    name: T.names.babyColours[4],
    palette: { back: '#7a5ac8', belly: '#e8dcff', sheen: '#d8c0ff', membrane: '#a88ce8', membraneSheen: '#fbf6ff', starA: '#a8fff0', starB: '#ffe07a', irisInner: '#ffd6f0', irisOuter: '#c8408a', irisRim: '#4a0c30', horn: '#f0e8ff' },
  },
  {
    name: T.names.babyColours[5],
    palette: { back: '#c8462e', belly: '#ffd8b8', sheen: '#ffb08a', membrane: '#e8784e', membraneSheen: '#fff0e0', starA: '#ffe07a', starB: '#a8e8ff', irisInner: '#e0ffb0', irisOuter: '#4a9a2a', irisRim: '#163a0c', horn: '#fff0dc' },
  },
];

const dHashGlsl = hashGlsl('dHash');

// Range of the red channel of the model's (linear) vertex colours: back .. belly.
const VC_BACK = 0.0176;
const VC_BELLY = 0.0844;

function bodyMaterial(S: PaletteSlots): MeshPhysicalMaterial {
  const { back, belly } = S;
  const m = new MeshPhysicalMaterial({
    color: new Color('#ffffff'),
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.4,
    sheen: 0.35,
    sheenRoughness: 0.5,
    envMapIntensity: 0.6,
  });
  // Shared colour objects (not copies), so `setPalette` reaches them.
  m.sheenColor = S.sheen;
  // Fine scale texture: a cellular pattern on the bind-pose position perturbs the roughness,
  // so the body catches light like tiny scales without any texture files.
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBack = back;
    shader.uniforms.uBelly = belly;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBindPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBindPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBindPos;\nuniform vec3 uBack;\nuniform vec3 uBelly;\n' + dHashGlsl)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // The model's vertex colours encode back (dark) .. belly (light); recolour with the palette.
        diffuseColor.rgb = mix(uBack, uBelly, clamp((vColor.r - ${VC_BACK}) / ${(VC_BELLY - VC_BACK).toFixed(4)}, 0.0, 1.0));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          vec2 sp = vBindPos.xz * 30.0 + vBindPos.y * 9.0;
          vec2 c = fract(sp) - 0.5;
          float cell = smoothstep(0.5, 0.2, length(c));
          roughnessFactor = clamp(roughnessFactor - cell * 0.07 + dHash(floor(sp)) * 0.05, 0.05, 1.0);
        }`,
      );
  };
  return m;
}

/** Pass the mesh UVs to the fragment shader even without texture maps (three only does that with maps). */
function withUv(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vDUv;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDUv = uv;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDUv;');
}

function membraneMaterial(c: DragonMaterialControls, S: PaletteSlots): MeshPhysicalMaterial {
  const { starA, starB } = S;
  const m = new MeshPhysicalMaterial({
    roughness: 0.6,
    side: DoubleSide,
    sheen: 0.3,
    // Darker along the bones (painted in the model), so the fingers show through the skin.
    vertexColors: true,
    emissive: new Color('#000000'),
  });
  m.color = S.membrane;
  m.sheenColor = S.membraneSheen;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = c.glow;
    shader.uniforms.uStarA = starA;
    shader.uniforms.uStarB = starB;
    withUv(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;\nuniform vec3 uStarA;\nuniform vec3 uStarB;\n' + dHashGlsl)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Star freckles: a few soft glowing dots, a couple of them bigger "constellation" stars.
          vec2 uvS = vDUv * vec2(26.0, 16.0);
          vec2 cell = floor(uvS);
          float r = dHash(cell);
          vec2 off = vec2(dHash(cell + 3.7), dHash(cell + 9.1)) - 0.5;
          float d = length(fract(uvS) - 0.5 - off * 0.55);
          float size = mix(0.06, 0.16, step(0.97, r));
          float star = step(0.82, r) * smoothstep(size, 0.0, d);
          vec3 starCol = mix(uStarA, uStarB, step(0.95, r));
          totalEmissiveRadiance += starCol * star * (0.35 + uGlow * 1.8);
        }
        #if NUM_DIR_LIGHTS > 0
        {
          // Against the sun the thin skin lets light through (the bones stay darker): seen from
          // below in flight, the wings glow softly.
          float through = clamp(-dot(normal, directionalLights[0].direction), 0.0, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * through * through * 1.6;
        }
        #endif`,
      );
  };
  return m;
}

function eyeMaterial(c: DragonMaterialControls, S: PaletteSlots): MeshPhysicalMaterial {
  const { irisIn, irisOut, irisRim } = S;
  const m = new MeshPhysicalMaterial({
    color: new Color('#ffffff'),
    roughness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    emissive: new Color('#000000'),
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPupil = c.pupil;
    shader.uniforms.uHappy = c.happy;
    shader.uniforms.uGlow = c.glow;
    shader.uniforms.uIrisIn = irisIn;
    shader.uniforms.uIrisOut = irisOut;
    shader.uniforms.uIrisRim = irisRim;
    withUv(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uPupil;\nuniform float uHappy;\nuniform float uGlow;\nuniform vec3 uIrisIn;\nuniform vec3 uIrisOut;\nuniform vec3 uIrisRim;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
                {
          // The UV sphere's pole points along the gaze, so distance from the pole is the iris radius.
          float d = vDUv.y;
          float ang = vDUv.x * 6.28318;
          float irisR = 0.2;
          float pupilR = mix(0.035, 0.085, uPupil);
          vec3 sclera = vec3(0.16, 0.16, 0.26);
          float t = smoothstep(pupilR, irisR, d);
          vec3 iris = mix(uIrisIn, uIrisOut, t);
          iris *= 0.85 + 0.15 * sin(ang * 22.0 + d * 80.0);
          iris = mix(iris, uIrisRim, smoothstep(irisR - 0.03, irisR, d));
          vec3 col = mix(iris, pow(sclera, vec3(2.2)), smoothstep(irisR - 0.003, irisR + 0.01, d));
          col = mix(vec3(0.0005), col, smoothstep(pupilR - 0.008, pupilR + 0.003, d));
          diffuseColor.rgb = col;
        }
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
                {
          float d = vDUv.y;
          float pr = mix(0.035, 0.085, uPupil);
          float iris = smoothstep(0.2, 0.14, d) * smoothstep(pr, pr + 0.02, d);
          totalEmissiveRadiance += uIrisIn * iris * (0.12 + uGlow * 0.25);
          // Two painted catch-lights keep the eyes alive in any light.
          vec2 p = vec2(cos(vDUv.x * 6.28318), sin(vDUv.x * 6.28318)) * sqrt(d);
          float c1 = smoothstep(0.07, 0.035, length(p - vec2(0.1, 0.18)));
          float c2 = smoothstep(0.035, 0.012, length(p - vec2(-0.12, -0.08)));
          totalEmissiveRadiance += vec3(1.0) * (c1 * 1.4 + c2 * 0.8) * (0.8 + 0.4 * uHappy);
        }
        `,
      );
  };
  return m;
}

/** Replaces the GLB's placeholder materials with the game's tuned ones. */
export function applyDragonMaterials(root: Object3D, palette: DragonPalette = PALETTES.coal): DragonMaterialControls {
  const S = slotsFor(palette);
  const controls: DragonMaterialControls = {
    pupil: new Uniform(0.5),
    glow: new Uniform(0.3),
    happy: new Uniform(0),
    palette,
    setPalette(p) {
      controls.palette = p;
      fillSlots(S, p);
    },
  };
  const names = DRAGON_RIG_CONFIG.materials;
  const cache = new Map<string, Material>();
  const make = (name: string, original: Material): Material => {
    if (cache.has(name)) return cache.get(name)!;
    let m: Material;
    switch (name) {
      case names.body:
        m = bodyMaterial(S);
        break;
      case names.membrane:
        m = membraneMaterial(controls, S);
        break;
      case names.eye:
        m = eyeMaterial(controls, S);
        break;
      case names.horn:
        m = new MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.5, sheen: 0.4, sheenColor: new Color('#b0c0ff') });
        (m as MeshPhysicalMaterial).color = S.horn;
        break;
      case names.mouth:
        m = new MeshStandardMaterial({ color: '#7a3046', roughness: 0.55 });
        break;
      case names.claw:
        m = new MeshStandardMaterial({ color: '#ece4d6', roughness: 0.35 });
        break;
      case names.nose:
        m = new MeshStandardMaterial({ color: '#06070c', roughness: 0.4 });
        break;
      default:
        m = original;
    }
    m.name = name; // so clones made later still map to the right shader
    cache.set(name, m);
    return m;
  };
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const replaced = mats.map((mm) => make(mm.name, mm));
    mesh.material = Array.isArray(mesh.material) ? replaced : replaced[0];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Skinned meshes move far from their bind-pose bounds (flying), so skip frustum culling.
    mesh.frustumCulled = false;
  });
  return controls;
}
