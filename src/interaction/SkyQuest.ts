import { AdditiveBlending, DoubleSide, Group, Mesh, MeshStandardMaterial, ShaderMaterial, TorusGeometry, Vector3 } from 'three';
import { PALETTES } from '../dragon/DragonMaterials';
import type { DragonActor } from '../dragon/DragonActor';
import { SKY_CENTRE, SKY_ISLANDS, skyTop } from '../world/SkyIslands';
import { glowMat } from '../world/winterDecor';
import type { Adventure } from './Adventure';
import type { Extra, GuideTarget } from './Extras';
import { FEATHERS, featherAt } from './feathers';
import { nearestGuide } from './Extras';
import { T } from '../ui/strings';

const tmp = new Vector3();

/** The rainbow that lights up over the archipelago once all the feathers are found. */
function bigRainbow(): Mesh {
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount;
      varying vec2 vUv;
      vec3 band(float t) {
        vec3 c = vec3(1.0, 0.2, 0.2);
        c = mix(c, vec3(1.0, 0.6, 0.1), smoothstep(0.1, 0.25, t));
        c = mix(c, vec3(1.0, 0.95, 0.2), smoothstep(0.25, 0.4, t));
        c = mix(c, vec3(0.3, 0.9, 0.3), smoothstep(0.4, 0.55, t));
        c = mix(c, vec3(0.2, 0.6, 1.0), smoothstep(0.55, 0.7, t));
        c = mix(c, vec3(0.45, 0.3, 1.0), smoothstep(0.7, 0.85, t));
        return c;
      }
      void main() {
        float t = vUv.y;
        float edge = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t);
        gl_FragColor = vec4(band(t) * edge * uAmount * 0.55, 1.0);
      }`,
  });
  const m = new Mesh(new TorusGeometry(620, 26, 12, 64, Math.PI), mat);
  m.frustumCulled = false;
  return m;
}

/**
 * The sky islands' little adventure: seven rainbow feathers to find (floating in the air, or lying
 * on the islands), cloud dragons circling around, and at the end a rainbow over the whole
 * archipelago. No order, no rush; the feathers stay found.
 */
export class SkyQuest implements Extra {
  private group = new Group();
  private feathers: Mesh[] = [];
  private cloudDragons: { actor: DragonActor; ang: number; r: number; y: number; speed: number }[] = [];
  private rainbow: Mesh;
  private rainbowAmt = 0;
  private time = 0;
  private told = false;

  constructor(private a: Adventure) {
    const { world, family } = a.d;
    this.group.name = 'sky-quest';
    FEATHERS.forEach((f) => {
      const m = new Mesh(featherGeo(), glowMat(1.4));
      (m.material as MeshStandardMaterial).color.set(f.color);
      const p = featherAt(f);
      m.position.set(p.x, p.y, p.z);
      this.group.add(m);
      this.feathers.push(m);
    });
    this.rainbow = bigRainbow();
    // Between the main island and the sky islands, facing the beach.
    this.rainbow.position.set(SKY_CENTRE[0] * 0.5, -80, (SKY_CENTRE[1] + 380) * 0.5);
    this.rainbow.rotation.y = 0.1;
    this.rainbow.visible = false;
    world.scene.add(this.group, this.rainbow);
    for (let i = 0; i < 3; i++) {
      const actor = family.make(PALETTES.cloud, 0.7);
      actor.root.name = `cloud-dragon-${i}`;
      world.scene.add(actor.root);
      family.extra.push(actor);
      this.cloudDragons.push({ actor, ang: (i / 3) * Math.PI * 2, r: 70 + i * 22, y: 165 + i * 12, speed: 0.12 + i * 0.03 });
    }
  }

  private get d() {
    return this.a.d;
  }

  private get fun() {
    return this.d.save.data.fun;
  }

  get available(): boolean {
    return this.a.taming.tamed && this.a.director.quest.finale;
  }

  start(): void {
    this.rainbowAmt = this.fun.rainbow ? 1 : 0;
    this.told = false;
  }

  update(dt: number): void {
    this.time += dt;
    const { world, dragon, player, ui, audio } = this.d;
    const out = world.underground;
    const on = this.available && !out;
    this.group.visible = on;
    world.sky_islands.group.visible = !out;
    FEATHERS.forEach((f, i) => {
      const m = this.feathers[i];
      m.visible = on && !this.fun.feathers.includes(i);
      if (!m.visible) return;
      const p = featherAt(f);
      m.position.set(p.x, p.y + Math.sin(this.time * 1.5 + i) * 0.4, p.z);
      m.rotation.y = this.time * 1.2 + i;
    });
    // Cloud dragons circle lazily around the islands.
    for (const c of this.cloudDragons) {
      c.actor.root.visible = !out;
      if (out) continue;
      c.ang += dt * c.speed;
      const p = tmp.set(SKY_CENTRE[0] + Math.cos(c.ang) * c.r, c.y + Math.sin(c.ang * 2) * 6, SKY_CENTRE[1] + Math.sin(c.ang) * c.r);
      c.actor.setFlight(p, c.ang + Math.PI, Math.cos(c.ang * 2) * 0.1, 0.35, Math.sin(this.time * 0.5 + c.r) > 0.6 ? 0.6 : 0.15, 0.8);
      c.actor.update(dt);
    }
    // The rainbow fades in after the last feather.
    this.rainbowAmt += ((this.fun.rainbow ? 1 : 0) - this.rainbowAmt) * Math.min(1, dt * 0.3);
    this.rainbow.visible = this.rainbowAmt > 0.01 && !out;
    (this.rainbow.material as ShaderMaterial).uniforms.uAmount.value = this.rainbowAmt * (1 - world.atmosphere.stars * 0.7);
    if (!on) return;
    if (!this.told && this.fun.feathers.length === 0 && this.a.mode === 'walk' && !this.d.save.data.discoveries.includes('sky')) {
      this.told = true;
      this.a.later(4, () => ui.toast('☁️', T.fun.sky.told));
    }
    // Pick up feathers: fly through them, or walk up to them on the islands.
    const riding = this.a.isRiding;
    const p = riding ? dragon.position : player.position;
    if (Math.hypot(p.x - SKY_CENTRE[0], p.z - SKY_CENTRE[1]) < 160 && p.y > 100) this.a.discover('sky');
    FEATHERS.forEach((f, i) => {
      if (this.fun.feathers.includes(i)) return;
      const fp = this.feathers[i].position;
      if (fp.distanceTo(p) > (riding ? 8 : 2.2) + (riding ? 0 : 1)) return;
      this.fun.feathers.push(i);
      world.puffs.emit('sparkle', fp);
      audio.discover();
      const n = this.fun.feathers.length;
      ui.toast('🪶', T.fun.sky.feather(f.name, n, FEATHERS.length), T.fun.sky.featherSub);
      if (n === FEATHERS.length) {
        this.fun.rainbow = true;
        this.a.later(1.5, () => {
          ui.toast('🌈', T.fun.sky.rainbow);
          audio.discover();
          this.a.discover('rainbow');
        });
      }
      this.d.save.flush();
    });
  }

  private get near(): boolean {
    const p = this.a.focus;
    return Math.hypot(p.x - SKY_CENTRE[0], p.z - SKY_CENTRE[1]) < 400;
  }

  /** Far away: point at the sky islands themselves, once nothing else is going on. */
  farGuide(): GuideTarget | null {
    if (!this.available || this.fun.rainbow || this.d.world.underground || this.near) return null;
    return { pos: tmp.set(SKY_CENTRE[0], 150, SKY_CENTRE[1]), icon: '☁️' };
  }

  /** Close by: the nearest feather. */
  guide(): GuideTarget | null {
    if (!this.available || this.fun.rainbow || this.d.world.underground || !this.near) return null;
    const left = this.feathers.filter((_, i) => !this.fun.feathers.includes(i));
    return nearestGuide(this.a.focus, left.map((m) => m.position), '🪶');
  }

  hint(): string | null {
    if (!this.available || this.fun.rainbow) return null;
    const p = this.a.isRiding ? this.d.dragon.position : this.d.player.position;
    if (Math.hypot(p.x - SKY_CENTRE[0], p.z - SKY_CENTRE[1]) < 220) return T.fun.sky.hint(this.fun.feathers.length, FEATHERS.length);
    return null;
  }

  /** Where the dragon can land on the big sky island. */
  static landing(): { x: number; y: number; z: number } {
    const d = SKY_ISLANDS[0];
    return { x: d.x, y: skyTop(d, d.x, d.z), z: d.z };
  }
}

/** A long soft feather (a flattened, tapered spindle). */
function featherGeo() {
  const g = new TorusGeometry(0.7, 0.28, 6, 16, Math.PI * 0.95);
  g.scale(0.6, 1.6, 0.35);
  g.rotateZ(Math.PI / 2);
  return g;
}
