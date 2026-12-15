import { expect, test } from '@playwright/test';
import { faceSpot, state, touchDrag, waitForMenu, waitForPlay, walkTo, watch } from './helpers';

test.describe('start-up', () => {
  test('loads to the Polish main menu with no errors and no external requests', async ({ page }, info) => {
    const w = watch(page);
    await waitForMenu(page);
    await expect(page.getByRole('button', { name: 'Nowa przygoda' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ustawienia' })).toBeVisible();
    // Nothing to continue yet, and free flight is locked until the dragon is tamed.
    await expect(page.getByRole('button', { name: 'Kontynuuj' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Swobodne latanie' })).toBeHidden();
    const s = await state(page);
    expect(s.placeholder).toBe(false);
    await page.screenshot({ path: `test-results/menu-${info.project.name}.png` });
    expect(w.errors).toEqual([]);
    expect(w.external).toEqual([]);
  });

  test('explains the problem in Polish when WebGL 2 is missing', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...a: unknown[]) => unknown;
      (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl2') return null;
        return orig.call(this, type, ...rest);
      };
    });
    await page.goto('/?debug');
    await expect(page.getByText('brak WebGL 2')).toBeVisible();
  });

  test('has no ads, payments, links out or social features in the UI', async ({ page }) => {
    await waitForMenu(page);
    const links = await page.locator('a[href^="http"]').count();
    expect(links).toBe(0);
    const text = (await page.locator('#ui').innerText()).toLowerCase();
    for (const bad of ['kup', 'reklam', 'zaloguj', 'udostępnij', 'ranking', 'sklep']) expect(text).not.toContain(bad);
  });
});

test.describe('adventure', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard flow runs on desktop; touch has its own test');

  test('meet, pet, feed and tame the dragon, fly, land, and continue after reload', async ({ page }) => {
    const w = watch(page);
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Nowa przygoda' }).click();
    await waitForPlay(page);
    await expect(page.locator('.hint')).toContainText('Podejdź powoli');

    await walkTo(page, ...(await faceSpot(page, 1.6)));
    await expect.poll(async () => (await state(page)).stage).toBe('reach');
    await expect(page.locator('.hint')).toContainText('Wyciągnij');

    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).mode).toBe('bonding');
    await expect.poll(async () => (await state(page)).stage, { timeout: 10_000 }).toBe('pet');
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).stage, { timeout: 10_000 }).toBe('fish');
    await expect(page.locator('.hint')).toContainText('rybkę');

    await walkTo(page, 29, 384.6);
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).stage).toBe('feed');
    // The dragon keeps moving its head; step up to it again if the first offer was out of reach.
    for (let i = 0; i < 4 && (await state(page)).stage === 'feed'; i++) {
      await walkTo(page, ...(await faceSpot(page, 1.0)));
      await page.waitForTimeout(300);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(800);
    }
    await expect.poll(async () => (await state(page)).stage, { timeout: 10_000 }).toBe('friends');
    expect((await state(page)).tamed).toBe(true);
    await expect(page.getByRole('button', { name: 'Lećmy!' })).toBeVisible();

    // First flight.
    await page.keyboard.press('KeyF');
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('fly');
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(2000);
    await page.keyboard.up('KeyA');
    const alt = await page.evaluate(() => window.__game!.debugState().flightAltitude as number);
    expect(alt).toBeGreaterThan(2);
    await page.screenshot({ path: 'test-results/flight.png' });

    // Land.
    await page.keyboard.press('KeyF');
    await expect.poll(async () => (await state(page)).mode, { timeout: 25_000 }).toBe('walk');
    const s = await state(page);
    expect(Math.hypot(s.player[0] - s.dragon[0], s.player[2] - s.dragon[2])).toBeLessThan(6);

    // Progress survives a reload.
    await page.evaluate(() => window.__game!.save.flush());
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Kontynuuj' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Swobodne latanie' })).toBeVisible();
    await page.getByRole('button', { name: 'Swobodne latanie' }).click();
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('fly');
    expect(w.errors).toEqual([]);
  });

  test('pause, settings and resume', async ({ page }) => {
    await waitForMenu(page);
    await page.getByRole('button', { name: 'Nowa przygoda' }).click();
    await waitForPlay(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Pauza' })).toBeVisible();
    await page.getByRole('button', { name: 'Ustawienia' }).click();
    await page.getByText('Wycisz wszystko').click();
    await page.getByRole('button', { name: 'Gotowe' }).click();
    expect(await page.evaluate(() => window.__game!.save.data.settings.muted)).toBe(true);
    await page.getByRole('button', { name: 'Wracam do gry' }).click();
    expect((await state(page)).state).toBe('playing');
  });
});

test.describe('tablet', () => {
  test.skip(({ isMobile }) => !isMobile, 'tablet only');

  test('touch controls are large, inside the screen, and the joystick walks', async ({ page }, info) => {
    const w = watch(page);
    await waitForMenu(page);
    // Menu buttons are big enough for small fingers.
    for (const b of await page.locator('.menu .btn:visible').all()) {
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(56);
    }
    await page.getByRole('button', { name: 'Nowa przygoda' }).tap();
    await waitForPlay(page);
    await expect(page.locator('.controls.is-touch')).toBeVisible();
    const vp = page.viewportSize()!;
    for (const sel of ['.pause-btn']) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(60);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    }
    const before = (await state(page)).player;
    await touchDrag(page, '.joy-zone', [200, vp.height - 200], [200, vp.height - 300], 1500);
    const after = (await state(page)).player;
    expect(Math.hypot(after[0] - before[0], after[2] - before[2])).toBeGreaterThan(1);
    await page.screenshot({ path: `test-results/play-${info.project.name}.png` });

    // Flight controls appear when flying.
    await page.evaluate(() => {
      const g = window.__game!;
      g.save.data.tamingStage = 'done';
      g.save.data.tamed = true;
      g.save.data.flightUnlocked = true;
    });
    await page.locator('.pause-btn').tap();
    await page.getByRole('button', { name: 'Menu główne' }).tap();
    await page.getByRole('button', { name: 'Swobodne latanie' }).tap();
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('fly');
    for (const sel of ['.ctl-up', '.ctl-down', '.ctl-fly', '.ctl-boost']) {
      const box = (await page.locator(sel).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(80);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    }
    await page.screenshot({ path: `test-results/fly-${info.project.name}.png` });
    expect(w.errors).toEqual([]);
  });
});

test.describe('offline', () => {
  test.skip(({ isMobile }) => isMobile, 'once is enough');

  test('works offline after the first visit', async ({ page, context }) => {
    await waitForMenu(page);
    await page.waitForFunction(async () => {
      const r = await navigator.serviceWorker?.getRegistration();
      return !!r?.active;
    }, null, { timeout: 30_000 });
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    expect((await state(page)).placeholder).toBe(false);
    await context.setOffline(false);
  });
});
