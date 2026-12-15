import { Color, FogExp2, PMREMGenerator, Scene, Vector3, type WebGLRenderTarget, type WebGLRenderer } from 'three';
import type { QualityProfile } from '../core/quality';
import { Lighting } from '../render/Lighting';
import { Constellation } from '../render/Constellation';
import { Sky } from '../render/Sky';
import { ATMOSPHERES, cloneAtmosphere, type Atmosphere, type TimeOfDay } from '../render/timeOfDay';
import { ISLANDS, nearestIsland, zoneAtWorld, type IslandDef } from './archipelago';
import { Colliders } from './Colliders';
import { Ground } from './Ground';
import { GroundCover, makeCoverTextures } from './GroundCover';
import { Heightmap } from './Heightmap';
import { type Zone } from './island';
import { Beacon } from './Beacon';
import { Life } from './Life';
import { buildProps, type PropHandles } from './Props';
import { Shards } from './Shards';
import { Terrain } from './Terrain';
import { bakeAO } from './terrainAO';
import { placeTrees } from './treePlacement';
import { Trees } from './Trees';
import { Critters } from '../village/Critters';
import { populate } from '../village/islandLife';
import { Village } from '../village/Village';
import { Villagers } from '../village/Villagers';
import { VILLAGE } from '../village/villageLayout';
import { ALPINE } from './alpine';
import { Cave } from './Cave';
import { Puffs } from './Puffs';
import { Water } from './Water';
import { Weather } from './Weather';
import { Winter } from './Winter';
import { Environment, type TimeMode } from './Environment';
import { SKY_PLATFORM, SkyIslands } from './SkyIslands';
import { WaterFeatures } from './WaterFeatures';

/** One island's terrain, trees and grass. */
export interface IslandBuild {
  def: IslandDef;
  hm: Heightmap;
  terrain: Terrain;
  trees: Trees;
  cover: GroundCover;
}

const fogTint = new Color();

/** The islands and everything on them, plus sky, light and time of day. */
export class World {
  readonly scene = new Scene();
  /** The whole archipelago for gameplay queries. */
  readonly hm: Ground;
  readonly islands: IslandBuild[];
  readonly colliders = new Colliders();
  readonly water: Water;
  readonly sky = new Sky();
  readonly lighting: Lighting;
  readonly props: PropHandles;
  readonly features: WaterFeatures;
  readonly life: Life;
  readonly shards: Shards;
  readonly beacon = new Beacon();
  readonly constellation = new Constellation();
  readonly village: Village;
  readonly villagers: Villagers;
  readonly critters: Critters;
  readonly weather = new Weather();
  readonly puffs = new Puffs();
  readonly cave: Cave;
  readonly winter: Winter;
  readonly sky_islands = new SkyIslands();
  /** True while the girl is in the crystal caves. */
  underground = false;
  readonly atmosphere: Atmosphere;
  /** Time of day, weather and season (see `Environment`). */
  readonly env = new Environment();
  private pmrem: PMREMGenerator;
  private envDirty = true;
  private envTimer = 0;
  /** A sky used only to light shiny things (image-based lighting), and what it was last made from. */
  private envSky = new Sky();
  private envScene = new Scene();
  private envTarget: WebGLRenderTarget | null = null;
  private envKey: number[] = [];

  constructor(
    private renderer: WebGLRenderer,
    profile: QualityProfile,
  ) {
    this.islands = ISLANDS.map((def) => {
      const hm = new Heightmap(3, def.surfaceAt, def.centre, def.half);
      const trees = new Trees(placeTrees(def.id, hm, profile.treeCount), this.colliders);
      trees.setMaxDistance(profile.drawDistance * 0.7);
      const cover = new GroundCover(hm, makeCoverTextures(hm, def.id), profile.grassDistance * 0.45, profile.grassDensity, def.id);
      return { def, hm, terrain: new Terrain(hm, def.id, false, bakeAO(hm, -3)), trees, cover };
    });
    this.hm = new Ground(this.islands.map((i) => i.hm));
    this.cave = new Cave(this.colliders, this.hm);
    this.hm.addCave(this.cave.floor, this.cave.ceiling);
    // No grass growing inside the cave entrance.
    const m = this.cave.mouth;
    this.island('alpine').cover.clear(m.x - Math.sin(this.cave.mouthYaw) * 2, m.z - Math.cos(this.cave.mouthYaw) * 2, 7);
    const main = this.main.hm;
    this.water = new Water(this.hm, profile.waterDetail);
    this.lighting = new Lighting(this.scene);
    this.lighting.configure(profile);
    this.props = buildProps(main, this.colliders);
    const sf = ALPINE.snowFall;
    const [lx, lz] = ALPINE.lake.at;
    const at = (r: number) => {
      const x = lx + Math.cos(sf.angle) * r;
      const z = lz + Math.sin(sf.angle) * r;
      return new Vector3(x, this.hm.heightAt(x, z), z);
    };
    this.features = new WaterFeatures(this.hm, this.props.waterfallTop, this.props.waterfallBase, {
      top: at(sf.top),
      base: at(sf.base),
      waterY: ALPINE.lake.level,
      width: 6,
    });
    this.life = new Life(main, profile.particles);
    this.shards = new Shards(main);
    this.village = new Village(this.hm, this.colliders);
    this.village.onSparks = (at) => this.puffs.emit('sparks', at);
    this.villagers = new Villagers(this.hm);
    this.critters = new Critters(this.hm, this.colliders);
    // No grass poking through the pier planks.
    const pier = VILLAGE.pier;
    for (let k = 0; k <= 1; k += 0.25) {
      this.island('jungle').cover.clear(pier.from.x + (pier.to.x - pier.from.x) * k * 0.4, pier.from.z + (pier.to.z - pier.from.z) * k * 0.4, 3.5);
    }
    populate(this.critters, this.hm, profile.animals);

    this.scene.add(this.sky.mesh, this.water.mesh, this.props.group, this.life.group);
    for (const l of this.water.lakes) this.scene.add(l);
    for (const i of this.islands) {
      this.scene.add(i.terrain.mesh, i.cover.grass, i.cover.flowers);
      for (const m of i.trees.meshes) this.scene.add(m);
    }
    this.scene.add(this.shards.group, this.beacon.mesh, this.constellation.group);
    this.scene.add(this.village.group, this.villagers.group, this.critters.group, this.weather.group);
    this.scene.add(this.cave.group, this.cave.mouthGroup, this.puffs.points);
    this.winter = new Winter(this);
    this.scene.add(this.winter.group, this.sky_islands.group);
    // After the sea is built (its depth map must not see the floating islands as shallows).
    this.hm.addPlatform(SKY_PLATFORM);
    this.weather.enabled = profile.weather;
    for (const m of this.features.meshes) this.scene.add(m);

    this.atmosphere = cloneAtmosphere(ATMOSPHERES.day);
    this.env.onRainEnd = () => this.weather.rainbow();
    this.scene.fog = new FogExp2(this.atmosphere.fog.getHex(), this.atmosphere.fogDensity);
    this.pmrem = new PMREMGenerator(renderer);
    this.scene.environmentIntensity = 0.6;
    this.applyAtmosphere();
  }

  /** The part of the day it is now (from the clock, or the parent's fixed choice). */
  get timeOfDay(): TimeOfDay {
    return this.env.phase;
  }

  /** Go to a part of the day (scenes, tools): the clock jumps there, fading over `seconds`. */
  setTimeOfDay(t: TimeOfDay, seconds = 0): void {
    this.env.showTime(t, seconds, this.atmosphere);
    this.refreshSky();
  }

  /** The settings: clock or a fixed part of the day. */
  setTimeMode(mode: TimeMode, seconds = 0): void {
    this.env.setTimeMode(mode, seconds, this.atmosphere);
    this.refreshSky();
  }

  /** Snap time, weather and season into place (loading, starting an adventure). */
  settleEnvironment(): void {
    this.env.settle();
    this.winter.set(this.env.season === 'winter', true);
    this.refreshSky();
  }

  private refreshSky(): void {
    this.env.compose(this.atmosphere);
    this.applyAtmosphere();
    this.envTimer = 0;
  }

  /** The main island (where the story starts). */
  get main(): IslandBuild {
    return this.islands[0];
  }

  island(id: IslandDef['id']): IslandBuild {
    return this.islands.find((i) => i.def.id === id)!;
  }

  /** The grass of the main island (little dragons clear a spot around their hiding places). */
  get cover(): GroundCover {
    return this.main.cover;
  }

  setQuality(profile: QualityProfile): void {
    this.lighting.configure(profile);
    this.water.setDetail(profile.waterDetail);
    for (const i of this.islands) i.trees.setMaxDistance(profile.drawDistance * 0.7);
    this.weather.enabled = profile.weather;
  }

  /** True if a tree trunk stands near (x, z) on any island. */
  treeBlocked(x: number, z: number): boolean {
    return this.islands.some((i) => i.hm.contains(x, z) && i.trees.blocked(x, z));
  }

  /** Everything that belongs to the open air (hidden underground). */
  private get outdoors(): Array<{ visible: boolean }> {
    return [
      this.sky.mesh,
      this.water.mesh,
      ...this.water.lakes,
      ...this.islands.flatMap((i) => [i.terrain.mesh, i.cover.grass, i.cover.flowers, ...i.trees.meshes]),
      this.props.group,
      this.life.group,
      ...this.features.meshes,
      this.shards.group,
      this.beacon.mesh,
      this.constellation.group,
      this.village.group,
      this.villagers.group,
      this.critters.group,
      this.weather.group,
      this.cave.mouthGroup,
      this.winter.group,
      this.sky_islands.group,
    ];
  }

  /** Go down into the crystal caves (or come back up): swap scenery, light and air. */
  setUnderground(on: boolean): void {
    if (on === this.underground) return;
    this.underground = on;
    for (const o of this.outdoors) o.visible = !on;
    this.cave.setVisible(on);
    if (on) {
      const fog = this.scene.fog as FogExp2;
      fog.color.set('#0d0a1a');
      fog.density = 0.028;
      this.lighting.sun.intensity = 0;
      this.lighting.hemi.color.set('#6c64b8');
      this.lighting.hemi.groundColor.set('#1c2a3a');
      this.lighting.hemi.intensity = 0.5;
      // The sky's soft light (environmentIntensity 0.6) stays on in the caves: the walls never go pitch black.
      this.renderer.toneMappingExposure = 1.05;
    } else {
      this.applyAtmosphere();
    }
  }

  private applyAtmosphere(): void {
    if (this.underground) return;
    const a = this.atmosphere;
    this.sky.apply(a, a.stars > 0.5);
    this.lighting.apply(a);
    this.water.apply(a);
    const fog = this.scene.fog as FogExp2;
    fog.color.copy(a.fog);
    fog.density = a.fogDensity;
    this.renderer.toneMappingExposure = a.exposure;
    for (const i of this.islands) i.terrain.setGlow(a.glow);
    this.envDirty = true;
  }

  /** Image-based lighting from the sky only (cheap, refreshed when the sky changes). */
  private refreshEnvironment(): void {
    this.envDirty = false;
    const a = this.atmosphere;
    // Only re-render when the sky really looks different (the clock moves it a little every frame).
    const key = [...a.zenith.toArray(), ...a.horizon.toArray(), ...a.sunGlow.toArray(), ...a.sunDir.toArray(), a.stars, a.cover];
    if (this.envTarget && key.every((v, i) => Math.abs(v - (this.envKey[i] ?? Infinity)) < 0.01)) return;
    this.envKey = key;
    this.envSky.apply(a, a.stars > 0.5);
    if (!this.envSky.mesh.parent) this.envScene.add(this.envSky.mesh);
    const rt = this.pmrem.fromScene(this.envScene, 0.04, 0.1, 1000);
    this.scene.environment = rt.texture;
    this.envTarget?.dispose();
    this.envTarget = rt;
  }

  update(dt: number, time: number, cam: Vector3, focus: Vector3): void {
    const isl = nearestIsland(focus.x, focus.z);
    this.env.place = Math.hypot(focus.x - isl.centre[0], focus.z - isl.centre[1]) > isl.half ? 'sea' : isl.id;
    this.env.update(dt);
    this.env.compose(this.atmosphere);
    this.winter.set(this.env.season === 'winter');
    this.applyAtmosphere();
    // The sky's light on shiny things changes slowly: refresh it every few seconds, not every frame.
    this.envTimer -= dt;
    if (this.envDirty && this.envTimer <= 0) {
      this.refreshEnvironment();
      this.envTimer = 2.5;
    }
    // Shadows reach further the higher the camera is above the ground (flying over the island).
    const alt = cam.y - this.hm.floorAt(cam.x, cam.z);
    this.lighting.follow(focus, this.underground ? 0 : (alt - 8) / 70);
    this.puffs.update(dt);
    if (this.underground) {
      this.cave.update(dt, time, focus);
      return;
    }
    this.sky.update(time, cam);
    this.water.update(time);
    for (const i of this.islands) {
      i.trees.update(dt, time, cam);
      i.cover.update(time, cam, this.atmosphere.glow);
    }
    this.updateClimate(dt, focus);
    this.winter.update(dt);
    this.sky_islands.update(dt, this.atmosphere.stars);
    this.village.update(dt, time, this.atmosphere.stars, cam);
    this.weather.update(dt, time, cam, this.atmosphere, this.env);
    this.features.update(time, 1 - this.atmosphere.stars * 0.62);
    this.life.update(dt, time, cam, this.atmosphere.glow);
    this.shards.update(dt, time);
    this.beacon.update(dt, time, focus);
    this.constellation.update(dt, cam, this.atmosphere.stars, time);
  }

  /** Each island has its own air: misty and warm over the jungle, crisp and clear in the mountains. */
  private updateClimate(dt: number, focus: Vector3): void {
    if (this.underground) return;
    const isl = nearestIsland(focus.x, focus.z);
    const fog = this.scene.fog as FogExp2;
    const a = this.atmosphere;
    const c = isl.climate;
    const d = Math.hypot(focus.x - isl.centre[0], focus.z - isl.centre[1]);
    const w = c.reach > 0 ? 1 - Math.min(1, Math.max(0, (d - c.reach * 0.6) / (c.reach * 0.6))) : 0;
    this.climateW += (w - this.climateW) * (1 - Math.exp(-0.8 * dt));
    const k = this.climateW * (1 - a.stars * 0.6);
    fog.color.copy(a.fog).lerp(fogTint.set(c.fog).multiplyScalar(0.25 + 0.75 * (1 - a.stars)), k * 0.6);
    fog.density = a.fogDensity * (1 + (c.fogMul - 1) * this.climateW);
  }
  private climateW = 0;

  // --- queries ---------------------------------------------------------------

  groundAt = (x: number, z: number): number => this.hm.heightAt(x, z);

  zoneAt(x: number, z: number): Zone | null {
    return zoneAtWorld(x, z);
  }

  /** Distance from a point to the open sea shoreline, roughly: positive inland. */
  nearWater(x: number, z: number): number {
    let best = Infinity;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      for (let d = 4; d < 60; d += 8) {
        if (this.hm.heightAt(x + Math.cos(ang) * d, z + Math.sin(ang) * d) < 0) {
          best = Math.min(best, d);
          break;
        }
      }
    }
    return best;
  }
}
