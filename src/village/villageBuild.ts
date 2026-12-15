/** Procedural pieces of the fishing village (vertex-coloured, merged later by material). */
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { fbm } from '../core/math';
import { colorize, M, merge, transformed } from '../world/geometry';

export interface Piece {
  solid: BufferGeometry[];
  /** Parts that glow at night (windows, lanterns). */
  glow: BufferGeometry[];
}

const C = (hex: string) => new Color(hex);
const wood = (base: string, dark: string) => (p: Vector3) => C(base).lerp(C(dark), 0.5 + 0.5 * Math.sin(p.x * 9 + p.z * 9 + fbm(p.x, p.y * 3, 2) * 3));
const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: Color | ((p: Vector3, n: Vector3) => Color), ry = 0, rx = 0) =>
  colorize(transformed(new BoxGeometry(w, h, d), M.at(x, y, z, 1, 1, rx, ry)), col);
const post = (r: number, h: number, x: number, y: number, z: number, col: Color) => colorize(new CylinderGeometry(r, r * 1.1, h, 6).translate(x, y + h / 2, z), col);

/** A wooden hut with a thatched roof, optionally on stilts with a ladder. Front (door) faces +Z. */
export function hut(stilts: boolean, lift: number, size = 1, wall = '#c08a58'): Piece {
  const solid: BufferGeometry[] = [];
  const glow: BufferGeometry[] = [];
  const w = 3.6 * size;
  const d = 3.2 * size;
  const y0 = stilts ? lift : 0.1;
  if (stilts) {
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
      [0, 1.25],
    ]) {
      solid.push(post(0.12, y0 + 0.2, (x * w) / 2.1, -0.2, (z * d) / 2.1, C('#6e5038')));
    }
    // Ladder down to the ground or the water.
    for (const side of [-0.35, 0.35]) solid.push(box(0.08, y0 + 0.4, 0.08, side, (y0 + 0.4) / 2 - 0.2, d / 2 + 1.05, C('#7a5a3e'), 0, -0.25));
    for (let i = 0; i < Math.floor(y0 / 0.4); i++) solid.push(box(0.7, 0.06, 0.08, 0, 0.2 + i * 0.4, d / 2 + 1.12 - i * 0.1, C('#8a6a48')));
  }
  // Platform with a little porch in front.
  solid.push(box(w + 0.8, 0.22, d + 1.6, 0, y0, 0.4, wood('#a07850', '#86623e')));
  solid.push(box(w, 2.3, d, 0, y0 + 1.25, 0, wood(wall, '#9a6a40')));
  // Door, windows (glow at night), shutters.
  solid.push(box(0.9, 1.6, 0.08, 0, y0 + 0.92, d / 2 + 0.03, C('#5a3a24')));
  for (const sx of [-1, 1]) {
    glow.push(box(0.6, 0.55, 0.06, sx * w * 0.3, y0 + 1.45, d / 2 + 0.04, C('#ffd890')));
    solid.push(box(0.2, 0.65, 0.05, sx * (w * 0.3 + 0.42), y0 + 1.45, d / 2 + 0.06, C('#2f7a8a')));
    glow.push(box(0.06, 0.55, 0.6, sx * (w / 2 + 0.03), y0 + 1.45, 0, C('#ffd890')));
  }
  // Thatched roof: a four-sided pyramid with a deep overhang.
  const roof = new ConeGeometry(Math.max(w, d) * 0.92, 2.2 * size, 4, 3).rotateY(Math.PI / 4).scale(1, 1, d / w + 0.1);
  solid.push(colorize(roof.translate(0, y0 + 2.4 + 1.1 * size, 0), (p) => C('#d8b46a').lerp(C('#b08a48'), 0.5 + 0.5 * fbm(p.x * 2, p.y * 6 + p.z, 2))));
  return { solid, glow };
}

/** A plank pier of length `len` along +Z from the origin, on posts. */
export function pier(len: number, deckY: number): Piece {
  const solid: BufferGeometry[] = [];
  const n = Math.floor(len / 0.5);
  for (let i = 0; i < n; i++) solid.push(box(2.2, 0.12, 0.44, 0, deckY, i * 0.5 + 0.25, i % 3 === 0 ? C('#9a7a56') : C('#ad8a62'), 0, 0));
  for (let i = 0; i <= len / 3; i++) for (const sx of [-1, 1]) solid.push(post(0.12, deckY + 3, sx * 1.05, -3, i * 3, C('#6e5038')));
  return { solid, glow: [] };
}

/** A little rowing boat (upright, afloat) or pulled up on the sand. */
export function boat(color: string): Piece {
  const hull = colorize(new SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.75, 0.45, 1.9), (p) =>
    p.y > -0.12 ? C('#f4efe4') : C(color),
  );
  const seat = box(1.3, 0.06, 0.32, 0, -0.08, 0.2, C('#9a7a56'));
  const oar = box(0.06, 0.04, 2.4, 0.5, 0.0, -0.3, C('#b08a62'), 0.2);
  return { solid: [hull, seat, oar], glow: [] };
}

export function fenceRing(r: number, posts: number, gap: number): Piece {
  const solid: BufferGeometry[] = [];
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    if (Math.abs(Math.sin((a - gap) / 2)) < 0.12) continue;
    solid.push(post(0.07, 1, Math.cos(a) * r, 0, Math.sin(a) * r, C('#8a6a48')));
    const a2 = ((i + 1) / posts) * Math.PI * 2;
    if (Math.abs(Math.sin((a2 - gap) / 2)) < 0.12) continue;
    const x0 = Math.cos(a) * r;
    const z0 = Math.sin(a) * r;
    const x1 = Math.cos(a2) * r;
    const z1 = Math.sin(a2) * r;
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (const y of [0.45, 0.85]) solid.push(box(0.05, 0.07, len, (x0 + x1) / 2, y, (z0 + z1) / 2, C('#9a7a56'), Math.atan2(x1 - x0, z1 - z0)));
  }
  // A muddy puddle for the pigs.
  solid.push(colorize(new CylinderGeometry(r * 0.45, r * 0.5, 0.06, 16).translate(r * 0.2, 0.03, -r * 0.1), C('#6a4a30')));
  return { solid, glow: [] };
}

/** Red-and-white lighthouse, ~16 m. The lamp is built separately so it can be lit. */
export function lighthouse(): Piece & { lampY: number } {
  const tower = colorize(new CylinderGeometry(1.5, 2.3, 13, 18, 6).translate(0, 6.5, 0), (p) => (Math.floor(p.y / 2.6) % 2 === 0 ? C('#f4f0e8') : C('#d8403a')));
  const gallery = colorize(new CylinderGeometry(2.2, 2.2, 0.3, 18).translate(0, 13.1, 0), C('#3a3a40'));
  const rail = colorize(new TorusGeometry(2.1, 0.05, 4, 24).rotateX(Math.PI / 2).translate(0, 13.9, 0), C('#3a3a40'));
  const cap = colorize(new ConeGeometry(1.7, 1.8, 18).translate(0, 16.4, 0), C('#d8403a'));
  const base = colorize(new CylinderGeometry(3, 3.4, 1, 18).translate(0, 0.2, 0), C('#9a948a'));
  const door = box(0.9, 1.7, 0.2, 0, 1.4, 2.0, C('#4a3a2a'));
  return { solid: [tower, gallery, rail, cap, base, door], glow: [], lampY: 14.6 };
}

export function lantern(): Piece {
  return {
    solid: [post(0.05, 2.2, 0, 0, 0, C('#5a4030')), box(0.5, 0.05, 0.05, 0.22, 2.15, 0, C('#5a4030'))],
    glow: [colorize(new SphereGeometry(0.17, 10, 8).scale(1, 1.25, 1).translate(0.42, 1.95, 0), C('#ff9a4a'))],
  };
}

export function netRack(): Piece {
  const solid = [post(0.06, 2, -1.5, 0, 0, C('#7a5a3e')), post(0.06, 2, 1.5, 0, 0, C('#7a5a3e')), box(3.2, 0.06, 0.06, 0, 1.95, 0, C('#7a5a3e'))];
  // The net: a sagging lattice of thin cords with a few floats.
  for (let i = 0; i <= 8; i++) solid.push(box(0.02, 1.5, 0.02, -1.4 + i * 0.35, 1.2, 0, C('#3a5a5a'), 0, 0));
  for (let j = 0; j < 5; j++) solid.push(box(2.9, 0.02, 0.02, 0, 0.6 + j * 0.3, 0, C('#3a5a5a')));
  for (let i = 0; i < 4; i++) solid.push(colorize(new SphereGeometry(0.08, 8, 6).translate(-1.05 + i * 0.7, 1.9, 0.05), C('#f0a030')));
  return { solid, glow: [] };
}

export function firePit(): Piece {
  const solid: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    solid.push(colorize(new SphereGeometry(0.22, 7, 5).scale(1, 0.7, 1).translate(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9), C('#8a857c')));
  }
  for (let i = 0; i < 3; i++) solid.push(box(0.16, 0.16, 1.3, 0, 0.15, 0, C('#6a4a30'), (i * Math.PI) / 3));
  // Log benches.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    solid.push(colorize(new CylinderGeometry(0.22, 0.22, 2, 8).rotateZ(Math.PI / 2).rotateY(-a).translate(Math.cos(a) * 3, 0.22, Math.sin(a) * 3), C('#8a6440')));
  }
  return { solid, glow: [] };
}

export function coop(): Piece {
  const h = hut(true, 0.6, 0.45, '#d8a060');
  return h;
}

/** Bake a piece into world space. */
export function place(piece: Piece, x: number, y: number, z: number, yaw: number, s = 1): Piece {
  const m = M.at(x, y, z, s, s, 0, yaw);
  return { solid: piece.solid.map((g) => transformed(g, m)), glow: piece.glow.map((g) => transformed(g, m)) };
}

export function mergeAll(pieces: Piece[]): { solid: BufferGeometry | null; glow: BufferGeometry | null } {
  const solid = pieces.flatMap((p) => p.solid);
  const glow = pieces.flatMap((p) => p.glow);
  return { solid: solid.length ? merge(solid) : null, glow: glow.length ? merge(glow) : null };
}
