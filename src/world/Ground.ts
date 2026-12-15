import { waterLevelAt } from './archipelago';
import { HeightField, type Heightmap } from './Heightmap';

/** Sea floor far away from every island. */
export const DEEP_SEA = -18;

/**
 * The whole archipelago as one height field for gameplay: walking, flying, landing and the camera.
 * Island squares may overlap a little out at sea; the higher sample wins there.
 */
/** Extra solid ground on top of the islands (the floating sky islands). */
export interface Platform {
  contains(x: number, z: number): boolean;
  heightAt(x: number, z: number): number;
}

export class Ground extends HeightField {
  private ceiling: Heightmap | null = null;
  private platforms: Platform[] = [];

  addPlatform(p: Platform): void {
    this.platforms.push(p);
  }

  constructor(readonly maps: Heightmap[]) {
    super();
  }

  /** Add the caves: their floor joins the ground, their roof keeps the camera inside. */
  addCave(floor: Heightmap, ceiling: Heightmap): void {
    this.maps.push(floor);
    this.ceiling = ceiling;
  }

  override ceilingAt(x: number, z: number): number {
    return this.ceiling?.contains(x, z) ? this.ceiling.heightAt(x, z) : Infinity;
  }

  heightAt(x: number, z: number): number {
    let h = -Infinity;
    for (const m of this.maps) if (m.contains(x, z)) h = Math.max(h, m.heightAt(x, z));
    for (const p of this.platforms) if (p.contains(x, z)) h = Math.max(h, p.heightAt(x, z));
    return h === -Infinity ? DEEP_SEA : h;
  }

  override waterAt(x: number, z: number): number {
    return waterLevelAt(x, z);
  }
}
