import { expect, test, type Page } from '@playwright/test';
import { startDone, watch } from './helpers';

const env = (page: Page) =>
  page.evaluate(() => {
    const g = window.__game!;
    const e = g.world.env;
    return { t: e.t, day: e.day, phase: e.phase, rain: e.look.rain, sky: e.weather.sky, season: e.season, running: e.running, stars: g.world.atmosphere.stars };
  });

test.describe('time, weather and seasons', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('the day goes by on its own, through dawn, day, sunset and night', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer' } });
    const start = await env(page);
    expect(start.running).toBe(true);
    await expect.poll(async () => (await env(page)).t).toBeGreaterThan(start.t);
    // Fast forward a whole game day.
    await page.evaluate(() => (window.__game!.world.env.timeScale = 600));
    const phases = new Set<string>();
    for (let i = 0; i < 30 && phases.size < 4; i++) {
      phases.add((await env(page)).phase);
      await page.waitForTimeout(200);
    }
    expect([...phases].sort()).toEqual(['dawn', 'day', 'night', 'sunset']);
    await page.evaluate(() => (window.__game!.world.env.timeScale = 1));
    expect((await env(page)).day).toBeGreaterThanOrEqual(1);
    expect(w.errors).toEqual([]);
  });

  test('rain comes and goes (with a rainbow), and "always fine" keeps it away', async ({ page }) => {
    await startDone(page, { settings: { season: 'summer' } });
    await page.evaluate(() => {
      const e = window.__game!.world.env;
      e.t = 0.4;
      e.timeScale = 20;
      e.forceWeather('rain', 999);
    });
    await expect.poll(async () => (await env(page)).rain, { timeout: 30_000 }).toBeGreaterThan(0.6);
    expect(await page.evaluate(() => window.__game!.world.weather.rainAmount)).toBeGreaterThan(0.3);
    await page.evaluate(() => window.__game!.world.env.forceWeather('fair', 999));
    await expect.poll(async () => (await env(page)).rain, { timeout: 30_000 }).toBeLessThan(0.1);
    expect(await page.evaluate(() => window.__game!.world.weather.rainbowAmount)).toBeGreaterThan(0.5);

    await page.evaluate(() => {
      const g = window.__game!;
      g.applySettings({ ...g.save.data.settings, weather: 'fair' });
      g.world.env.forceWeather('rain', 999);
    });
    await page.waitForTimeout(3000);
    expect((await env(page)).rain).toBeLessThan(0.05);
  });

  test('the sunset on the cliff moves the clock, a fixed time stays put, and the clock is saved', async ({ page }) => {
    await startDone(page, { settings: { season: 'summer' } });
    await page.evaluate(() => {
      const g = window.__game!;
      const v = g.world.props.cliffViewpoint;
      g.teleport(v.x + 2, v.z + 2);
    });
    // The friend comes over too (then ✋ is a high five for a moment): press until the sunset starts.
    for (let i = 0; i < 20 && (await page.evaluate(() => window.__game!.adventure.mode)) !== 'sunset'; i++) {
      if ((await page.evaluate(() => window.__game!.adventure.context?.kind)) === 'sunset') await page.keyboard.press('KeyE');
      await page.waitForTimeout(300);
    }
    await expect.poll(async () => (await env(page)).phase).toBe('sunset');
    expect(await page.evaluate(() => window.__game!.save.data.settings.timeOfDay)).toBe('auto');
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.mode), { timeout: 20_000 }).toBe('walk');
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.sky?.t ?? 0)).toBeGreaterThan(0.7);

    await page.evaluate(() => {
      const g = window.__game!;
      g.applySettings({ ...g.save.data.settings, timeOfDay: 'night' });
      g.world.env.timeScale = 600;
    });
    await expect.poll(async () => (await env(page)).phase).toBe('night');
  });

  test('a season picked in the settings shows at once', async ({ page }) => {
    await startDone(page, { settings: { season: 'summer' } });
    for (const s of ['autumn', 'spring', 'winter'] as const) {
      await page.evaluate((s) => {
        const g = window.__game!;
        g.applySettings({ ...g.save.data.settings, season: s });
      }, s);
      expect((await env(page)).season).toBe(s);
    }
    await expect.poll(() => page.evaluate(() => window.__game!.world.winter.on)).toBe(true);
  });
});
