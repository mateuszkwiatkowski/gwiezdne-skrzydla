import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { fbm } from '../core/math';
import { DEN_SLOTS, type DecoId } from '../interaction/treasures';
import { tintedGlowMaterial } from '../render/materials';
import type { Colliders } from './Colliders';
import { blob, colorize, M, transformed } from './geometry';
import type { HeightField } from './Heightmap';
import { POI } from './island';

const mat = (color: string, roughness = 0.8) => new MeshStandardMaterial({ color, roughness });
const glow = (color: string, intensity = 1.2) => {
  const m = tintedGlowMaterial({ emissiveIntensity: intensity, roughness: 0.4 });
  m.color.set(color);
  return m;
};

function part(geo: ConstructorParameters<typeof Mesh>[0], m: MeshStandardMaterial, x = 0, y = 0, z = 0): Mesh {
  const o = new Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

/** The decorations, each about knee-high, standing on the ground at the origin. */
function deco(id: DecoId): Group {
  const g = new Group();
  switch (id) {
    case 'shell': {
      const s = part(new SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffc8b0', 0.35), 0, 0, 0);
      s.scale.set(1, 0.7, 1.2);
      g.add(s);
      for (let i = -2; i <= 2; i++) {
        const rib = part(new CylinderGeometry(0.025, 0.025, 0.9, 5), mat('#f0a890', 0.4), i * 0.14, 0.15, 0);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = i * 0.25;
        g.add(rib);
      }
      break;
    }
    case 'crystal':
      for (const [x, z, h] of [[0, 0, 1.1], [0.25, 0.15, 0.7], [-0.22, 0.12, 0.6]]) {
        g.add(part(new ConeGeometry(0.14, h, 6).translate(0, h / 2, 0), glow('#7ff0e8', 1.1), x, 0, z));
      }
      break;
    case 'lantern':
      g.add(part(new CylinderGeometry(0.03, 0.03, 0.9, 5).translate(0, 0.45, 0), mat('#6b4a2e')));
      g.add(part(new SphereGeometry(0.28, 12, 10), glow('#ffb347', 1.4), 0, 1.15, 0));
      g.add(part(new CylinderGeometry(0.1, 0.1, 0.06, 10), mat('#3a2a1a'), 0, 1.45, 0));
      break;
    case 'cushion': {
      const c = part(new SphereGeometry(0.5, 14, 10), mat('#9a7ad8', 0.95), 0, 0.18, 0);
      c.scale.set(1, 0.38, 1);
      g.add(c);
      for (const [x, z] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) g.add(part(new SphereGeometry(0.06, 6, 5), mat('#ffd34a'), x, 0.18, z));
      break;
    }
    case 'flowers': {
      g.add(part(new CylinderGeometry(0.25, 0.18, 0.35, 12).translate(0, 0.175, 0), mat('#c8704a')));
      const colors = ['#ff8fb8', '#ffd34a', '#ffffff', '#c49bff', '#ff8a5a'];
      colors.forEach((c, i) => {
        const a = (i / colors.length) * Math.PI * 2;
        g.add(part(new CylinderGeometry(0.015, 0.015, 0.4, 4).translate(0, 0.2, 0), mat('#4f8a3a'), Math.cos(a) * 0.1, 0.35, Math.sin(a) * 0.1));
        g.add(part(new SphereGeometry(0.09, 8, 6), mat(c, 0.6), Math.cos(a) * 0.12, 0.78 + (i % 2) * 0.06, Math.sin(a) * 0.12));
      });
      break;
    }
    case 'starlamp': {
      g.add(part(new CylinderGeometry(0.2, 0.26, 0.12, 10).translate(0, 0.06, 0), mat('#6a6f8a')));
      g.add(part(new CylinderGeometry(0.03, 0.03, 0.5, 5).translate(0, 0.35, 0), mat('#6a6f8a')));
      const s = part(new OctahedronGeometry(0.26, 0), glow('#ffe27a', 1.5), 0, 0.85, 0);
      s.scale.z = 0.5;
      g.add(s);
      break;
    }
  }
  return g;
}

/**
 * The dragon's den: a big soft nest under a ring of mossy rocks, a wardrobe chest for things to
 * wear, and six places to put the treasures found around the islands.
 */
export class Den {
  readonly group = new Group();
  readonly centre: Vector3;
  readonly chest: Vector3;
  readonly slots: Vector3[] = [];
  private slotMarks: Mesh[] = [];
  private decos: (Group | null)[] = [];
  private lid: Group;
  private lidOpen = 0;
  lidWant = 0;

  constructor(hm: HeightField, colliders: Colliders) {
    const [cx, cz] = POI.den;
    const y = hm.heightAt(cx, cz);
    this.centre = new Vector3(cx, y, cz);
    this.group.name = 'den';
    this.group.position.copy(this.centre);

    // The nest: a ring of straw round a soft blanket.
    const nest = part(new TorusGeometry(2.5, 0.75, 10, 28), mat('#c9a35a', 0.95), 0, 0.3, 0);
    nest.rotation.x = Math.PI / 2;
    nest.scale.z = 0.55;
    this.group.add(nest, part(new CylinderGeometry(2.4, 2.5, 0.25, 28), mat('#b8a0d8', 0.95), 0, 0.13, 0));

    // Mossy rocks in an arc behind (north): shelter from the wind.
    const rockM = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const stone = new Color('#8b857c');
    const moss = new Color('#5f8a3a');
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42;
      const r = 6.2 + (i % 2) * 0.6;
      const s = 1.6 + ((i * 7) % 3) * 0.4;
      const geo = colorize(transformed(blob(1, 2, 0.4, i * 3.1 + 5, true), M.at(0, 0.3, 0, 1, 1.2)), (p, n) =>
        stone.clone().lerp(moss, Math.max(0, n.y - 0.3) * 0.9 + fbm(p.x * 2, p.z * 2, 2) * 0.1),
      );
      const rock = part(geo, rockM, Math.cos(a) * r, -0.2, Math.sin(a) * r);
      rock.scale.setScalar(s);
      this.group.add(rock);
      colliders.addCylinder({ x: cx + rock.position.x, z: cz + rock.position.z, r: s * 0.85, top: y + s * 1.6 });
    }

    // The wardrobe chest, by the rocks north-west of the nest.
    const chest = new Group();
    const wood = mat('#8a5a34');
    const gold = mat('#e8b84a', 0.4);
    chest.add(part(new BoxGeometry(1.3, 0.75, 0.85).translate(0, 0.375, 0), wood));
    chest.add(part(new BoxGeometry(1.34, 0.08, 0.89).translate(0, 0.3, 0), gold));
    this.lid = new Group();
    this.lid.position.set(0, 0.75, -0.42);
    this.lid.add(part(new BoxGeometry(1.32, 0.22, 0.87).translate(0, 0.11, 0.43), wood));
    this.lid.add(part(new SphereGeometry(0.09, 8, 6), gold, 0, 0.12, 0.88));
    chest.add(this.lid);
    chest.position.set(-3.9, 0, -2.9);
    chest.rotation.y = 0.9;
    this.group.add(chest);
    this.chest = this.centre.clone().add(chest.position);
    colliders.addCylinder({ x: this.chest.x, z: this.chest.z, r: 0.8, top: y + 1 });

    // Places for the treasures: a half circle in front of the nest.
    const markM = mat('#d8cfc0', 0.9);
    for (let i = 0; i < DEN_SLOTS; i++) {
      const a = Math.PI * (0.1 + (i / (DEN_SLOTS - 1)) * 0.8);
      const p = new Vector3(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6);
      const mark = part(new CylinderGeometry(0.5, 0.55, 0.08, 16), markM, p.x, 0.04, p.z);
      this.group.add(mark);
      this.slotMarks.push(mark);
      this.decos.push(null);
      p.add(this.centre);
      p.y = hm.heightAt(p.x, p.z);
      this.slots.push(p);
    }
  }

  /** Put a decoration on a place (or clear it). */
  setDeco(slot: number, id: DecoId | null): void {
    const old = this.decos[slot];
    if (old) this.group.remove(old);
    this.decos[slot] = null;
    if (!id) return;
    const g = deco(id);
    const p = this.slots[slot];
    g.position.set(p.x - this.centre.x, p.y - this.centre.y + 0.08, p.z - this.centre.z);
    g.rotation.y = Math.atan2(-g.position.x, -g.position.z);
    this.group.add(g);
    this.decos[slot] = g;
  }

  update(dt: number): void {
    this.lidOpen += (this.lidWant - this.lidOpen) * Math.min(1, dt * 5);
    this.lid.rotation.x = -this.lidOpen * 1.6;
  }
}
