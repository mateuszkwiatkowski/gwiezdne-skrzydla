import { softDot, tintedGlowMaterial } from '../render/materials';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { rng, TAU } from '../core/math';
import { merge, colorize, M } from './geometry';
import type { Heightmap } from './Heightmap';
import { POI } from './island';


const dummy = new Object3D();

/** Butterflies, sea birds, fireflies, pollen motes and the sparkle that marks goals. */
export class Life {
  readonly group = new Group();
  private butterflies: InstancedMesh;
  private bfData: Array<{ c: Vector3; r: number; ph: number; sp: number; h: number }> = [];
  private birds: InstancedMesh;
  private birdData: Array<{ c: Vector3; r: number; ph: number; sp: number; h: number }> = [];
  private fireflies: Points;
  private ffBase: Float32Array;
  private motes: Points;
  private moteBase: Float32Array;
  private sparkle: Points;
  private sparkleBase: Float32Array;
  readonly sparkleTarget = new Vector3();
  sparkleOn = false;
  private glowMat: MeshStandardMaterial;
  private ffMat: PointsMaterial;

  constructor(
    private hm: Heightmap,
    particleAmount: number,
  ) {
    const r = rng(77);
    const dot = softDot();

    // Butterflies: two-quad wings flapping, wandering in the valley and glade.
    const wing = new PlaneGeometry(0.16, 0.12).translate(0.08, 0, 0);
    const wing2 = wing.clone().scale(-1, 1, 1);
    const bfGeo = merge([wing.rotateX(-Math.PI / 2), wing2.rotateX(-Math.PI / 2)]);
    this.butterflies = new InstancedMesh(
      bfGeo,
      new MeshStandardMaterial({ color: '#ffffff', side: DoubleSide, roughness: 0.6, emissive: '#221100' }),
      40,
    );
    const palette = ['#ffcf3f', '#ff8fb0', '#8fd0ff', '#ffffff', '#ffa040'];
    for (let i = 0; i < 40; i++) {
      const inGlade = i < 8;
      const cx = inGlade ? POI.glade[0] + (r() - 0.5) * 50 : (r() - 0.5) * 300;
      const cz = inGlade ? POI.glade[1] + (r() - 0.5) * 50 : 60 + (r() - 0.5) * 300;
      this.bfData.push({ c: new Vector3(cx, 0, cz), r: 2 + r() * 5, ph: r() * TAU, sp: 0.3 + r() * 0.4, h: 0.6 + r() * 1.5 });
      this.butterflies.setColorAt(i, new Color(palette[i % palette.length]));
    }
    this.butterflies.frustumCulled = false;
    this.group.add(this.butterflies);

    // Sea birds: simple gliding "V" shapes circling over the beach and the cliffs.
    const birdGeo = colorize(
      merge([
        new PlaneGeometry(0.9, 0.22).translate(0.45, 0, 0).rotateX(-Math.PI / 2).rotateZ(0.25),
        new PlaneGeometry(0.9, 0.22).translate(-0.45, 0, 0).rotateX(-Math.PI / 2).rotateZ(-0.25),
        new SphereGeometry(0.1, 6, 4).scale(1, 0.8, 2.5),
      ]),
      new Color('#f4f4f4'),
    );
    this.birds = new InstancedMesh(birdGeo, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }), 14);
    for (let i = 0; i < 14; i++) {
      const site = i % 2 === 0 ? new Vector3(0, 0, 380) : new Vector3(300, 0, -330);
      this.birdData.push({ c: site.add(new Vector3((r() - 0.5) * 80, 0, (r() - 0.5) * 80)), r: 25 + r() * 40, ph: r() * TAU, sp: 0.12 + r() * 0.1, h: 30 + r() * 40 });
    }
    this.birds.frustumCulled = false;
    this.group.add(this.birds);

    // Glowing mushrooms and flowers in the hidden glade.
    // Glow in the plant's own colour rather than white.
    this.glowMat = tintedGlowMaterial({ vertexColors: true, emissiveIntensity: 0.6, roughness: 0.4 });
    const shroom = merge([
      colorize(new CylinderGeometry(0.05, 0.07, 0.3, 6).translate(0, 0.15, 0), new Color('#e8f0e0')),
      colorize(new SphereGeometry(0.18, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.28, 0), new Color('#60e8d0')),
    ]);
    const bell = merge([
      colorize(new CylinderGeometry(0.015, 0.015, 0.6, 4).translate(0, 0.3, 0), new Color('#5a9a50')),
      colorize(new ConeGeometry(0.12, 0.2, 7, 1, true).rotateX(Math.PI).translate(0, 0.62, 0), new Color('#c080ff')),
    ]);
    for (const [geo, count, spread] of [
      [shroom, 70, 40],
      [bell, 90, 44],
    ] as Array<[BufferGeometry, number, number]>) {
      const im = new InstancedMesh(geo, this.glowMat, count);
      for (let i = 0; i < count; i++) {
        const a = r() * TAU;
        const d = Math.sqrt(r()) * spread;
        const x = POI.glade[0] + Math.cos(a) * d;
        const z = POI.glade[1] + Math.sin(a) * d;
        const s = 0.7 + r() * 1.6;
        im.setMatrixAt(i, M.at(x, hm.heightAt(x, z) - 0.02, z, s, s, 0, r() * TAU));
      }
      im.castShadow = false;
      im.computeBoundingSphere();
      this.group.add(im);
    }

    // Fireflies over the glade.
    const nf = Math.floor(160 * particleAmount + 40);
    this.ffBase = new Float32Array(nf * 3);
    for (let i = 0; i < nf; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * 48;
      const x = POI.glade[0] + Math.cos(a) * d;
      const z = POI.glade[1] + Math.sin(a) * d;
      this.ffBase.set([x, hm.heightAt(x, z) + 0.4 + r() * 3, z], i * 3);
    }
    this.ffMat = new PointsMaterial({ color: '#c8ff80', size: 0.35, map: dot, transparent: true, depthWrite: false, blending: AdditiveBlending });
    this.fireflies = this.points(this.ffBase, this.ffMat);

    // Pollen / dust motes that drift around the camera.
    const nm = Math.floor(120 * particleAmount);
    this.moteBase = new Float32Array(nm * 3);
    for (let i = 0; i < nm; i++) this.moteBase.set([(r() - 0.5) * 60, r() * 25, (r() - 0.5) * 60], i * 3);
    this.motes = this.points(
      this.moteBase,
      new PointsMaterial({ color: '#fff6d8', size: 0.06, map: dot, transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending }),
    );

    // Goal sparkle: a gentle swirl of golden dots above whatever we want to point at.
    const ns = 40;
    this.sparkleBase = new Float32Array(ns * 3);
    for (let i = 0; i < ns; i++) this.sparkleBase.set([r() * TAU, r() * 2.2, 0.3 + r() * 0.5], i * 3);
    this.sparkle = this.points(
      new Float32Array(ns * 3),
      new PointsMaterial({ color: '#ffd76a', size: 0.32, map: dot, transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
  }

  private points(base: Float32Array, mat: PointsMaterial): Points {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(base.slice(), 3));
    const p = new Points(g, mat);
    p.frustumCulled = false;
    this.group.add(p);
    return p;
  }

  update(dt: number, time: number, cam: Vector3, glow: number): void {
    void dt;
    // Butterflies.
    for (let i = 0; i < this.bfData.length; i++) {
      const b = this.bfData[i];
      const t = time * b.sp + b.ph;
      const x = b.c.x + Math.cos(t) * b.r + Math.sin(t * 2.3) * 1.2;
      const z = b.c.z + Math.sin(t * 0.8) * b.r;
      const y = this.hm.heightAt(x, z) + b.h + Math.sin(t * 3.1) * 0.4;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -t + Math.PI / 2, 0);
      const flap = Math.abs(Math.sin(time * 14 + b.ph * 5));
      dummy.scale.set(0.2 + flap * 0.8, 1, 1);
      dummy.updateMatrix();
      this.butterflies.setMatrixAt(i, dummy.matrix);
    }
    this.butterflies.instanceMatrix.needsUpdate = true;
    // Birds.
    for (let i = 0; i < this.birdData.length; i++) {
      const b = this.birdData[i];
      const t = time * b.sp + b.ph;
      dummy.position.set(b.c.x + Math.cos(t) * b.r, b.h + Math.sin(t * 2) * 3, b.c.z + Math.sin(t) * b.r);
      dummy.rotation.set(0, -t, 0.25);
      const flap = Math.sin(time * 5 + b.ph * 3) * 0.3 * (Math.sin(time * 0.5 + i) > 0.3 ? 1 : 0.1);
      dummy.scale.set(1, 1 + flap, 1);
      dummy.updateMatrix();
      this.birds.setMatrixAt(i, dummy.matrix);
    }
    this.birds.instanceMatrix.needsUpdate = true;

    // Fireflies wander.
    const fp = this.fireflies.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < fp.count; i++) {
      const ph = i * 1.7;
      fp.setXYZ(
        i,
        this.ffBase[i * 3] + Math.sin(time * 0.4 + ph) * 1.5,
        this.ffBase[i * 3 + 1] + Math.sin(time * 0.9 + ph * 2) * 0.6,
        this.ffBase[i * 3 + 2] + Math.cos(time * 0.35 + ph) * 1.5,
      );
    }
    fp.needsUpdate = true;
    this.ffMat.opacity = 0.35 + glow * 0.5;
    this.ffMat.size = 0.25 + glow * 0.2;
    this.glowMat.emissiveIntensity = 0.25 + glow * 0.9;

    // Motes wrap around the camera.
    const mp = this.motes.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < mp.count; i++) {
      const bx = this.moteBase[i * 3] + Math.sin(time * 0.2 + i) * 2;
      const by = this.moteBase[i * 3 + 1] + Math.sin(time * 0.3 + i * 0.7);
      const bz = this.moteBase[i * 3 + 2] + time * 0.4;
      const wrap = (v: number, c: number) => c + ((((v - c) % 60) + 90) % 60) - 30;
      mp.setXYZ(i, wrap(bx, cam.x), cam.y - 8 + ((by % 25) + 25) % 25, wrap(bz, cam.z));
    }
    mp.needsUpdate = true;
    this.motes.visible = cam.y < 140;
    // Sunlit dust by day; at night it would bloom into sparkles, so it fades almost away.
    (this.motes.material as PointsMaterial).opacity = 0.45 * (1 - 0.85 * Math.min(1, Math.max(0, (glow - 0.5) / 0.8)));

    // Goal sparkle.
    this.sparkle.visible = this.sparkleOn;
    if (this.sparkleOn) {
      const sp = this.sparkle.geometry.getAttribute('position') as BufferAttribute;
      const c = this.sparkleTarget;
      for (let i = 0; i < sp.count; i++) {
        const a = this.sparkleBase[i * 3] + time * 1.5;
        const h = (this.sparkleBase[i * 3 + 1] + time * 0.6) % 2.2;
        const rad = this.sparkleBase[i * 3 + 2] * (1 - h / 3);
        sp.setXYZ(i, c.x + Math.cos(a) * rad, c.y + 0.3 + h, c.z + Math.sin(a) * rad);
      }
      sp.needsUpdate = true;
    }
  }
}

