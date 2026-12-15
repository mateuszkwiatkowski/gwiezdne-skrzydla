import {
  AdditiveBlending,
  BackSide,
  Sprite,
  SpriteMaterial,
  DoubleSide,
  PlaneGeometry,
  CircleGeometry,
  Color,
  Group,
  MeshBasicMaterial,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  TorusGeometry,
  CylinderGeometry,
  Vector3,
} from 'three';
import { damp, TAU } from '../core/math';
import { ALPINE } from './alpine';
import { buildDaylight, buildDecor, buildLake, crystalGeo, glowMaterial } from './caveDecor';
import {
  CAVE_CELL,
  CAVE_CENTRE,
  CAVE_EXIT,
  CAVE_HALF,
  CAVE_Y,
  caveCeilingSurfaceAt,
  caveSurfaceAt,
  CRYSTALS,
  GATES,
  LAKE,
  LIGHT_CRYSTAL,
  TUNNELS,
} from './caves';
import type { Colliders, Cylinder } from './Colliders';
import { blob, colorize, M, transformed } from './geometry';
import { softDot } from '../render/materials';
import { Heightmap, type HeightField } from './Heightmap';
import { Terrain } from './Terrain';
import { bakeAO } from './terrainAO';

/** Colours of the four sleeping crystals and the notes they sing. */
export const CRYSTAL_COLORS = ['#7fd0ff', '#ff8fd8', '#8fffb8', '#ffd86f'];

interface Crystal {
  group: Group;
  mat: MeshStandardMaterial;
  /** Its own coloured light and a soft halo, both growing as it wakes. */
  light: PointLight;
  halo: Sprite;
  pos: Vector3;
  awake: number;
  target: number;
}

interface Gate {
  group: Group;
  open: number;
  target: number;
  collider: Cylinder;
}

const dummy = new Object3D();

/**
 * The crystal caves (rendered only while the girl is underground) and their entrance on the
 * mountain. Waking a crystal fills the cave with its colour and melts the next crystal curtain.
 */
export class Cave {
  readonly group = new Group();
  readonly mouthGroup = new Group();
  readonly floor: Heightmap;
  readonly ceiling: Heightmap;
  /** Outside: the cave mouth on the mountain, and where the girl stands when she comes out. */
  readonly mouth = new Vector3();
  readonly mouthOut = new Vector3();
  mouthYaw = 0;
  readonly exit = new Vector3();
  readonly crystals: Crystal[] = [];
  readonly gates: Gate[] = [];
  readonly light: Group;
  readonly lightPos = new Vector3();
  private lightTaken = 0;
  // Węgielek's star freckles: a soft, cool glow around the girl (not a torch).
  private lantern = new PointLight('#9fb8ff', 0, 18, 1.6);
  private goldLight = new PointLight('#ffd27a', 0, 30, 1.3);
  private lake = buildLake();
  private time = 0;

  constructor(
    private colliders: Colliders,
    outside: HeightField,
  ) {
    this.group.name = 'cave';
    this.floor = new Heightmap(CAVE_CELL, caveSurfaceAt, CAVE_CENTRE, CAVE_HALF);
    this.ceiling = new Heightmap(CAVE_CELL, caveCeilingSurfaceAt, CAVE_CENTRE, CAVE_HALF);
    const floorMesh = new Terrain(this.floor, 'cave', false, bakeAO(this.floor)).mesh;
    const roof = new Terrain(this.ceiling, 'cave', true).mesh;
    this.group.add(floorMesh, roof, buildDecor(this.floor, this.ceiling), this.lake.group);
    this.exit.set(CAVE_EXIT[0], this.floor.heightAt(CAVE_EXIT[0], CAVE_EXIT[1]), CAVE_EXIT[1]);
    this.group.add(buildDaylight(this.exit));

    // The four sleeping crystals.
    CRYSTALS.forEach(([x, z], i) => {
      const mat = glowMaterial(0.05);
      mat.color.set(CRYSTAL_COLORS[i]);
      const grp = new Group();
      const y = this.floor.heightAt(x, z);
      for (let k = 0; k < 6; k++) {
        const m = new Mesh(crystalGeo(), mat);
        const a = (k / 6) * TAU;
        m.position.set(Math.cos(a) * (k ? 0.6 : 0), -0.1, Math.sin(a) * (k ? 0.6 : 0));
        m.rotation.set(Math.sin(a) * (k ? 0.35 : 0), a, Math.cos(a) * (k ? 0.35 : 0));
        m.scale.setScalar(k ? 1.3 : 2.2);
        grp.add(m);
      }
      grp.position.set(x, y, z);
      const light = new PointLight(CRYSTAL_COLORS[i], 0, 34, 1.3);
      light.position.set(x, y + 3, z);
      const halo = new Sprite(new SpriteMaterial({ map: softDot(), color: CRYSTAL_COLORS[i], transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
      halo.position.set(x, y + 1.8, z);
      halo.scale.setScalar(7);
      this.group.add(grp, light, halo);
      this.crystals.push({ group: grp, mat, light, halo, pos: new Vector3(x, y + 1.5, z), awake: 0, target: 0 });
      colliders.addCylinder({ x, z, r: 1.1, top: y + 3 });
    });

    // Crystal curtains across the tunnels.
    const curtainMat = glowMaterial(0.35, { transparent: true, opacity: 0.85 });
    curtainMat.color.set('#b8a0ff');
    GATES.forEach(([x, z], i) => {
      const grp = new Group();
      const t = TUNNELS[Math.min(i + 1, TUNNELS.length - 1)].path;
      const dir = Math.atan2(t[1][0] - t[0][0], t[1][1] - t[0][1]);
      const spikes = new InstancedMesh(crystalGeo(), curtainMat, 11);
      for (let k = 0; k < 11; k++) {
        dummy.position.set(-3.2 + k * 0.64, -0.2, (k % 2) * 0.3);
        dummy.rotation.set(0, k, (k - 5) * 0.06);
        dummy.scale.set(1.1, 2 + ((k * 7) % 5) * 0.4, 1.1);
        dummy.updateMatrix();
        spikes.setMatrixAt(k, dummy.matrix);
      }
      grp.add(spikes);
      grp.position.set(x, this.floor.heightAt(x, z), z);
      grp.rotation.y = dir;
      this.group.add(grp);
      const collider = { x, z, r: 3.8, top: grp.position.y + 6 };
      colliders.dynamic.push(collider);
      this.gates.push({ group: grp, open: 0, target: 0, collider });
    });

    // The Light Crystal, floating above a stone pedestal under the skylight.
    const [lx, lz] = LIGHT_CRYSTAL;
    const ly = this.floor.heightAt(lx, lz);
    const pedestal = new Mesh(new CylinderGeometry(1.1, 1.5, 1.2, 10), new MeshStandardMaterial({ color: '#6a6078', roughness: 0.9 }));
    pedestal.position.set(lx, ly + 0.5, lz);
    const goldMat = glowMaterial(2.2);
    goldMat.color.set('#ffe08a');
    this.light = new Group();
    this.light.add(new Mesh(new OctahedronGeometry(0.75, 0).scale(1, 1.6, 1), goldMat));
    this.light.position.set(lx, ly + 2.6, lz);
    this.lightPos.copy(this.light.position);
    this.goldLight.position.set(lx, ly + 4, lz);
    this.group.add(pedestal, this.light, this.lantern, this.goldLight);
    colliders.addCylinder({ x: lx, z: lz, r: 1.6, top: ly + 1.2 });

    this.buildMouth(outside);
    this.group.visible = false;
  }

  /**
   * The entrance: a big arch (about 13 m wide, 9 m high, so the dragon fits) in a rock face on the
   * mountainside facing the meadow, with glowing crystals at its feet. Easy to spot from the air.
   */
  private buildMouth(outside: HeightField): void {
    const [cx, cz] = ALPINE.cave;
    let best = { x: cx, z: cz, score: -Infinity };
    for (let r = 0; r <= 48; r += 4) {
      for (let a = 0; a < TAU; a += 0.4) {
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const s = outside.slopeDegAt(x, z);
        const h = outside.heightAt(x, z);
        if (h < 30 || s < 14 || s > 30) continue;
        const score = -Math.abs(s - 22) - r * 0.25;
        if (score > best.score) best = { x, z, score };
      }
    }
    const n = outside.normalAt(best.x, best.z);
    this.mouthYaw = Math.atan2(n[0], n[2]);
    const fx = Math.sin(this.mouthYaw);
    const fz = Math.cos(this.mouthYaw);
    this.mouth.set(best.x, outside.heightAt(best.x, best.z), best.z);
    this.mouthOut.set(best.x + fx * 8, 0, best.z + fz * 8);
    this.mouthOut.y = outside.heightAt(this.mouthOut.x, this.mouthOut.z);
    const rock = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const rockCol = (_p: Vector3, nn: Vector3) => new Color('#7d7684').lerp(new Color('#5f8a3a'), Math.max(0, nn.y - 0.55) * 1.6);
    const W = 6.6;
    const H = 1.35;
    // A rock face sticking out of the slope behind the arch.
    const crag = new Mesh(colorize(transformed(blob(1, 3, 0.3, 17, true), M.at(0, 4, -24, 14, 11)), rockCol), rock);
    crag.scale.z = 0.8;
    // A short dark tunnel going in, so the opening looks deep from every side.
    const inside = new MeshBasicMaterial({ color: '#06040c', side: BackSide });
    const tunnel = new Mesh(new CylinderGeometry(W, W, 4.4, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), inside);
    tunnel.scale.y = H;
    tunnel.position.z = -2.1;
    // Its floor follows the slope, so the grass outside doesn't show through the opening.
    const back = outside.heightAt(this.mouth.x - fx * 4.4, this.mouth.z - fz * 4.4) - this.mouth.y;
    const floor = new Mesh(new PlaneGeometry(W * 2, Math.hypot(4.4, back)).rotateX(-Math.PI / 2 + Math.atan2(back, 4.4)), new MeshBasicMaterial({ color: '#06040c', side: DoubleSide }));
    floor.position.set(0, 0.75 + back / 2, -2.2);
    const arch = new Mesh(colorize(new TorusGeometry(W, 2.3, 12, 32, Math.PI), new Color('#6a6470')), rock);
    arch.scale.y = H;
    const dark = new Mesh(new CircleGeometry(W, 32, 0, Math.PI), new MeshBasicMaterial({ color: '#06040c' }));
    dark.scale.y = H;
    dark.position.z = -4.3;
    const glint = glowMaterial(1.3);
    glint.color.set('#8fd8ff');
    const glint2 = glowMaterial(1.3);
    glint2.color.set('#ff9fe0');
    this.mouthGroup.add(crag, arch, tunnel, floor, dark);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const c = new Mesh(crystalGeo(), k % 2 ? glint2 : glint);
        c.position.set(side * (W + 2.2 + (k % 3) * 0.7), -0.2, 1.2 + (k % 2) * 0.8);
        c.scale.setScalar(1 + (k % 3) * 0.6);
        c.rotation.z = side * (0.15 + k * 0.08);
        this.mouthGroup.add(c);
      }
    }
    this.mouthGroup.position.set(this.mouth.x, this.mouth.y - 0.7, this.mouth.z);
    this.mouthGroup.rotation.y = this.mouthYaw;
    arch.castShadow = true;
    crag.castShadow = true;
    const side = (k: number, back: number) => ({ x: this.mouth.x + Math.cos(this.mouthYaw) * k - fx * back, z: this.mouth.z - Math.sin(this.mouthYaw) * k - fz * back });
    for (const k of [-1, 1]) {
      const p = side(k * (W + 0.8), 0);
      this.colliders.addCylinder({ x: p.x, z: p.z, r: 2.4, top: this.mouth.y + 12 });
    }
    // The rock face stops low fliers going through the mountain beside the entrance.
    for (const k of [-1, 1]) {
      const p = side(k * 12, 6);
      this.colliders.addSphere({ x: p.x, y: this.mouth.y + 5, z: p.z, r: 8 });
    }
    const top = side(0, 7);
    this.colliders.addSphere({ x: top.x, y: this.mouth.y + 16, z: top.z, r: 8 });
  }

  /** The entrance as used by the fly-in and walk-in checks. */
  get mouthInfo(): { x: number; y: number; z: number; yaw: number } {
    return { x: this.mouth.x, y: this.mouth.y, z: this.mouth.z, yaw: this.mouthYaw };
  }

  wake(i: number, instant = false): void {
    const c = this.crystals[i];
    if (!c) return;
    c.target = 1;
    if (instant) c.awake = 1;
  }

  openGate(i: number, instant = false): void {
    const g = this.gates[i];
    if (!g) return;
    g.target = 1;
    if (instant) g.open = 1;
    const k = this.colliders.dynamic.indexOf(g.collider);
    if (k >= 0) this.colliders.dynamic.splice(k, 1);
  }

  takeLight(instant = false): void {
    this.lightTaken = instant ? 1 : Math.max(this.lightTaken, 0.001);
  }

  get lightGone(): boolean {
    return this.lightTaken > 0;
  }

  update(dt: number, time: number, lantern: Vector3): void {
    if (!this.group.visible) return;
    this.time = time;
    this.lantern.intensity = 30;
    this.lantern.position.set(lantern.x, lantern.y + 3.5, lantern.z);
    // Awake crystals fill their chambers with their own colour.
    for (const c of this.crystals) {
      c.awake = damp(c.awake, c.target, 1.5, dt);
      const pulse = 0.85 + 0.15 * Math.sin(time * 2 + c.pos.x);
      c.mat.emissiveIntensity = 0.08 + c.awake * 2.6 * pulse;
      c.group.scale.setScalar(1 + c.awake * 0.08 * Math.sin(time * 3));
      c.light.intensity = 150 * c.awake * pulse;
      (c.halo.material as SpriteMaterial).opacity = c.awake * 0.55 * pulse;
      c.halo.scale.setScalar(6 + 1.5 * Math.sin(time * 1.3 + c.pos.z));
    }
    this.goldLight.intensity = this.lightTaken > 0 ? 0 : 38 + 8 * Math.sin(time * 1.4);
    for (const g of this.gates) {
      g.open = damp(g.open, g.target, 1.2, dt);
      g.group.scale.set(1, Math.max(0.001, 1 - g.open), 1);
      g.group.visible = g.open < 0.98;
    }
    if (this.lightTaken > 0) this.lightTaken = Math.min(1, this.lightTaken + dt);
    this.light.visible = this.lightTaken < 0.99;
    this.light.rotation.y = time * 0.8;
    this.light.position.y = this.lightPos.y + Math.sin(time * 1.4) * 0.2 + this.lightTaken * 2;
    this.light.scale.setScalar(1 - this.lightTaken * 0.8);
    // Glowing fish swim slow circles in the lake.
    const f = this.lake.fish;
    for (let i = 0; i < f.count; i++) {
      const a = time * (0.15 + (i % 5) * 0.03) + i * 1.7;
      const rr = 3 + (i % 7) * 1.5;
      dummy.position.set(LAKE.at[0] + Math.cos(a) * rr, CAVE_Y + LAKE.level - 0.5 - (i % 3) * 0.3, LAKE.at[1] + Math.sin(a) * rr);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      f.setMatrixAt(i, dummy.matrix);
    }
    f.instanceMatrix.needsUpdate = true;
    this.lake.mat.uniforms.uTime.value = time;
  }

  /** Show the caves (and their two lights) or hide them. */
  setVisible(on: boolean): void {
    this.group.visible = on;
    if (!on) this.lantern.intensity = 0;
  }

  get t(): number {
    return this.time;
  }
}
