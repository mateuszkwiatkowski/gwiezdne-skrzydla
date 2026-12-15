import { expect, test, type Page } from '@playwright/test';
import { startDone, watch } from './helpers';

type Scene = { kind: string; step?: string } | null;
const scene = (page: Page): Promise<Scene> =>
  page.evaluate(() => {
    const s = (window.__game!.adventure.islands.animals as unknown as { scene: Scene }).scene;
    return s ? { kind: s.kind, step: s.step } : null;
  });

async function start(page: Page): Promise<void> {
  await startDone(page, {
    islands: { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, friend: { girl: false, name: 'Staś' }, fish: 3 },
  });
}

test.describe('dragons, animals and the friend', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('Węgielek says hello to a cow, Pestka chases a hen, and both come back', async ({ page }) => {
    const w = watch(page);
    await start(page);
    await page.evaluate(() => {
      const g = window.__game!;
      const cow = g.world.critters.list.find((c) => c.kind === 'cow')!;
      const p = cow.root.position;
      g.teleport(p.x + 8, p.z + 6);
      g.dragon.place(p.x + 6, p.z + 2, 0);
      g.family.flock.snap(g.dragon);
      (g.adventure.islands.animals as unknown as { cooldown: Record<string, number> }).cooldown.cow = 0;
    });
    await expect.poll(async () => (await scene(page))?.step, { timeout: 20_000 }).toBe('react');
    await expect.poll(() => scene(page), { timeout: 10_000 }).toBeNull();
    expect(await page.evaluate(() => window.__game!.adventure.companion.paused)).toBe(false);

    await page.evaluate(() => {
      const g = window.__game!;
      const hen = g.world.critters.list.find((c) => c.kind === 'chicken')!;
      const p = hen.root.position;
      g.teleport(p.x + 6, p.z + 6);
      g.dragon.place(p.x + 9, p.z + 3, 0);
      g.family.flock.snap(g.dragon);
      const cd = (g.adventure.islands.animals as unknown as { cooldown: Record<string, number> }).cooldown;
      cd.cow = 999;
      cd.chase = 0;
    });
    await expect.poll(async () => (await scene(page))?.kind, { timeout: 10_000 }).toBe('chase');
    await expect.poll(() => scene(page), { timeout: 20_000 }).toBeNull();
    const pestka = await page.evaluate(() => {
      const g = window.__game!;
      return g.family.flock.isBorrowed(g.family.hatch('pestka').actor);
    });
    expect(pestka).toBe(false);
    expect(w.errors).toEqual([]);
  });

  test('each dragon enjoys its fish its own way, and the friend chats', async ({ page }) => {
    const w = watch(page);
    await start(page);
    await page.evaluate(() => {
      const g = window.__game!;
      const kid = g.family.hatch('kropka').actor;
      const v = new g.v3();
      kid.headPosition(v);
      g.teleport(v.x + Math.sin(kid.yaw) * 1.3, v.z + Math.cos(kid.yaw) * 1.3);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('feedKid');
    await page.keyboard.press('KeyE');
    // News bubbles queue up one after another, so this one may wait its turn.
    await expect(page.locator('.toast', { hasText: 'mniam' })).toBeVisible({ timeout: 45_000 });
    await page.evaluate(() => {
      (window.__game!.adventure.islands.friend as unknown as { chatTimer: number }).chatTimer = 0;
    });
    await expect(page.locator('.say')).toBeVisible();
    await expect(page.locator('.say .who')).toHaveText('Staś');
    expect(w.errors).toEqual([]);
  });
});

test.describe('places', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('the music follows the island, and the mountain waterfall can be discovered', async ({ page }) => {
    const w = watch(page);
    await start(page);
    const mood = () => page.evaluate(() => window.__game!.audio.mood);
    const go = (x: number, z: number) => page.evaluate(([x, z]) => window.__game!.teleport(x, z), [x, z] as const);
    await go(1128, 772); // the village
    await expect.poll(mood, { timeout: 15_000 }).toBe('village');
    await go(990, 640); // the jungle
    await expect.poll(mood, { timeout: 15_000 }).toBe('jungle');
    const fall = await page.evaluate(() => window.__game!.world.features.alpineFall!.toArray());
    await go(fall[0] + 12, fall[2] + 12);
    await expect.poll(mood, { timeout: 15_000 }).toBe('mountains');
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.discoveries), { timeout: 5000 }).toContain('snowfall');
    expect(w.errors).toEqual([]);
  });
});
