import { expect, test, type Page } from '@playwright/test';
import { SAVE_VERSION } from '../../src/save/SaveSystem';
import { loadSave, waitForMenu, watch } from './helpers';

const FINISHED = {
  version: SAVE_VERSION,
  tamingStage: 'done',
  tamed: true,
  flightUnlocked: true,
  quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] },
};

/**
 * Every visible button: the element under its centre is the button itself (or something inside
 * it), not a panel or overlay covering it. Returns the ones that are covered.
 */
async function coveredButtons(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    // With a dialog open, only its own buttons count (what's behind it is meant to be covered).
    const open = [...document.querySelectorAll<HTMLElement>('#ui .panel')].filter((p) => !p.classList.contains('hidden'));
    const scope = open.length ? open : [document.getElementById('ui')!];
    for (const b of scope.flatMap((s) => [...s.querySelectorAll<HTMLElement>('button, input, label.row')])) {
      if (b.closest('.hidden') || b.getClientRects().length === 0) continue;
      const r = b.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      // Skip what is scrolled out of view inside a panel.
      const panel = b.closest('.panel');
      if (panel) {
        const p = panel.getBoundingClientRect();
        if (y < p.top || y > p.bottom) continue;
      }
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(b.contains(hit) || hit.contains(b) || hit.closest('label') === b.closest('label'))) {
        bad.push(`${b.tagName} "${(b.textContent ?? '').trim().slice(0, 30)}" covered by ${hit?.className ?? '-'}`);
      }
    }
    return bad;
  });
}

const state = (page: Page) => page.evaluate(() => window.__game!.state);
const mode = (page: Page) => page.evaluate(() => window.__game!.adventure.mode);

async function center(page: Page, selector: string): Promise<[number, number]> {
  const b = (await page.locator(selector).boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2];
}

/** A real mouse click (down, short pause, up) at the centre of an element. */
async function mouseClick(page: Page, selector: string): Promise<void> {
  const [x, y] = await center(page, selector);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
}

async function finishedGame(page: Page): Promise<void> {
  await loadSave(page, FINISHED);
}

test.describe('buttons', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse tests run on desktop browsers');

  test('nothing covers the buttons in the menu, settings, pause and its sub panels', async ({ page }) => {
    const w = watch(page);
    await finishedGame(page);
    // The loading screen lets clicks through as soon as it starts fading.
    const loading = await page.evaluate(() => {
      const l = document.querySelector('.loading');
      return l && !l.classList.contains('hidden') ? getComputedStyle(l).pointerEvents : 'none';
    });
    expect(loading).toBe('none');
    expect(await coveredButtons(page)).toEqual([]);
    await page.getByRole('button', { name: 'Ustawienia' }).click();
    expect(await coveredButtons(page)).toEqual([]);
    await page.getByRole('button', { name: 'Gotowe' }).click();

    await page.getByRole('button', { name: 'Kontynuuj' }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing');
    await mouseClick(page, '.pause-btn');
    await expect.poll(() => state(page)).toBe('paused');
    expect(await coveredButtons(page)).toEqual([]);

    // Settings from the pause: the pause panel steps aside, and comes back with "Gotowe".
    await page.locator('.panel.pause').getByRole('button', { name: 'Ustawienia' }).click();
    await expect(page.locator('.panel.pause')).toBeHidden();
    expect(await coveredButtons(page)).toEqual([]);
    const mute = page.locator('.panel.settings .toggle').first();
    await mute.scrollIntoViewIfNeeded();
    expect(await coveredButtons(page)).toEqual([]);
    await mouseClick(page, '.panel.settings .toggle >> nth=0');
    await expect(mute.locator('input')).toBeChecked();
    await page.getByRole('button', { name: 'Gotowe' }).click();
    await expect(page.locator('.panel.pause')).toBeVisible();

    await page.locator('.panel.pause').getByRole('button', { name: 'Sterowanie' }).click();
    await expect(page.locator('.panel.pause')).toBeHidden();
    expect(await coveredButtons(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('.panel.help')).toBeHidden();
    await expect(page.locator('.panel.pause')).toBeVisible();
    expect(w.errors).toEqual([]);
  });

  test('a double click in the menu starts the game once', async ({ page }) => {
    await waitForMenu(page);
    await page.evaluate(() => {
      const g = window.__game!;
      const start = g.adventure.start.bind(g.adventure);
      (window as unknown as { starts: number }).starts = 0;
      g.adventure.start = (k) => {
        (window as unknown as { starts: number }).starts++;
        start(k);
      };
    });
    await page.getByRole('button', { name: 'Nowa przygoda' }).dblclick();
    await page.waitForFunction(() => window.__game?.state === 'playing');
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as unknown as { starts: number }).starts)).toBe(1);
  });

  test('the mouse still works after the landing button disappears under it, and Space presses nothing', async ({ page }) => {
    const w = watch(page);
    await finishedGame(page);
    await page.getByRole('button', { name: 'Swobodne latanie' }).click();
    await expect.poll(() => mode(page), { timeout: 20_000 }).toBe('fly');
    await page.waitForTimeout(800);

    // Hold the landing button: it greys out ("Lądujemy…") instead of vanishing.
    const [x, y] = await center(page, '.ctl-fly');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect.poll(() => mode(page)).toBe('landing');
    await expect(page.locator('.ctl-fly')).toHaveClass(/disabled/);
    await expect(page.locator('.ctl-fly .lbl')).toHaveText('Lądujemy…');
    await page.waitForTimeout(400);
    await page.mouse.up();

    // Pause and album still answer the mouse.
    await mouseClick(page, '.pause-btn');
    await expect.poll(() => state(page)).toBe('paused');
    await page.getByRole('button', { name: 'Wracam do gry' }).click();
    await expect.poll(() => state(page)).toBe('playing');
    await mouseClick(page, '.album-btn');
    await expect(page.locator('.panel.album')).toBeVisible();
    await page.locator('.panel.album').getByRole('button', { name: 'Gotowe' }).click();
    await expect.poll(() => state(page)).toBe('playing');

    // Space is for flying up and jumping, never for the last clicked button.
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    expect(await state(page)).toBe('playing');
    await expect(page.locator('.panel.album')).toBeHidden();

    // Just after landing a tap doesn't take off again straight away.
    await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('walk');
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    expect(await mode(page)).toBe('walk');
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const g = window.__game!;
      const v = new g.v3();
      g.dragon.headPosition(v);
      g.teleport(v.x + 2, v.z + 2);
    });
    await expect(page.locator('.ctl-fly')).not.toHaveClass(/disabled/);
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page)).not.toBe('walk');
    expect(w.errors).toEqual([]);
  });

  test('clicks work after a drag starts, and the click log explains what was hit', async ({ page }) => {
    await finishedGame(page);
    await page.getByRole('button', { name: 'Kontynuuj' }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing');
    const prevented = await page.evaluate(() => {
      const ev = new DragEvent('dragstart', { bubbles: true, cancelable: true });
      document.querySelector('.hud')!.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(prevented).toBe(true);
    // Drag the view with the mouse, then click pause.
    await page.mouse.move(700, 500);
    await page.mouse.down();
    await page.mouse.move(400, 450, { steps: 8 });
    await page.mouse.up();
    await mouseClick(page, '.pause-btn');
    await expect.poll(() => state(page)).toBe('paused');
    const log = await page.evaluate(() => window.__game!.debugClicks());
    expect(log.some((e) => e.type === 'down' && e.target.includes('pause-btn'))).toBe(true);
  });

  test('news and the friend’s words wait until clicked', async ({ page }) => {
    await finishedGame(page);
    await page.getByRole('button', { name: 'Kontynuuj' }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing');
    await page.evaluate(() => {
      window.__game!.ui.toast('🐟', 'Kropka mruczy z zamkniętymi oczami.', 'Kropka: mniam!');
      window.__game!.ui.say('👧', 'Hania', 'Dziadek Bartek ma zagadki.');
    });
    const toast = page.locator('.toast', { hasText: 'mruczy' });
    // Well past the old timed pace: still there for a slow reader.
    await page.waitForTimeout(16_000);
    await expect(toast).toBeVisible();
    await expect(page.locator('.say')).toBeVisible();
    await mouseClick(page, '.toast:has-text("mruczy")');
    await expect(toast).toHaveCount(0);
    await mouseClick(page, '.say');
    await expect(page.locator('.say')).toBeHidden();
    expect(await state(page)).toBe('playing');
  });

  test('a press that lands on a just-hidden button goes to what is really there', async ({ page }) => {
    await finishedGame(page);
    await page.getByRole('button', { name: 'Kontynuuj' }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing');
    // Simulate the stuck case: a pointerdown aimed at a hidden button right over the pause button.
    const paused = await page.evaluate(async () => {
      const g = window.__game!;
      const pause = document.querySelector('.pause-btn')!.getBoundingClientRect();
      const ghost = document.querySelector<HTMLElement>('.ctl-call')!;
      ghost.classList.add('hidden');
      const opts = { bubbles: true, cancelable: true, clientX: pause.left + 20, clientY: pause.top + 20, pointerId: 1, pointerType: 'mouse' };
      ghost.dispatchEvent(new PointerEvent('pointerdown', opts));
      ghost.dispatchEvent(new PointerEvent('pointerup', opts));
      await new Promise((r) => setTimeout(r, 200));
      return g.state;
    });
    expect(paused).toBe('paused');
  });
});
