import { describe, expect, it } from 'vitest';
import { AdaptiveResolution } from '../../src/core/quality';

/**
 * A simulated computer: the frame time grows with the pixels drawn. With `cliff` a frame that misses
 * the screen refresh waits for the next one (60 → 30 fps), like a busy graphics card under vsync.
 */
function run(a: AdaptiveResolution, seconds: number, frameMs: (px: number) => number) {
  const changes: { t: number; px: number }[] = [];
  let t = 0;
  while (t < seconds) {
    const dt = frameMs(a.pixelRatio) / 1000;
    t += dt;
    if (a.update(dt)) changes.push({ t, px: a.pixelRatio });
  }
  return changes;
}
const gpu = (msPerPx2: number, cliff = false) => (px: number) => {
  const ms = 4 + msPerPx2 * px * px;
  return cliff ? (ms > 16.6 ? 33.3 : 16.7) : Math.max(16.7, ms);
};

describe('AdaptiveResolution', () => {
  it('a fast computer keeps full resolution, also through a slow start', () => {
    const a = new AdaptiveResolution(1, 2);
    let t = 0;
    // Shaders compiling for the first four seconds.
    const changes = run(a, 120, (px) => {
      const ms = t < 4000 ? 40 : gpu(2)(px);
      t += ms;
      return ms;
    });
    expect(changes).toEqual([]);
    expect(a.pixelRatio).toBe(2);
  });

  it('a short hitch or one slow second changes nothing', () => {
    const a = new AdaptiveResolution(1, 2);
    run(a, 10, () => 16.7);
    a.update(0.6);
    expect(run(a, 1, () => 30)).toEqual([]);
    expect(run(a, 30, () => 16.7)).toEqual([]);
    expect(a.pixelRatio).toBe(2);
  });

  it('a graphics card at its limit settles after a few steps instead of going round in circles', () => {
    const a = new AdaptiveResolution(1, 2);
    const changes = run(a, 300, gpu(3.2, true));
    // Without the memory of a too-slow resolution this changed every two seconds for ever.
    expect(changes.length).toBeLessThanOrEqual(10);
    expect(changes.filter((c) => c.t > 60).length).toBeLessThanOrEqual(4);
    expect(4 + 3.2 * a.pixelRatio ** 2).toBeLessThan(16.6);
  });

  it('a slow computer goes down to the minimum and stays there', () => {
    const a = new AdaptiveResolution(1, 2);
    const changes = run(a, 120, () => 40);
    expect(a.pixelRatio).toBe(1);
    expect(changes.every((c, i) => i === 0 || c.px < changes[i - 1].px)).toBe(true);
  });

  it('comes back up when the scene gets lighter, but not above what was too slow', () => {
    const a = new AdaptiveResolution(1, 2);
    let heavy = true;
    run(a, 30, (px) => (heavy ? 40 : gpu(3.2, true)(px)));
    expect(a.pixelRatio).toBe(1);
    heavy = false;
    run(a, 60, gpu(3.2, true));
    expect(a.pixelRatio).toBeGreaterThan(1.3);
    expect(4 + 3.2 * a.pixelRatio ** 2).toBeLessThan(16.6);
  });
});
