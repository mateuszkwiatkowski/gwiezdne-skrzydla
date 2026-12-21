import { expect, test, type Page } from '@playwright/test';
import { startDone, watch } from './helpers';

const fun = (page: Page) => page.evaluate(() => window.__game!.save.data.fun);
const ctx = (page: Page) => page.evaluate(() => window.__game!.adventure.context?.label ?? null);

async function takeOff(page: Page): Promise<void> {
  await page.evaluate(() => {
    const g = window.__game!;
    g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
  });
  await page.keyboard.press('KeyF');
  await expect.poll(() => page.evaluate(() => window.__game!.adventure.mode), { timeout: 15_000 }).toBe('fly');
}

test.describe('more to play', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('a trick in the air, and a fish caught skimming the sea', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer', weather: 'fair' } });
    await takeOff(page);
    await page.evaluate(() => window.__game!.adventure.flight.start(0, 70, 300, Math.PI, 15, 0));
    await expect(page.locator('.ctl-interact')).toContainText('Sztuczka');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await fun(page)).tricks).toBe(1);
    // Low over open sea between the islands.
    await page.evaluate(() => window.__game!.adventure.flight.start(700, 9, 380, 0.6, 15, 0));
    await expect.poll(async () => (await fun(page)).sea.caught, { timeout: 15_000 }).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__game!.adventure.islands.quest.s.fish)).toBeGreaterThan(0);
    expect(w.errors).toEqual([]);
  });

  test('a treasure found, put in the den, and a crown from the wardrobe', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer', weather: 'fair' }, fun: { treasures: ['crown'] } });
    await page.evaluate(() => {
      const g = window.__game!;
      const m = (g.adventure.fun.den as unknown as { markers: { id: string; at: { x: number; z: number } }[] }).markers.find((x) => x.id === 'shell')!;
      g.teleport(m.at.x + 1.2, m.at.z + 1);
    });
    await expect.poll(() => ctx(page)).toBe('Otwórz skrzyneczkę');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await fun(page)).treasures).toContain('shell');
    // In the den: the shell on its place.
    await page.evaluate(() => {
      const g = window.__game!;
      const s = g.adventure.fun.den.den.slots[0];
      g.teleport(s.x, s.z);
    });
    await expect.poll(() => ctx(page)).toBe('Połóż wielką muszlę');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await fun(page)).den[0]).toBe('shell');
    // The wardrobe chest.
    await page.evaluate(() => {
      const g = window.__game!;
      const c = g.adventure.fun.den.den.chest;
      g.teleport(c.x + 1.2, c.z + 1.2);
    });
    await expect.poll(() => ctx(page)).toBe('Smocza szafa');
    await page.keyboard.press('KeyE');
    await page.locator('.wear-item', { hasText: 'Wianek' }).click();
    await page.getByRole('button', { name: 'Gotowe' }).click();
    await expect(page.locator('.panel.wardrobe')).toBeHidden();
    expect((await fun(page)).worn).toEqual({ wegielek: 'crown' });
    expect(await page.evaluate(() => !!window.__game!.dragon.crown.getObjectByName('wear-crown'))).toBe(true);
    expect(w.errors).toEqual([]);
  });

  test('a constellation drawn from the den stays in the sky', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer', weather: 'fair' } });
    await page.evaluate(() => {
      const g = window.__game!;
      const c = g.adventure.fun.den.den.centre;
      g.teleport(c.x + 1, c.z + 1);
    });
    await expect.poll(() => ctx(page)).toBe('Patrz w gwiazdy');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.panel.stars')).toBeVisible({ timeout: 15_000 });
    const stars = page.locator('.star-sky .star');
    for (const i of [1, 5, 8]) await stars.nth(i).dispatchEvent('pointerdown');
    await page.getByRole('button', { name: 'Gotowe' }).click();
    await page.getByRole('button', { name: 'Gotowe' }).click();
    await expect.poll(async () => (await fun(page)).stars.length).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.mode), { timeout: 15_000 }).toBe('walk');
    expect(await page.evaluate(() => window.__game!.save.data.discoveries)).toContain('stars');
    expect(w.errors).toEqual([]);
  });

  test('bath time in the lagoon: scrub, shake, brush', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer', weather: 'fair' } });
    await page.evaluate(() => {
      const g = window.__game!;
      for (let r = 10; r < 120; r += 2) {
        const x = -352 + r * 0.7;
        const z = -28 + r * 0.7;
        if (g.world.hm.floorAt(x, z) > 0.4 && g.world.hm.waterAt(x, z) <= 0) {
          g.teleport(x + 2, z + 2);
          g.dragon.place(x, z, -2.3);
          return;
        }
      }
    });
    await expect.poll(() => ctx(page)).toBe('Wykąp smoka');
    const seen = new Set<string>();
    for (let i = 0; i < 30 && (await fun(page)).baths === 0; i++) {
      const c = await ctx(page);
      if (c && ['Wykąp smoka', 'Szoruj', 'Wyczesz'].includes(c)) {
        seen.add(c);
        await page.keyboard.press('KeyE');
      }
      await page.waitForTimeout(400);
    }
    expect(seen).toEqual(new Set(['Wykąp smoka', 'Szoruj', 'Wyczesz']));
    expect((await fun(page)).baths).toBe(1);
    expect(w.errors).toEqual([]);
  });
});
