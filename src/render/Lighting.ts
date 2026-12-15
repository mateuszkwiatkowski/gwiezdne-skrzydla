import { DirectionalLight, HemisphereLight, Object3D, Scene, Vector3 } from 'three';
import type { QualityProfile } from '../core/quality';
import type { Atmosphere } from './timeOfDay';

/** Sun (or moon) with a shadow box that follows the action, plus sky fill light. */
export class Lighting {
  readonly sun = new DirectionalLight(0xffffff, 3);
  readonly hemi = new HemisphereLight(0xbcd8ff, 0x6b7a4a, 1);
  private target = new Object3D();
  private sunDir = new Vector3(0, 1, 0);
  private shadowExtent = 34;
  /** Wanted shadow box size: small and crisp on foot, wide while flying (see `follow`). */
  private reach = 60;

  constructor(scene: Scene) {
    this.sun.target = this.target;
    scene.add(this.sun, this.target, this.hemi);
  }

  configure(profile: QualityProfile): void {
    this.reach = profile.shadowReach;
    const s = this.sun;
    s.castShadow = profile.shadows;
    s.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    s.shadow.map?.dispose();
    s.shadow.map = null;
    this.setExtent(this.shadowExtent);
    s.shadow.radius = 3;
  }

  private setExtent(e: number): void {
    this.shadowExtent = e;
    const cam = this.sun.shadow.camera;
    cam.left = -e;
    cam.right = e;
    cam.top = e;
    cam.bottom = -e;
    cam.near = 1;
    cam.far = 900;
    cam.updateProjectionMatrix();
    // Bias grows with the texel size so wide boxes don't get acne.
    const texel = (e * 2) / this.sun.shadow.mapSize.x;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.02 + texel * 1.2;
  }

  apply(a: Atmosphere): void {
    this.sunDir.copy(a.sunDir);
    this.sun.color.copy(a.sunColor);
    this.sun.intensity = a.sunIntensity;
    this.hemi.color.copy(a.hemiSky);
    this.hemi.groundColor.copy(a.hemiGround);
    this.hemi.intensity = a.hemiIntensity;
  }

  /**
   * Centre the shadow box on the point of interest, snapped to shadow texels to avoid shimmer.
   * `spread` 0 = on foot (crisp, close), 1 = high in the air (shadows reach far across the island).
   */
  follow(focus: Vector3, spread = 0): void {
    const want = 34 + (this.reach - 34) * Math.max(0, Math.min(1, spread));
    // Grow and shrink in steps so the texel grid isn't changing every frame.
    if (Math.abs(want - this.shadowExtent) > 6) this.setExtent(this.shadowExtent + Math.sign(want - this.shadowExtent) * 6);
    const texel = (this.shadowExtent * 2) / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    this.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 450);
    this.target.updateMatrixWorld();
  }
}
