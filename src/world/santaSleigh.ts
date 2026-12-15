/**
 * Santa's sleigh, built from simple shapes like the rest of the winter things: a red sleigh with
 * golden runners and a lantern, a sack of presents, a round, white-bearded Santa who waves, and
 * four reindeer galloping through the air with little golden bells. Our own storybook design.
 * Model space: faces +Z (reindeer in front), Y up, metres.
 */
import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  BoxGeometry,
  type Object3D,
} from 'three';
import { glowMat } from './winterDecor';

/** Slightly self-lit, so the colours read against the night sky. */
function suit(color: string, glow = 0.18, rough = 0.6): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, emissive: color, emissiveIntensity: glow });
}

interface Reindeer {
  root: Group;
  legs: { pivot: Group; phase: number }[];
  head: Group;
  phase: number;
}

function reindeer(phase: number): Reindeer {
  const root = new Group();
  const coat = suit('#8a5a34', 0.14, 0.8);
  const belly = suit('#d8b08a', 0.14, 0.8);
  const hoof = suit('#2a1e18', 0.05);
  const antler = suit('#e8d8b8', 0.2, 0.5);
  const body = new Mesh(new CapsuleGeometry(0.32, 0.8, 4, 10), coat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 1.05;
  const chest = new Mesh(new SphereGeometry(0.28, 10, 8), belly);
  chest.position.set(0, 0.98, 0.42);
  chest.scale.set(0.9, 0.8, 0.7);
  root.add(body, chest);
  // Neck and head on a pivot, nodding in time with the gallop.
  const head = new Group();
  head.position.set(0, 1.35, 0.55);
  const neck = new Mesh(new CylinderGeometry(0.12, 0.17, 0.55, 8), coat);
  neck.position.set(0, 0.18, 0.05);
  neck.rotation.x = 0.5;
  const skull = new Mesh(new SphereGeometry(0.19, 10, 8), coat);
  skull.position.set(0, 0.45, 0.22);
  const snout = new Mesh(new CapsuleGeometry(0.1, 0.18, 4, 8), belly);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.4, 0.42);
  const nose = new Mesh(new SphereGeometry(0.055, 8, 6), suit('#3a2a26', 0.05));
  nose.position.set(0, 0.42, 0.55);
  head.add(neck, skull, snout, nose);
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.035, 6, 5), suit('#101018', 0));
    eye.position.set(s * 0.1, 0.52, 0.36);
    const ear = new Mesh(new ConeGeometry(0.05, 0.16, 6), coat);
    ear.position.set(s * 0.15, 0.58, 0.14);
    ear.rotation.z = -s * 1.1;
    // Branching antlers.
    const a = new Group();
    a.position.set(s * 0.08, 0.6, 0.16);
    const beam = new Mesh(new CylinderGeometry(0.025, 0.035, 0.45, 5), antler);
    beam.position.set(s * 0.1, 0.18, -0.04);
    beam.rotation.z = -s * 0.5;
    a.add(beam);
    for (const [h, l] of [
      [0.12, 0.2],
      [0.26, 0.18],
      [0.38, 0.14],
    ]) {
      const tine = new Mesh(new CylinderGeometry(0.015, 0.025, l, 4), antler);
      tine.position.set(s * (0.05 + h * 0.45), h + 0.05, 0.03);
      tine.rotation.set(0.6, 0, s * 0.3);
      a.add(tine);
    }
    head.add(eye, ear, a);
  }
  root.add(head);
  // A collar with a little golden bell.
  const collar = new Mesh(new TorusGeometry(0.17, 0.035, 6, 14), suit('#b8322e', 0.2));
  collar.position.set(0, 1.34, 0.6);
  collar.rotation.x = 1.1;
  const bell = new Mesh(new SphereGeometry(0.07, 8, 6), glowMat(0.9));
  (bell.material as MeshStandardMaterial).color.set('#ffd34a');
  bell.position.set(0, 1.18, 0.72);
  root.add(collar, bell);
  const tail = new Mesh(new SphereGeometry(0.09, 6, 5), belly);
  tail.position.set(0, 1.15, -0.72);
  root.add(tail);
  const legs: Reindeer['legs'] = [];
  for (const [x, z, ph] of [
    [-0.18, 0.38, 0],
    [0.18, 0.38, 0.4],
    [-0.18, -0.38, Math.PI],
    [0.18, -0.38, Math.PI + 0.4],
  ]) {
    const pivot = new Group();
    pivot.position.set(x, 0.92, z);
    const leg = new Mesh(new CylinderGeometry(0.05, 0.065, 0.78, 6), coat);
    leg.position.y = -0.39;
    const h = new Mesh(new CylinderGeometry(0.07, 0.07, 0.08, 6), hoof);
    h.position.y = -0.8;
    pivot.add(leg, h);
    root.add(pivot);
    legs.push({ pivot, phase: ph });
  }
  root.traverse((o) => (o.castShadow = true));
  return { root, legs, head, phase };
}

export class SantaSleigh {
  readonly root = new Group();
  private deer: Reindeer[] = [];
  private arm: Group;
  private santa: Group;
  private time = 0;
  /** 0..1 how hard Santa waves (he always waves a little). */
  wave = 0.3;

  constructor() {
    this.root.name = 'santa-sleigh';
    const model = new Group();
    model.scale.setScalar(2.4);
    this.root.add(model);
    const red = suit('#c8282c', 0.22, 0.5);
    const gold = suit('#e8b84a', 0.3, 0.3);
    const wood = suit('#5a2a1e', 0.08);
    // The sleigh: a deep tub with a curled front and back, on two golden runners.
    const sleigh = new Group();
    const tub = new Mesh(new BoxGeometry(1.3, 0.55, 2.0), red);
    tub.position.y = 0.75;
    const back = new Mesh(new BoxGeometry(1.3, 0.75, 0.25), red);
    back.position.set(0, 1.15, -0.95);
    const seat = new Mesh(new BoxGeometry(1.15, 0.12, 0.7), wood);
    seat.position.set(0, 1.03, -0.45);
    const curl = new Mesh(new TorusGeometry(0.32, 0.12, 8, 16, Math.PI * 1.3), red);
    curl.position.set(0, 1.0, 1.0);
    curl.rotation.set(0, Math.PI / 2, 0.4);
    sleigh.add(tub, back, seat, curl);
    for (const s of [-1, 1]) {
      const trim = new Mesh(new BoxGeometry(0.06, 0.08, 2.0), gold);
      trim.position.set(s * 0.66, 1.04, 0);
      const runner = new Mesh(new BoxGeometry(0.07, 0.06, 2.4), gold);
      runner.position.set(s * 0.55, 0.12, 0.05);
      const tip = new Mesh(new TorusGeometry(0.22, 0.035, 6, 12, Math.PI), gold);
      tip.position.set(s * 0.55, 0.34, 1.25);
      tip.rotation.y = Math.PI / 2;
      sleigh.add(trim, runner, tip);
      for (const z of [-0.7, 0.6]) {
        const strut = new Mesh(new CylinderGeometry(0.03, 0.03, 0.4, 5), gold);
        strut.position.set(s * 0.55, 0.32, z);
        sleigh.add(strut);
      }
    }
    // A lantern at the front so the sleigh twinkles in the dark.
    const lantern = new Mesh(new SphereGeometry(0.11, 10, 8), glowMat(2.2));
    (lantern.material as MeshStandardMaterial).color.set('#ffd880');
    lantern.position.set(0.5, 1.35, 1.05);
    sleigh.add(lantern);
    // A sack of presents behind Santa, with a few parcels peeking out.
    const sack = new Mesh(new SphereGeometry(0.5, 12, 10), suit('#8a6a48', 0.12, 0.9));
    sack.scale.set(1, 1.15, 0.9);
    sack.position.set(0, 1.45, -0.62);
    const tie = new Mesh(new TorusGeometry(0.14, 0.04, 6, 12), suit('#d8b048', 0.2));
    tie.position.set(0, 1.98, -0.62);
    tie.rotation.x = Math.PI / 2;
    sleigh.add(sack, tie);
    for (const [x, c] of [
      [-0.18, '#4ab0e0'],
      [0.16, '#7ad070'],
    ] as const) {
      const p = new Mesh(new BoxGeometry(0.24, 0.24, 0.24), suit(c, 0.2));
      p.position.set(x, 2.08, -0.6);
      p.rotation.y = x * 3;
      sleigh.add(p);
    }
    model.add(sleigh);

    // Santa: round red coat with white trim, a black belt, a white beard and a pompom hat.
    const santa = new Group();
    santa.position.set(0, 1.05, -0.25);
    const fur = suit('#f4f0ea', 0.25, 0.9);
    const skin = suit('#f2c4a2', 0.15, 0.7);
    const body = new Mesh(new SphereGeometry(0.42, 14, 12), red);
    body.scale.set(1, 1.05, 0.9);
    body.position.y = 0.42;
    const belt = new Mesh(new TorusGeometry(0.39, 0.05, 6, 18), suit('#1e1a1a', 0.05));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.36;
    const buckle = new Mesh(new BoxGeometry(0.14, 0.1, 0.04), gold);
    buckle.position.set(0, 0.36, 0.39);
    const head = new Mesh(new SphereGeometry(0.22, 14, 12), skin);
    head.position.y = 0.95;
    const beard = new Mesh(new SphereGeometry(0.22, 12, 10), fur);
    beard.scale.set(1, 1.15, 0.7);
    beard.position.set(0, 0.8, 0.1);
    const nose = new Mesh(new SphereGeometry(0.05, 8, 6), suit('#e89a88', 0.15));
    nose.position.set(0, 0.96, 0.21);
    const hat = new Mesh(new ConeGeometry(0.21, 0.42, 12), red);
    hat.position.set(0, 1.3, -0.04);
    hat.rotation.x = -0.35;
    const brim = new Mesh(new TorusGeometry(0.2, 0.06, 6, 16), fur);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 1.1;
    const pompom = new Mesh(new SphereGeometry(0.07, 8, 6), fur);
    pompom.position.set(0, 1.48, -0.18);
    santa.add(body, belt, buckle, head, beard, nose, hat, brim, pompom);
    for (const s of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.025, 6, 5), suit('#101018', 0));
      eye.position.set(s * 0.075, 1.0, 0.19);
      santa.add(eye);
    }
    const coatTrim = new Mesh(new BoxGeometry(0.1, 0.62, 0.05), fur);
    coatTrim.position.set(0, 0.45, 0.38);
    santa.add(coatTrim);
    // The left arm holds the reins; the right one waves.
    const left = new Mesh(new CapsuleGeometry(0.08, 0.35, 4, 8), red);
    left.position.set(-0.4, 0.5, 0.2);
    left.rotation.set(1.1, 0, 0.3);
    santa.add(left);
    this.arm = new Group();
    this.arm.position.set(0.38, 0.62, 0);
    const upper = new Mesh(new CapsuleGeometry(0.08, 0.38, 4, 8), red);
    upper.position.y = 0.24;
    const mitten = new Mesh(new SphereGeometry(0.09, 8, 6), suit('#2e6a3a', 0.15));
    mitten.position.y = 0.52;
    const cuff = new Mesh(new TorusGeometry(0.08, 0.035, 6, 10), fur);
    cuff.position.y = 0.42;
    cuff.rotation.x = Math.PI / 2;
    this.arm.add(upper, cuff, mitten);
    santa.add(this.arm);
    this.santa = santa;
    model.add(santa);

    // Four reindeer in two pairs, harnessed to the sleigh.
    const harness = suit('#b8322e', 0.15);
    for (let i = 0; i < 4; i++) {
      const d = reindeer(i * 0.7);
      const pair = Math.floor(i / 2);
      d.root.position.set(i % 2 ? 0.55 : -0.55, 0.2 + pair * 0.15, 2.7 + pair * 2.1);
      model.add(d.root);
      this.deer.push(d);
    }
    for (const s of [-1, 1]) {
      const rein = new Mesh(new CylinderGeometry(0.02, 0.02, 4.6, 4), harness);
      rein.rotation.x = Math.PI / 2 - 0.05;
      rein.position.set(s * 0.45, 1.25, 3.1);
      model.add(rein);
    }
    model.traverse((o: Object3D) => (o.castShadow = true));
  }

  /** Lantern-lit sleigh position for photos and the arrow. */
  get position() {
    return this.root.position;
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    // Reindeer gallop through the air, each a little out of step; heads nod along.
    for (const d of this.deer) {
      const g = t * 7 + d.phase;
      for (const l of d.legs) l.pivot.rotation.x = Math.sin(g + l.phase) * 0.7;
      d.head.rotation.x = Math.sin(g * 1 + 0.6) * 0.12;
      d.root.position.y = (d.root.userData.baseY ??= d.root.position.y) + Math.sin(g) * 0.12;
    }
    // Santa bobs on the bumpy sky road and waves.
    this.santa.rotation.z = Math.sin(t * 2.3) * 0.05;
    this.arm.rotation.z = -0.9 - this.wave * (0.6 + 0.5 * Math.sin(t * 9));
  }
}
