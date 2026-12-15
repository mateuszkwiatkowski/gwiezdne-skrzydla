import { expect, test, type Page } from '@playwright/test';
import { startDone, watch } from './helpers';

const mode = (page: Page) => page.evaluate(() => window.__game!.adventure.mode);

test.describe('more dragons to fly on', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('flies on Perełka, lands, and Węgielek is back as the leader', async ({ page }) => {
    const w = watch(page);
    await startDone(page);
    await page.waitForTimeout(2000);
    await page.evaluate(() => {
      const g = window.__game!;
      const p = g.family.white.position;
      g.teleport(p.x + 2, p.z + 2);
    });
    await expect(page.locator('.ctl-fly .ic')).toHaveText('🤍');
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    expect(await page.evaluate(() => window.__game!.family.mount)).toBe('perelka');
    expect(await page.evaluate(() => window.__game!.dragon.materials.palette.back)).toBe('#d9d6e3');
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('walk');
    await expect.poll(() => page.evaluate(() => window.__game!.family.mount), { timeout: 20_000 }).toBe('wegielek');
    expect(await page.evaluate(() => window.__game!.dragon.materials.palette.back)).toBe('#292b40');
    expect(w.errors).toEqual([]);
  });
});

test.describe('winter and Mikołajki', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('snow, a gift picked up and given, and a snowman built', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'winter' } });
    expect(await page.evaluate(() => window.__game!.world.winter.on)).toBe(true);
    const ctx = () => page.evaluate(() => (window.__game!.adventure.context as { label?: string } | null)?.label ?? null);
    await page.evaluate(() => {
      const g = window.__game!;
      const s = (g.adventure.fun.winter as unknown as { spots: Map<string, { x: number; z: number }> }).spots.get('kropka')!;
      g.teleport(s.x + 1.2, s.z + 1.2);
    });
    await expect.poll(ctx).toBe('Weź prezent');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.toast', { hasText: 'Prezent dla Kropki' })).toBeVisible();
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const g = window.__game!;
      const k = g.family.hatch('kropka').actor;
      const v = new g.v3();
      k.headPosition(v);
      g.teleport(v.x + Math.sin(k.yaw) * 1.4, v.z + Math.cos(k.yaw) * 1.4);
    });
    await expect.poll(ctx).toBe('Daj prezent');
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.gifts.given)).toEqual(['kropka']);
    await page.waitForTimeout(1300);
    await page.evaluate(() => {
      const g = window.__game!;
      const s = (g.adventure.fun.winter as unknown as { snowmen: { at: { x: number; z: number } }[] }).snowmen[0].at;
      g.teleport(s.x + 2.2, s.z + 2.2);
    });
    for (let i = 0; i < 4; i++) {
      await expect.poll(ctx).toBe('Lep bałwana');
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(800);
    }
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.snowmen)).toBe(1);
    expect(w.errors).toEqual([]);
  });

  test('summer has no snow even in December', async ({ page }) => {
    await startDone(page, { settings: { season: 'summer' } });
    expect(await page.evaluate(() => window.__game!.world.winter.on)).toBe(false);
  });
});

test.describe('dragon egg', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('takes the egg to the fire, it hatches, gets colours and a name, and grows the next day', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer' } });
    const ctx = () => page.evaluate(() => (window.__game!.adventure.context as { label?: string } | null)?.label ?? null);
    const go = (what: 'nestSpot' | 'fireSpot', dx = 1.3) =>
      page.evaluate(
        ([what, dx]) => {
          const g = window.__game!;
          const s = (g.adventure.fun.egg as unknown as Record<string, { x: number; z: number }>)[what];
          g.teleport(s.x + dx, s.z + dx);
        },
        [what, dx] as const,
      );
    await go('nestSpot');
    await expect.poll(ctx).toBe('Weź jajo');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(800);
    await go('fireSpot', 1.6);
    await expect.poll(ctx).toBe('Połóż przy ogniu');
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.egg.stage)).toBe('warming');
    await page.evaluate(() => (window.__game!.save.data.fun.egg.warmth = 0.98));
    await expect(page.locator('.panel.egg')).toBeVisible({ timeout: 15_000 });
    await page.locator('.panel.egg .swatch').nth(2).click();
    await page.locator('.panel.egg .egg-name').fill('Groszek');
    await page.getByRole('button', { name: 'Gotowe' }).click();
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.egg)).toMatchObject({ stage: 'hatched', palette: 2, name: 'Groszek', days: 0 });
    // The next day it's a little bigger and can fly.
    const size0 = await page.evaluate(() => window.__game!.adventure.fun.egg.baby!.size);
    await page.evaluate(() => {
      const g = window.__game!;
      g.save.data.fun.egg.lastDay = '2026-01-01';
      g.adventure.extras.start();
    });
    expect(await page.evaluate(() => window.__game!.save.data.fun.egg.days)).toBe(1);
    expect(await page.evaluate(() => window.__game!.adventure.fun.egg.baby!.size)).toBeGreaterThan(size0);
    expect(w.errors).toEqual([]);
  });
});

test.describe('sky islands', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('flies up, lands on a sky island, and a feather is collected', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer' } });
    await page.evaluate(() => {
      const g = window.__game!;
      g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
    });
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    await page.evaluate(() => window.__game!.adventure.flight.start(-160, 175, 820, 0, 12, 0));
    await page.waitForTimeout(1500);
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('walk');
    expect(await page.evaluate(() => window.__game!.player.position.y)).toBeGreaterThan(140);
    await page.evaluate(() => {
      const g = window.__game!;
      const f = (g.adventure.fun.sky as unknown as { feathers: { position: { x: number; z: number } }[] }).feathers[0].position;
      g.teleport(f.x + 1.2, f.z + 1.2);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.feathers)).toEqual([0]);
    expect(await page.evaluate(() => window.__game!.save.data.discoveries)).toContain('sky');
    expect(w.errors).toEqual([]);
  });
});

test.describe('games and photos', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('hide-and-seek, a photo in the album, and the cloud rings with Wicherek', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'summer' } });
    await page.waitForTimeout(2500);
    const ctx = () => page.evaluate(() => (window.__game!.adventure.context as { label?: string } | null)?.label ?? null);
    // The hide-and-seek signpost in the valley; the family comes along.
    await page.evaluate(() => {
      const g = window.__game!;
      const s = (g.adventure.fun.hideSeek as unknown as { sign: { x: number; z: number } }).sign;
      g.teleport(s.x + 1.5, s.z + 1.5);
      g.dragon.place(s.x + 4, s.z - 3, 0);
      g.family.flock.snap(g.dragon);
    });
    await expect.poll(ctx).toBe('Chowany!');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.hint')).toContainText(/Ciepło|Cieplej|Zimno|Gorąco/);
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => {
        const g = window.__game!;
        const h = (g.adventure.fun.hideSeek as unknown as { hiders: { found: boolean; spot: { x: number; z: number } }[] }).hiders.find((x) => !x.found);
        if (h) g.teleport(h.spot.x + 2, h.spot.z + 1);
      });
      await page.waitForTimeout(500);
    }
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.hideSeek)).toBe(1);

    await page.locator('.photo-btn').click();
    await expect.poll(() => page.evaluate(() => Object.keys(window.__game!.save.data.fun.photos).length)).toBeGreaterThan(0);

    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      const g = window.__game!;
      const wi = g.family.hatch('wicherek').actor;
      const v = new g.v3();
      wi.headPosition(v);
      const x = v.x + Math.sin(wi.yaw) * 1.4;
      const z = v.z + Math.cos(wi.yaw) * 1.4;
      g.teleport(x, z);
      // Węgielek too: the rings are flown on him, so he has to be close.
      g.dragon.place(x + 2.5, z - 2.5, 0);
    });
    await expect.poll(ctx).toBe('Lot przez obręcze');
    await page.keyboard.press('KeyE');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    for (let i = 0; i < 10; i++) {
      const left = await page.evaluate(() => {
        const g = window.__game!;
        const rf = g.adventure.fun.rings as unknown as { rings: { x: number; y: number; z: number; yaw: number }[]; next: number };
        const r = rf.rings[rf.next];
        if (!r) return false;
        g.adventure.flight.start(r.x - Math.sin(r.yaw) * 20, r.y, r.z - Math.cos(r.yaw) * 20, r.yaw, 15, 0);
        return true;
      });
      if (!left) break;
      await page.waitForTimeout(1800);
    }
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.rings)).toBe(1);
    expect(w.errors).toEqual([]);
  });
});

test.describe('Santa on a winter night', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('the sleigh flies over, it goes in the album, and at Christmas a present waits under the tree', async ({ page }) => {
    const w = watch(page);
    await startDone(page, { settings: { season: 'winter', timeOfDay: 'night' } });
    type Santa = { begin(): void; t: number; playing: boolean };
    await page.evaluate(() => (window.__game!.adventure.fun.santa as unknown as Santa).begin());
    await expect(page.locator('.hint')).toContainText('Mikołaj');
    await expect(page.locator('.guide-icon')).toHaveText('🎅');
    // Skip to the middle of the fly-over, then to its end.
    await page.evaluate(() => ((window.__game!.adventure.fun.santa as unknown as Santa).t = 0.45));
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.discoveries)).toContain('santa');
    await page.evaluate(() => {
      window.__game!.save.data.fun.santaGift = 'none';
      (window.__game!.adventure.fun.santa as unknown as Santa).t = 0.995;
    });
    await expect.poll(() => page.evaluate(() => (window.__game!.adventure.fun.santa as unknown as Santa).playing)).toBe(false);
    expect(await page.evaluate(() => window.__game!.save.data.fun.santaSeen)).toBe(1);
    // The present only comes at Christmas time: put one there as if it were Christmas Eve.
    await page.evaluate(() => (window.__game!.save.data.fun.santaGift = 'waiting'));
    await page.evaluate(() => {
      const g = window.__game!;
      const s = (g.adventure.fun.santa as unknown as { giftSpot: { x: number; z: number } }).giftSpot;
      g.teleport(s.x + 1.2, s.z + 1.2);
    });
    await expect.poll(() => page.evaluate(() => (window.__game!.adventure.context as { label?: string } | null)?.label ?? null)).toBe('Otwórz prezent');
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__game!.save.data.fun.santaGift)).toBe('opened');
    await expect(page.locator('.toast', { hasText: 'czapka' })).toBeVisible({ timeout: 30_000 });
    expect(w.errors).toEqual([]);
  });

  test('no sleigh by day', async ({ page }) => {
    await startDone(page, { settings: { season: 'winter', timeOfDay: 'day' } });
    await page.evaluate(() => ((window.__game!.adventure.fun.santa as unknown as { wait: number }).wait = 0));
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window.__game!.adventure.fun.santa as unknown as { playing: boolean }).playing)).toBe(false);
  });
});
