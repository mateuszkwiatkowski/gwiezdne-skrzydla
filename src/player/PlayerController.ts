import { Vector3 } from 'three';
import { clamp, damp, dampAngle } from '../core/math';
import type { InputState } from '../input/InputState';
import type { Colliders } from '../world/Colliders';
import type { HeightField } from '../world/Heightmap';

export const WALK_SPEED = 2.8;
export const RUN_SPEED = 5.2;
const GRAVITY = 18;
const JUMP_SPEED = 5.2;
const RADIUS = 0.3;
const MAX_WATER_DEPTH = 0.35;
const MAX_SLOPE = 0.72; // rise per metre we refuse to climb

/** Kinematic walking controller for the girl. Forgiving: no falling damage, can't enter deep water. */
export class PlayerController {
  readonly position = new Vector3();
  yaw = 0;
  speed = 0;
  grounded = true;
  /** Optional speed cap (e.g. "approach slowly" near the shy dragon). */
  speedCap = Infinity;
  private velY = 0;
  private vel = new Vector3();
  private stepDist = 0;
  onStep: ((sandy: boolean) => void) | null = null;
  lastSafe = new Vector3();

  constructor(
    private hm: HeightField,
    private colliders: Colliders,
  ) {}

  place(x: number, z: number, yaw: number): void {
    this.position.set(x, this.hm.heightAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.lastSafe.copy(this.position);
  }

  /** `camYaw` is the direction the camera looks (forward = -sin, -cos convention matches camera). */
  update(dt: number, input: InputState, camYaw: number, enabled: boolean): void {
    let ix = enabled ? input.moveX : 0;
    let iy = enabled ? input.moveY : 0;
    const mag = Math.min(1, Math.hypot(ix, iy));
    // Camera-relative movement: forward is where the camera looks.
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = -fz;
    const rz = fx;
    let dx = fx * iy + rx * ix;
    let dz = fz * iy + rz * ix;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-4) {
      dx /= dl;
      dz /= dl;
    }
    const target = Math.min(mag * (input.boost ? RUN_SPEED : WALK_SPEED * (mag > 0.85 ? 1.15 : 1)), this.speedCap);
    const accel = mag > 0.01 ? 10 : 12;
    this.vel.x = damp(this.vel.x, dx * target, accel, dt);
    this.vel.z = damp(this.vel.z, dz * target, accel, dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.speed > 0.2 && mag > 0.01) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt);

    // Proposed horizontal move.
    let nx = this.position.x + this.vel.x * dt;
    let nz = this.position.z + this.vel.z * dt;
    const hHere = this.hm.heightAt(this.position.x, this.position.z);
    const hThere = this.hm.heightAt(nx, nz);
    const step = Math.hypot(nx - this.position.x, nz - this.position.z);
    const tooSteep = step > 1e-4 && (hThere - hHere) / step > MAX_SLOPE && this.grounded;
    const water = this.hm.waterAt(nx, nz);
    const tooDeep = hThere < water - MAX_WATER_DEPTH;
    if (tooSteep || tooDeep) {
      // Slide along: try each axis separately.
      const hx = this.hm.heightAt(nx, this.position.z);
      const hz = this.hm.heightAt(this.position.x, nz);
      const okX = hx >= water - MAX_WATER_DEPTH && (hx - hHere) / Math.max(1e-4, Math.abs(nx - this.position.x)) <= MAX_SLOPE;
      const okZ = hz >= water - MAX_WATER_DEPTH && (hz - hHere) / Math.max(1e-4, Math.abs(nz - this.position.z)) <= MAX_SLOPE;
      if (!okX) nx = this.position.x;
      if (!okZ) nz = this.position.z;
      if (!okX && !okZ) {
        this.vel.x *= 0.5;
        this.vel.z *= 0.5;
      }
    }
    const resolved = { x: nx, z: nz };
    this.colliders.resolveCircle(nx, nz, RADIUS, this.position.y, resolved);
    // Never resolve into deep water.
    if (this.hm.heightAt(resolved.x, resolved.z) >= this.hm.waterAt(resolved.x, resolved.z) - MAX_WATER_DEPTH) {
      nx = resolved.x;
      nz = resolved.z;
    }
    const moved = Math.hypot(nx - this.position.x, nz - this.position.z);
    this.position.x = nx;
    this.position.z = nz;

    // Vertical: jump and gravity, snapping to ground.
    const ground = this.hm.heightAt(nx, nz);
    if (this.grounded && enabled && input.jump) {
      this.velY = JUMP_SPEED;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.velY -= GRAVITY * dt;
      this.position.y += this.velY * dt;
      if (this.position.y <= ground) {
        this.position.y = ground;
        this.grounded = true;
        this.velY = 0;
      }
    } else {
      // Follow terrain downhill smoothly, uphill instantly.
      this.position.y = ground > this.position.y ? ground : damp(this.position.y, ground, 25, dt);
      if (this.position.y - ground > 0.5) this.grounded = false;
    }

    if (this.grounded) {
      this.stepDist += moved;
      const stride = clamp(this.speed * 0.28, 0.55, 1.1);
      if (this.stepDist > stride) {
        this.stepDist = 0;
        this.onStep?.(ground < 3.5);
      }
      if (ground > this.hm.waterAt(nx, nz) + 0.3) this.lastSafe.copy(this.position);
    }
  }

  get airborne(): number {
    return this.grounded ? 0 : 1;
  }
}
