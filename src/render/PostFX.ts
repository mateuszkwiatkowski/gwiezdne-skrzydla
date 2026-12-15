import { HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** The look of the frame: a soft storybook grade on top of the tone-mapped image. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.12 },
    uContrast: { value: 1.08 },
    uVignette: { value: 0.32 },
    uWarm: { value: 0.03 },
    uAspect: { value: new Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uWarm;
    uniform vec2 uAspect;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Richer colours, a gentle S-curve around the mid-tones, a whisper of warmth in the lights.
      c = mix(vec3(l), c, uSaturation);
      c = (c - 0.5) * uContrast + 0.5;
      c += vec3(uWarm, uWarm * 0.4, -uWarm) * smoothstep(0.3, 1.0, l);
      // Soft vignette, like an illustration's edges.
      vec2 d = (vUv - 0.5) * uAspect;
      c *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(d) * 1.25);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

/**
 * Keeps the HDR image calm before the bloom: a stray NaN/Inf pixel would smear across the whole
 * frame, and a single sub-pixel highlight would bloom into a flickering sparkle. Lanterns, crystals
 * and sun glints stay well above the bloom threshold after the clamp.
 */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: GradeShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      bvec3 bad = bvec3(c.r != c.r || c.r > 6e4, c.g != c.g || c.g > 6e4, c.b != c.b || c.b > 6e4);
      if (any(bad)) c.rgb = vec3(0.0);
      gl_FragColor = vec4(min(c.rgb, vec3(6.0)), 1.0);
    }`,
};

export interface PostFXMood {
  /** 0 day .. 1 night */
  night: number;
  underground: boolean;
}

/**
 * Post-processing: HDR render with MSAA, a soft bloom on the bright things (lanterns, crystals,
 * the dragon's star freckles, sun glints), tone mapping and a gentle colour grade. Switched off on
 * the low quality profile (then the scene renders straight to the screen as before).
 */
export class PostFX {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  enabled = true;

  constructor(
    gl: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    samples: number,
  ) {
    const size = gl.getDrawingBufferSize(new Vector2());
    const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples });
    this.composer = new EffectComposer(gl, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(new ShaderPass(new ShaderMaterial(SanitizeShader)));
    this.bloom = new UnrealBloomPass(new Vector2(size.x, size.y), 0.3, 0.42, 1.6);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(new ShaderMaterial(GradeShader));
    this.composer.addPass(this.grade);
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.grade.uniforms.uAspect.value.set(width / Math.max(width, height), height / Math.max(width, height));
  }

  /** Day, sunset, night and the caves each get a slightly different grade and glow. */
  setMood(m: PostFXMood): void {
    const u = this.grade.uniforms;
    const n = m.underground ? 1 : m.night;
    u.uSaturation.value = 1.16 + n * 0.04;
    u.uContrast.value = 1.08 - n * 0.02;
    u.uVignette.value = 0.3 + n * 0.12;
    u.uWarm.value = 0.03 * (1 - n);
    // By day only really bright things glow (sun glints, crystals); at night lanterns and freckles too.
    this.bloom.strength = 0.18 + n * 0.42;
    this.bloom.threshold = 2.2 - n * 1.55;
    if (m.underground) {
      // The caves are full of glowing things already: a softer, higher-threshold glow.
      this.bloom.strength = 0.4;
      this.bloom.threshold = 1.1;
    }
  }

  render(): void {
    this.composer.render();
  }

  /** Free the render targets and shaders (when the quality setting changes). */
  dispose(): void {
    for (const p of this.composer.passes) p.dispose();
    this.composer.dispose();
  }
}
