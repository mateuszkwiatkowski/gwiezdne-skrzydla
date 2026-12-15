import { Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3 } from 'three';
import { clamp, dampAngle } from '../core/math';
import type { DragonActor } from '../dragon/DragonActor';
import { nearestIsland } from '../world/archipelago';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext, GuideTarget } from './Extras';
import { RING_COUNT, RING_RADIUS, ringCourse, throughRing, type Ring } from './games';
import { countDone } from './Extras';
import { T } from '../ui/strings';

const tmp = new Vector3();
const head = new Vector3();

/**
 * Follow Wicherek through the cloud rings: he leads the way through a course of glowing rings
 * over the island. No timer, no score; missed rings just wait, and the arrow shows the next one.
 */
export class RingFlight implements Extra {
  private group = new Group();
  private meshes: Mesh[] = [];
  private rings: Ring[] = [];
  private next = 0;
  private pending = false;
  private lead: DragonActor | null = null;
  private leadVel = new Vector3();
  private time = 0;

  constructor(private a: Adventure) {
    const mat = new MeshStandardMaterial({ color: '#ffffff', emissive: '#bfe8ff', emissiveIntensity: 0.7, roughness: 0.6, transparent: true, opacity: 0.92 });
    for (let i = 0; i < RING_COUNT; i++) {
      const m = new Mesh(new TorusGeometry(RING_RADIUS, 0.9, 10, 32), mat.clone());
      m.visible = false;
      this.group.add(m);
      this.meshes.push(m);
    }
    a.d.world.scene.add(this.group);
  }

  private get d() {
    return this.a.d;
  }

  private get wicherek(): DragonActor {
    return this.d.family.hatch('wicherek').actor;
  }

  get playing(): boolean {
    return this.rings.length > 0;
  }

  start(): void {
    this.stop();
    this.pending = false;
  }

  context(p: Vector3): ExtraContext | null {
    if (this.playing || this.d.world.underground) return null;
    const { family } = this.d;
    const w = this.wicherek;
    if (!family.flock.ready(w)) return null;
    w.headPosition(head);
    if (Math.hypot(head.x - p.x, head.z - p.z) > 2.6) return null;
    if (!this.a.canFly(this.a.distToDragon())) return null;
    return { kind: 'extra', icon: '🪽', label: T.fun.rings.start, run: () => this.begin() };
  }

  private begin(): void {
    this.pending = true;
    this.a.flightScenes.startMount();
  }

  private build(): void {
    const { world, dragon, ui, family } = this.d;
    const f = this.a.flight;
    const isl = nearestIsland(f.x, f.z);
    this.rings = ringCourse({ x: f.x, z: f.z, yaw: f.yaw }, (x, z) => world.hm.floorAt(x, z), { x: isl.centre[0], z: isl.centre[1], r: isl.half });
    this.next = 0;
    this.rings.forEach((r, i) => {
      const m = this.meshes[i];
      m.position.set(r.x, r.y, r.z);
      m.rotation.set(0, r.yaw, 0);
      m.visible = true;
      m.scale.setScalar(1);
    });
    const w = this.wicherek;
    this.lead = w;
    family.flock.borrow(w, true);
    this.leadVel.set(Math.sin(f.yaw) * 15, 0, Math.cos(f.yaw) * 15);
    if (!w.flying) w.setFlight(tmp.copy(dragon.position).add(new Vector3(3, 4, 3)), f.yaw, 0, 0, 1, 0);
    ui.toast('🪽', T.fun.rings.go, T.fun.rings.goSub);
  }

  stop(): void {
    for (const m of this.meshes) m.visible = false;
    if (this.lead) this.d.family.flock.giveBack(this.lead);
    this.lead = null;
    this.rings = [];
  }

  update(dt: number): void {
    this.time += dt;
    const a = this.a;
    if (this.pending && a.mode === 'fly') {
      this.pending = false;
      this.build();
    }
    if (this.pending && a.mode === 'walk' && a.t > 1) this.pending = false;
    if (!this.playing) return;
    if (a.mode !== 'fly' && a.mode !== 'takeoff') {
      this.stop();
      return;
    }
    const { dragon, world, audio, ui } = this.d;
    // The next ring pulses; the rest stay still.
    this.meshes.forEach((m, i) => {
      if (!m.visible) return;
      const mat = m.material as MeshStandardMaterial;
      mat.emissiveIntensity = i === this.next ? 1.2 + 0.6 * Math.sin(this.time * 5) : 0.5;
    });
    const ring = this.rings[this.next];
    if (throughRing(ring, dragon.position)) {
      const m = this.meshes[this.next];
      m.visible = false;
      world.puffs.emit('sparkle', m.position);
      audio.islands?.chime(this.next);
      this.next++;
      if (this.next >= this.rings.length) {
        ui.toast('🌟', T.fun.rings.done);
        countDone(this.a, 'rings', 'rings');
        this.stop();
        return;
      }
    }
    this.steerLead(dt);
  }

  /** Wicherek flies a little ahead, towards the ring after the one the girl is aiming for. */
  private steerLead(dt: number): void {
    const w = this.lead!;
    const { dragon } = this.d;
    const target = this.rings[Math.min(this.rings.length - 1, this.next)];
    const dist = Math.hypot(target.x - w.position.x, target.z - w.position.z);
    // Wait for the girl if she's far behind.
    const gap = w.position.distanceTo(dragon.position);
    const speed = clamp(22 - (gap - 25) * 0.3, 8, 26);
    const want = tmp.set(target.x - w.position.x, target.y - w.position.y, target.z - w.position.z);
    if (dist < 10 && this.next + 1 < this.rings.length) {
      const n = this.rings[this.next + 1];
      want.set(n.x - w.position.x, n.y - w.position.y, n.z - w.position.z);
    }
    want.setLength(speed);
    this.leadVel.lerp(want, 1 - Math.exp(-1.5 * dt));
    const p = w.position.clone().addScaledVector(this.leadVel, dt);
    const floor = this.d.world.hm.floorAt(p.x, p.z) + 4;
    if (p.y < floor) p.y = floor;
    const yaw = dampAngle(w.yaw, Math.atan2(this.leadVel.x, this.leadVel.z), 3, dt);
    w.setFlight(p, yaw, clamp(this.leadVel.y * 0.05, -0.3, 0.4), clamp((yaw - w.yaw) / Math.max(dt, 1e-3) * 0.4, -0.6, 0.6), 0.6, 0.4);
  }

  guide(): GuideTarget | null {
    if (!this.playing) return null;
    const r = this.rings[this.next];
    return { pos: tmp.set(r.x, r.y, r.z), icon: '⭕' };
  }

  hint(): string | null {
    return this.playing ? T.fun.rings.hint(this.next, this.rings.length) : null;
  }
}
