/**
 * Procedural tree and plant shapes with vertex colours, two levels of detail each.
 * Main island: oak, pine, bush, birch. Jungle: palm, kapok (giant with buttress roots and lianas),
 * fern, leafy (big-leaf shrub). Mountains: spruce, dwarf pine.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { blob, colorize, M, merge, transformed } from './geometry';

export type Species = 'oak' | 'pine' | 'bush' | 'birch' | 'palm' | 'kapok' | 'rainTree' | 'fern' | 'leafy' | 'spruce' | 'dwarf';

const trunkCol = new Color('#6b4a33');
const birchCol = new Color('#e8e2d6');

function leafColor(base: Color, light: Color) {
  return (_p: Vector3, n: Vector3) => base.clone().lerp(light, Math.max(0, n.y * 0.7 + 0.3) * 0.85);
}

/**
 * An arched, V-folded leaf strip (palm frond, fern, big leaf) along +X, double sided.
 * `rise` is the starting angle upwards, `droop` how much it bends down towards the tip.
 */
function frond(len: number, width: number, rise: number, droop: number, segs: number, dark: Color, light: Color): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const x = len * t * Math.cos(rise);
    const y = len * t * Math.sin(rise) - droop * len * t * t;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7);
    const fold = w * 0.35;
    pos.push(x, y - fold, -w, x, y, 0, x, y - fold, w);
    const c = dark.clone().lerp(light, 0.25 + t * 0.6);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  for (let s = 0; s < segs; s++) {
    const a = s * 3;
    const b = a + 3;
    idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }
  const front = new BufferGeometry();
  front.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  front.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  front.setIndex(idx);
  front.computeVertexNormals();
  const back = front.clone();
  const bi = back.index!.array as Uint16Array;
  for (let i = 0; i < bi.length; i += 3) [bi[i + 1], bi[i + 2]] = [bi[i + 2], bi[i + 1]];
  back.computeVertexNormals();
  return merge([front, back]);
}

function oak(detail: number): BufferGeometry {
  const trunk = colorize(new CylinderGeometry(0.22, 0.42, 4.2, detail > 0 ? 8 : 5).translate(0, 2.1, 0), trunkCol);
  const parts = [trunk];
  const blobs: Array<[number, number, number, number]> =
    detail > 0
      ? [
          [0, 5.2, 0, 2.5],
          [1.4, 4.6, 0.4, 1.8],
          [-1.2, 4.8, -0.6, 1.9],
          [0.3, 6.4, -0.3, 1.8],
          [-0.4, 4.5, 1.3, 1.6],
        ]
      : [[0, 5.2, 0, 2.9]];
  const dark = new Color('#3f7a2e');
  const light = new Color('#8cc04a');
  blobs.forEach(([x, y, z, r], i) => {
    parts.push(colorize(transformed(blob(r, detail > 0 ? 2 : 1, 0.28, i * 3.1), M.at(x, y, z)), leafColor(dark, light)));
  });
  return merge(parts);
}

function birch(detail: number): BufferGeometry {
  const trunk = colorize(new CylinderGeometry(0.14, 0.22, 5.5, detail > 0 ? 7 : 5).translate(0, 2.75, 0), birchCol);
  const parts = [trunk];
  const dark = new Color('#6f9a2e');
  const light = new Color('#c8d860');
  const blobs: Array<[number, number, number, number]> = detail > 0 ? [[0, 6, 0, 1.7], [0.7, 5.1, 0.3, 1.3], [-0.6, 5.4, -0.4, 1.3]] : [[0, 5.6, 0, 2]];
  blobs.forEach(([x, y, z, r], i) => {
    parts.push(colorize(transformed(blob(r, detail > 0 ? 2 : 1, 0.25, 7 + i), M.at(x, y, z, 1, 1.25)), leafColor(dark, light)));
  });
  return merge(parts);
}

function conifer(detail: number, tiers: number, height: number, width: number, dark: Color, light: Color, trunkH = 3): BufferGeometry {
  const trunk = colorize(new CylinderGeometry(0.16, 0.32, trunkH, 6).translate(0, trunkH / 2, 0), trunkCol);
  const parts = [trunk];
  const n = detail > 0 ? tiers : Math.max(2, Math.ceil(tiers / 2));
  const span = height - trunkH * 0.8;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const r = width * (1 - t * 0.75);
    const h = (span / n) * 1.9 * (1 - t * 0.25);
    const cone = new ConeGeometry(r, h, detail > 0 ? 9 : 6, 1).translate(0, trunkH * 0.8 + t * span + h / 2, 0);
    parts.push(colorize(cone, leafColor(dark, light)));
  }
  return merge(parts);
}

const pine = (d: number) => conifer(d, 4, 11, 2.4, new Color('#24513a'), new Color('#4f8a52'));
const spruce = (d: number) => conifer(d, 7, 14, 2.1, new Color('#1d4436'), new Color('#3f7457'), 1.6);

function bush(detail: number): BufferGeometry {
  const dark = new Color('#3d7030');
  const light = new Color('#7fb24a');
  return merge([
    colorize(transformed(blob(1.1, detail > 0 ? 2 : 1, 0.3, 5), M.at(0, 0.7, 0, 1, 0.8)), leafColor(dark, light)),
    colorize(transformed(blob(0.8, detail > 0 ? 1 : 0, 0.3, 9), M.at(0.8, 0.5, 0.3, 1, 0.8)), leafColor(dark, light)),
  ]);
}

function dwarf(detail: number): BufferGeometry {
  const dark = new Color('#24472f');
  const light = new Color('#4e7a45');
  const parts = [colorize(transformed(blob(1.3, detail > 0 ? 2 : 1, 0.35, 21), M.at(0, 0.55, 0, 1, 0.55)), leafColor(dark, light))];
  if (detail > 0) parts.push(colorize(transformed(blob(0.9, 1, 0.35, 23), M.at(1.1, 0.45, -0.4, 1, 0.55)), leafColor(dark, light)));
  return merge(parts);
}

function palm(detail: number): BufferGeometry {
  // A gently curved trunk with ring marks, a crown of drooping fronds and a few coconuts.
  const top = new Vector3(1.3, 8.2, 0);
  const curve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.15, 3, 0), new Vector3(0.6, 6, 0), top]);
  const bark = new Color('#8a6d4e');
  const ring = new Color('#6e543b');
  const trunk = colorize(new TubeGeometry(curve, detail > 0 ? 10 : 4, 0.2, detail > 0 ? 7 : 4, false), (p) =>
    Math.sin(p.y * 7) > 0.6 ? ring : bark,
  );
  const parts: BufferGeometry[] = [trunk];
  const dark = new Color('#2f6b22');
  const light = new Color('#8ccf4a');
  const n = detail > 0 ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.2;
    const f = frond(4.4 - (i % 3) * 0.4, 0.55, 0.45 - (i % 2) * 0.25, 0.62, detail > 0 ? 7 : 3, dark, light);
    parts.push(transformed(f, M.at(top.x, top.y, top.z, 1, 1, 0, a)));
  }
  if (detail > 0) {
    const nut = new Color('#5a4128');
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      parts.push(colorize(new SphereGeometry(0.17, 6, 5).translate(top.x + Math.cos(a) * 0.25, top.y - 0.25, top.z + Math.sin(a) * 0.25), nut));
    }
  }
  return merge(parts);
}

function kapok(detail: number): BufferGeometry {
  // The rainforest giant: buttress roots, a tall straight trunk, an umbrella canopy and lianas.
  const bark = new Color('#6f5f4c');
  const parts: BufferGeometry[] = [colorize(new CylinderGeometry(0.5, 0.95, 13, detail > 0 ? 10 : 6).translate(0, 6.5, 0), bark)];
  const roots = detail > 0 ? 5 : 3;
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * Math.PI * 2 + 0.4;
    const fin = new CylinderGeometry(0, 1.9, 3.4, 3, 1).scale(0.16, 1, 1).translate(0, 1.7, 0.9);
    parts.push(colorize(transformed(fin, M.at(0, 0, 0, 1, 1, 0, a)), bark));
  }
  const dark = new Color('#245a1e');
  const light = new Color('#6fae3a');
  const crowns: Array<[number, number, number, number]> =
    detail > 0
      ? [
          [0, 15.4, 0, 3.4],
          [3.4, 14.2, 1.2, 2.8],
          [-3.1, 14.5, -1.1, 3],
          [0.9, 14.6, -3.3, 2.6],
          [-1.2, 14.1, 3.2, 2.7],
          [2.2, 13.2, -1.8, 2.1],
          [-2.4, 13.3, 2, 2],
        ]
      : [[0, 14.5, 0, 5]];
  crowns.forEach(([x, y, z, r], i) => {
    parts.push(colorize(transformed(blob(r, detail > 0 ? 2 : 1, 0.38, 30 + i), M.at(x, y, z, 1, 0.68)), leafColor(dark, light)));
  });
  if (detail > 0) {
    const vine = new Color('#4d6b2a');
    for (const [x, z, h] of [
      [2.6, 1.8, 7],
      [-2.4, 1.2, 5.5],
      [0.6, -2.8, 6.5],
    ]) {
      parts.push(colorize(new CylinderGeometry(0.05, 0.05, h, 4).translate(x, 13 - h / 2, z), vine));
    }
  }
  return merge(parts);
}

function rainTree(detail: number): BufferGeometry {
  // The bulk of the rainforest: a tall trunk and a dense, layered, dark crown.
  const parts: BufferGeometry[] = [colorize(new CylinderGeometry(0.28, 0.5, 8, detail > 0 ? 8 : 5).translate(0, 4, 0), new Color('#6e5a45'))];
  const dark = new Color('#1e4f1f');
  const light = new Color('#5c9c34');
  const crowns: Array<[number, number, number, number]> =
    detail > 0
      ? [
          [0, 9.6, 0, 3],
          [2, 8.6, 0.8, 2.3],
          [-1.8, 8.8, -0.9, 2.4],
          [0.6, 8.4, -2.1, 2.1],
          [-0.7, 8.3, 2, 2.2],
          [0.2, 11, 0.3, 2],
        ]
      : [[0, 9.3, 0, 3.6]];
  crowns.forEach(([x, y, z, r], i) => {
    parts.push(colorize(transformed(blob(r, detail > 0 ? 2 : 1, 0.34, 50 + i), M.at(x, y, z, 1, 0.85)), leafColor(dark, light)));
  });
  return merge(parts);
}

function fern(detail: number): BufferGeometry {
  const dark = new Color('#2c6224');
  const light = new Color('#7dc04a');
  const n = detail > 0 ? 8 : 4;
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.3;
    parts.push(transformed(frond(1.5, 0.24, 0.95, 0.85, detail > 0 ? 5 : 2, dark, light), M.at(0, 0.05, 0, 1, 1, 0, a)));
  }
  return merge(parts);
}

function leafy(detail: number): BufferGeometry {
  // Big glossy leaves on short stems, like a giant houseplant gone wild.
  const dark = new Color('#1f5a2a');
  const light = new Color('#4f9a3c');
  const n = detail > 0 ? 7 : 4;
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.5;
    const s = 1 + (i % 3) * 0.2;
    parts.push(transformed(frond(1.5 * s, 0.6 * s, 0.7, 0.45, detail > 0 ? 5 : 2, dark, light), M.at(0, 0.3 + (i % 2) * 0.3, 0, 1, 1, 0, a)));
  }
  return merge(parts);
}

export const BUILDERS: Record<Species, (detail: number) => BufferGeometry> = {
  oak,
  pine,
  bush,
  birch,
  palm,
  kapok,
  rainTree,
  fern,
  leafy,
  spruce,
  dwarf,
};

/** Roughly how tall and how wide a species is (for colliders and keeping clear of paths). */
export const SPECIES_SIZE: Record<Species, { height: number; trunk: number }> = {
  oak: { height: 7, trunk: 0.45 },
  pine: { height: 11, trunk: 0.45 },
  bush: { height: 1.5, trunk: 0 },
  birch: { height: 7, trunk: 0.35 },
  palm: { height: 8.5, trunk: 0.35 },
  kapok: { height: 16, trunk: 1.3 },
  rainTree: { height: 11, trunk: 0.5 },
  fern: { height: 1.2, trunk: 0 },
  leafy: { height: 1.5, trunk: 0 },
  spruce: { height: 14, trunk: 0.45 },
  dwarf: { height: 1.2, trunk: 0 },
};
