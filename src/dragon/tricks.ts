/** Tricks in the air: a barrel roll and a loop. Pure: how the dragon turns at each moment. */

export type TrickKind = 'roll' | 'loop';

export const TRICK_TIME: Record<TrickKind, number> = { roll: 1.3, loop: 2.2 };

export interface TrickPose {
  /** Extra nose-up pitch and roll (radians, one full turn over the trick). */
  pitch: number;
  roll: number;
  /** Offset from the flight path (metres): up, and forward along the heading. */
  up: number;
  forward: number;
}

const ease = (u: number) => u * u * (3 - 2 * u);

/** The pose `u` (0..1) of the way through a trick, for a dragon of `size`. */
export function trickPose(kind: TrickKind, u: number, size = 1): TrickPose {
  const k = ease(Math.min(1, Math.max(0, u)));
  const a = k * Math.PI * 2;
  if (kind === 'roll') return { pitch: 0, roll: a, up: Math.sin(k * Math.PI) * 1.5 * size, forward: 0 };
  // A loop: up and over, nose all the way round, back on the path at the end.
  const r = 5 * size;
  return { pitch: a, roll: 0, up: r * (1 - Math.cos(a)), forward: r * Math.sin(a) * 0.5 };
}
