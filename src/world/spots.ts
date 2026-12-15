/** Finding a nice dry, fairly flat spot near a point (for gifts, snowmen, decorations). Pure logic. */
import type { HeightField } from './Heightmap';

export interface SpotOptions {
  maxR?: number;
  maxSlope?: number;
  /** Extra test, e.g. no tree trunk or house there. */
  free?: (x: number, z: number) => boolean;
}

/** The first spot spiralling out from (x, z) that is dry land, not too steep and free. */
export function dryFlatSpot(hm: HeightField, x: number, z: number, o: SpotOptions = {}): { x: number; z: number; y: number } {
  const maxR = o.maxR ?? 40;
  const maxSlope = o.maxSlope ?? 14;
  for (let r = 0; r <= maxR; r += 2) {
    const n = r === 0 ? 1 : Math.ceil((r * Math.PI * 2) / 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r * 0.37;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const h = hm.heightAt(px, pz);
      if (h < 0.9 || h < hm.waterAt(px, pz) + 0.4) continue;
      if (hm.slopeDegAt(px, pz) > maxSlope) continue;
      if (o.free && !o.free(px, pz)) continue;
      return { x: px, z: pz, y: h };
    }
  }
  return { x, z, y: hm.heightAt(x, z) };
}
