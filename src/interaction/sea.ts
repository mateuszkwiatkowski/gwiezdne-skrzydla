/**
 * Life in the sea between the islands: when dolphins come to swim along, when a whale surfaces,
 * how a dolphin jumps, and when the dragon catches a fish skimming the water. Pure logic.
 */

export type SeaCreature = 'dolphins' | 'whale' | 'glowfish';
export const SEA_CREATURES: SeaCreature[] = ['dolphins', 'whale', 'glowfish'];

/** Flying this low over open water (metres above the sea) counts as skimming it. */
export const SKIM_HEIGHT = 13;
/** Seconds of skimming before the dragon snaps up a fish. */
export const SKIM_TIME = 1.4;
/** Seconds between two catches. */
export const CATCH_REST = 10;
/** Fish the dragon catches go to the basket up to this many; above it he eats them himself. */
export const BASKET_FROM_SEA = 3;

export interface SeaClock {
  /** Seconds of flying over open sea since the last dolphins / whale. */
  sinceDolphins: number;
  sinceWhale: number;
}

/** Who shows up now (at most one encounter at a time). `r` is a random number in [0, 1). */
export function seaEncounter(c: SeaClock, overSea: boolean, altitude: number, busy: boolean, r: number): 'dolphins' | 'whale' | null {
  if (!overSea || busy) return null;
  // The first dolphins come soon (the sea should feel alive on the first crossing), then now and then.
  if (altitude < 70 && c.sinceDolphins > 6 && r < 0.5) return 'dolphins';
  if (c.sinceWhale > 40 && altitude < 120) return 'whale';
  return null;
}

/** Seconds a dolphin's jump cycle takes, and how much of it is in the air. */
export const JUMP_PERIOD = 2.4;
const AIR = 0.42;

/**
 * Height above the water and nose pitch of a jumping dolphin at time `t` (s) with a phase offset.
 * Under water most of the cycle (at -0.9 m), then an arc out and back in.
 */
export function dolphinJump(t: number, phase: number, height = 2.2): { y: number; pitch: number; inAir: boolean } {
  const u = (((t / JUMP_PERIOD + phase) % 1) + 1) % 1;
  if (u > AIR) return { y: -0.9, pitch: 0, inAir: false };
  const k = u / AIR;
  return { y: height * 4 * k * (1 - k) - 0.15, pitch: Math.atan(height * 4 * (1 - 2 * k) * 0.35), inAir: true };
}

/** Skimming the water: returns the new skim timer and whether a fish was just caught. */
export function skim(timer: number, rest: number, dt: number, low: boolean): { timer: number; caught: boolean } {
  if (!low || rest > 0) return { timer: 0, caught: false };
  const t = timer + dt;
  return t >= SKIM_TIME ? { timer: 0, caught: true } : { timer: t, caught: false };
}
