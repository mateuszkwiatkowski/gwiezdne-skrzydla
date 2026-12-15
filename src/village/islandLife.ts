/** Puts the animals where they live: the village farm and bay, the jungle sky, the alpine meadows. */
import { CircleGeometry, Color, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { rng } from '../core/math';
import { ALPINE } from '../world/alpine';
import type { HeightField } from '../world/Heightmap';
import { JUNGLE } from '../world/jungle';
import type { Critters } from './Critters';
import { VILLAGE } from './villageLayout';

export function populate(c: Critters, ground: HeightField, amount: number): void {
  const n = (k: number) => Math.max(1, Math.round(k * amount));
  const r = rng(808);
  const pen = VILLAGE.pigPen;
  for (let i = 0; i < n(4); i++) c.add('pig', pen.x, pen.z, pen.r - 1.6);
  const ch = VILLAGE.chickens;
  for (let i = 0; i < n(6); i++) c.add('chicken', ch.x, ch.z, 7);
  c.add('rooster', ch.x, ch.z, 6);
  const [bx, bz] = VILLAGE.bay;
  for (let i = 0; i < n(4); i++) c.add('duck', bx, bz, 20 + i * 4);
  const [jx, jz] = JUNGLE.centre;
  for (let i = 0; i < n(6); i++) c.add('parrot', jx + (r() - 0.5) * 160, jz + (r() - 0.5) * 160, 40 + r() * 70, 0);

  // Mountains: cows with bells on the meadow, marmots by their burrows, eagles over the peaks.
  const [mx, mz] = ALPINE.meadow;
  for (let i = 0; i < n(7); i++) c.add('cow', mx + (r() - 0.5) * 30, mz + (r() - 0.5) * 30, 34);
  const burrowMat = new MeshStandardMaterial({ color: '#2a1e16', roughness: 1 });
  const moundMat = new MeshStandardMaterial({ color: new Color('#8a6a48'), roughness: 1 });
  for (let i = 0; i < n(6); i++) {
    const a = (i / 6) * Math.PI * 2 + r();
    const d = 45 + r() * 25;
    const x = mx - 30 + Math.cos(a) * d;
    const z = mz - 20 + Math.sin(a) * d;
    if (ground.slopeDegAt(x, z) > 22) continue;
    const y = ground.heightAt(x, z);
    const hole = new Mesh(new CircleGeometry(0.22, 12).rotateX(-Math.PI / 2), burrowMat);
    hole.position.set(x, y + 0.05, z);
    const mound = new Mesh(new SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), moundMat);
    mound.position.set(x + 0.35, y - 0.02, z + 0.25);
    c.group.add(hole, mound);
    c.add('marmot', x, z, 0);
  }
  for (const p of ALPINE.peaks.slice(0, 2)) c.add('eagle', p.at[0], p.at[1], 90 + r() * 40, p.height + 30);
}
