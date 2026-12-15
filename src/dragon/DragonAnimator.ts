import { Vector3 } from 'three';
import { clamp, damp, lerp, makeSpring, smoothstep, springStep, type Spring } from '../core/math';
import type { DragonMaterialControls } from './DragonMaterials';
import type { DragonPoser } from './DragonPoser';

/** Everything the animator needs per frame. Gameplay writes targets; the animator smooths them. */
export interface PoseTargets {
  sit: number; // 0..1
  lie: number; // 0..1
  walkSpeed: number; // m/s along the ground
  lookYaw: number; // radians, model space, 0 = straight ahead
  lookPitch: number; // radians, positive = up
  lookWeight: number; // 0..1
  reach: number; // 0..1 stretch the neck forward (sniffing the hand)
  tilt: number; // -1..1 curious head tilt
  mood: number; // 0 shy .. 1 happy
  shy: number; // 0..1 ears back, lean away
  eyesClosed: number; // 0..1
  jaw: number; // 0..1
  wingsOpen: number; // 0..1
  flap: number; // 0..1 flap strength
  flying: number; // 0..1 flight posture (legs tucked)
  bank: number; // radians (body roll, applied by the actor) – used for wing asymmetry
  turnRate: number; // rad/s yaw rate, bends the tail and neck into turns
  crouch: number; // 0..1 ready to jump
  hop: number; // 0..1 happy hop phase driver
  purr: number; // 0..1
  headDown: number; // 0..1 nose to the ground (eating, sniffing)
  wag: number; // 0..1 tail wag
}

export function createPoseTargets(): PoseTargets {
  return {
    sit: 0,
    lie: 1,
    walkSpeed: 0,
    lookYaw: 0,
    lookPitch: 0,
    lookWeight: 0,
    reach: 0,
    tilt: 0,
    mood: 0.3,
    shy: 0,
    eyesClosed: 0,
    jaw: 0,
    wingsOpen: 0,
    flap: 0,
    flying: 0,
    bank: 0,
    turnRate: 0,
    crouch: 0,
    hop: 0,
    purr: 0,
    headDown: 0,
    wag: 0,
  };
}

type Springs = { [K in keyof PoseTargets]: Spring };

/** Converts smoothed pose parameters into bone rotations, with breathing, blinking and gait. */
export class DragonAnimator {
  readonly targets = createPoseTargets();
  private s: Springs;
  private t = 0;
  private gait = 0;
  private flapPhase = 0;
  private blinkTimer = 2;
  private blink = 0;
  private tailLag: Spring[] = [];
  private earTwitch = 0;
  private earTwitchTimer = 3;
  /** Folded-wing pose (radians). Tunable at runtime for model swaps. */
  fold = { droop: 0.5, sweep: 1.3, roll: 0.9, pitch: 0.0, fore: 2.5, foreRoll: 0.0, f1: 2.5, f2: 2.3, f3: 1.9 };
  /** Exposed so the actor can bob the body with the wing beat. */
  flapLift = 0;
  /** Strong downstroke happened this frame (for whoosh sounds). */
  downbeat = false;

  constructor(
    private poser: DragonPoser,
    private mats: DragonMaterialControls,
  ) {
    const s = {} as Springs;
    for (const k of Object.keys(this.targets) as (keyof PoseTargets)[]) s[k] = makeSpring(this.targets[k]);
    this.s = s;
    for (let i = 0; i < poser.tail.length; i++) this.tailLag.push(makeSpring(0));
  }

  /** Jump straight to the targets (no blending), e.g. after loading. */
  snap(): void {
    for (const k of Object.keys(this.targets) as (keyof PoseTargets)[]) {
      this.s[k].value = this.targets[k];
      this.s[k].velocity = 0;
    }
  }

  private sp(k: keyof PoseTargets, stiff: number, dt: number, damping = 1): number {
    return springStep(this.s[k], this.targets[k], stiff, damping, dt);
  }

  update(dt: number): void {
    this.t += dt;
    const t = this.t;
    const P = this.poser;
    const sit = this.sp('sit', 18, dt);
    const lie = this.sp('lie', 10, dt);
    const walk = this.sp('walkSpeed', 30, dt);
    const lookW = this.sp('lookWeight', 20, dt);
    const yaw = this.sp('lookYaw', 40, dt, 0.9) * lookW;
    const pitch = this.sp('lookPitch', 40, dt, 0.9) * lookW;
    const reach = this.sp('reach', 14, dt);
    const tilt = this.sp('tilt', 22, dt, 0.7);
    const mood = this.sp('mood', 8, dt);
    const shy = this.sp('shy', 30, dt);
    const closed = this.sp('eyesClosed', 30, dt);
    const jaw = this.sp('jaw', 160, dt, 0.8);
    const wings = this.sp('wingsOpen', 22, dt, 0.85);
    const flapAmt = this.sp('flap', 20, dt);
    const flying = this.sp('flying', 10, dt);
    const bank = this.sp('bank', 30, dt);
    const turn = this.sp('turnRate', 20, dt);
    const crouch = this.sp('crouch', 40, dt);
    const purr = this.sp('purr', 20, dt);
    const headDown = this.sp('headDown', 40, dt, 0.85);
    const wag = this.sp('wag', 20, dt);
    const hop = this.targets.hop;
    const ground = 1 - flying;

    P.begin();

    // --- breathing & body ---------------------------------------------------
    const breathRate = lerp(1.2, 2.2, flying) + purr * 0.5;
    const breath = Math.sin(t * breathRate);
    P.scale('chest', 1 + breath * 0.018 + purr * Math.sin(t * 52) * 0.004);
    P.rotX('chest', breath * 0.012);

    // --- gait (trot) --------------------------------------------------------
    const gaitAmt = clamp(walk / 2.2, 0, 1) * ground * (1 - lie);
    this.gait += dt * lerp(0.9, 2.4, clamp(walk / 4, 0, 1)) * (gaitAmt > 0.01 ? 1 : 0);
    const g = this.gait * Math.PI * 2;
    const swing = 0.55 * gaitAmt;
    const legs: Array<[string, number]> = [
      ['L', 0],
      ['R', Math.PI],
    ];
    for (const [side, off] of legs) {
      const sf = Math.sin(g + off);
      const sb = Math.sin(g + off + Math.PI);
      const liftF = Math.max(0, Math.cos(g + off)) * gaitAmt;
      const liftB = Math.max(0, Math.cos(g + off + Math.PI)) * gaitAmt;
      const s = side as 'L' | 'R';
      P.rotX(`upperarm_${s}`, -sf * swing);
      P.rotX(`forearm_${s}`, liftF * 0.7);
      P.rotX(`hand_${s}`, -liftF * 0.5);
      P.rotX(`thigh_${s}`, -sb * swing * 0.9);
      P.rotX(`shin_${s}`, -liftB * 0.5);
      P.rotX(`foot_${s}`, liftB * 0.5);
    }
    const bob = Math.abs(Math.sin(g)) * 0.04 * gaitAmt;
    P.rotY('chest', Math.sin(g) * 0.05 * gaitAmt);
    P.rotY('hips', -Math.sin(g) * 0.04 * gaitAmt);

    // --- stance: sit / lie / crouch / hop -----------------------------------
    const hopY = Math.max(0, Math.sin(hop * Math.PI * 2)) * 0.35 * (hop > 0 && hop < 1 ? 1 : 0);
    const hipsY = -0.26 * sit - 0.5 * lie - 0.18 * crouch + bob + hopY + this.flapLift;
    P.offset('hips', 0, hipsY, -0.05 * sit);
    const sitPitch = -0.32 * sit * ground;
    P.rotX('hips', sitPitch + 0.12 * crouch + lie * 0.04);
    for (const s of ['L', 'R'] as const) {
      const sgn = s === 'L' ? 1 : -1;
      // Sitting: hind legs fold forward under the body, front legs stay upright.
      P.rotX(`thigh_${s}`, -sitPitch - 0.9 * sit * ground - 0.7 * lie);
      P.rotX(`shin_${s}`, 1.5 * sit * ground + 1.9 * lie);
      P.rotX(`foot_${s}`, -0.7 * sit * ground - 1.1 * lie);
      P.rotX(`shoulder_${s}`, -sitPitch * 0.85);
      // Lying: front legs stretched forward, paws on the ground.
      P.rotX(`upperarm_${s}`, -1.25 * lie + 0.35 * crouch);
      P.rotX(`forearm_${s}`, 0.35 * lie - 0.6 * crouch);
      P.rotX(`hand_${s}`, 0.95 * lie);
      P.rotZ(`upperarm_${s}`, -0.12 * lie * sgn);
      // Flight: legs tucked back.
      P.rotX(`upperarm_${s}`, 1.0 * flying);
      P.rotX(`forearm_${s}`, -0.9 * flying);
      P.rotX(`thigh_${s}`, 0.9 * flying);
      P.rotX(`shin_${s}`, 0.6 * flying);
      P.rotX(`foot_${s}`, 0.4 * flying);
    }

    // --- neck & head --------------------------------------------------------
    // Positive rotX tips the head down. Distribute look over the neck chain.
    const restPitch = -0.1 * ground + 0.25 * flying; // flying: neck stretched forward
    const down = headDown * 0.9;
    const neckYaw = clamp(yaw, -1.2, 1.2) + turn * 0.25 * flying;
    const neckPitch = clamp(-pitch, -0.6, 0.8);
    P.rotX('neck1', restPitch * 0.6 + neckPitch * 0.25 + down * 0.5 + lie * 0.45 - reach * 0.15 + shy * -0.15 + sit * 0.18);
    P.rotX('neck2', restPitch * 0.4 + neckPitch * 0.3 + down * 0.4 + lie * 0.25 - reach * 0.2);
    P.rotX('head', neckPitch * 0.45 - down * 0.2 - lie * 0.55 + reach * 0.25 + shy * 0.15 + sit * 0.2);
    P.rotY('neck1', neckYaw * 0.3);
    P.rotY('neck2', neckYaw * 0.35);
    P.rotY('head', neckYaw * 0.35);
    // Curious tilt alternates sides; a little idle sway keeps it alive.
    const idleSway = Math.sin(t * 0.7) * 0.04 + Math.sin(t * 0.31) * 0.03;
    P.rotZ('head', tilt * 0.42 + idleSway * ground);
    P.rotY('head', idleSway * 0.5 * ground);
    P.rotX('jaw', jaw * 0.38 + purr * 0.01 * Math.sin(t * 40));

    // Eyes follow the look direction a little further than the head.
    const eyeYaw = clamp(yaw * 0.25, -0.3, 0.3);
    const eyePitch = clamp(-pitch * 0.2, -0.2, 0.2);
    P.rotY('eye_L', eyeYaw);
    P.rotY('eye_R', eyeYaw);
    P.rotX('eye_L', eyePitch);
    P.rotX('eye_R', eyePitch);

    // Blinking: quick close/open at random intervals, or held shut when content.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 1;
      this.blinkTimer = 2 + Math.random() * 4 + (Math.random() < 0.2 ? -1.6 : 0); // occasional double blink
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    const blinkAmt = Math.sin(this.blink * Math.PI);
    const lid = Math.max(blinkAmt, closed * 0.92, lie * 0.25 * (1 - mood));
    this.applyLid('L', lid);
    this.applyLid('R', lid);

    // Ears: perk with interest and joy, flatten when shy, flutter in flight.
    this.earTwitchTimer -= dt;
    if (this.earTwitchTimer < 0) {
      this.earTwitch = 1;
      this.earTwitchTimer = 2 + Math.random() * 5;
    }
    this.earTwitch = Math.max(0, this.earTwitch - dt * 4);
    const perk = lerp(0.1, 0.45, mood) - shy * 0.8 - flying * 0.5;
    for (const s of ['L', 'R'] as const) {
      const sgn = s === 'L' ? 1 : -1;
      const tw = s === 'L' ? Math.sin(this.earTwitch * Math.PI) * 0.3 : 0;
      P.rotZ(`ear_${s}`, sgn * (perk + tw + Math.sin(t * 13) * 0.04 * flying));
      P.rotY(`ear_${s}`, sgn * (-shy * 0.4 + 0.1 * Math.sin(t * 0.9 + sgn)));
    }

    // --- wings --------------------------------------------------------------
    this.downbeat = false;
    const flapRate = lerp(1.6, 2.4, flapAmt);
    const prev = Math.sin(this.flapPhase);
    this.flapPhase += dt * flapRate * Math.PI * 2 * (flapAmt > 0.02 || wings > 0.5 ? 1 : 0);
    const ph = this.flapPhase;
    // Asymmetric stroke: faster, stronger downstroke.
    const stroke = Math.sin(ph) + 0.25 * Math.sin(2 * ph);
    if (prev > 0.3 && Math.sin(ph) <= 0.3 && flapAmt > 0.2) this.downbeat = true;
    this.flapLift = -stroke * 0.06 * flapAmt * flying;
    const glideDihedral = 0.08 * flying * (1 - flapAmt);
    for (const s of ['L', 'R'] as const) {
      const sgn = s === 'L' ? 1 : -1;
      const fold = 1 - wings;
      // Banking: the inside wing lifts, the outside wing drops a touch.
      const bankLift = -bank * sgn * 0.35 * wings;
      const flap = stroke * 0.75 * flapAmt * wings;
      const lag = Math.sin(ph - 0.7) * 0.45 * flapAmt * wings;
      // Folded: arm lowered along the flank and swept back, forearm forward, fingers back,
      // then the whole wing rolled so the membrane hangs against the side of the body.
      const F = this.fold;
      P.rotZ(`wing1_${s}`, sgn * -fold * F.droop);
      P.rotY(`wing1_${s}`, sgn * fold * F.sweep);
      P.rotZ(`wing1_${s}`, sgn * (fold * F.roll + flap + glideDihedral + bankLift + crouch * 0.4 * wings));
      P.rotX(`wing1_${s}`, fold * F.pitch);
      P.rotY(`wing2_${s}`, sgn * -fold * F.fore);
      P.rotZ(`wing2_${s}`, sgn * (lag + fold * F.foreRoll));
      P.rotY(`wingf1_${s}`, sgn * fold * F.f1);
      P.rotY(`wingf2_${s}`, sgn * fold * F.f2);
      P.rotY(`wingf3_${s}`, sgn * fold * F.f3);
      P.rotZ(`wingf1_${s}`, sgn * lag * 0.6);
      P.rotZ(`wingf2_${s}`, sgn * lag * 0.5);
      // Idle: a soft shiver of the folded wings.
      P.rotZ(`wing1_${s}`, sgn * Math.sin(t * 1.3 + sgn) * 0.02 * fold);
    }

    // --- tail ---------------------------------------------------------------
    const n = P.tail.length;
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1);
      const lagTarget = -turn * 0.18 * (0.4 + k);
      const lagged = springStep(this.tailLag[i], lagTarget, lerp(30, 9, k), 0.6, dt);
      const sway = Math.sin(t * 1.1 - k * 2.5) * 0.06 * (0.3 + k) * ground;
      const wagA = Math.sin(t * 9 - k * 3.2) * 0.22 * wag * (0.2 + k);
      P.tailRot(i, 'y', lagged + sway + wagA);
      // Ground: tail rests on the ground; flight: straight and slightly raised; lying: curled.
      const droop = (0.05 + 0.04 * k) * ground * (1 - lie) - 0.02 * flying + sit * 0.06;
      P.tailRot(i, 'x', droop);
      P.tailRot(i, 'y', lie * 0.16 * smoothstep(0.2, 1, k));
      P.tailRot(i, 'z', bank * 0.04 * flying);
    }

    P.commit();

    // --- material controls --------------------------------------------------
    this.mats.pupil.value = damp(this.mats.pupil.value, clamp(0.35 + mood * 0.55 - shy * 0.3, 0, 1), 4, dt);
    this.mats.happy.value = damp(this.mats.happy.value, mood, 3, dt);
  }

  private applyLid(side: 'L' | 'R', amount: number): void {
    // Close by rolling the lid shell forward/down over the eye, around the eye's sideways axis.
    const P = this.poser;
    const role = side === 'L' ? 'lid_L' : 'lid_R';
    if (!P.has(role)) return;
    const gaze = P.restAxis(role, lidGaze);
    lidAxis.crossVectors(UP, gaze).normalize();
    P.rotAxis(role, lidAxis, amount * 1.55);
  }
}

const UP = new Vector3(0, 1, 0);
const lidGaze = new Vector3();
const lidAxis = new Vector3();
