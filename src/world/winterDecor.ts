import { tintedGlowMaterial } from '../render/materials';
/** Winter things built from simple shapes: a Christmas tree with lights, gifts, a snowman, scarves. */
import {
  BufferAttribute,
  CanvasTexture,
  SRGBColorSpace,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  BoxGeometry,
} from 'three';
import { rng, TAU } from '../core/math';

const dummy = new Object3D();

/** Emissive tinted by the instance/diffuse colour (one material for many coloured lights). */
export function glowMat(intensity = 1.2): MeshStandardMaterial {
  return tintedGlowMaterial({ emissiveIntensity: intensity, roughness: 0.5 });
}

const LIGHT_COLORS = ['#ff5a5a', '#ffd34a', '#5ad2ff', '#7dff8a', '#ff8ad8'].map((c) => new Color(c));

/** A fir with snow on its tiers, a golden star and twinkling lights (two sets blinking in turn). */
export function christmasTree(height = 7): { group: Group; lights: MeshStandardMaterial[] } {
  const g = new Group();
  const needles = new MeshStandardMaterial({ color: '#1f5a34', roughness: 0.85, flatShading: true });
  const snow = new MeshStandardMaterial({ color: '#eef4ff', roughness: 0.9, flatShading: true });
  const trunk = new Mesh(new CylinderGeometry(0.22, 0.3, height * 0.2, 7), new MeshStandardMaterial({ color: '#5a3a24', roughness: 0.9 }));
  trunk.position.y = height * 0.1;
  g.add(trunk);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers;
    const r = (1 - k * 0.72) * height * 0.32;
    const h = height * 0.34;
    const y = height * (0.18 + k * 0.62);
    const cone = new Mesh(new ConeGeometry(r, h, 9), needles);
    cone.position.y = y + h / 2;
    const cap = new Mesh(new ConeGeometry(r * 0.62, h * 0.32, 9), snow);
    cap.position.y = y + h * 0.84;
    g.add(cone, cap);
  }
  const star = new Mesh(new OctahedronGeometry(height * 0.07), glowMat(2.2));
  (star.material as MeshStandardMaterial).color.set('#ffd34a');
  star.position.y = height * 1.02;
  star.scale.set(1, 1.3, 0.5);
  g.add(star);
  const mats = [glowMat(1.6), glowMat(1.6)];
  const r = rng(7);
  for (let s = 0; s < 2; s++) {
    const n = 22;
    const lights = new InstancedMesh(new SphereGeometry(height * 0.025, 6, 4), mats[s], n);
    for (let i = 0; i < n; i++) {
      const t = (i + s * 0.5) / n;
      const y = height * (0.22 + t * 0.72);
      const rad = (1 - t * 0.8) * height * 0.3 * 0.92;
      const ang = t * TAU * 3.5 + s * 1.3 + r() * 0.3;
      dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      dummy.updateMatrix();
      lights.setMatrixAt(i, dummy.matrix);
      lights.setColorAt(i, LIGHT_COLORS[(i + s * 2) % LIGHT_COLORS.length]);
    }
    g.add(lights);
  }
  g.traverse((o) => (o.castShadow = true));
  return { group: g, lights: mats };
}

/** A wrapped present in the dragon's colours, with a ribbon and a bow. */
export function giftBox(paper: string, ribbon: string, size = 0.7): Group {
  const g = new Group();
  const pm = new MeshStandardMaterial({ color: paper, roughness: 0.55 });
  const rm = new MeshStandardMaterial({ color: ribbon, roughness: 0.35, metalness: 0.1 });
  const box = new Mesh(new BoxGeometry(size, size * 0.8, size), pm);
  box.position.y = size * 0.4;
  const b1 = new Mesh(new BoxGeometry(size * 1.02, size * 0.82, size * 0.16), rm);
  b1.position.y = size * 0.4;
  const b2 = new Mesh(new BoxGeometry(size * 0.16, size * 0.82, size * 1.02), rm);
  b2.position.y = size * 0.4;
  g.add(box, b1, b2);
  for (const s of [-1, 1]) {
    const loop = new Mesh(new TorusGeometry(size * 0.17, size * 0.05, 6, 12), rm);
    loop.position.set(s * size * 0.15, size * 0.88, 0);
    loop.rotation.set(0, Math.PI / 2, s * 0.6);
    g.add(loop);
  }
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** A snowman in parts, so it can be built ball by ball (0..4: three balls, then the face and scarf). */
export class Snowman {
  readonly group = new Group();
  private balls: Mesh[] = [];
  private face = new Group();
  private shown = [0, 0, 0, 0];
  private want = 0;

  constructor() {
    const snow = new MeshStandardMaterial({ color: '#f2f6ff', roughness: 0.9 });
    const sizes = [0.75, 0.55, 0.38];
    let y = 0;
    for (const r of sizes) {
      const b = new Mesh(new IcosahedronGeometry(r, 2), snow);
      b.position.y = y + r * 0.9;
      y += r * 1.65;
      b.scale.setScalar(0.001);
      b.castShadow = true;
      this.balls.push(b);
      this.group.add(b);
    }
    const coal = new MeshStandardMaterial({ color: '#1a1a22', roughness: 0.6 });
    const head = this.balls[2].position.y;
    for (const s of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.05, 6, 4), coal);
      eye.position.set(s * 0.13, head + 0.1, 0.33);
      this.face.add(eye);
      const arm = new Mesh(new CylinderGeometry(0.025, 0.035, 0.9, 5), new MeshStandardMaterial({ color: '#5a3a24' }));
      arm.position.set(s * 0.75, this.balls[1].position.y + 0.15, 0);
      arm.rotation.z = s * -1.0;
      this.face.add(arm);
    }
    const nose = new Mesh(new ConeGeometry(0.06, 0.32, 8), new MeshStandardMaterial({ color: '#ff8a1e', roughness: 0.6 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, head, 0.48);
    const scarf = new Mesh(new TorusGeometry(0.33, 0.08, 6, 16), new MeshStandardMaterial({ color: '#e0383e', roughness: 0.8 }));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = head - 0.3;
    const hat = new Mesh(new CylinderGeometry(0.22, 0.24, 0.32, 10), coal);
    hat.position.y = head + 0.42;
    const brim = new Mesh(new CylinderGeometry(0.36, 0.36, 0.04, 12), coal);
    brim.position.y = head + 0.27;
    this.face.add(nose, scarf, hat, brim);
    this.face.visible = false;
    this.group.add(this.face);
  }

  /** How far it's built: 0 nothing, 1..3 balls, 4 finished. */
  set progress(n: number) {
    this.want = Math.max(0, Math.min(4, n));
  }

  get progress(): number {
    return this.want;
  }

  update(dt: number): void {
    for (let i = 0; i < 3; i++) {
      const t = this.want > i ? 1 : 0;
      this.shown[i] += (t - this.shown[i]) * Math.min(1, dt * 4);
      this.balls[i].scale.setScalar(Math.max(0.001, this.shown[i]));
    }
    this.face.visible = this.want >= 4;
  }
}

/** A knitted scarf for a dragon's neck, in two stripes of the dragon's colours. */
export function scarf(a: string, b: string): Group {
  const g = new Group();
  const ma = new MeshStandardMaterial({ color: a, roughness: 0.9 });
  const mb = new MeshStandardMaterial({ color: b, roughness: 0.9 });
  const ring = new Mesh(new TorusGeometry(0.36, 0.12, 8, 18), ma);
  // Two stripes and a little knot.
  const stripe = new Mesh(new TorusGeometry(0.36, 0.126, 8, 18, TAU * 0.12), mb);
  const stripe2 = stripe.clone();
  stripe2.rotation.z = Math.PI;
  const knot = new Mesh(new SphereGeometry(0.11, 8, 6), mb);
  knot.position.set(0.38, 0.08, 0);
  g.add(ring, stripe, stripe2, knot);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** A speckled dragon egg (cream with soft coloured spots) and a twig nest around it. */
export function dragonEgg(spot: string): { egg: Mesh; nest: Mesh } {
  const geo = new SphereGeometry(0.3, 20, 14);
  geo.scale(1, 1.32, 1);
  geo.translate(0, 0.38, 0);
  const pos = geo.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  const base = new Color('#fff4dc');
  const sp = new Color(spot);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 23 + y * 7) * Math.sin(z * 19 - y * 11) + Math.sin(y * 31 + x * 13) * 0.5;
    c.copy(base).lerp(sp, n > 0.55 ? 0.85 : 0);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(cols, 3));
  const egg = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: '#ffb060', emissiveIntensity: 0 }));
  egg.castShadow = true;
  const nest = new Mesh(new TorusGeometry(0.48, 0.16, 6, 14), new MeshStandardMaterial({ color: '#8a6440', roughness: 1, flatShading: true }));
  nest.rotation.x = Math.PI / 2;
  nest.position.y = 0.12;
  nest.scale.z = 0.7;
  nest.castShadow = true;
  return { egg, nest };
}

/** A little wooden signpost with an emoji painted on a round board (games' meeting points). */
export function signpost(emoji: string): Group {
  const g = new Group();
  const wood = new MeshStandardMaterial({ color: '#8a6440', roughness: 0.9 });
  const post = new Mesh(new CylinderGeometry(0.08, 0.1, 1.9, 6), wood);
  post.position.y = 0.95;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4e2c0';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 70);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  // The cylinder's cap UVs come out a quarter turn off once the board is stood upright.
  tex.center.set(0.5, 0.5);
  tex.rotation = Math.PI / 2;
  const face = new MeshStandardMaterial({ map: tex, roughness: 0.8 });
  const board = new Mesh(new CylinderGeometry(0.45, 0.45, 0.08, 24), [wood, face, face]);
  board.rotation.x = Math.PI / 2;
  board.position.set(0, 1.85, 0.14);
  g.add(post, board);
  g.traverse((o) => (o.castShadow = true));
  return g;
}
