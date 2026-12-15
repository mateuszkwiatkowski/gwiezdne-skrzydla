import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { fbm, rng } from '../core/math';
import type { Colliders } from './Colliders';
import { blob, colorize, M, transformed } from './geometry';
import type { Heightmap } from './Heightmap';
import { POI, type V2 } from './island';

const rockMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false });

function rockColor(seed: number, mossy: number) {
  const a = new Color('#8b857c');
  const b = new Color('#a69d8f');
  const moss = new Color('#5f8a3a');
  return (p: Vector3, n: Vector3) => {
    const c = a.clone().lerp(b, 0.5 + 0.5 * fbm(p.x * 2 + seed, p.z * 2, 2));
    return c.lerp(moss, Math.max(0, n.y - 0.35) * mossy);
  };
}

function rockGeo(seed: number, mossy: number, detail = 2): BufferGeometry {
  return colorize(transformed(blob(1, detail, 0.45, seed, true), M.at(0, 0.25, 0, 1, 0.7)), rockColor(seed, mossy));
}

/** Places a set of instances of one geometry. */
function instanced(geo: BufferGeometry, mat: MeshStandardMaterial, mats: Matrix4[], shadows = true): InstancedMesh {
  const im = new InstancedMesh(geo, mat, Math.max(1, mats.length));
  mats.forEach((m, i) => im.setMatrixAt(i, m));
  im.count = mats.length;
  im.castShadow = shadows;
  im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

export interface PropHandles {
  group: Group;
  baskets: Array<{ pos: Vector3; mesh: Group }>;
  archCentre: Vector3;
  archNormal: Vector3;
  archRadius: number;
  waterfallBase: Vector3;
  waterfallTop: Vector3;
  caveEntrance: Vector3;
  cliffViewpoint: Vector3;
}

export function buildProps(hm: Heightmap, colliders: Colliders): PropHandles {
  const group = new Group();
  group.name = 'props';
  const r = rng(99);
  const H = (x: number, z: number) => hm.heightAt(x, z);

  // --- rocks ----------------------------------------------------------------
  const rockShapes = [rockGeo(1, 0.6), rockGeo(4, 0.9), rockGeo(8, 0.3)];
  const rockMats: Matrix4[][] = [[], [], []];
  const addRock = (x: number, z: number, s: number, kind = Math.floor(r() * 3), sink = 0.3, sy = s * (0.7 + r() * 0.5)) => {
    const y = H(x, z) - sink * s;
    rockMats[kind].push(M.at(x, y, z, s, sy, 0, r() * 6.28));
    colliders.addCylinder({ x, z, r: s * 0.85, top: y + sy * 1.1 });
    if (s > 3.5) colliders.addSphere({ x, y: y + sy * 0.4, z, r: s * 0.9 });
  };
  // Beach: a few boulders framing the meeting spot, and pebbles.
  for (const [x, z, s] of [
    [-24, 362, 2.2],
    [-27, 368, 1.4],
    [16, 352, 1.6],
    [-60, 395, 2.6],
    [70, 400, 2.0],
    [-14, 340, 1.1],
  ])
    addRock(x, z, s);
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2;
    const d = 30 + r() * 110;
    const x = Math.cos(a) * d * 1.6;
    const z = 380 + Math.sin(a) * d * 0.4;
    if (H(x, z) > 0.3) addRock(x, z, 0.3 + r() * 0.6, Math.floor(r() * 3), 0.4);
  }
  // Mossy valley boulders.
  for (let i = 0; i < 60; i++) {
    const x = (r() - 0.5) * 500;
    const z = (r() - 0.5) * 500 + 40;
    const h = H(x, z);
    if (h > 2 && h < 40 && hm.slopeDegAt(x, z) < 20 && Math.hypot(x - POI.glade[0], z - POI.glade[1]) > 45 && Math.hypot(x - POI.hatchValley[0], z - POI.hatchValley[1]) > 14)
      addRock(x, z, 0.8 + r() * 1.8, 1, 0.35);
  }
  // Cliff-top rocks and a ring of standing stones around the glade.
  for (let i = 0; i < 25; i++) {
    const a = r() * Math.PI * 2;
    const x = 255 + Math.cos(a) * (30 + r() * 80);
    const z = -270 + Math.sin(a) * (30 + r() * 80);
    if (H(x, z) > 40) addRock(x, z, 1 + r() * 2.5, 2, 0.3);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const x = POI.glade[0] + Math.cos(a) * 38;
    const z = POI.glade[1] + Math.sin(a) * 38;
    if (Math.cos(a) * 0.33 + Math.sin(a) * 0.944 > 0.8) continue; // keep the entrance open
    addRock(x, z, 1.1, 1, 0.2, 2.6);
  }
  // Sea stacks off the cliffs: tall pillars with flight colliders.
  for (const [x, z, s, sy] of [
    [372, -360, 9, 38],
    [395, -318, 6, 24],
    [330, -410, 7, 30],
    [-520, 120, 7, 22],
    [-505, -150, 8, 28],
  ]) {
    const y = -8;
    rockMats[2].push(M.at(x, y, z, s, sy * 0.85, 0, r() * 6.28));
    for (let k = 0; k < 4; k++) colliders.addSphere({ x, y: y + sy * (0.15 + k * 0.2), z, r: s * 1.05 });
  }
  rockShapes.forEach((g, i) => group.add(instanced(g, rockMat, rockMats[i])));

  // --- shells and driftwood on the beach -----------------------------------
  const shellGeo = colorize(new SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1.2), (p) =>
    new Color('#f6e2d0').lerp(new Color('#e8a598'), Math.sin(p.x * 120) * 0.5 + 0.5),
  );
  const shellMats: Matrix4[] = [];
  for (let i = 0; i < 160; i++) {
    const x = (r() - 0.5) * 300;
    const z = 360 + (r() - 0.5) * 120;
    const h = H(x, z);
    if (h > 0.25 && h < 3.5) shellMats.push(M.at(x, h - 0.01, z, 0.8 + r() * 0.8, 1, 0, r() * 6.28));
  }
  group.add(instanced(shellGeo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), shellMats, false));

  const woodMat = new MeshStandardMaterial({ color: '#b59a7c', roughness: 0.95 });
  const logGeo = new CylinderGeometry(0.16, 0.2, 3, 7).rotateZ(Math.PI / 2);
  const logMats: Matrix4[] = [];
  for (const [x, z, rot] of [
    [-38, 384, 0.4],
    [52, 378, -0.8],
    [10, 412, 1.4],
    [-85, 400, 2.2],
    [95, 392, 0.1],
  ]) {
    logMats.push(M.at(x, H(x, z) + 0.12, z, 1, 1, 0, rot));
    colliders.addCylinder({ x, z, r: 0.6, top: H(x, z) + 0.4 });
  }
  group.add(instanced(logGeo, woodMat, logMats));

  // --- upturned boat and fish baskets ---------------------------------------
  const boat = new Group();
  const hull = new Mesh(
    new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.7, 2.6),
    new MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.8 }),
  );
  hull.castShadow = true;
  hull.receiveShadow = true;
  const stripe = new Mesh(new TorusGeometry(1, 0.05, 6, 32).scale(1.1, 2.6, 1).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#2f6f8f' }));
  stripe.position.y = 0.05;
  boat.add(hull, stripe);
  boat.position.set(POI.boat[0], H(POI.boat[0], POI.boat[1]) - 0.1, POI.boat[1]);
  boat.rotation.y = 0.9;
  group.add(boat);
  colliders.addCylinder({ x: POI.boat[0], z: POI.boat[1], r: 1.6, top: boat.position.y + 0.8 });

  const baskets: PropHandles['baskets'] = [];
  for (const p of [POI.basketBeach, POI.basketLagoon, POI.basketGlade, POI.basketValley]) {
    const b = fishBasket();
    const y = H(p[0], p[1]);
    b.position.set(p[0], y, p[1]);
    b.rotation.y = r() * 6;
    group.add(b);
    colliders.addCylinder({ x: p[0], z: p[1], r: 0.45, top: y + 0.5 });
    baskets.push({ pos: new Vector3(p[0], y, p[1]), mesh: b });
  }

  // --- rock arch over the lagoon channel ------------------------------------
  const [ax, az] = POI.arch;
  const archR = 30;
  const archGeo = colorize(
    (() => {
      const g = new TorusGeometry(archR, 7, 12, 40, Math.PI);
      const pos = g.getAttribute('position');
      const v = new Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const n = fbm(v.x * 0.08, v.y * 0.08 + v.z * 0.05, 3);
        v.multiplyScalar(1 + n * 0.08);
        v.z *= 1.15;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      return g;
    })(),
    rockColor(3, 0.8),
  );
  const arch = new Mesh(archGeo, rockMat);
  arch.position.set(ax, -6, az);
  arch.rotation.y = Math.PI / 2; // spans north-south across the east-west channel
  arch.castShadow = true;
  arch.receiveShadow = true;
  group.add(arch);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    colliders.addSphere({ x: ax, y: -6 + Math.sin(a) * archR, z: az + Math.cos(a) * archR, r: 7.5 });
  }

  // --- waterfall position, cave, cliff viewpoint ----------------------------
  const [lx, lz] = POI.lagoon;
  const [wdx, wdz] = POI.waterfallDir;
  let top = new Vector3();
  let base = new Vector3();
  // Walk outwards from the lagoon along the waterfall direction to find the steep face.
  for (let d = 60; d < 130; d += 1) {
    const x = lx + wdx * d;
    const z = lz + wdz * d;
    const h = H(x, z);
    if (h < 1 && base.lengthSq() === 0) continue;
    if (base.lengthSq() === 0) base.set(x, Math.max(h, 0), z);
    if (h > top.y) top.set(x, h, z);
    if (h > 26) break;
  }
  if (base.lengthSq() === 0) base.set(lx + wdx * 85, 0, lz + wdz * 85);
  if (top.lengthSq() === 0) top.set(lx + wdx * 98, 30, lz + wdz * 98);
  base = base.clone();
  top = top.clone();
  const cave = caveMouth();
  const caveSide = new Vector3(-wdz, 0, wdx);
  const caveEntrance = base.clone().addScaledVector(caveSide, 16);
  caveEntrance.y = Math.max(0.5, H(caveEntrance.x, caveEntrance.z));
  cave.position.copy(caveEntrance).addScaledVector(new Vector3(wdx, 0, wdz), 4);
  cave.position.y = caveEntrance.y - 1;
  cave.rotation.y = Math.atan2(-wdx, -wdz);
  group.add(cave);

  const ca = POI.cliffAngle;
  const cliffViewpoint = new Vector3(Math.cos(ca) * 405, 0, Math.sin(ca) * 405);
  // Step inland until we're on solid, flat-ish ground.
  for (let i = 0; i < 40; i++) {
    const h = H(cliffViewpoint.x, cliffViewpoint.z);
    if (h > 50 && hm.slopeDegAt(cliffViewpoint.x, cliffViewpoint.z) < 14) break;
    cliffViewpoint.multiplyScalar(0.985);
  }
  cliffViewpoint.y = H(cliffViewpoint.x, cliffViewpoint.z);
  // A little flag-less cairn marks the viewpoint.
  const cairn = new Group();
  for (let i = 0; i < 4; i++) {
    const s = new Mesh(rockShapes[i % 3], rockMat);
    s.scale.setScalar(0.5 - i * 0.09);
    s.position.y = i * 0.32;
    s.rotation.y = i * 1.3;
    s.castShadow = true;
    cairn.add(s);
  }
  cairn.position.copy(cliffViewpoint).add(new Vector3(3, 0, 3));
  cairn.position.y = H(cairn.position.x, cairn.position.z);
  group.add(cairn);

  // --- distant islands (scenery only, beyond where the dragon flies) -----------
  const farMat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const islands: Array<[number, number, number, number]> = [
    [1500, -1300, 260, 90],
    [-2200, -400, 320, 120],
    [-600, -2200, 420, 150],
    [2350, 450, 220, 60],
    [-1500, 1300, 300, 80],
    [500, 2100, 260, 70],
  ];
  for (const [x, z, s, h] of islands) {
    const g = colorize(transformed(blob(1, 3, 0.35, x * 0.01), M.at(0, -0.35, 0, 1, 1)), (p, n) =>
      new Color('#5f7f62').lerp(new Color('#8fa889'), Math.max(0, n.y)).lerp(new Color('#d9cfae'), p.y < -0.2 ? 0.8 : 0),
    );
    const m = new Mesh(g, farMat);
    m.position.set(x, 0, z);
    m.scale.set(s, h, s * 0.8);
    group.add(m);
  }

  return {
    group,
    baskets,
    archCentre: new Vector3(ax, -6 + archR * 0.5, az),
    archNormal: new Vector3(1, 0, 0),
    archRadius: archR - 6,
    waterfallBase: base,
    waterfallTop: top,
    caveEntrance,
    cliffViewpoint,
  };
}

function fishBasket(): Group {
  const g = new Group();
  const wicker = new MeshStandardMaterial({ color: '#c89a5a', roughness: 0.9 });
  const body = new Mesh(new CylinderGeometry(0.42, 0.32, 0.4, 14, 1, true), wicker);
  body.position.y = 0.2;
  const bottom = new Mesh(new CylinderGeometry(0.32, 0.32, 0.04, 14), wicker);
  bottom.position.y = 0.02;
  const rim = new Mesh(new TorusGeometry(0.42, 0.035, 6, 20).rotateX(Math.PI / 2), wicker);
  rim.position.y = 0.4;
  g.add(body, bottom, rim);
  for (let i = 0; i < 4; i++) {
    const f = fishMesh();
    f.position.set(Math.cos(i * 1.6) * 0.14, 0.38 + (i % 2) * 0.03, Math.sin(i * 1.6) * 0.14);
    f.rotation.set(0.3, i * 1.6, Math.PI / 2 - 0.2);
    g.add(f);
  }
  g.traverse((o) => {
    o.castShadow = true;
  });
  return g;
}

/** A cute stylised fish (also used for the fish the girl carries). */
export function fishMesh(): Group {
  const g = new Group();
  const mat = new MeshStandardMaterial({ color: '#8fb6d8', roughness: 0.3, metalness: 0.2 });
  const belly = new MeshStandardMaterial({ color: '#e6eef5', roughness: 0.35 });
  const body = new Mesh(new SphereGeometry(0.1, 12, 8).scale(0.6, 1, 2.2), mat);
  const under = new Mesh(new SphereGeometry(0.085, 10, 6).scale(0.55, 0.8, 2), belly);
  under.position.y = -0.02;
  const tail = new Mesh(new BoxGeometry(0.01, 0.16, 0.1), mat);
  tail.position.z = -0.24;
  const eye = new Mesh(new SphereGeometry(0.016, 6, 6), new MeshStandardMaterial({ color: '#101018' }));
  eye.position.set(0.05, 0.03, 0.15);
  const eye2 = eye.clone();
  eye2.position.x = -0.05;
  g.add(body, under, tail, eye, eye2);
  return g;
}

function caveMouth(): Group {
  const g = new Group();
  const rock = new Mesh(
    colorize(
      transformed(new TorusGeometry(4.5, 2.2, 10, 24, Math.PI), new Matrix4()),
      rockColor(11, 0.7),
    ),
    rockMat,
  );
  rock.castShadow = true;
  const dark = new Mesh(new SphereGeometry(4.4, 16, 10, 0, Math.PI, 0, Math.PI / 2).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#0c0f18', roughness: 1 }));
  dark.scale.set(1, 1, 1.4);
  // Glowing crystals inside the cave.
  const crystalMat = new MeshStandardMaterial({ color: '#7fe0ff', emissive: '#3fb0ff', emissiveIntensity: 1.2, roughness: 0.2 });
  for (let i = 0; i < 7; i++) {
    const c = new Mesh(new CylinderGeometry(0, 0.25, 1.2, 5), crystalMat);
    c.position.set(-2.5 + i * 0.8, 0.4 + (i % 3) * 0.3, -2.5 - (i % 2));
    c.rotation.z = (i - 3) * 0.15;
    g.add(c);
  }
  g.add(rock, dark);
  return g;
}

export type { V2 };
