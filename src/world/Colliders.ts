/** Simple collision shapes: vertical cylinders for walking, spheres for flight and the camera. */

export interface Cylinder {
  x: number;
  z: number;
  r: number;
  top: number; // world y of the top
}

export interface Sphere {
  x: number;
  y: number;
  z: number;
  r: number;
}

const CELL = 16;

export class Colliders {
  private grid = new Map<number, Cylinder[]>();
  readonly spheres: Sphere[] = [];
  /** Dynamic colliders (e.g. the dragon's body), checked every query. */
  readonly dynamic: Cylinder[] = [];

  private key(ix: number, iz: number): number {
    return (ix + 1024) * 4096 + (iz + 1024);
  }

  addCylinder(c: Cylinder): void {
    const x0 = Math.floor((c.x - c.r) / CELL);
    const x1 = Math.floor((c.x + c.r) / CELL);
    const z0 = Math.floor((c.z - c.r) / CELL);
    const z1 = Math.floor((c.z + c.r) / CELL);
    for (let i = x0; i <= x1; i++) {
      for (let j = z0; j <= z1; j++) {
        const k = this.key(i, j);
        let arr = this.grid.get(k);
        if (!arr) this.grid.set(k, (arr = []));
        arr.push(c);
      }
    }
  }

  /** Something solid (house, rock, tree) stands within `r` of (x, z). */
  blocks(x: number, z: number, r: number): boolean {
    const out = { x, z };
    this.resolveCircle(x, z, r, -1000, out);
    return out.x !== x || out.z !== z;
  }

  addSphere(s: Sphere): void {
    this.spheres.push(s);
  }

  /**
   * Push a walking circle (x, z, radius) at feet height y out of any cylinders.
   * Returns the corrected position in `out`.
   */
  resolveCircle(x: number, z: number, radius: number, y: number, out: { x: number; z: number }): void {
    out.x = x;
    out.z = z;
    const check = (c: Cylinder) => {
      if (y > c.top - 0.3) return;
      const dx = out.x - c.x;
      const dz = out.z - c.z;
      const min = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        out.x = c.x + (dx / d) * min;
        out.z = c.z + (dz / d) * min;
      }
    };
    const arr = this.grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (arr) for (const c of arr) check(c);
    for (const c of this.dynamic) check(c);
  }

  /** Push a point out of the flight spheres (with an extra margin). Returns true if pushed. */
  resolveSphere(p: { x: number; y: number; z: number }, margin: number): boolean {
    let pushed = false;
    for (const s of this.spheres) {
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dz = p.z - s.z;
      const min = s.r + margin;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < min * min && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = s.x + (dx / d) * min;
        p.y = s.y + (dy / d) * min;
        p.z = s.z + (dz / d) * min;
        pushed = true;
      }
    }
    return pushed;
  }

  /** Distance along a ray (origin, unit dir) to the first sphere, or Infinity. */
  raySpheres(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, pad = 0): number {
    let best = Infinity;
    for (const s of this.spheres) {
      const lx = s.x - ox;
      const ly = s.y - oy;
      const lz = s.z - oz;
      const tca = lx * dx + ly * dy + lz * dz;
      if (tca < 0) continue;
      const r = s.r + pad;
      const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
      if (d2 > r * r) continue;
      const t = tca - Math.sqrt(r * r - d2);
      if (t >= 0 && t < best && t < maxDist) best = t;
    }
    return best;
  }
}
