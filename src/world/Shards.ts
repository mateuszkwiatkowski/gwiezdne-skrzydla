import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Heightmap } from './Heightmap';
import { softDot } from '../render/materials';

/**
 * Star shards float along the prettiest flight routes (beach, stream, lagoon and arch,
 * waterfall, glade, sea stacks, a high loop). Flying through one collects it.
 * `h` is metres above the ground/sea unless `abs` is set.
 */
export const SHARD_SPOTS: ReadonlyArray<{ x: number; z: number; h: number; abs?: boolean }> = [
  // Along the beach, low over the waves.
  { x: -150, z: 430, h: 10 },
  { x: -80, z: 445, h: 10 },
  { x: 0, z: 452, h: 10 },
  { x: 80, z: 445, h: 10 },
  { x: 150, z: 430, h: 10 },
  // Up the stream through the valley.
  { x: -72, z: 240, h: 12 },
  { x: -58, z: 160, h: 12 },
  { x: -44, z: 80, h: 12 },
  { x: -48, z: 10, h: 12 },
  // Lagoon, through the rock arch and out to sea.
  { x: -352, z: -28, h: 9, abs: true },
  { x: -405, z: -26, h: 8, abs: true },
  { x: -468, z: -24, h: 7, abs: true },
  { x: -525, z: -20, h: 9, abs: true },
  // Up the waterfall.
  { x: -305, z: -125, h: 18 },
  { x: -285, z: -170, h: 24 },
  // Over the hidden glade.
  { x: -150, z: -332, h: 14 },
  { x: -118, z: -298, h: 18 },
  { x: -182, z: -362, h: 18 },
  // Cliffs and sea stacks.
  { x: 300, z: -300, h: 22 },
  { x: 228, z: -345, h: 22 },
  { x: 330, z: -215, h: 20 },
  { x: 352, z: -338, h: 40, abs: true },
  { x: 372, z: -400, h: 44, abs: true },
  // A high loop over the middle of the island.
  { x: 0, z: 0, h: 120, abs: true },
  { x: 80, z: -80, h: 130, abs: true },
  { x: -80, z: -80, h: 125, abs: true },
  // Northern ridge and the east coast.
  { x: 0, z: -385, h: 20 },
  { x: -80, z: -420, h: 18 },
  { x: 385, z: 0, h: 15 },
  { x: 350, z: 150, h: 15 },
];

export const SHARD_COUNT = SHARD_SPOTS.length;
export const SHARD_RADIUS = 7;

export function shardPositions(groundAt: (x: number, z: number) => number): Vector3[] {
  return SHARD_SPOTS.map((s) => new Vector3(s.x, s.abs ? s.h : Math.max(groundAt(s.x, s.z), 0) + s.h, s.z));
}

const m4 = new Matrix4();
const q = new Quaternion();
const up = new Vector3(0, 1, 0);
const sc = new Vector3();

export class Shards {
  readonly group = new Group();
  readonly positions: Vector3[];
  private mesh: InstancedMesh;
  private glow: Points;
  private collected = new Set<number>();
  private pops = new Map<number, number>();

  constructor(hm: Heightmap) {
    this.positions = shardPositions((x, z) => hm.heightAt(x, z));
    const mat = new MeshStandardMaterial({ color: '#ffe08a', emissive: new Color('#ffb52e'), emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.3 });
    this.mesh = new InstancedMesh(new OctahedronGeometry(0.8, 0), mat, SHARD_COUNT);
    this.mesh.frustumCulled = false;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(SHARD_COUNT * 3), 3));
    this.glow = new Points(
      g,
      new PointsMaterial({ color: '#ffd76a', size: 7, map: softDot(), transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending, fog: false }),
    );
    this.glow.frustumCulled = false;
    this.group.add(this.mesh, this.glow);
    this.group.name = 'shards';
  }

  setCollected(indices: Iterable<number>): void {
    this.collected = new Set(indices);
    this.pops.clear();
  }

  /** Play a little pop and hide it. */
  collect(i: number): void {
    this.collected.add(i);
    this.pops.set(i, 0);
  }

  /** Index of an uncollected shard within reach of `p`, or -1. */
  touching(p: Vector3, radius = SHARD_RADIUS): number {
    for (let i = 0; i < this.positions.length; i++) {
      if (!this.collected.has(i) && this.positions[i].distanceToSquared(p) < radius * radius) return i;
    }
    return -1;
  }

  update(dt: number, time: number): void {
    const gp = this.glow.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < this.positions.length; i++) {
      const p = this.positions[i];
      let s = 1;
      if (this.collected.has(i)) {
        const t = this.pops.get(i);
        if (t === undefined || t > 0.5) s = 0;
        else {
          this.pops.set(i, t + dt);
          s = 1 + t * 3 - t * t * 8;
        }
      }
      const y = p.y + Math.sin(time * 1.3 + i) * 0.5;
      q.setFromAxisAngle(up, time * 1.5 + i);
      m4.compose(sc.set(p.x, y, p.z), q, new Vector3(s * 0.8, s * 1.4, s * 0.8));
      this.mesh.setMatrixAt(i, m4);
      gp.setXYZ(i, p.x, s > 0 ? y : -9999, p.z);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    gp.needsUpdate = true;
  }
}
