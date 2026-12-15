import { Vector3 } from 'three';
import { damp, dampAngle } from '../core/math';
import { AMBER_SLOT } from '../dragon/Family';
import { HeroModel, type HeroPose } from '../player/HeroModel';
import { friendLook } from '../player/looks';
import { FRIEND_SPOT } from '../world/caves';
import type { Adventure } from './Adventure';
import { nearestIsland } from '../world/archipelago';
import { pickFriendLine, type FriendPlace } from './friendTalk';
import type { Friend } from './IslandQuest';
import type { World } from '../world/World';

/** What the friend notices about the weather. */
function weatherWord(w: World): 'rain' | 'snow' | 'fog' | 'rainbow' | null {
  const l = w.env.look;
  if (w.underground) return null;
  if (l.rain > 0.5) return w.winter.on ? 'snow' : 'rain';
  if (l.fog > 0.6) return 'fog';
  if (w.weather.rainbowAmount > 0.3 && w.atmosphere.stars < 0.5) return 'rainbow';
  return null;
}

const tmp = new Vector3();
const pose = (): HeroPose => ({ walk: 0, speed: 0, reach: 0, pet: 0, carry: 0, ride: 0, wave: 0, jump: 0 });

/**
 * The girl's friend (random girl or boy) and Bursztyn, their dragon. Lost in the caves until
 * the crystals shine again; afterwards the friend walks next to the girl and flies alongside
 * on Bursztyn, who keeps his own place in the flock.
 */
export class FriendCompanion {
  model: HeroModel | null = null;
  private girl: boolean | null = null;
  private P = pose();
  private yaw = 0;
  readonly pos = new Vector3();
  /** 'lost' in the caves, 'with' the girl, or 'scene' while a cutscene moves them. */
  state: 'lost' | 'with' | 'scene' = 'lost';
  private riding = false;
  private highFive = 0;
  private time = 0;
  private chatTimer = 25;
  private lastLine: string | null = null;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  get amber() {
    return this.d.family.amber;
  }

  /** Build (or rebuild) the friend for this adventure. */
  setup(f: Friend, freed: boolean): void {
    if (this.girl !== f.girl) {
      this.model?.root.removeFromParent();
      this.model = new HeroModel(friendLook(f.girl));
      this.girl = f.girl;
    }
    const m = this.model!;
    this.d.world.scene.add(m.root);
    this.riding = false;
    const { family } = this.d;
    family.flock.remove(this.amber);
    if (freed) {
      this.state = 'with';
      family.flock.add(this.amber, AMBER_SLOT);
      this.pos.copy(this.d.player.position).add(tmp.set(1.5, 0, -1.5));
      this.pos.y = this.d.world.hm.heightAt(this.pos.x, this.pos.z);
    } else {
      this.state = 'lost';
      // Waiting in the dark chamber, sitting next to a sleepy Bursztyn.
      const [fx, fz] = FRIEND_SPOT;
      const hm = this.d.world.hm;
      this.amber.endFlight();
      this.amber.place(fx + 2.5, fz - 1.5, -2.2);
      this.amber.intent.stance = 'lie';
      this.amber.animator.targets.lie = 1;
      this.amber.animator.snap();
      this.pos.set(fx, hm.heightAt(fx, fz), fz);
      this.yaw = 0.6;
    }
    m.root.visible = true;
  }

  /** Freed: from now on they come along everywhere. */
  join(): void {
    this.state = 'with';
    this.model!.root.visible = this.amber.root.visible = true;
    this.d.family.flock.add(this.amber, AMBER_SLOT);
  }

  /** The 🙌 button: a high five. */
  giveHighFive(): void {
    this.highFive = 1.4;
    this.d.audio.happy();
    this.a.pose.wave = 1;
  }

  near(p: Vector3, r = 2.6): boolean {
    return this.state === 'with' && !this.riding && Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r;
  }

  /** Put the friend at a spot (cutscenes, leaving the caves). */
  placeAt(x: number, z: number, yaw: number): void {
    this.pos.set(x, this.d.world.hm.heightAt(x, z), z);
    this.yaw = yaw;
  }

  setRiding(on: boolean): void {
    const m = this.model;
    if (!m || on === this.riding) return;
    this.riding = on;
    if (on) {
      this.amber.seat.add(m.root);
      m.root.position.set(0, -0.48, 0);
      m.root.rotation.set(0, 0, 0);
    } else {
      this.d.world.scene.add(m.root);
      this.amber.seat.getWorldPosition(this.pos);
      this.pos.x += Math.sin(this.amber.yaw + Math.PI / 2) * 1.6;
      this.pos.z += Math.cos(this.amber.yaw + Math.PI / 2) * 1.6;
      this.pos.y = this.d.world.hm.heightAt(this.pos.x, this.pos.z);
    }
  }

  /** Now and then the friend says something that fits (only with hints switched on). */
  private chat(dt: number): void {
    const a = this.a;
    const { world, save, ui, player } = this.d;
    this.chatTimer -= dt;
    if (this.chatTimer > 0 || ui.saying) return;
    this.chatTimer = 40 + Math.random() * 50;
    if (!save.data.settings.hints || (a.mode !== 'walk' && a.mode !== 'fly')) return;
    const p = a.isRiding ? this.d.dragon.position : player.position;
    const isl = nearestIsland(p.x, p.z);
    const zone = world.zoneAt(p.x, p.z)?.id;
    const onIsland = Math.hypot(p.x - isl.centre[0], p.z - isl.centre[1]) < isl.half * 0.8;
    const place: FriendPlace = world.underground ? 'cave' : zone === 'village' ? 'village' : !onIsland ? 'sea' : isl.id === 'main' ? 'main' : isl.id === 'jungle' ? 'jungle' : 'mountains';
    const near = (['cow', 'marmot', 'pig', 'chicken'] as const).find((k) => world.critters.around(k, p, 14).length > 0) ?? null;
    const f = a.islands.friendInfo();
    const s = save.data.settings;
    const line = pickFriendLine(f, { place, flying: a.isRiding, night: world.timeOfDay === 'night', near, islands: a.islands.quest.s, amber: s.amberName, dragon: s.dragonName, winter: world.winter.on, rainbow: save.data.fun.rainbow, baby: save.data.fun.egg.stage === 'hatched' ? save.data.fun.egg.name : null, weather: weatherWord(world), dawn: world.timeOfDay === 'dawn' }, this.lastLine);
    if (!line) return;
    this.lastLine = line;
    ui.say(f.girl ? '👧' : '👦', f.name, line);
  }

  update(dt: number): void {
    const m = this.model;
    if (!m) return;
    this.time += dt;
    if (this.state === 'with') this.chat(dt);
    const P = this.P;
    const { player, world } = this.d;
    const scale = m.look.height;
    if (this.state === 'lost') {
      // Only drawn while the girl is down in the caves with them.
      m.root.visible = this.amber.root.visible = world.underground;
      if (!world.underground) return;
      // Sitting with knees up, a little sad, looking at the dark tunnel; brighter when the girl is near.
      const dE = player.position.distanceTo(this.pos);
      const want = dE < 14 ? Math.atan2(player.position.x - this.pos.x, player.position.z - this.pos.z) : this.yaw;
      this.yaw = dampAngle(this.yaw, want, 2, dt);
      P.ride = damp(P.ride, 1, 6, dt);
      P.wave = damp(P.wave, dE < 10 ? 0.6 + 0.4 * Math.sin(this.time * 3) : 0, 3, dt);
      m.root.position.set(this.pos.x, this.pos.y - 0.22 * scale, this.pos.z);
      m.root.rotation.y = this.yaw;
      m.update(dt, P);
      this.amber.intent.eyesClosed = true;
      this.amber.update(dt);
      return;
    }
    if (this.state === 'scene') {
      m.root.position.copy(this.pos);
      m.root.rotation.y = this.yaw;
      m.update(dt, P);
      return;
    }
    // Hop onto Bursztyn when the dragons take off, hop off when they've landed.
    if (this.amber.flying && !this.riding) this.setRiding(true);
    else if (!this.amber.flying && this.riding && !this.a.isRiding) this.setRiding(false);
    if (this.riding) {
      P.ride = damp(P.ride, 1, 8, dt);
      P.wave = damp(P.wave, Math.sin(this.time * 0.7) > 0.8 ? 1 : 0, 4, dt);
      m.update(dt, P);
      return;
    }
    P.ride = damp(P.ride, 0, 8, dt);
    // Walk next to the girl (on her left), a step behind.
    const py = player.yaw;
    const tx = player.position.x + Math.cos(py) * 1.6 - Math.sin(py) * 0.8;
    const tz = player.position.z - Math.sin(py) * 1.6 - Math.cos(py) * 0.8;
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    let speed = 0;
    if (d > 25) this.placeAt(tx, tz, py);
    else if (d > 0.5) {
      speed = Math.min(d * 1.6, d > 4 ? 5.2 : 2.9);
      const step = Math.min(d, speed * dt);
      const nx = this.pos.x + (dx / d) * step;
      const nz = this.pos.z + (dz / d) * step;
      if (world.hm.heightAt(nx, nz) > world.hm.waterAt(nx, nz) - 0.3) {
        this.pos.x = nx;
        this.pos.z = nz;
      }
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
    } else this.yaw = dampAngle(this.yaw, py, 3, dt);
    this.pos.y = world.hm.heightAt(this.pos.x, this.pos.z);
    this.highFive = Math.max(0, this.highFive - dt);
    if (this.highFive > 0) this.yaw = dampAngle(this.yaw, Math.atan2(player.position.x - this.pos.x, player.position.z - this.pos.z), 10, dt);
    P.walk = damp(P.walk, speed > 0.2 ? 1 : 0, 8, dt);
    P.speed = speed;
    P.wave = damp(P.wave, this.highFive > 0 ? 1 : 0, 10, dt);
    P.jump = damp(P.jump, this.highFive > 0.7 ? 1 : 0, 10, dt);
    m.root.position.copy(this.pos);
    m.root.position.y += P.jump * 0.25;
    m.root.rotation.y = this.yaw;
    m.update(dt, P);
  }
}
