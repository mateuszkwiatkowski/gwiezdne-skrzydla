import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { WearId } from '../interaction/treasures';

/**
 * Things a dragon can wear, made for a head about the size of Węgielek's (the holder sits on top of
 * the head, model axes: +Z forward, +Y up) or, for the necklace, round the neck.
 */
const mat = (color: string, extra: Partial<{ emissive: string; emissiveIntensity: number; roughness: number }> = {}) =>
  new MeshStandardMaterial({ color, roughness: 0.7, ...extra });

function mesh(geo: ConstructorParameters<typeof Mesh>[0], m: MeshStandardMaterial, x = 0, y = 0, z = 0): Mesh {
  const o = new Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
}

function crown(): Group {
  const g = new Group();
  const ring = mesh(new TorusGeometry(0.3, 0.05, 6, 20), mat('#5f9f4a'));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const colors = ['#ff8fb8', '#ffffff', '#ffd34a', '#c49bff'];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const f = mesh(new SphereGeometry(0.075, 8, 6), mat(colors[i % colors.length]), Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3);
    f.scale.y = 0.6;
    g.add(f);
  }
  return g;
}

function bow(): Group {
  const g = new Group();
  const m = mat('#ff5a8a', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    const loop = mesh(new ConeGeometry(0.16, 0.34, 10), m, s * 0.17, 0.05, 0);
    loop.rotation.z = s * Math.PI / 2;
    loop.scale.z = 0.45;
    g.add(loop);
  }
  g.add(mesh(new SphereGeometry(0.08, 8, 6), m, 0, 0.05, 0));
  g.position.set(0.18, 0, 0.05);
  g.rotation.z = -0.4;
  return g;
}

function hat(): Group {
  const g = new Group();
  const straw = mat('#e8c46a', { roughness: 0.9 });
  g.add(mesh(new CylinderGeometry(0.42, 0.42, 0.035, 20), straw, 0, 0.02, 0));
  g.add(mesh(new CylinderGeometry(0.2, 0.24, 0.2, 16), straw, 0, 0.12, 0));
  g.add(mesh(new CylinderGeometry(0.245, 0.245, 0.06, 16), mat('#e0383e'), 0, 0.06, 0));
  g.rotation.z = 0.15;
  return g;
}

function star(): Group {
  const g = new Group();
  const s = mesh(new OctahedronGeometry(0.17, 0), mat('#ffd34a', { emissive: '#ffb020', emissiveIntensity: 0.9, roughness: 0.3 }), 0.16, 0.12, 0.08);
  s.scale.set(1, 1, 0.45);
  g.add(s);
  const small = mesh(new OctahedronGeometry(0.08, 0), mat('#fff2a8', { emissive: '#ffd060', emissiveIntensity: 0.9, roughness: 0.3 }), -0.14, 0.07, 0.12);
  small.scale.set(1, 1, 0.45);
  g.add(small);
  return g;
}

function flower(): Group {
  const g = new Group();
  const petal = mat('#ffb0d0', { roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = mesh(new SphereGeometry(0.09, 8, 6), petal, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
    p.scale.z = 0.4;
    g.add(p);
  }
  g.add(mesh(new SphereGeometry(0.07, 8, 6), mat('#ffd34a'), 0, 0, 0.03));
  g.position.set(-0.22, 0.08, 0);
  g.rotation.y = -1.1;
  return g;
}

function necklace(): Group {
  const g = new Group();
  const colors = ['#fff4e8', '#ffd8e8', '#d8f0ff'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.add(mesh(new SphereGeometry(0.06, 8, 6), mat(colors[i % 3], { roughness: 0.25 }), Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0));
  }
  // A shell hanging at the front.
  const shell = mesh(new ConeGeometry(0.1, 0.16, 8), mat('#ffc8a8', { roughness: 0.4 }), 0, -0.46, 0.04);
  shell.rotation.z = Math.PI;
  g.add(shell);
  g.rotation.x = -1.2;
  return g;
}

const BUILD: Record<WearId, () => Group> = { crown, bow, hat, star, necklace, flower };

/** Worn on the head (on top) or round the neck. */
export const WEAR_ON: Record<WearId, 'head' | 'neck'> = { crown: 'head', bow: 'head', hat: 'head', star: 'head', flower: 'head', necklace: 'neck' };

export function accessory(id: WearId): Group {
  const g = BUILD[id]();
  g.name = `wear-${id}`;
  return g;
}
