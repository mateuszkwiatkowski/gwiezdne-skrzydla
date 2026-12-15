/**
 * Simple, friendly animal shapes with vertex colours: farm animals in the jungle village
 * (pig, chicken, rooster, duck), and up in the mountains (cow with a bell, marmot), plus birds
 * (parrot, eagle). Each is a body, a head on a pivot (pecking, grazing) and optional wings.
 */
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { fbm } from '../core/math';
import { colorize, M, merge, transformed } from '../world/geometry';

export type CritterKind = 'pig' | 'chicken' | 'rooster' | 'duck' | 'cow' | 'marmot' | 'parrot' | 'eagle';

export interface CritterShape {
  body: BufferGeometry;
  head: BufferGeometry;
  /** Where the head is attached on the body (the head geometry is built around this pivot). */
  pivot: Vector3;
  /** Wing geometry (left wing, along +X), for birds. */
  wing?: BufferGeometry;
  wingAt?: Vector3;
}

const C = (hex: string) => new Color(hex);
const sphere = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, col: Color | ((p: Vector3, n: Vector3) => Color), seg = 12) =>
  colorize(transformed(new SphereGeometry(r, seg, Math.max(6, seg - 4)), M.at(x, y, z, 1, 1).multiply(M.at(0, 0, 0, 1, 1).makeScale(sx, sy, sz))), col);
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, col: Color, rx = 0, rz = 0) =>
  colorize(transformed(new CylinderGeometry(r0, r1, h, 7), M.at(x, y, z, 1, 1, rx, 0, rz)), col);
const cone = (r: number, h: number, x: number, y: number, z: number, col: Color, rx = 0, rz = 0) =>
  colorize(transformed(new ConeGeometry(r, h, 7), M.at(x, y, z, 1, 1, rx, 0, rz)), col);
const eyes = (x: number, y: number, z: number, r: number) => [sphere(r, 1, 1, 1, x, y, z, C('#1a1410'), 8), sphere(r, 1, 1, 1, -x, y, z, C('#1a1410'), 8)];

function legs(xs: number, zf: number, zb: number, r: number, h: number, col: Color): BufferGeometry[] {
  return [
    [xs, zf],
    [-xs, zf],
    [xs, zb],
    [-xs, zb],
  ].map(([x, z]) => cyl(r, r * 0.9, h, x, h / 2, z, col));
}

function pig(): CritterShape {
  const pink = C('#f2a7a5');
  const dark = C('#d98383');
  const pivot = new Vector3(0, 0.5, 0.42);
  return {
    body: merge([sphere(1, 0.36, 0.32, 0.52, 0, 0.46, 0, pink), ...legs(0.18, 0.28, -0.28, 0.06, 0.26, dark), sphere(0.06, 1, 1, 1, 0, 0.55, -0.52, dark, 8)]),
    head: merge([
      sphere(0.24, 1, 0.92, 1, pivot.x, pivot.y, pivot.z + 0.12, pink),
      cyl(0.1, 0.11, 0.1, 0, pivot.y - 0.04, pivot.z + 0.36, dark, Math.PI / 2),
      ...eyes(0.09, pivot.y + 0.07, pivot.z + 0.31, 0.025),
      cone(0.07, 0.14, 0.13, pivot.y + 0.2, pivot.z + 0.06, dark, -0.3, -0.4),
      cone(0.07, 0.14, -0.13, pivot.y + 0.2, pivot.z + 0.06, dark, -0.3, 0.4),
    ]),
    pivot,
  };
}

function bird(body: Color, accent: Color, comb: Color, big: boolean): CritterShape {
  const s = big ? 1.25 : 1;
  const yellow = C('#f2b230');
  const pivot = new Vector3(0, 0.36 * s, 0.12 * s);
  const parts = [
    sphere(1, 0.15 * s, 0.15 * s, 0.2 * s, 0, 0.26 * s, 0, body),
    cyl(0.012, 0.012, 0.14 * s, 0.05, 0.07 * s, 0, yellow),
    cyl(0.012, 0.012, 0.14 * s, -0.05, 0.07 * s, 0, yellow),
  ];
  // Tail feathers.
  for (let i = -1; i <= 1; i++) parts.push(cone(0.05 * s, (big ? 0.34 : 0.16) * s, i * 0.03, 0.36 * s, -0.17 * s, big ? accent : body, -0.7 - i * 0.1, i * 0.25));
  return {
    body: merge(parts),
    head: merge([
      sphere(0.085 * s, 1, 1.05, 1, 0, pivot.y + 0.04, pivot.z + 0.03, body, 10),
      cone(0.025, 0.07, 0, pivot.y + 0.03, pivot.z + 0.13, yellow, Math.PI / 2),
      sphere(0.03, 1.4, 1, 0.7, 0, pivot.y + 0.13, pivot.z + 0.02, comb, 8),
      sphere(0.022, 1, 1.4, 0.7, 0, pivot.y - 0.03, pivot.z + 0.09, comb, 8),
      ...eyes(0.05, pivot.y + 0.06, pivot.z + 0.08, 0.012),
    ]),
    pivot,
  };
}

function duck(): CritterShape {
  const pivot = new Vector3(0, 0.2, 0.16);
  const brown = C('#9a7a5a');
  return {
    body: merge([sphere(1, 0.16, 0.12, 0.25, 0, 0.06, 0, brown), cone(0.06, 0.12, 0, 0.12, -0.24, C('#7a5a40'), -1.1)]),
    head: merge([
      cyl(0.04, 0.05, 0.14, 0, pivot.y - 0.06, pivot.z, C('#2e6e4a')),
      sphere(0.075, 1, 1, 1.1, 0, pivot.y + 0.04, pivot.z + 0.02, C('#2e6e4a'), 10),
      sphere(0.04, 1, 0.4, 1.6, 0, pivot.y + 0.02, pivot.z + 0.11, C('#f0a030'), 8),
      ...eyes(0.05, pivot.y + 0.07, pivot.z + 0.06, 0.012),
    ]),
    pivot,
  };
}

function cow(): CritterShape {
  const hide = (p: Vector3) => (fbm(p.x * 3.1 + 7, p.z * 2.3 + p.y * 2, 2) > 0.12 ? C('#2a2420') : C('#f4f0e6'));
  const pink = C('#f0b8b0');
  const pivot = new Vector3(0, 1.2, 0.9);
  const gold = C('#e8b830');
  return {
    body: merge([
      sphere(1, 0.5, 0.52, 0.95, 0, 1.05, 0, hide, 16),
      ...legs(0.3, 0.6, -0.6, 0.09, 0.72, C('#efe8dc')),
      sphere(0.14, 1, 0.7, 1, 0, 0.6, -0.3, pink, 10),
      cyl(0.03, 0.02, 0.7, 0, 0.85, -0.98, C('#2a2420'), 0.25),
      // The bell on its collar.
      colorize(transformed(new TorusGeometry(0.26, 0.035, 6, 16), M.at(0, 1.08, 0.82, 1, 1, Math.PI / 2 - 0.5)), C('#7a3a20')),
      cyl(0.07, 0.11, 0.18, 0, 0.74, 0.98, gold),
    ]),
    head: merge([
      sphere(1, 0.24, 0.27, 0.36, 0, pivot.y + 0.02, pivot.z + 0.25, C('#f4f0e6'), 14),
      sphere(1, 0.2, 0.15, 0.13, 0, pivot.y - 0.1, pivot.z + 0.55, pink, 10),
      cone(0.04, 0.2, 0.17, pivot.y + 0.28, pivot.z + 0.12, C('#f6eccf'), 0, -0.6),
      cone(0.04, 0.2, -0.17, pivot.y + 0.28, pivot.z + 0.12, C('#f6eccf'), 0, 0.6),
      sphere(1, 0.13, 0.05, 0.08, 0.27, pivot.y + 0.12, pivot.z + 0.14, C('#2a2420'), 8),
      sphere(1, 0.13, 0.05, 0.08, -0.27, pivot.y + 0.12, pivot.z + 0.14, C('#2a2420'), 8),
      ...eyes(0.16, pivot.y + 0.1, pivot.z + 0.38, 0.035),
    ]),
    pivot,
  };
}

function marmot(): CritterShape {
  const fur = C('#a4784c');
  const belly = C('#d8b88a');
  const pivot = new Vector3(0, 0.42, 0.02);
  return {
    body: merge([sphere(1, 0.13, 0.22, 0.13, 0, 0.2, 0, fur), sphere(1, 0.09, 0.15, 0.06, 0, 0.2, 0.08, belly), sphere(0.04, 1, 1, 1, 0.07, 0.3, 0.1, fur, 8), sphere(0.04, 1, 1, 1, -0.07, 0.3, 0.1, fur, 8)]),
    head: merge([
      sphere(0.1, 1, 0.9, 1, 0, pivot.y + 0.04, pivot.z + 0.03, fur, 10),
      sphere(0.04, 1.2, 0.8, 1, 0, pivot.y + 0.01, pivot.z + 0.12, belly, 8),
      sphere(0.03, 1, 1, 0.6, 0.07, pivot.y + 0.12, pivot.z, fur, 6),
      sphere(0.03, 1, 1, 0.6, -0.07, pivot.y + 0.12, pivot.z, fur, 6),
      ...eyes(0.045, pivot.y + 0.07, pivot.z + 0.1, 0.014),
    ]),
    pivot,
  };
}

function flyer(body: Color, head: Color, wingCol: Color, tip: Color, span: number): CritterShape {
  const pivot = new Vector3(0, 0, 0.25 * span);
  const wing = colorize(new PlaneGeometry(span, 0.32 * span, 3, 1).translate(span / 2, 0, 0).rotateX(-Math.PI / 2), (p) =>
    wingCol.clone().lerp(tip, Math.min(1, p.x / span)),
  );
  return {
    body: merge([sphere(1, 0.09 * span, 0.08 * span, 0.28 * span, 0, 0, 0, body), cone(0.08 * span, 0.35 * span, 0, 0, -0.38 * span, body, -Math.PI / 2)]),
    head: merge([
      sphere(0.075 * span, 1, 1, 1, 0, 0.02 * span, pivot.z + 0.04 * span, head, 10),
      cone(0.03 * span, 0.09 * span, 0, 0, pivot.z + 0.13 * span, C('#f0c030'), Math.PI / 2),
    ]),
    pivot,
    wing,
    wingAt: new Vector3(0.05 * span, 0.02 * span, 0.02 * span),
  };
}

export function critterShape(kind: CritterKind): CritterShape {
  switch (kind) {
    case 'pig':
      return pig();
    case 'chicken':
      return bird(C('#f4ecd8'), C('#f4ecd8'), C('#e0302a'), false);
    case 'rooster':
      return bird(C('#c8642c'), C('#1f4a3a'), C('#e0302a'), true);
    case 'duck':
      return duck();
    case 'cow':
      return cow();
    case 'marmot':
      return marmot();
    case 'parrot':
      return flyer(C('#e0302a'), C('#e8402a'), C('#2a6ad8'), C('#f0d030'), 0.7);
    case 'eagle':
      return flyer(C('#5a4028'), C('#f4f0e6'), C('#5a4028'), C('#2a1e14'), 2.2);
  }
}
