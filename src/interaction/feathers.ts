/** The seven rainbow feathers of the sky islands: where they float and what colour they are. Pure. */
import { T } from '../ui/strings';
import { SKY_ISLANDS, skyTop } from '../world/SkyIslands';

export interface Feather {
  name: string;
  color: string;
  /** On an island (index) at an offset, or free in the air (`island` -1, absolute x/y/z). */
  island: number;
  x: number;
  y: number;
  z: number;
}

export const FEATHERS: Feather[] = [
  { name: T.names.feathers[0], color: '#ff4a4a', island: 0, x: 8, y: 1.2, z: -6 },
  { name: T.names.feathers[1], color: '#ff9a2a', island: 1, x: -3, y: 1.2, z: 4 },
  { name: T.names.feathers[2], color: '#ffe23a', island: -1, x: -190, y: 160, z: 900 },
  { name: T.names.feathers[3], color: '#4ad86a', island: 2, x: 4, y: 1.2, z: 2 },
  { name: T.names.feathers[4], color: '#3aa8ff', island: -1, x: -60, y: 140, z: 900 },
  { name: T.names.feathers[5], color: '#4a5aff', island: 3, x: -2, y: 1.2, z: -3 },
  { name: T.names.feathers[6], color: '#b45aff', island: -1, x: -170, y: 200, z: 1010 },
];

/** World position of a feather. */
export function featherAt(f: Feather): { x: number; y: number; z: number } {
  if (f.island < 0) return { x: f.x, y: f.y, z: f.z };
  const d = SKY_ISLANDS[f.island];
  const x = d.x + f.x;
  const z = d.z + f.z;
  return { x, y: skyTop(d, x, z) + f.y, z };
}
