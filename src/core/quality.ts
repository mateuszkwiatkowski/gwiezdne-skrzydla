/** Graphics quality profiles and adaptive render resolution. */
import type { DeviceInfo } from './device';

export type QualityLevel = 'auto' | 'low' | 'medium' | 'high';

export interface QualityProfile {
  name: Exclude<QualityLevel, 'auto'>;
  maxPixelRatio: number;
  minPixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  grassDensity: number; // multiplier
  grassDistance: number; // metres
  treeCount: number; // multiplier
  drawDistance: number; // camera far / fog end
  antialias: boolean;
  waterDetail: number; // number of wave octaves in the water shader
  particles: number; // multiplier
  animals: number; // multiplier for animals on the new islands
  /** Rain and rainbows over the jungle, aurora over the mountains. */
  weather: boolean;
  /** Bloom and colour grade (0 = off); the number is the MSAA sample count of the HDR buffer. */
  postfx: number;
  /** How far the sun's shadows reach while flying (metres, half-size of the shadow box). */
  shadowReach: number;
}

export const PROFILES: Record<QualityProfile['name'], QualityProfile> = {
  low: {
    name: 'low',
    maxPixelRatio: 1.25,
    minPixelRatio: 0.75,
    shadows: false,
    shadowMapSize: 1024,
    grassDensity: 0.35,
    grassDistance: 60,
    treeCount: 0.6,
    drawDistance: 1700,
    antialias: false,
    waterDetail: 2,
    particles: 0.4,
    animals: 0.5,
    weather: false,
    postfx: 0,
    shadowReach: 60,
  },
  medium: {
    name: 'medium',
    maxPixelRatio: 1.6,
    minPixelRatio: 0.9,
    shadows: true,
    shadowMapSize: 1024,
    grassDensity: 0.6,
    grassDistance: 90,
    treeCount: 0.85,
    drawDistance: 2200,
    antialias: true,
    waterDetail: 3,
    particles: 0.7,
    animals: 0.8,
    weather: true,
    postfx: 2,
    shadowReach: 120,
  },
  high: {
    name: 'high',
    maxPixelRatio: 2,
    minPixelRatio: 1,
    shadows: true,
    shadowMapSize: 4096,
    grassDensity: 1,
    grassDistance: 130,
    treeCount: 1,
    drawDistance: 2600,
    antialias: true,
    waterDetail: 4,
    particles: 1,
    animals: 1,
    weather: true,
    postfx: 4,
    shadowReach: 190,
  },
};

export function resolveProfile(level: QualityLevel, device: DeviceInfo): QualityProfile {
  if (level !== 'auto') return PROFILES[level];
  // Tablets (iPad Pro M1 is the main target) start at medium; adaptive resolution handles the rest.
  return device.tablet || device.touch ? PROFILES.medium : PROFILES.high;
}

/**
 * Keeps the frame time near the target by nudging the render pixel ratio.
 * Pure logic: feed it frame times, read `pixelRatio`.
 */
export class AdaptiveResolution {
  pixelRatio: number;
  private acc = 0;
  private frames = 0;
  private cooldown = 0;

  constructor(
    private min: number,
    private max: number,
    private targetFps = 58,
  ) {
    this.pixelRatio = max;
  }

  setRange(min: number, max: number): void {
    this.min = min;
    this.max = max;
    this.pixelRatio = Math.min(Math.max(this.pixelRatio, min), max);
  }

  /** Returns true when the pixel ratio changed. */
  update(dt: number): boolean {
    // Ignore hitches (tab switches, GC pauses) so they don't tank quality.
    if (dt > 0.25) return false;
    this.acc += dt;
    this.frames++;
    this.cooldown -= dt;
    if (this.acc < 1) return false;
    const fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    if (this.cooldown > 0) return false;
    let next = this.pixelRatio;
    if (fps < this.targetFps * 0.85) next = Math.max(this.min, this.pixelRatio * 0.88);
    else if (fps > this.targetFps * 0.98 && this.pixelRatio < this.max) next = Math.min(this.max, this.pixelRatio * 1.05);
    if (Math.abs(next - this.pixelRatio) < 0.01) return false;
    this.pixelRatio = next;
    this.cooldown = 2;
    return true;
  }
}
