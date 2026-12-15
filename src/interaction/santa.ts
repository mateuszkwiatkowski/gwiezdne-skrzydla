/**
 * Santa's sleigh: when it flies over, how often, and the path across the sky. Pure logic, tested.
 * Only on winter evenings and nights, now and then; more often around Christmas Eve.
 */
import type { TimeOfDay } from '../render/timeOfDay';

/** Seconds a fly-over takes, from the first faint bells to the last. */
export const FLYBY_SECONDS = 46;
/** Path length (metres): far enough to come in out of the haze and leave into it. */
const FLYBY_LENGTH = 1500;

/** Christmas Eve to Twelfth Night: Santa comes more often, and leaves a present for the girl. */
export function christmasTime(d: Date = new Date()): boolean {
  const m = d.getMonth();
  const day = d.getDate();
  return (m === 11 && day >= 24) || (m === 0 && day <= 6);
}

/** Santa only flies in winter, at dusk or at night. */
export function santaSky(winter: boolean, time: TimeOfDay): boolean {
  return winter && (time === 'sunset' || time === 'night');
}

/** Seconds of (winter evening) play until the next fly-over. */
export function nextFlyby(first: boolean, christmas: boolean, r: () => number = Math.random): number {
  if (first) return christmas ? 20 + r() * 15 : 40 + r() * 30;
  return christmas ? 100 + r() * 60 : 240 + r() * 120;
}

export interface SleighPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Banking into the curve (radians). */
  roll: number;
}

export interface FlybyPlan {
  /** Closest point to the girl (above her, a little to the side). */
  cx: number;
  cy: number;
  cz: number;
  /** Heading (radians, 0 = +Z). */
  heading: number;
  /** Sideways bow of the arc (metres, + to the left). */
  bend: number;
}

/** A fly-over passing close above `focus`, from a random direction. */
export function planFlyby(focus: { x: number; y: number; z: number }, r: () => number = Math.random): FlybyPlan {
  const heading = r() * Math.PI * 2;
  const side = r() < 0.5 ? 1 : -1;
  // To the side of the girl and above the treetops: high enough to look up to, low enough to stay
  // in view of the walking camera (which looks more or less at the horizon).
  const off = 80 + r() * 20;
  return {
    cx: focus.x + Math.cos(heading) * off * side,
    cy: focus.y + 11 + r() * 3,
    cz: focus.z - Math.sin(heading) * off * side,
    heading,
    bend: (60 + r() * 60) * side,
  };
}

/** Where the sleigh is at `t` (0..1) along the plan: a gentle bow, climbing out at the end. */
export function sleighPose(p: FlybyPlan, t: number, out: SleighPose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0 }): SleighPose {
  const s = (t - 0.5) * FLYBY_LENGTH;
  const fx = Math.sin(p.heading);
  const fz = Math.cos(p.heading);
  // Left of the heading.
  const lx = fz;
  const lz = -fx;
  // Sideways offset: zero at the middle, bowing out towards both ends.
  const k = (t - 0.5) * 2;
  const side = p.bend * k * k;
  const dside = p.bend * 2 * k * 2; // d(side)/dt
  out.x = p.cx + fx * s + lx * side;
  out.z = p.cz + fz * s + lz * side;
  // Swoops down towards the girl and climbs away again.
  out.y = p.cy + 30 * k * k + 3 * Math.sin(t * Math.PI * 6);
  const vx = fx * FLYBY_LENGTH + lx * dside;
  const vz = fz * FLYBY_LENGTH + lz * dside;
  out.yaw = Math.atan2(vx, vz);
  // Turning rate is constant along a parabola: bank by its sign, softened.
  out.roll = Math.max(-0.35, Math.min(0.35, (-p.bend / 400) * 0.6));
  return out;
}
