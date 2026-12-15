/**
 * Flying into the crystal caves: when the dragon heads for the entrance, low and from the front,
 * the game takes over and glides him in. Pure functions (no three.js), unit tested.
 */
import { angleDiff } from '../core/math';

export interface Mouth {
  x: number;
  y: number;
  z: number;
  /** Direction the entrance faces (out of the mountain), as a yaw (+Z forward). */
  yaw: number;
}

/** Signed distance in front of the entrance (positive outside, negative inside the mountain). */
function inFront(m: Mouth, x: number, z: number): number {
  return (x - m.x) * Math.sin(m.yaw) + (z - m.z) * Math.cos(m.yaw);
}

/** Close, low, in front of the entrance and pointing roughly at it: glide in. */
export function headingIntoCave(m: Mouth, x: number, y: number, z: number, yaw: number): boolean {
  const d = Math.hypot(m.x - x, m.z - z);
  if (d > 45 || d < 0.5) return false;
  if (inFront(m, x, z) < 2) return false;
  const above = y - m.y;
  if (above < -12 || above > 32) return false;
  return Math.abs(angleDiff(yaw, Math.atan2(m.x - x, m.z - z))) < 1;
}

/** Near enough that the 🛬 button offers "Do jaskini" instead of landing. */
export function nearCaveMouth(m: Mouth, x: number, y: number, z: number): boolean {
  const d = Math.hypot(m.x - x, m.z - z);
  return d < 130 && inFront(m, x, z) > 0 && y - m.y < 80;
}

/** Walking into the dark opening. */
export function walkingIntoCave(m: Mouth, x: number, z: number): boolean {
  return Math.hypot(m.x - x, m.z - z) < 3.4 && inFront(m, x, z) > -1;
}
