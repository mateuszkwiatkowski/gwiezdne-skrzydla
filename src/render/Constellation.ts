import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Points, PointsMaterial, Vector3 } from 'three';
import { softDot } from './materials';

// A little dragon drawn in the northern sky: [azimuth°, elevation°] (0° = north, positive = east).
const STARS: Array<[number, number]> = [
  [4, 41], // 0 head
  [0, 37], // 1 neck
  [-5, 34], // 2 shoulders
  [-12, 32], // 3 hips
  [-19, 31], // 4 tail
  [-25, 33], // 5 tail
  [-28, 38], // 6 tail tip
  [-6, 42], // 7 wing
  [-11, 50], // 8 wing tip
  [-2, 52], // 9 wing tip
  [-12, 26], // 10 lower wing
  [-5, 21], // 11 lower wing tip
  [-16, 20], // 12 lower wing tip
];
const LINES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
  [2, 7], [7, 8], [7, 9], [8, 9],
  [3, 10], [10, 11], [10, 12],
];

function dir(az: number, el: number, r: number): Vector3 {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return new Vector3(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);
}

/** The reward for collecting every star shard; shines brightest at night. */
export class Constellation {
  readonly group = new Group();
  private pointsMat: PointsMaterial;
  private lineMat: LineBasicMaterial;
  private level = 0;
  enabled = false;

  constructor() {
    const R = 850;
    const pos = STARS.flatMap(([a, e]) => dir(a, e, R).toArray());
    const pg = new BufferGeometry();
    pg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    this.pointsMat = new PointsMaterial({ color: '#fff2c0', size: 28, map: softDot(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
    const lg = new BufferGeometry();
    lg.setAttribute('position', new Float32BufferAttribute(LINES.flatMap(([a, b]) => [...pos.slice(a * 3, a * 3 + 3), ...pos.slice(b * 3, b * 3 + 3)]), 3));
    this.lineMat = new LineBasicMaterial({ color: '#ffd76a', transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
    const pts = new Points(pg, this.pointsMat);
    const lines = new LineSegments(lg, this.lineMat);
    pts.frustumCulled = lines.frustumCulled = false;
    this.group.add(lines, pts);
    this.group.renderOrder = -5;
    this.group.name = 'constellation';
  }

  update(dt: number, cam: Vector3, starsVisibility: number, time: number): void {
    this.level += ((this.enabled ? 1 : 0) - this.level) * (1 - Math.exp(-0.8 * dt));
    this.group.visible = this.level > 0.01;
    this.group.position.copy(cam);
    const sky = 0.25 + 0.75 * starsVisibility;
    this.pointsMat.opacity = this.level * sky * (0.85 + 0.15 * Math.sin(time * 2));
    this.lineMat.opacity = this.level * sky * 0.45;
  }
}
