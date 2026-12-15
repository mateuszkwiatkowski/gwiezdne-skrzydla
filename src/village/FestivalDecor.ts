import { tintedGlowMaterial } from '../render/materials';
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
} from 'three';
import { rng, TAU } from '../core/math';
import type { HeightField } from '../world/Heightmap';
import { softDot } from '../render/materials';

const dummy = new Object3D();
const COLORS = ['#ff6a5a', '#ffb347', '#ffe066', '#7ad0ff', '#c58bff', '#7fe3a0'].map((c) => new Color(c));

function glow(): MeshStandardMaterial {
  return tintedGlowMaterial({ emissiveIntensity: 0.75, roughness: 0.6 });
}

/**
 * The lighthouse festival dressing: strings of coloured paper lanterns round the fire, warm light
 * on the dancers, and at the very end a few sky lanterns drifting up over the bay.
 */
export class FestivalDecor {
  readonly group = new Group();
  private lights: PointLight[] = [];
  private sky: Array<{ sprite: Sprite; lamp: Mesh; base: Vector3; speed: number; phase: number; t: number }> = [];
  private skyOn = false;
  private amount = 0;

  constructor(ground: HeightField, fire: Vector3) {
    this.group.name = 'festival';
    const r = rng(21);
    const posts = 7;
    const R = 8;
    const H = 3.6;
    const top: Vector3[] = [];
    const wood = new MeshStandardMaterial({ color: '#6e5038', roughness: 0.9 });
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * TAU + 0.3;
      const x = fire.x + Math.cos(a) * R;
      const z = fire.z + Math.sin(a) * R;
      const y = ground.heightAt(x, z);
      const post = new Mesh(new CylinderGeometry(0.07, 0.09, H, 6), wood);
      post.position.set(x, y + H / 2, z);
      this.group.add(post);
      top.push(new Vector3(x, y + H, z));
    }
    // Sagging strings between the posts (and a few across to the centre pole), with paper lanterns.
    const pole = new Mesh(new CylinderGeometry(0.09, 0.12, 6, 6), wood);
    const poleTop = new Vector3(fire.x + 0.01, fire.y + 6, fire.z + 4.5);
    pole.position.set(poleTop.x, fire.y + 3, poleTop.z);
    this.group.add(pole);
    const spans: Array<[Vector3, Vector3]> = [];
    for (let i = 0; i < posts; i++) spans.push([top[i], top[(i + 1) % posts]]);
    for (let i = 0; i < posts; i += 2) spans.push([top[i], poleTop]);
    const rope = new MeshStandardMaterial({ color: '#3a2e26', roughness: 1 });
    const lamps = new InstancedMesh(new SphereGeometry(0.17, 10, 8).scale(1, 1.25, 1), glow(), spans.length * 7);
    let n = 0;
    spans.forEach(([a, b], si) => {
      const sag = (t: number) => -Math.sin(t * Math.PI) * (0.6 + a.distanceTo(b) * 0.05);
      const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => a.clone().lerp(b, t).add(new Vector3(0, sag(t), 0)));
      this.group.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 12, 0.02, 4, false), rope));
      for (let k = 1; k <= 7; k++) {
        const t = k / 8;
        dummy.position.copy(a).lerp(b, t);
        dummy.position.y += sag(t) - 0.32;
        dummy.rotation.set(0, r() * TAU, 0);
        dummy.updateMatrix();
        lamps.setMatrixAt(n, dummy.matrix);
        lamps.setColorAt(n++, COLORS[(k + si) % COLORS.length].clone().offsetHSL(r() * 0.04, 0, 0));
      }
    });
    lamps.count = n;
    this.group.add(lamps);
    // A few soft coloured lights from the lanterns (cheap: three of them).
    for (let i = 0; i < 3; i++) {
      const l = new PointLight(COLORS[i * 2], 0, 22, 1.4);
      l.position.copy(top[i * 2]).y -= 0.6;
      this.group.add(l);
      this.lights.push(l);
    }
    // Sky lanterns: warm paper lamps that drift up and away over the bay.
    const lampMat = glow();
    for (let i = 0; i < 18; i++) {
      const base = new Vector3(fire.x + (r() - 0.5) * 24, fire.y + 1.5, fire.z + (r() - 0.5) * 24);
      const lamp = new Mesh(new CylinderGeometry(0.35, 0.25, 0.6, 8), lampMat);
      lamp.material = lampMat.clone();
      (lamp.material as MeshStandardMaterial).color.set(i % 3 === 0 ? '#ffd27a' : i % 3 === 1 ? '#ffb070' : '#ffe8a0');
      const sprite = new Sprite(new SpriteMaterial({ map: softDot(), color: '#ffc870', transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false }));
      sprite.scale.setScalar(2.4);
      lamp.visible = sprite.visible = false;
      this.group.add(lamp, sprite);
      this.sky.push({ sprite, lamp, base, speed: 1.4 + r() * 1.2, phase: r() * TAU, t: -r() * 8 });
    }
    this.group.visible = false;
  }

  /** Release the sky lanterns (the end of the festival conversation). */
  releaseSkyLanterns(): void {
    this.skyOn = true;
    for (const s of this.sky) s.t = -Math.random() * 6;
  }

  update(dt: number, time: number, on: boolean): void {
    this.amount += ((on ? 1 : 0) - this.amount) * Math.min(1, dt * 1.5);
    this.group.visible = this.amount > 0.01;
    if (!this.group.visible) {
      this.skyOn = false;
      return;
    }
    this.lights.forEach((l, i) => (l.intensity = this.amount * (28 + 4 * Math.sin(time * 2 + i))));
    for (const s of this.sky) {
      const show = this.skyOn && s.t >= 0;
      s.lamp.visible = s.sprite.visible = show;
      if (this.skyOn) s.t += dt;
      if (!show) continue;
      const y = s.base.y + s.t * s.speed;
      const x = s.base.x + Math.sin(s.t * 0.4 + s.phase) * 3 + s.t * 0.6;
      const z = s.base.z + Math.cos(s.t * 0.3 + s.phase) * 3 + s.t * 0.8;
      s.lamp.position.set(x, y, z);
      s.sprite.position.set(x, y, z);
      const fade = Math.max(0, 1 - s.t / 70);
      (s.sprite.material as SpriteMaterial).opacity = 0.6 * fade * (0.8 + 0.2 * Math.sin(time * 6 + s.phase));
      if (y > s.base.y + 140) s.t = 0;
    }
  }
}
