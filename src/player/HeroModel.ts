import {
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector2,
} from 'three';
import { clamp, damp, lerp } from '../core/math';
import { HERO_LOOK, type HumanLook } from './looks';

export interface HeroPose {
  walk: number; // 0..1 blend of walk cycle
  speed: number; // m/s, drives cadence
  reach: number; // 0..1 right arm reaching forward
  pet: number; // 0..1 petting motion
  carry: number; // 0..1 holding something in front
  ride: number; // 0..1 sitting on the dragon
  wave: number; // 0..1 happy wave
  jump: number; // 0..1 airborne tuck
}

function mat(color: string, rough = 0.75): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: new Color(color), roughness: rough, metalness: 0 });
}

/**
 * Builds a soft, rounded figure from lathe/capsule shapes, facing +Z. The girl by default
 * (a child of ~1.15 m); with another look also her friend, the fisherman and the villagers.
 */
export class HeroModel {
  readonly root = new Group();
  readonly hand = new Object3D(); // attach point for carried items (right hand)
  private hips = new Group();
  private torso = new Group();
  /** The head (hats and the like are added to it). */
  readonly head = new Group();
  private armL = new Group();
  private armR = new Group();
  private foreR = new Group();
  private legL = new Group();
  private legR = new Group();
  private braidL = new Group();
  private braidR = new Group();
  private phase = 0;
  private t = 0;
  private braidSwing = 0;

  constructor(readonly look: HumanLook = HERO_LOOK) {
    const L = look;
    const skin = mat(L.skin, 0.6);
    const tunic = mat(L.top, 0.8);
    const tunicDark = mat(L.topDark, 0.85);
    const scarf = mat(L.scarf, 0.8);
    const hair = mat(L.hair, 0.55);
    const boots = mat(L.boots, 0.7);
    const leggings = mat(L.legs, 0.85);
    const eye = mat('#2a1c14', 0.3);
    const white = new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 });
    const blush = new MeshStandardMaterial({ color: '#f39a9a', roughness: 0.8, transparent: true, opacity: 0.55 });

    const shadow = (m: Mesh) => {
      m.castShadow = true;
      return m;
    };

    this.root.add(this.hips);
    this.hips.position.y = 0.52;

    // Legs (pivot at the hip).
    for (const [leg, side] of [
      [this.legL, 1],
      [this.legR, -1],
    ] as const) {
      leg.position.set(0.075 * side, 0, 0);
      const thigh = shadow(new Mesh(new CapsuleGeometry(0.058, 0.3, 4, 10), leggings));
      thigh.position.y = -0.2;
      const boot = shadow(new Mesh(new CapsuleGeometry(0.068, 0.12, 4, 10), boots));
      boot.position.set(0, -0.44, 0.02);
      const toe = shadow(new Mesh(new SphereGeometry(0.07, 12, 8), boots));
      toe.scale.set(1, 0.7, 1.4);
      toe.position.set(0, -0.49, 0.06);
      leg.add(thigh, boot, toe);
      this.hips.add(leg);
    }

    // Torso: a flared tunic made with a lathe profile.
    this.hips.add(this.torso);
    const tunicProfile = [
      [0.0, -0.12],
      [0.2, -0.13],
      [0.19, -0.05],
      [0.15, 0.1],
      [0.13, 0.25],
      [0.12, 0.34],
      [0.07, 0.4],
      [0.0, 0.41],
    ].map(([x, y]) => new Vector2(x, y));
    const body = shadow(new Mesh(new LatheGeometry(tunicProfile, 20), tunic));
    body.scale.set(1, 1, 0.82);
    this.torso.add(body);
    const belt = new Mesh(new CapsuleGeometry(0.14, 0.0, 4, 16), tunicDark);
    belt.scale.set(1.02, 0.18, 0.86);
    belt.position.y = 0.08;
    this.torso.add(belt);
    const scarfMesh = shadow(new Mesh(new CapsuleGeometry(0.1, 0.0, 4, 16), scarf));
    scarfMesh.scale.set(1.05, 0.45, 0.95);
    scarfMesh.position.y = 0.38;
    const scarfTail = new Mesh(new CapsuleGeometry(0.035, 0.16, 4, 8), scarf);
    scarfTail.position.set(0.07, 0.28, 0.1);
    scarfTail.rotation.z = 0.2;
    this.torso.add(scarfMesh, scarfTail);

    // Arms (pivot at the shoulder).
    for (const [arm, side] of [
      [this.armL, 1],
      [this.armR, -1],
    ] as const) {
      arm.position.set(0.15 * side, 0.33, 0);
      const upper = shadow(new Mesh(new CapsuleGeometry(0.045, 0.16, 4, 8), tunic));
      upper.position.y = -0.1;
      arm.add(upper);
      const fore = arm === this.armR ? this.foreR : new Group();
      fore.position.y = -0.2;
      const lower = shadow(new Mesh(new CapsuleGeometry(0.04, 0.12, 4, 8), skin));
      lower.position.y = -0.08;
      const handMesh = new Mesh(new SphereGeometry(0.048, 10, 8), skin);
      handMesh.position.y = -0.18;
      fore.add(lower, handMesh);
      if (arm === this.armR) {
        this.hand.position.set(0, -0.2, 0.04);
        fore.add(this.hand);
      }
      arm.add(fore);
      this.torso.add(arm);
    }

    // Head.
    this.head.position.y = 0.43;
    this.torso.add(this.head);
    const skull = shadow(new Mesh(new SphereGeometry(0.17, 24, 18), skin));
    skull.scale.set(1, 1.02, 0.95);
    skull.position.y = 0.17;
    this.head.add(skull);
    if (L.hairStyle !== 'bald') {
      const hairCap = shadow(new Mesh(new SphereGeometry(0.182, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hair));
      hairCap.position.set(0, 0.19, -0.012);
      hairCap.rotation.x = -0.32;
      this.head.add(hairCap);
      const fringe = new Mesh(new SphereGeometry(0.1, 16, 10), hair);
      fringe.scale.set(1.5, 0.5, 0.7);
      fringe.position.set(0.02, 0.29, 0.1);
      fringe.rotation.z = 0.15;
      this.head.add(fringe);
    }
    if (L.hairStyle === 'bun') {
      const bun = shadow(new Mesh(new SphereGeometry(0.075, 14, 10), hair));
      bun.position.set(0, 0.32, -0.1);
      this.head.add(bun);
    }
    this.addExtras(L, hair);
    const braids: Array<readonly [Group, number]> =
      L.hairStyle === 'braids'
        ? [
            [this.braidL, 1],
            [this.braidR, -1],
          ]
        : L.hairStyle === 'ponytail'
          ? [[this.braidL, 0]]
          : [];
    for (const [braid, side] of braids) {
      braid.position.set(0.15 * side, side === 0 ? 0.24 : 0.14, side === 0 ? -0.16 : -0.06);
      for (let i = 0; i < 4; i++) {
        const b = shadow(new Mesh(new SphereGeometry(0.05 - i * 0.006, 10, 8), hair));
        b.position.set(0.01 * side * i, -0.07 * i, -0.012 * i);
        braid.add(b);
      }
      const tie = new Mesh(new SphereGeometry(0.03, 8, 6), scarf);
      tie.position.set(0.03 * side, -0.27, -0.04);
      braid.add(tie);
      this.head.add(braid);
    }
    for (const side of [1, -1]) {
      const e = new Mesh(new SphereGeometry(0.026, 12, 10), eye);
      e.scale.set(0.85, 1.15, 0.5);
      e.position.set(0.062 * side, 0.18, 0.152);
      const glint = new Mesh(new SphereGeometry(0.008, 6, 6), white);
      glint.position.set(0.068 * side, 0.195, 0.165);
      const cheek = new Mesh(new SphereGeometry(0.03, 10, 8), blush);
      cheek.scale.set(1.2, 0.7, 0.4);
      cheek.position.set(0.095 * side, 0.13, 0.14);
      this.head.add(e, glint, cheek);
    }
    const nose = new Mesh(new SphereGeometry(0.018, 8, 6), skin);
    nose.position.set(0, 0.145, 0.166);
    this.head.add(nose);
    const smile = new Mesh(new CapsuleGeometry(0.006, 0.035, 2, 6), mat('#b2564a', 0.6));
    smile.rotation.z = Math.PI / 2;
    smile.position.set(0, 0.105, 0.158);
    this.head.add(smile);

    if (L.adult) {
      // Grown-ups: a smaller head for the body and a slightly longer torso.
      this.head.scale.setScalar(0.8);
      this.torso.scale.y = 1.08;
    }
    this.root.scale.setScalar(L.height);
    this.root.traverse((o) => {
      o.userData.noCollide = true;
    });
  }

  /** Beard, hats and aprons. */
  private addExtras(L: HumanLook, hair: MeshStandardMaterial): void {
    if (L.beard) {
      const b = mat(L.beard, 0.9);
      const beard = new Mesh(new SphereGeometry(0.12, 16, 12), b);
      beard.scale.set(1.05, 0.85, 0.75);
      beard.position.set(0, 0.06, 0.08);
      const moustache = new Mesh(new CapsuleGeometry(0.022, 0.08, 4, 8), b);
      moustache.rotation.z = Math.PI / 2;
      moustache.position.set(0, 0.12, 0.165);
      this.head.add(beard, moustache);
    }
    if (L.hat) {
      const m = mat(L.hat.color, 0.6);
      const hat = new Group();
      if (L.hat.kind === 'fisher') {
        const dome = new Mesh(new SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
        const brim = new Mesh(new CylinderGeometry(0.29, 0.31, 0.02, 20), m);
        brim.scale.set(1, 1, 1.15);
        brim.position.set(0, 0, -0.04);
        brim.rotation.x = -0.12;
        hat.add(dome, brim);
        hat.position.set(0, 0.24, -0.01);
      } else if (L.hat.kind === 'straw') {
        const crown = new Mesh(new CylinderGeometry(0.15, 0.18, 0.13, 16), m);
        crown.position.y = 0.06;
        const brim = new Mesh(new CylinderGeometry(0.36, 0.36, 0.015, 24), m);
        const band = new Mesh(new CylinderGeometry(0.182, 0.182, 0.035, 16), hair);
        band.position.y = 0.02;
        hat.add(crown, brim, band);
        hat.position.set(0, 0.29, 0);
      } else {
        const dome = new Mesh(new SphereGeometry(0.19, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
        const visor = new Mesh(new CylinderGeometry(0.12, 0.12, 0.015, 16, 1, false, -Math.PI / 2, Math.PI), m);
        visor.position.set(0, 0.0, 0.14);
        visor.scale.set(1, 1, 1.1);
        hat.add(dome, visor);
        hat.position.set(0, 0.25, 0);
      }
      hat.traverse((o) => (o.castShadow = true));
      this.head.add(hat);
    }
    if (L.apron) {
      const apron = new Mesh(new CapsuleGeometry(0.12, 0.18, 4, 12), mat(L.apron, 0.9));
      apron.scale.set(1.05, 1, 0.25);
      apron.position.set(0, 0.02, 0.12);
      this.torso.add(apron);
    }
  }

  /** Procedural animation. `dt` in seconds. */
  update(dt: number, p: HeroPose): void {
    this.t += dt;
    const cadence = lerp(1.6, 3.2, clamp(p.speed / 4.5, 0, 1));
    this.phase += dt * cadence * Math.PI * 2 * (p.walk > 0.01 ? 1 : 0.3);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const w = p.walk * (1 - p.ride);
    const breath = Math.sin(this.t * 2.2) * 0.012;

    // Walk cycle.
    const stride = lerp(0.45, 0.75, clamp(p.speed / 4.5, 0, 1)) * w;
    this.legL.rotation.x = s * stride;
    this.legR.rotation.x = -s * stride;
    this.hips.position.y = 0.52 + Math.abs(c) * 0.035 * w + breath * 0.3;
    this.torso.rotation.x = 0.06 * w + 0.04 * Math.abs(s) * w;
    this.torso.rotation.y = s * 0.08 * w;

    // Arms: swing, then layered actions.
    let lx = -s * 0.5 * w;
    let lz = 0.12;
    let rx = s * 0.5 * w;
    let rz = -0.12;
    let foreR = -0.2 * w;
    if (p.carry > 0) {
      lx = lerp(lx, -1.0, p.carry);
      rx = lerp(rx, -1.0, p.carry);
      lz = lerp(lz, -0.25, p.carry);
      rz = lerp(rz, 0.25, p.carry);
      foreR = lerp(foreR, -0.6, p.carry);
    }
    if (p.reach > 0) {
      rx = lerp(rx, -1.35, p.reach);
      rz = lerp(rz, 0.05, p.reach);
      foreR = lerp(foreR, -0.15, p.reach);
    }
    if (p.pet > 0) {
      const stroke = Math.sin(this.t * 4.5);
      rx = lerp(rx, -1.55 + stroke * 0.12, p.pet);
      rz = lerp(rz, 0.15 + stroke * 0.1, p.pet);
      foreR = lerp(foreR, -0.35 + stroke * 0.2, p.pet);
    }
    if (p.wave > 0) {
      lx = lerp(lx, -0.3, p.wave);
      lz = lerp(lz, 2.6 + Math.sin(this.t * 9) * 0.3, p.wave);
    }
    if (p.ride > 0) {
      // Seated, holding on to the dragon's neck.
      lx = lerp(lx, -0.9, p.ride);
      rx = lerp(rx, -0.9, p.ride);
      lz = lerp(lz, -0.15, p.ride);
      rz = lerp(rz, 0.15, p.ride);
      this.legL.rotation.x = lerp(this.legL.rotation.x, -1.25, p.ride);
      this.legR.rotation.x = lerp(this.legR.rotation.x, -1.25, p.ride);
      this.legL.rotation.z = lerp(0, 0.55, p.ride);
      this.legR.rotation.z = lerp(0, -0.55, p.ride);
      this.torso.rotation.x = lerp(this.torso.rotation.x, 0.25, p.ride);
    } else {
      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
    }
    if (p.jump > 0) {
      this.legL.rotation.x = lerp(this.legL.rotation.x, -0.6, p.jump);
      this.legR.rotation.x = lerp(this.legR.rotation.x, -0.3, p.jump);
      lz = lerp(lz, 0.9, p.jump);
      rz = lerp(rz, -0.9, p.jump);
    }
    this.armL.rotation.set(lx, 0, lz);
    this.armR.rotation.set(rx, 0, rz);
    this.foreR.rotation.x = foreR;

    // Head bob and braids with a bit of lag.
    this.head.rotation.x = -0.05 * w + breath;
    this.braidSwing = damp(this.braidSwing, -s * 0.25 * w + (p.ride > 0.5 ? 0.4 : 0), 6, dt);
    this.braidL.rotation.set(0.15 + Math.abs(this.braidSwing) * 0.5, 0, 0.1 + this.braidSwing * 0.3);
    this.braidR.rotation.set(0.15 + Math.abs(this.braidSwing) * 0.5, 0, -0.1 + this.braidSwing * 0.3);
  }
}
