import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, dampAngle, lerp, smoothstep } from '../core/math';
import type { InputState } from '../input/InputState';
import type { Colliders } from '../world/Colliders';
import type { HeightField } from '../world/Heightmap';

export type CameraMode = 'walk' | 'fly' | 'cinematic';

export interface FlightView {
  position: Vector3;
  yaw: number;
  pitch: number;
  bank: number;
  speed01: number; // 0 slow .. 1 boost
}

const UP = new Vector3(0, 1, 0);

/**
 * Third-person camera with three rigs (walk orbit, flight chase, cinematic) and smooth
 * blending between them. Avoids terrain and big rocks; never snaps or spins quickly.
 */
export class CameraRig {
  mode: CameraMode = 'walk';
  private blendFrom = new Vector3();
  private blendFromLook = new Vector3();
  private blendT = 1;
  private blendDur = 1.4;

  // Walk orbit state.
  orbitYaw = 0;
  orbitPitch = 0.28;
  private walkDist = 5.6;
  private idleLook = 10;

  // Flight chase state.
  private flyPos = new Vector3();
  private flyLook = new Vector3();
  private flyOrbit = 0;
  private flyOrbitPitch = 0;
  private fov = 60;
  private roll = 0;

  // Cinematic target.
  readonly cinePos = new Vector3();
  readonly cineLook = new Vector3();
  cineRate = 2.5;

  private curPos = new Vector3();
  private curLook = new Vector3();
  private tmp = new Vector3();
  private tmp2 = new Vector3();
  private tmp3 = new Vector3();
  private desiredPos = new Vector3();
  private desiredLook = new Vector3();

  constructor(
    readonly camera: PerspectiveCamera,
    private hm: HeightField,
    private colliders: Colliders,
  ) {}

  setMode(mode: CameraMode, duration = 1.4): void {
    if (mode === this.mode) return;
    this.blendFrom.copy(this.curPos);
    this.blendFromLook.copy(this.curLook);
    this.blendT = 0;
    this.blendDur = duration;
    if (mode === 'fly') {
      this.flyPos.copy(this.curPos);
      this.flyLook.copy(this.curLook);
    }
    if (mode === 'cinematic') {
      this.cinePos.copy(this.curPos);
      this.cineLook.copy(this.curLook);
    }
    this.mode = mode;
  }

  /** Jump the camera instantly (used when loading a save). */
  snapBehind(target: Vector3, yaw: number): void {
    this.orbitYaw = yaw + Math.PI;
    this.orbitPitch = 0.28;
    this.computeWalk(target, 0);
    this.curPos.copy(this.desiredPos);
    this.curLook.copy(this.desiredLook);
    this.blendT = 1;
    this.apply();
  }

  snapCinematic(): void {
    this.curPos.copy(this.cinePos);
    this.curLook.copy(this.cineLook);
    this.blendT = 1;
    this.apply();
  }

  snapFly(x: number, y: number, z: number, yaw: number): void {
    this.flyPos.set(x - Math.sin(yaw) * 12, y + 4, z - Math.cos(yaw) * 12);
    this.flyLook.set(x + Math.sin(yaw) * 5, y + 1.2, z + Math.cos(yaw) * 5);
    this.curPos.copy(this.flyPos);
    this.curLook.copy(this.flyLook);
    this.blendT = 1;
    this.apply();
  }

  updateWalk(dt: number, input: InputState, target: Vector3, targetYaw: number, moving: boolean): void {
    this.orbitYaw -= input.lookX * 4.2;
    this.orbitPitch = clamp(this.orbitPitch + input.lookY * 3.2, -0.15, 1.1);
    if (input.looking || input.lookX !== 0) this.idleLook = 0;
    else this.idleLook += dt;
    // Gently swing behind the girl when she walks and the player isn't steering the camera.
    if (moving && this.idleLook > 1.2) {
      this.orbitYaw = dampAngle(this.orbitYaw, targetYaw + Math.PI, 0.9, dt);
      this.orbitPitch = damp(this.orbitPitch, 0.28, 0.6, dt);
    }
    this.computeWalk(target, dt);
  }

  private computeWalk(target: Vector3, _dt: number): void {
    const look = this.tmp.copy(target).add(this.tmp2.set(0, 1.15, 0));
    const cp = Math.cos(this.orbitPitch);
    const dir = this.tmp2.set(Math.sin(this.orbitYaw) * cp, Math.sin(this.orbitPitch), Math.cos(this.orbitYaw) * cp);
    let dist = this.walkDist;
    const hit = this.colliders.raySpheres(look.x, look.y, look.z, dir.x, dir.y, dir.z, dist, 0.6);
    if (hit < dist) dist = Math.max(1.5, hit);
    // Underground the camera stays inside the tunnel: pull in before rock walls or the roof.
    if (this.hm.ceilingAt(look.x, look.z) < Infinity) {
      const p = this.tmp3;
      for (let t = 0.6; t < dist; t += 0.35) {
        p.copy(look).addScaledVector(dir, t);
        if (p.y > this.hm.ceilingAt(p.x, p.z) - 0.5 || p.y < this.hm.heightAt(p.x, p.z) + 0.35) {
          dist = Math.max(1.1, t - 0.45);
          break;
        }
      }
    }
    this.desiredLook.copy(look);
    this.desiredPos.copy(look).addScaledVector(dir, dist);
    this.keepAboveGround(this.desiredPos, 0.7);
  }

  updateFly(dt: number, input: InputState, v: FlightView): void {
    this.flyOrbit -= input.lookX * 4;
    this.flyOrbitPitch = clamp(this.flyOrbitPitch + input.lookY * 2.5, -0.4, 0.7);
    if (!input.looking) {
      this.flyOrbit = damp(this.flyOrbit, 0, 1.2, dt);
      this.flyOrbitPitch = damp(this.flyOrbitPitch, 0, 1.2, dt);
    }
    const dist = lerp(11, 13.5, v.speed01);
    const yaw = v.yaw + Math.PI + this.flyOrbit;
    const pitch = 0.2 - v.pitch * 0.35 + this.flyOrbitPitch;
    const cp = Math.cos(pitch);
    this.desiredPos.set(
      v.position.x + Math.sin(yaw) * cp * dist,
      v.position.y + Math.sin(pitch) * dist + 1.5,
      v.position.z + Math.cos(yaw) * cp * dist,
    );
    this.keepAboveGround(this.desiredPos, 2.5);
    const lead = 5 + v.speed01 * 4;
    this.desiredLook.set(v.position.x + Math.sin(v.yaw) * lead, v.position.y + 1.2, v.position.z + Math.cos(v.yaw) * lead);
    // Inertia: the camera trails slightly, more at speed.
    this.flyPos.x = damp(this.flyPos.x, this.desiredPos.x, 5, dt);
    this.flyPos.y = damp(this.flyPos.y, this.desiredPos.y, 4, dt);
    this.flyPos.z = damp(this.flyPos.z, this.desiredPos.z, 5, dt);
    this.flyLook.x = damp(this.flyLook.x, this.desiredLook.x, 8, dt);
    this.flyLook.y = damp(this.flyLook.y, this.desiredLook.y, 8, dt);
    this.flyLook.z = damp(this.flyLook.z, this.desiredLook.z, 8, dt);
    this.keepAboveGround(this.flyPos, 2);
    this.desiredPos.copy(this.flyPos);
    this.desiredLook.copy(this.flyLook);
    this.fov = damp(this.fov, 60 + v.speed01 * 14, 2, dt);
    this.roll = damp(this.roll, -v.bank * 0.18, 3, dt);
  }

  updateCinematic(dt: number): void {
    this.desiredPos.x = damp(this.curPos.x, this.cinePos.x, this.cineRate, dt);
    this.desiredPos.y = damp(this.curPos.y, this.cinePos.y, this.cineRate, dt);
    this.desiredPos.z = damp(this.curPos.z, this.cinePos.z, this.cineRate, dt);
    this.desiredLook.x = damp(this.curLook.x, this.cineLook.x, this.cineRate * 1.4, dt);
    this.desiredLook.y = damp(this.curLook.y, this.cineLook.y, this.cineRate * 1.4, dt);
    this.desiredLook.z = damp(this.curLook.z, this.cineLook.z, this.cineRate * 1.4, dt);
    this.keepAboveGround(this.desiredPos, 0.6);
  }

  private keepAboveGround(p: Vector3, clearance: number): void {
    const g = this.hm.floorAt(p.x, p.z) + clearance;
    if (p.y < g) p.y = g;
    const roof = this.hm.ceilingAt(p.x, p.z) - 0.45;
    if (p.y > roof) p.y = Math.max(roof, this.hm.heightAt(p.x, p.z) + 0.3);
    this.colliders.resolveSphere(p, 0.8);
  }

  /** Finish the frame: blend between rigs and write to the camera. */
  finish(dt: number): void {
    if (this.mode !== 'fly') {
      this.fov = damp(this.fov, 60, 2, dt);
      this.roll = damp(this.roll, 0, 3, dt);
    }
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / this.blendDur);
      const k = smoothstep(0, 1, this.blendT);
      this.curPos.copy(this.blendFrom).lerp(this.desiredPos, k);
      this.curLook.copy(this.blendFromLook).lerp(this.desiredLook, k);
    } else if (this.mode === 'walk') {
      // Light smoothing for the orbit camera.
      this.curPos.lerp(this.desiredPos, 1 - Math.exp(-14 * dt));
      this.curLook.lerp(this.desiredLook, 1 - Math.exp(-18 * dt));
    } else {
      this.curPos.copy(this.desiredPos);
      this.curLook.copy(this.desiredLook);
    }
    this.apply();
  }

  private apply(): void {
    const cam = this.camera;
    cam.position.copy(this.curPos);
    cam.up.copy(UP);
    if (Math.abs(this.roll) > 1e-4) {
      const fwd = this.tmp.copy(this.curLook).sub(this.curPos).normalize();
      cam.up.applyAxisAngle(fwd, this.roll);
    }
    cam.lookAt(this.curLook);
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }

  /** Yaw the camera is looking along (for camera-relative walking). */
  get viewYaw(): number {
    const d = this.tmp.copy(this.curLook).sub(this.curPos);
    return Math.atan2(-d.x, -d.z);
  }

  get position(): Vector3 {
    return this.curPos;
  }
}
