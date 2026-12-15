import { clamp } from '../core/math';
import { surfaceAt, TERRAIN_HALF, type SurfaceInfo, type V2 } from './island';

export type SurfaceFn = (x: number, z: number, out: SurfaceInfo) => SurfaceInfo;

/** Anything gameplay can ask about the ground: one island or the whole archipelago. */
export abstract class HeightField {
  abstract heightAt(x: number, z: number): number;

  /** Height of the water surface at (x, z): the sea (0) or a mountain lake. */
  waterAt(_x: number, _z: number): number {
    return 0;
  }

  /** Height of a cave ceiling above (x, z), or Infinity under the open sky. */
  ceilingAt(_x: number, _z: number): number {
    return Infinity;
  }

  /** Whatever is higher: the ground or the water on top of it. */
  floorAt(x: number, z: number): number {
    return Math.max(this.heightAt(x, z), this.waterAt(x, z));
  }

  protected get normalStep(): number {
    return 4;
  }

  /** Unit normal as [nx, ny, nz]. */
  normalAt(x: number, z: number, out: [number, number, number] = [0, 1, 0]): [number, number, number] {
    const e = this.normalStep;
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const nx = -hx;
    const ny = 2 * e;
    const nz = -hz;
    const l = Math.hypot(nx, ny, nz);
    out[0] = nx / l;
    out[1] = ny / l;
    out[2] = nz / l;
    return out;
  }

  slopeDegAt(x: number, z: number): number {
    const n = this.normalAt(x, z);
    return (Math.acos(clamp(n[1], -1, 1)) * 180) / Math.PI;
  }

  /** Highest terrain point along a short segment, for look-ahead collision checks. */
  maxHeightAlong(x0: number, z0: number, x1: number, z1: number, samples = 6): number {
    let m = -Infinity;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      m = Math.max(m, this.heightAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t));
    }
    return m;
  }
}

/**
 * Pre-sampled terrain grid of one island. Fast bilinear height and normal queries for gameplay,
 * and the source data for the terrain mesh, the ground cover and the water depth.
 */
export class Heightmap extends HeightField {
  readonly size: number; // vertices per side
  readonly cell: number; // metres between samples
  readonly half: number;
  readonly minX: number;
  readonly minZ: number;
  readonly heights: Float32Array;
  /** Per-vertex surface weights: sand, path, forest, special (glade/village/...) (RGBA, 0..255). */
  readonly surface: Uint8Array;
  readonly stream: Uint8Array;

  constructor(cell = 4, fn: SurfaceFn = surfaceAt, centre: V2 = [0, 0], half = TERRAIN_HALF) {
    super();
    this.cell = cell;
    this.half = half;
    this.minX = centre[0] - half;
    this.minZ = centre[1] - half;
    this.size = Math.round((half * 2) / cell) + 1;
    const n = this.size * this.size;
    this.heights = new Float32Array(n);
    this.surface = new Uint8Array(n * 4);
    this.stream = new Uint8Array(n);
    const info: SurfaceInfo = { height: 0, sand: 0, rock: 0, path: 0, forest: 0, glade: 0, stream: 0 };
    for (let j = 0; j < this.size; j++) {
      const z = this.minZ + j * cell;
      for (let i = 0; i < this.size; i++) {
        const x = this.minX + i * cell;
        fn(x, z, info);
        const k = j * this.size + i;
        this.heights[k] = info.height;
        this.surface[k * 4] = info.sand * 255;
        this.surface[k * 4 + 1] = info.path * 255;
        this.surface[k * 4 + 2] = info.forest * 255;
        this.surface[k * 4 + 3] = info.glade * 255;
        this.stream[k] = info.stream * 255;
      }
    }
  }

  protected override get normalStep(): number {
    return this.cell;
  }

  contains(x: number, z: number): boolean {
    const span = this.half * 2;
    return x >= this.minX && x <= this.minX + span && z >= this.minZ && z <= this.minZ + span;
  }

  /** Grid index of the sample nearest to (x, z). */
  index(x: number, z: number): number {
    const i = clamp(Math.round((x - this.minX) / this.cell), 0, this.size - 1);
    const j = clamp(Math.round((z - this.minZ) / this.cell), 0, this.size - 1);
    return j * this.size + i;
  }

  heightAt(x: number, z: number): number {
    const fx = clamp((x - this.minX) / this.cell, 0, this.size - 1.0001);
    const fz = clamp((z - this.minZ) / this.cell, 0, this.size - 1.0001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const s = this.size;
    const h = this.heights;
    const a = h[j * s + i];
    const b = h[j * s + i + 1];
    const c = h[(j + 1) * s + i];
    const d = h[(j + 1) * s + i + 1];
    // Match the mesh triangulation (diagonal from (i,j+1) to (i+1,j)).
    if (u + v <= 1) return a + (b - a) * u + (c - a) * v;
    return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
}
