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

// Adaptive resolution timing, in seconds.
const START_SETTLE = 3;
const AFTER_CHANGE_SETTLE = 1;
const SLOW_SECONDS = 2;
const FAST_SECONDS = 5;
/** A step up followed this soon by two slow seconds was too much. */
const FAILED_UP = 20;
const CEILING_HOLD = 60;
const CEILING_HOLD_MAX = 600;

/**
 * Keeps the frame time near the target by nudging the render pixel ratio.
 * Pure logic: feed it frame times, read `pixelRatio`.
 *
 * Every change resizes the canvas and the post-processing buffers, which costs a hitch of its own, so
 * it changes rarely and never in circles: the frames right after a change don't count, it goes down
 * only after two slow seconds in a row and up only after five good ones. A step up that turns out
 * too slow goes straight back, and that resolution is not tried again for a minute (longer each time).
 */
export class AdaptiveResolution {
  pixelRatio: number;
  private acc = 0;
  private frames = 0;
  /** Seconds before frames count again (the start, and right after a change). */
  private settle = START_SETTLE;
  private slow = 0;
  private fast = 0;
  /** The last step up: when, and from where (to go back if it was too much). */
  private sinceUp = Infinity;
  private beforeUp = 0;
  /** A step up that turned out too slow, and for how long to stay below it. */
  private ceiling = Infinity;
  private ceilingFor = 0;
  private hold = CEILING_HOLD;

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
    this.restart(START_SETTLE);
    this.ceiling = Infinity;
    this.ceilingFor = 0;
    this.hold = CEILING_HOLD;
    this.sinceUp = Infinity;
  }

  /** Returns true when the pixel ratio changed. */
  update(dt: number): boolean {
    const step = Math.min(dt, 1);
    this.sinceUp += step;
    if (this.ceilingFor > 0 && (this.ceilingFor -= step) <= 0) this.ceiling = Infinity;
    // Ignore hitches (tab switches, GC pauses, shaders compiling) so they don't tank quality.
    if (dt > 0.25) return false;
    if (this.settle > 0) {
      this.settle -= dt;
      return false;
    }
    this.acc += dt;
    this.frames++;
    if (this.acc < 1) return false;
    const fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    if (fps < this.targetFps * 0.85) [this.slow, this.fast] = [this.slow + 1, 0];
    else if (fps > this.targetFps * 0.98) [this.slow, this.fast] = [0, this.fast + 1];
    else [this.slow, this.fast] = [0, 0];

    let next = this.pixelRatio;
    if (this.slow >= SLOW_SECONDS && this.pixelRatio > this.min) {
      if (this.sinceUp < FAILED_UP) {
        // The last step up was too much: back to where it was fine, and stay there for a while.
        this.ceiling = this.pixelRatio;
        this.ceilingFor = this.hold;
        this.hold = Math.min(CEILING_HOLD_MAX, this.hold * 2);
        next = this.beforeUp;
      } else next = Math.max(this.min, this.pixelRatio * 0.88);
      this.sinceUp = Infinity;
    } else if (this.fast >= FAST_SECONDS) {
      const cap = Math.min(this.max, this.ceiling * 0.97);
      if (this.pixelRatio < cap) {
        next = Math.min(cap, this.pixelRatio * 1.05);
        this.beforeUp = this.pixelRatio;
        this.sinceUp = 0;
      }
    }
    if (Math.abs(next - this.pixelRatio) < 0.01) return false;
    this.pixelRatio = next;
    this.restart(AFTER_CHANGE_SETTLE);
    return true;
  }

  private restart(settle: number): void {
    this.settle = settle;
    this.acc = 0;
    this.frames = 0;
    this.slow = 0;
    this.fast = 0;
  }
}
