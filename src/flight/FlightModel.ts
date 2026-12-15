/**
 * Arcade flight model. Pure logic (no three.js) so it can be unit tested.
 * Forgiving by design: the dragon never hits the ground, never strays far from the islands,
 * and in "simple" mode holds its altitude by itself.
 */
import { angleDiff, clamp, damp, lerp } from '../core/math';

export interface FlightInput {
  /** -1..1, positive turns left (towards +X when facing +Z). */
  steer: number;
  /** -1..1, positive climbs. */
  climb: number;
  boost: boolean;
}

export interface FlightArea {
  x: number;
  z: number;
  r: number;
}

export interface FlightEnv {
  /** Ground or water surface below (x, z). */
  groundAt(x: number, z: number): number;
  /** Push a point out of obstacles; return true if moved. Optional. */
  pushOut?(p: { x: number; y: number; z: number }, margin: number): boolean;
  /** Circles around the islands: outside all of them the dragon is steered back to the nearest one. */
  areas: readonly FlightArea[];
}

/** How far outside the flight areas (x, z) is (<= 0 inside), and the area to head back to. */
export function outsideAreas(areas: readonly FlightArea[], x: number, z: number): { excess: number; area: FlightArea } {
  let excess = Infinity;
  let area = areas[0];
  for (const a of areas) {
    const e = Math.hypot(x - a.x, z - a.z) - a.r;
    if (e < excess) {
      excess = e;
      area = a;
    }
  }
  return { excess, area };
}

export interface FlightTuning {
  cruise: number;
  boost: number;
  maxTurn: number; // rad/s
  climbRate: number; // m/s
  clearance: number; // metres above ground/sea
  maxAltitude: number;
}

export const SIMPLE_TUNING: FlightTuning = {
  cruise: 15,
  boost: 26,
  maxTurn: 0.85,
  climbRate: 7,
  clearance: 9,
  maxAltitude: 200,
};

export const ADVANCED_TUNING: FlightTuning = {
  cruise: 18,
  boost: 32,
  maxTurn: 1.25,
  climbRate: 11,
  clearance: 4.5,
  maxAltitude: 260,
};

/** How a particular dragon flies, on top of the simple/advanced tuning. */
export interface FlightStyle {
  /** Cruise and boost speed multiplier. */
  speed: number;
  /** Turn rate multiplier. */
  turn: number;
  /** How quickly turns and climbs respond (lower = smoother, floatier). */
  response: number;
}

export type MountId = 'wegielek' | 'perelka' | 'bursztyn';

export const FLIGHT_STYLES: Record<MountId, FlightStyle> = {
  wegielek: { speed: 1, turn: 1, response: 1 },
  // Perełka glides: a little slower, wide graceful turns.
  perelka: { speed: 0.9, turn: 0.8, response: 0.7 },
  // Bursztyn is young and quick: faster, sharper turns.
  bursztyn: { speed: 1.15, turn: 1.3, response: 1.35 },
};

export class FlightModel {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  /** Visual pitch (radians, positive = nose up). */
  pitch = 0;
  /** Visual bank (radians, positive = left wing down when turning left). */
  bank = 0;
  speed = 0;
  vy = 0;
  turnRate = 0;
  /** 0..1, how hard the wings should beat. */
  flap = 0;
  /** True while being steered back towards the island. */
  returning = false;
  simple = true;
  sensitivity = 1;
  style: FlightStyle = FLIGHT_STYLES.wegielek;
  private accel = 0;

  get tuning(): FlightTuning {
    return this.simple ? SIMPLE_TUNING : ADVANCED_TUNING;
  }

  start(x: number, y: number, z: number, yaw: number, speed: number, vy: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.speed = speed;
    this.vy = vy;
    this.pitch = Math.atan2(vy, Math.max(1, speed));
    this.bank = 0;
    this.turnRate = 0;
  }

  update(dt: number, input: FlightInput, env: FlightEnv): void {
    const T = this.tuning;
    const sens = clamp(this.sensitivity, 0.4, 1.8);

    // --- speed ------------------------------------------------------------
    const S = this.style;
    const targetSpeed = (input.boost ? T.boost : T.cruise) * S.speed;
    const prevSpeed = this.speed;
    this.speed = damp(this.speed, targetSpeed, input.boost ? 1.2 : 0.8, dt);
    this.accel = damp(this.accel, (this.speed - prevSpeed) / Math.max(dt, 1e-4), 5, dt);

    // --- turning ----------------------------------------------------------
    let steer = clamp(input.steer, -1, 1) * sens;
    const out = outsideAreas(env.areas, this.x, this.z);
    this.returning = out.excess > 0;
    if (this.returning) {
      // Gently curve back towards the nearest island.
      const home = Math.atan2(out.area.x - this.x, out.area.z - this.z);
      const d = angleDiff(this.yaw, home);
      const urgency = clamp(out.excess / 150, 0.3, 1);
      steer = clamp(steer * (1 - urgency) + Math.sign(d) * Math.min(1, Math.abs(d) * 2) * urgency, -1, 1);
    }
    const targetTurn = steer * T.maxTurn * S.turn;
    this.turnRate = damp(this.turnRate, targetTurn, (this.simple ? 2.5 : 4) * S.response, dt);
    this.yaw += this.turnRate * dt;
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
    const bankTarget = clamp(this.turnRate * lerp(0.55, 0.45, this.simple ? 0 : 1) * (this.speed / (T.cruise * S.speed)), -0.75, 0.75);
    this.bank = damp(this.bank, bankTarget, 3, dt);

    // --- vertical ---------------------------------------------------------
    const climb = clamp(input.climb, -1, 1) * sens;
    const vyTarget = climb * T.climbRate * (input.boost ? 1.2 : 1);
    // Simple mode: the dragon holds altitude when there's no input.
    this.vy = damp(this.vy, vyTarget, (this.simple ? 2.2 : 1.6) * S.response, dt);

    // Terrain look-ahead: climb early over hills and cliffs.
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    let need = -Infinity;
    for (const t of [0, 0.6, 1.2, 2.0, 3.0]) {
      const d = this.speed * t;
      const g = Math.max(env.groundAt(this.x + fx * d, this.z + fz * d), 0);
      need = Math.max(need, g + T.clearance * (t === 0 ? 1 : 1.15));
    }
    if (this.y < need) {
      const deficit = need - this.y;
      this.vy = Math.max(this.vy, Math.min(14, deficit * 1.6));
    }
    // The ceiling rises over the mountains, so the dragon can always clear them.
    const ceiling = Math.max(T.maxAltitude, need + 40);
    if (this.y > ceiling) this.vy = Math.min(this.vy, -(this.y - ceiling) * 0.5);

    // --- integrate --------------------------------------------------------
    this.x += fx * this.speed * dt;
    this.z += fz * this.speed * dt;
    this.y += this.vy * dt;
    const floor = Math.max(env.groundAt(this.x, this.z), 0) + 2.2;
    if (this.y < floor) {
      this.y = floor;
      this.vy = Math.max(this.vy, 0);
    }
    if (env.pushOut) {
      const p = { x: this.x, y: this.y, z: this.z };
      if (env.pushOut(p, 3)) {
        this.x = p.x;
        this.y = p.y;
        this.z = p.z;
      }
    }

    // --- visuals ----------------------------------------------------------
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.vy, Math.max(4, this.speed)) * 0.9, -0.5, 0.6), 4, dt);
    const flapNeed = clamp(this.vy / 5, 0, 1) * 0.9 + clamp(this.accel / 4, 0, 1) * 0.6 + (input.boost ? 0.5 : 0);
    // Occasional lazy beats while gliding keep it looking alive.
    const lazy = this.simple ? 0.12 : 0.08;
    this.flap = damp(this.flap, clamp(Math.max(flapNeed, lazy), 0, 1), 3, dt);
  }

  /** 0 = cruising, 1 = full boost (for camera FOV and wind sound). */
  get speed01(): number {
    const T = this.tuning;
    return clamp((this.speed - T.cruise * 0.7) / (T.boost - T.cruise * 0.7), 0, 1);
  }

  /** Height above the terrain or sea directly below. */
  altitude(env: FlightEnv): number {
    return this.y - Math.max(env.groundAt(this.x, this.z), 0);
  }
}
