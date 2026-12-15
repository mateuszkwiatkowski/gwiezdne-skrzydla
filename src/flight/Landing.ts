/** Landing assist: picks a safe spot and flies a smooth glide path down to it. Pure logic. */
import { clamp, lerp, smoothstep } from '../core/math';
import { ALL_LANDING_SPOTS } from '../world/archipelago';
import { isLandable, type V2 } from '../world/island';

export interface Ground {
  heightAt(x: number, z: number): number;
  slopeDegAt(x: number, z: number): number;
  /** Water surface height (sea 0 or a lake); defaults to the sea. */
  waterAt?(x: number, z: number): number;
}

export interface Spot {
  x: number;
  z: number;
  y: number;
}

/** Well-known good landing places, used when nothing suitable is found ahead (e.g. over the sea). */
export const FALLBACK_SPOTS: V2[] = ALL_LANDING_SPOTS;

export function isSpotFree(g: Ground, x: number, z: number, blocked?: (x: number, z: number) => boolean): boolean {
  const water = g.waterAt?.(x, z) ?? 0;
  const h = g.heightAt(x, z) - water;
  if (!isLandable(h, g.slopeDegAt(x, z))) return false;
  // Check a small footprint so the dragon doesn't land on a ledge.
  for (const [dx, dz] of [
    [2.5, 0],
    [-2.5, 0],
    [0, 2.5],
    [0, -2.5],
  ]) {
    const hh = g.heightAt(x + dx, z + dz) - water;
    if (hh < 0.6 || Math.abs(hh - h) > 1.4) return false;
  }
  return !(blocked && blocked(x, z));
}

/** Search ahead of the dragon first (feels natural), then around it, then fallbacks. */
export function findLandingSpot(
  g: Ground,
  x: number,
  z: number,
  yaw: number,
  blocked?: (x: number, z: number) => boolean,
): Spot {
  const candidates: Array<[number, number, number]> = [];
  for (const d of [30, 45, 60, 80, 105, 135]) {
    for (const a of [0, 0.3, -0.3, 0.6, -0.6, 1.0, -1.0]) {
      const px = x + Math.sin(yaw + a) * d;
      const pz = z + Math.cos(yaw + a) * d;
      candidates.push([px, pz, d * (1 + Math.abs(a) * 0.8)]);
    }
  }
  for (let ring = 1; ring <= 6; ring++) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const d = ring * 40;
      candidates.push([x + Math.sin(a) * d, z + Math.cos(a) * d, d * 1.6 + 60]);
    }
  }
  candidates.sort((a, b) => a[2] - b[2]);
  for (const [px, pz] of candidates) {
    if (isSpotFree(g, px, pz, blocked)) return { x: px, z: pz, y: g.heightAt(px, pz) };
  }
  let best = FALLBACK_SPOTS[0];
  let bestD = Infinity;
  for (const s of FALLBACK_SPOTS) {
    const d = Math.hypot(s[0] - x, s[1] - z);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { x: best[0], z: best[1], y: g.heightAt(best[0], best[1]) };
}

type P3 = { x: number; y: number; z: number };

function bez(a: P3, b: P3, c: P3, d: P3, t: number, out: P3): P3 {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  out.x = a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3;
  out.y = a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3;
  out.z = a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3;
  return out;
}

/** A glide path from the current flight state to the ground, ending with a gentle flare. */
export class LandingPath {
  readonly duration: number;
  private p0: P3;
  private p1: P3;
  private p2: P3;
  private p3: P3;
  t = 0;
  readonly pos: P3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  pitch = 0;
  flap = 0;
  private prev: P3 = { x: 0, y: 0, z: 0 };

  constructor(
    start: P3,
    startYaw: number,
    startSpeed: number,
    readonly spot: Spot,
    private ground: Ground,
    /** Direction of travel when arriving (unit x/z); defaults to straight from the start. */
    approach?: { x: number; z: number },
  ) {
    const dx = spot.x - start.x;
    const dz = spot.z - start.z;
    const dist = Math.max(10, Math.hypot(dx, dz));
    const fx = Math.sin(startYaw);
    const fz = Math.cos(startYaw);
    const ax = approach?.x ?? dx / dist;
    const az = approach?.z ?? dz / dist;
    this.p0 = { ...start };
    this.p1 = { x: start.x + fx * dist * 0.45, y: start.y, z: start.z + fz * dist * 0.45 };
    this.p2 = { x: spot.x - ax * Math.min(25, dist * 0.35), y: spot.y + 5, z: spot.z - az * Math.min(25, dist * 0.35) };
    this.p3 = { x: spot.x, y: spot.y, z: spot.z };
    const approxLen = dist * 1.25 + Math.abs(start.y - spot.y) * 0.6;
    this.duration = clamp(approxLen / Math.max(9, startSpeed * 0.75), 3, 14);
    this.yaw = startYaw;
    this.prev = { ...start };
    this.pos.x = start.x;
    this.pos.y = start.y;
    this.pos.z = start.z;
  }

  /** Advance; returns true when touched down. */
  update(dt: number): boolean {
    this.t = Math.min(1, this.t + dt / this.duration);
    // Ease out: slow down towards the end.
    const s = 1 - Math.pow(1 - this.t, 1.7);
    this.prev.x = this.pos.x;
    this.prev.y = this.pos.y;
    this.prev.z = this.pos.z;
    bez(this.p0, this.p1, this.p2, this.p3, s, this.pos);
    // Never dip below the terrain on the way.
    const g = Math.max(this.ground.heightAt(this.pos.x, this.pos.z), this.ground.waterAt?.(this.pos.x, this.pos.z) ?? 0);
    const minClear = lerp(3, 0, smoothstep(0.85, 1, this.t));
    if (this.pos.y < g + minClear) this.pos.y = g + minClear;
    const vx = this.pos.x - this.prev.x;
    const vz = this.pos.z - this.prev.z;
    const vy = this.pos.y - this.prev.y;
    const h = Math.hypot(vx, vz);
    if (h > 1e-4) this.yaw = Math.atan2(vx, vz);
    const flare = smoothstep(0.78, 0.97, this.t);
    this.pitch = lerp(clamp(Math.atan2(vy, Math.max(h, 1e-3)), -0.4, 0.2), 0.55, flare) * (1 - smoothstep(0.97, 1, this.t));
    this.flap = lerp(0.15, 1, flare) * (1 - smoothstep(0.98, 1, this.t));
    return this.t >= 1;
  }
}
