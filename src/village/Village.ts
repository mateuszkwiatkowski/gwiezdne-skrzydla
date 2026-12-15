import { tintedGlowMaterial } from '../render/materials';
import {
  AdditiveBlending,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Colliders } from '../world/Colliders';
import type { HeightField } from '../world/Heightmap';
import { boat, coop, fenceRing, firePit, hut, lantern, lighthouse, mergeAll, netRack, pier, place, type Piece } from './villageBuild';
import { FestivalDecor } from './FestivalDecor';
import { lighthouseSpot, VILLAGE, type Spot } from './villageLayout';

/**
 * The hidden fishing village: huts (some on stilts over the water), the pier, boats, nets,
 * lanterns, the pig pen and chicken coop, a fire pit for the festival, and the lighthouse
 * that the Light Crystal from the caves lights up again.
 */
export class Village {
  readonly group = new Group();
  readonly lighthouse: Spot;
  readonly lighthouseTop = new Vector3();
  readonly firePit = new Vector3();
  /** The harbour bell on a little gallows at the land end of the pier. */
  readonly bellPos = new Vector3();
  private bell = new Group();
  private bellSwing = 0;
  private glowMat: MeshStandardMaterial;
  private lamp: Mesh;
  private beam: Group;
  private flame: Mesh;
  private fireLight = new PointLight('#ffb060', 0, 30, 1.3);
  private lit = 0;
  private litTarget = 0;
  festival = false;
  /** A small fire to keep the dragon egg warm (no festival decorations). */
  warmFire = false;
  readonly decor: FestivalDecor;
  /** Set by the world: emits fire sparks while the festival is on. */
  onSparks: ((at: Vector3) => void) | null = null;
  private sparkTimer = 0;

  constructor(ground: HeightField, colliders: Colliders) {
    this.group.name = 'village';
    const H = (x: number, z: number) => ground.heightAt(x, z);
    const pieces: Piece[] = [];
    const V = VILLAGE;

    const addHut = (s: Spot & { stilts: boolean }, size = 1) => {
      // Lowest and highest ground under the footprint decide how tall the stilts are.
      let lo = Infinity;
      let hi = -Infinity;
      for (const [dx, dz] of [
        [-2, -2],
        [2, -2],
        [-2, 2],
        [2, 2],
        [0, 0],
      ]) {
        const h = Math.max(H(s.x + dx * size, s.z + dz * size), ground.waterAt(s.x, s.z) - 0.4);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      const lift = s.stilts ? Math.max(1.9, hi - lo + 1.6) : hi - lo + 0.9;
      pieces.push(place(hut(true, lift, size), s.x, lo, s.z, s.yaw));
      colliders.addCylinder({ x: s.x, z: s.z, r: 2.5 * size, top: lo + lift + 4 });
    };
    for (const h of V.houses) addHut(h, 1.3);
    for (const h of V.stiltHouses) addHut(h, 1.15);
    addHut(V.fisherHut, 1.05);

    const { from, to } = V.pier;
    const len = Math.hypot(to.x - from.x, to.z - from.z);
    const deck = Math.max(1.1, H(from.x, from.z) + 0.15);
    pieces.push(place(pier(len, deck), from.x, 0, from.z, Math.atan2(to.x - from.x, to.z - from.z)));
    this.buildBell(from.x + (to.x - from.x) * (4 / len) + Math.cos(from.yaw) * 1.6, deck, from.z + (to.z - from.z) * (4 / len) - Math.sin(from.yaw) * 1.6, from.yaw);

    const colors = ['#2f6f8f', '#c8402a', '#3a8a4a', '#e0a030'];
    V.boats.forEach((b, i) => {
      const y = b.afloat ? 0.15 : H(b.x, b.z) + 0.35;
      const p = boat(colors[i % colors.length]);
      pieces.push(place(p, b.x, y, b.z, b.yaw + (b.afloat ? Math.PI / 2 : 0.4)));
    });
    pieces.push(place(netRack(), V.nets.x, H(V.nets.x, V.nets.z), V.nets.z, V.nets.yaw + Math.PI / 2));
    this.firePit.set(V.firePit.x, H(V.firePit.x, V.firePit.z), V.firePit.z);
    pieces.push(place(firePit(), this.firePit.x, this.firePit.y, this.firePit.z, 0));
    const pen = V.pigPen;
    pieces.push(place(fenceRing(pen.r, 22, pen.yaw), pen.x, H(pen.x, pen.z), pen.z, 0));
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      if (Math.abs(Math.sin((a - pen.yaw) / 2)) < 0.12) continue;
      colliders.addCylinder({ x: pen.x + Math.cos(a) * pen.r, z: pen.z + Math.sin(a) * pen.r, r: 0.35, top: H(pen.x, pen.z) + 1.1 });
    }
    pieces.push(place(coop(), V.coop.x, H(V.coop.x, V.coop.z), V.coop.z, V.coop.yaw));
    for (const l of V.lanterns) pieces.push(place(lantern(), l.x, H(l.x, l.z), l.z, l.yaw + Math.PI / 2));

    this.lighthouse = lighthouseSpot(H, (x, z) => ground.slopeDegAt(x, z));
    const lh = this.lighthouse;
    const lhY = H(lh.x, lh.z) - 0.4;
    const tower = lighthouse();
    pieces.push(place(tower, lh.x, lhY, lh.z, lh.yaw));
    colliders.addCylinder({ x: lh.x, z: lh.z, r: 2.8, top: lhY + 17 });
    for (let k = 0; k < 4; k++) colliders.addSphere({ x: lh.x, y: lhY + 2 + k * 4, z: lh.z, r: 3 });
    this.lighthouseTop.set(lh.x, lhY + tower.lampY, lh.z);

    const merged = mergeAll(pieces);
    const solid = new Mesh(merged.solid!, new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    solid.castShadow = true;
    solid.receiveShadow = true;
    this.glowMat = tintedGlowMaterial({ vertexColors: true, roughness: 0.5, emissiveIntensity: 0.2 });
    const glow = new Mesh(merged.glow!, this.glowMat);
    this.group.add(solid, glow);

    // The lighthouse lamp and its slowly turning beams.
    this.lamp = new Mesh(new SphereGeometry(1.1, 16, 12), new MeshStandardMaterial({ color: '#c8d8e0', emissive: '#ffd070', emissiveIntensity: 0, roughness: 0.2 }));
    this.lamp.position.copy(this.lighthouseTop);
    const beamMat = new MeshBasicMaterial({ color: '#fff0b0', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    this.beam = new Group();
    this.beam.position.copy(this.lighthouseTop);
    for (const s of [1, -1]) {
      const cone = new Mesh(new ConeGeometry(9, 70, 16, 1, true).translate(0, -35, 0).rotateZ((s * Math.PI) / 2), beamMat);
      this.beam.add(cone);
    }
    // A cosy flame for the festival.
    this.flame = new Mesh(new ConeGeometry(0.55, 1.6, 10, 1, true).translate(0, 0.8, 0), new MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.flame.position.copy(this.firePit);
    this.fireLight.position.copy(this.firePit).y += 1.6;
    this.group.add(this.lamp, this.beam, this.flame, this.fireLight);
    this.decor = new FestivalDecor(ground, this.firePit);
    this.group.add(this.decor.group);
  }

  private buildBell(x: number, y: number, z: number, yaw: number): void {
    const wood = new MeshStandardMaterial({ color: '#6e5038', roughness: 0.9 });
    const brass = new MeshStandardMaterial({ color: '#d8a838', roughness: 0.3, metalness: 0.7 });
    const frame = new Group();
    for (const s of [-0.7, 0.7]) {
      const post = new Mesh(new CylinderGeometry(0.09, 0.11, 2.8, 6), wood);
      post.position.set(s, 1.4, 0);
      frame.add(post);
    }
    const beam = new Mesh(new CylinderGeometry(0.08, 0.08, 1.7, 6).rotateZ(Math.PI / 2), wood);
    beam.position.y = 2.75;
    const cup = new Mesh(new CylinderGeometry(0.16, 0.42, 0.6, 14, 1, true), brass);
    cup.position.y = -0.4;
    const top = new Mesh(new SphereGeometry(0.17, 10, 6), brass);
    top.position.y = -0.1;
    this.bell.add(cup, top);
    this.bell.position.y = 2.7;
    frame.add(beam, this.bell);
    frame.position.set(x, y, z);
    frame.rotation.y = yaw;
    frame.traverse((o) => (o.castShadow = true));
    this.group.add(frame);
    this.bellPos.set(x, y + 2.3, z);
  }

  /** Swing the bell (the sound is played by the caller). */
  ringBell(): void {
    this.bellSwing = 1;
  }

  /** Light (or not) the lighthouse. */
  setLit(on: boolean, instant = false): void {
    this.litTarget = on ? 1 : 0;
    if (instant) this.lit = this.litTarget;
  }

  update(dt: number, time: number, nightGlow: number, cam: Vector3): void {
    const near = cam.distanceTo(this.lighthouseTop) < 900;
    this.group.visible = near;
    if (!near) return;
    this.lit += (this.litTarget - this.lit) * Math.min(1, dt * 0.8);
    this.bellSwing = Math.max(0, this.bellSwing - dt * 0.4);
    this.bell.rotation.x = Math.sin(time * 5) * 0.5 * this.bellSwing;
    // Windows and lanterns glow in the evening, and brightly during the festival.
    this.glowMat.emissiveIntensity = Math.max(0.15, nightGlow * 1.2) * (this.festival ? 3 : 1);
    (this.lamp.material as MeshStandardMaterial).emissiveIntensity = this.lit * (1.6 + 0.4 * Math.sin(time * 3));
    this.beam.rotation.y = time * 0.5;
    (this.beam.children[0] as Mesh).visible = this.lit > 0.01;
    (this.beam.children[1] as Mesh).visible = this.lit > 0.01;
    ((this.beam.children[0] as Mesh).material as MeshBasicMaterial).opacity = this.lit * (0.08 + nightGlow * 0.14);
    const f = this.flame.material as MeshBasicMaterial;
    const fire = this.festival || this.warmFire;
    f.opacity = fire ? 0.75 : 0;
    this.fireLight.intensity = fire ? (this.festival ? 160 : 70) + Math.sin(time * 13) * 20 + Math.sin(time * 7.1) * 12 : 0;
    this.decor.update(dt, time, this.festival);
    if (fire) {
      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0) {
        this.sparkTimer = 0.25 + Math.random() * 0.3;
        this.onSparks?.(this.firePit.clone().setY(this.firePit.y + 1.2));
      }
    }
    this.flame.scale.set(1 + Math.sin(time * 11) * 0.08, 1 + Math.sin(time * 7.3) * 0.15, 1 + Math.cos(time * 9) * 0.08);
  }
}
