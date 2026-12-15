/** Small procedural geometry helpers for stylised props (trees, rocks), with vertex colours. */
import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Matrix4, Vector3 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm, valueNoise } from '../core/math';

export function colorize(geo: BufferGeometry, color: Color | ((p: Vector3, n: Vector3) => Color)): BufferGeometry {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = new Float32Array(pos.count * 3);
  const p = new Vector3();
  const n = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    if (nor) n.fromBufferAttribute(nor, i);
    const c = typeof color === 'function' ? color(p, n) : color;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new BufferAttribute(col, 3));
  return geo;
}

/** A lumpy blob (for canopies and rocks): icosahedron displaced by noise, smooth or faceted. */
export function blob(radius: number, detail: number, rough: number, seed: number, flat = false): BufferGeometry {
  let geo: BufferGeometry = new IcosahedronGeometry(radius, detail);
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const pos = geo.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const d = 1 + rough * fbm(n.x * 1.7 + seed, n.y * 1.7 + n.z * 1.3 - seed, 3) + rough * 0.4 * valueNoise(n.z * 4 + seed, n.x * 4);
    v.copy(n).multiplyScalar(radius * d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  if (flat) geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  return geo;
}

export function transformed(geo: BufferGeometry, m: Matrix4): BufferGeometry {
  return geo.clone().applyMatrix4(m);
}

export function merge(geos: BufferGeometry[]): BufferGeometry {
  const norm = geos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(ng.attributes)) {
      if (!['position', 'normal', 'color'].includes(name)) ng.deleteAttribute(name);
    }
    return ng;
  });
  const merged = mergeGeometries(norm, false);
  if (!merged) throw new Error('merge failed');
  return merged;
}

export const M = {
  /** Translate * rotateY * rotateX * rotateZ * scale. */
  at(x: number, y: number, z: number, s = 1, sy = s, rx = 0, ry = 0, rz = 0): Matrix4 {
    return new Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new Matrix4().makeRotationY(ry))
      .multiply(new Matrix4().makeRotationX(rx))
      .multiply(new Matrix4().makeRotationZ(rz))
      .multiply(new Matrix4().makeScale(s, sy, s));
  },
};
