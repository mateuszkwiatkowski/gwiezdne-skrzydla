import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, WebGLRenderer, type Scene } from 'three';
import { AdaptiveResolution, type QualityProfile } from '../core/quality';
import { PostFX, type PostFXMood } from './PostFX';

export interface RendererCallbacks {
  onContextLost(): void;
  onContextRestored(): void;
}

/**
 * Owns the WebGLRenderer: sizing, adaptive resolution and context loss handling.
 *
 * Resizing the canvas clears it. Done between two frames (a resize event, or a resolution change
 * after a frame was drawn) the browser shows the empty canvas: a blink. So size changes only mark
 * the renderer dirty, and the new size is applied right before the next frame is drawn, and only
 * when something really changed (Safari sends resize events with the same size).
 */
export class Renderer {
  readonly gl: WebGLRenderer;
  readonly adaptive: AdaptiveResolution;
  private width = 1;
  private height = 1;
  /** The size and pixel ratio the canvas and buffers have now (0 = apply before the next frame). */
  private applied = { width: 0, height: 0, pixelRatio: 0 };
  private sizeDirty = true;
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

    const dirty = () => (this.sizeDirty = true);
    window.addEventListener('resize', dirty);
    window.visualViewport?.addEventListener('resize', dirty);
    this.applySize();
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
    this.resize();
  }

  /** Size everything again before the next frame (after a lost context or a new profile). */
  resize(): void {
    this.sizeDirty = true;
    this.applied.pixelRatio = 0;
  }

  /** Bring the canvas and buffers to the window size and pixel ratio; nothing when they match. */
  private applySize(): void {
    if (this.sizeDirty) {
      this.sizeDirty = false;
      this.width = Math.max(1, window.innerWidth);
      this.height = Math.max(1, window.innerHeight);
    }
    const a = this.applied;
    const pixelRatio = this.adaptive.pixelRatio;
    if (a.width === this.width && a.height === this.height && a.pixelRatio === pixelRatio) return;
    if (a.width !== this.width || a.height !== this.height) {
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
    }
    this.gl.setPixelRatio(pixelRatio);
    this.gl.setSize(this.width, this.height, false);
    this.fx?.setSize(this.width, this.height, pixelRatio);
    this.applied = { width: this.width, height: this.height, pixelRatio };
  }

  setMood(m: PostFXMood): void {
    this.fx?.setMood(m);
  }

  /** Draw a frame: through the post-processing chain when it's on. */
  render(scene: Scene): void {
    this.applySize();
    if (this.fx) this.fx.render();
    else this.gl.render(scene, this.camera);
  }

  /** Call once per frame with the real frame delta (a new resolution shows from the next frame). */
  adapt(dt: number): void {
    this.adaptive.update(dt);
  }
}
