/** Pure logic of the games: hot and cold, the ring course, and what's in a photo. Unit tested. */

/** "Cieplej / zimniej" for hide-and-seek, by distance to the nearest hidden dragon. */
export function warmthWord(d: number): string {
  if (d < 8) return '🔥 Gorąco! Tuż, tuż!';
  if (d < 16) return '☀️ Cieplej, cieplej…';
  if (d < 28) return '🌤️ Ciepło…';
  if (d < 45) return '❄️ Zimno…';
  return '🧊 Bardzo zimno! Szukaj gdzie indziej.';
}

export interface Ring {
  x: number;
  y: number;
  z: number;
  /** Facing direction (the way to fly through). */
  yaw: number;
}

export const RING_COUNT = 8;
export const RING_RADIUS = 7;

/**
 * A gentle course of cloud rings ahead of the dragon: a wide S-curve, each ring a little higher
 * or lower, always well above the ground and bending back towards `home` when straying far.
 */
export function ringCourse(
  start: { x: number; z: number; yaw: number },
  groundAt: (x: number, z: number) => number,
  home: { x: number; z: number; r: number },
  r: () => number = Math.random,
): Ring[] {
  const out: Ring[] = [];
  let { x, z, yaw } = start;
  const bend = r() < 0.5 ? 1 : -1;
  for (let i = 0; i < RING_COUNT; i++) {
    yaw += bend * Math.sin((i / RING_COUNT) * Math.PI * 2) * 0.45;
    // Stay over the islands: curve back towards home when far out.
    const away = Math.hypot(x - home.x, z - home.z);
    if (away > home.r * 0.7) {
      const back = Math.atan2(home.x - x, home.z - z);
      let d = back - yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      yaw += Math.max(-0.6, Math.min(0.6, d));
    }
    const step = 70;
    x += Math.sin(yaw) * step;
    z += Math.cos(yaw) * step;
    let ground = 0;
    for (const k of [-0.5, 0, 0.5]) ground = Math.max(ground, groundAt(x + Math.sin(yaw) * step * k, z + Math.cos(yaw) * step * k));
    const y = ground + 28 + (i % 3) * 8;
    out.push({ x, y, z, yaw });
  }
  return out;
}

/** Flown through the ring: close to its centre (forgiving for a child). */
export function throughRing(ring: Ring, p: { x: number; y: number; z: number }): boolean {
  return Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z) < RING_RADIUS + 3;
}

export interface Subject {
  key: string;
  /** Screen position, -1..1 (x right, y up), and distance. */
  sx: number;
  sy: number;
  dist: number;
  /** Farther than usual still counts (big things in the sky). */
  reach?: number;
}

/** The thing a photo is "of": near the middle of the picture, close enough, the nearest wins. */
export function pickSubject(cands: Subject[]): string | null {
  let best: Subject | null = null;
  let score = Infinity;
  for (const c of cands) {
    if (c.dist > (c.reach ?? 45) || c.dist < 0.5 || Math.abs(c.sx) > 0.75 || Math.abs(c.sy) > 0.8) continue;
    const s = Math.hypot(c.sx, c.sy) * 20 + c.dist;
    if (s < score) {
      score = s;
      best = c;
    }
  }
  return best?.key ?? null;
}
