import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, WebGLRenderer, type Scene } from 'three';
import { AdaptiveResolution, type QualityProfile } from '../core/quality';
import { PostFX, type PostFXMood } from './PostFX';

export interface RendererCallbacks {
  onContextLost(): void;
  onContextRestored(): void;
}

/** Owns the WebGLRenderer: sizing, adaptive resolution and context loss handling. */
export class Renderer {
  readonly gl: WebGLRenderer;
  readonly adaptive: AdaptiveResolution;
  private width = 1;
  private height = 1;
  private fx: PostFX | null = null;
  private fxSamples = 0;
  private scene: Scene | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    profile: QualityProfile,
    private camera: PerspectiveCamera,
    cb: RendererCallbacks,
  ) {
    this.gl = new WebGLRenderer({
      canvas,
      antialias: profile.antialias,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    const dpr = window.devicePixelRatio || 1;
    this.adaptive = new AdaptiveResolution(
      Math.min(profile.minPixelRatio, dpr),
      Math.min(profile.maxPixelRatio, dpr),
    );

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cb.onContextLost();
    });
    canvas.addEventListener('webglcontextrestored', () => cb.onContextRestored());

    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** The scene to draw (post-processing needs it up front). */
  setScene(scene: Scene): void {
    this.scene = scene;
  }

  setProfile(profile: QualityProfile): void {
    if (profile.postfx !== this.fxSamples) {
      this.fxSamples = profile.postfx;
      this.fx?.dispose();
      this.fx = profile.postfx > 0 && this.scene ? new PostFX(this.gl, this.scene, this.camera, profile.postfx) : null;
    }
    const dpr = window.devicePixelRatio || 1;
    this.adaptive.setRange(Math.min(profile.minPixelRatio, dpr), Math.min(profile.maxPixelRatio, dpr));
    this.adaptive.pixelRatio = Math.min(profile.maxPixelRatio, dpr);
    this.gl.shadowMap.enabled = profile.shadows;
    this.applyPixelRatio();
  }

  resize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.gl.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio();
  }

  private applyPixelRatio(): void {
    this.gl.setPixelRatio(this.adaptive.pixelRatio);
    this.gl.setSize(this.width, this.height, false);
    this.fx?.setSize(this.width, this.height, this.adaptive.pixelRatio);
  }

  setMood(m: PostFXMood): void {
    this.fx?.setMood(m);
  }

  /** Draw a frame: through the post-processing chain when it's on. */
  render(scene: Scene): void {
    if (this.fx) this.fx.render();
    else this.gl.render(scene, this.camera);
  }

  /** Call once per frame with the real frame delta. */
  adapt(dt: number): void {
    if (this.adaptive.update(dt)) this.applyPixelRatio();
  }
}
