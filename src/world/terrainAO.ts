/**
 * Baked ambient occlusion for a height grid: valleys, gullies and the feet of cliffs get darker,
 * ridges stay bright. Computed once at load from the horizon in 8 directions. Pure (no three.js).
 */
export interface Grid {
  size: number;
  cell: number;
  heights: Float32Array;
}

const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)] as const);
const RADII = [6, 14, 30, 60];

/** 0..255 per vertex: 255 open sky, lower = more enclosed. */
export function bakeAO(g: Grid, floorAt = 0): Uint8Array {
  const n = g.size;
  const h = g.heights;
  const out = new Uint8Array(n * n);
  const at = (i: number, j: number) => {
    const ii = i < 0 ? 0 : i >= n ? n - 1 : i;
    const jj = j < 0 ? 0 : j >= n ? n - 1 : j;
    return Math.max(h[jj * n + ii], floorAt);
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const h0 = Math.max(h[j * n + i], floorAt);
      let occ = 0;
      for (const [dx, dz] of DIRS) {
        // Steepest rise towards the horizon in this direction (as a sine of the elevation angle).
        let best = 0;
        for (const r of RADII) {
          const s = r / g.cell;
          const rise = at(Math.round(i + dx * s), Math.round(j + dz * s)) - h0;
          if (rise > 0) best = Math.max(best, rise / Math.hypot(rise, r));
        }
        occ += best;
      }
      occ /= DIRS.length;
      out[j * n + i] = Math.round(255 * Math.max(0, 1 - occ * 1.35));
    }
  }
  return out;
}
