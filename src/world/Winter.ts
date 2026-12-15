import { Color, Group, type Material, MeshStandardMaterial, type Vector3 } from 'three';
import { bayAt } from '../village/villageLayout';
import { POI } from './island';
import { SNOW } from './season';
import { dryFlatSpot } from './spots';
import { christmasTree } from './winterDecor';
import type { World } from './World';

const white = new Color('#ffffff');

/**
 * Winter on the islands: snow settling on the ground and trees (shared `SNOW` uniform), snow
 * falling everywhere, the mountain lakes frozen over, and Christmas trees with lights in the
 * village and on the beach. Eased in and out over a few seconds.
 */
export class Winter {
  readonly group = new Group();
  private target = 0;
  private ice: MeshStandardMaterial;
  private water: Material[] = [];
  private lights: MeshStandardMaterial[] = [];
  private trees: Group[] = [];
  private time = 0;
  /** Where the Christmas trees stand (gifts and games use them as landmarks). */
  readonly treeSpots: Vector3[] = [];

  constructor(private world: World) {
    this.group.name = 'winter';
    this.ice = new MeshStandardMaterial({ color: '#cfe8f4', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92 });
    for (const l of world.water.lakes) this.water.push(l.material as Material);
    const v = bayAt(0.3, 80);
    // Well away from where the first meeting happens (spawn, the resting dragon, the fish basket, the boat).
    const story = [POI.spawn, POI.dragonRest, POI.boat, POI.basketBeach];
    const clear = (x: number, z: number) => story.every(([sx, sz]) => Math.hypot(x - sx, z - sz) > 16);
    const free = (x: number, z: number) => clear(x, z) && !world.treeBlocked(x, z) && !world.colliders.blocks(x, z, 2.5);
    for (const [x, z, h] of [
      [v.x, v.z, 8],
      [POI.spawn[0] - 30, POI.spawn[1] - 6, 6.5],
    ]) {
      const s = dryFlatSpot(world.hm, x, z, { free, maxR: 30 });
      const t = christmasTree(h);
      t.group.position.set(s.x, s.y - 0.1, s.z);
      this.group.add(t.group);
      this.trees.push(t.group);
      this.lights.push(...t.lights);
      world.colliders.addCylinder({ x: s.x, z: s.z, r: 1.2, top: s.y + h });
      this.treeSpots.push(t.group.position);
    }
    this.group.visible = false;
  }

  /** Switch winter on or off (eased; `instant` for loading). */
  set(on: boolean, instant = false): void {
    this.target = on ? 1 : 0;
    if (instant) SNOW.value = this.target;
  }

  get on(): boolean {
    return this.target > 0.5;
  }

  update(dt: number): void {
    this.time += dt;
    const w = this.world;
    SNOW.value += (this.target - SNOW.value) * Math.min(1, dt * 0.5);
    if (Math.abs(this.target - SNOW.value) < 0.002) SNOW.value = this.target;
    const s = SNOW.value;
    this.group.visible = s > 0.05 && !w.underground;
    for (const t of this.trees) t.scale.setScalar(Math.max(0.001, Math.min(1, s * 1.5)));
    // Lights twinkle in turn, brighter at night.
    const night = w.atmosphere.stars;
    this.lights.forEach((m, i) => (m.emissiveIntensity = (0.6 + night * 1.6) * (0.55 + 0.45 * Math.sin(this.time * 2.2 + i * Math.PI))));
    // The lakes freeze over.
    const frozen = s > 0.5;
    w.water.lakes.forEach((l, i) => (l.material = frozen ? this.ice : this.water[i]));
    w.weather.winter = s;
    // Snow on the ground brightens the shadows.
    if (!w.underground) w.lighting.hemi.groundColor.copy(w.atmosphere.hemiGround).lerp(white, s * 0.45);
  }
}
