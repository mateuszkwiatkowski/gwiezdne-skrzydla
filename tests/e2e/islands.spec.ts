import { expect, test, type Page } from '@playwright/test';
import { DONE, startSave, watch } from './helpers';

type Islands = {
  fish: number;
  fed: string[];
  villageFound: boolean;
  metFisher: boolean;
  crystals: number[];
  friendFreed: boolean;
  lightCrystal: boolean;
  festival: boolean;
  friend: { girl: boolean; name: string } | null;
};

const islands = (page: Page): Promise<Islands> => page.evaluate(() => window.__game!.adventure.islands.quest.s as unknown as Islands);
const mode = (page: Page): Promise<string> => page.evaluate(() => window.__game!.adventure.mode);

/** Load a finished main-island save plus some island progress, then continue. */
async function startWith(page: Page, isl: Partial<Islands>, player?: { x: number; z: number }): Promise<void> {
  const { islands: _, ...done } = DONE;
  await startSave(page, { ...done, player: player ? { ...player, yaw: 0 } : null, islands: isl });
}

/** Click answers until the riddle is solved (a slip only greys out one button). */
async function solveRiddle(page: Page): Promise<void> {
  if (await page.locator('.pad').count()) {
    for (let v = 0; v <= 100 && !(await page.locator('.riddle.solved').count()); v++) {
      for (const ch of String(v)) await page.keyboard.press(`Digit${ch}`);
      await page.keyboard.press('Enter');
    }
  } else {
    const answers = page.locator('.btn.answer');
    const n = await answers.count();
    for (let k = 0; k < n && !(await page.locator('.riddle.solved').count()); k++) await answers.nth(k).click();
  }
  await expect(page.locator('.riddle.solved')).toBeVisible();
}

test.describe('islands over the sea', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard flow runs on desktop');

  test('flies to the jungle island and lands there', async ({ page }) => {
    const w = watch(page);
    await startWith(page, {});
    await page.evaluate(() => {
      const g = window.__game!;
      g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
    });
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    // Head for the jungle from just off its coast.
    await page.evaluate(() => {
      const f = window.__game!.adventure.flight;
      f.start(760, 70, 500, Math.atan2(1050 - 760, 700 - 500), 16, 0);
    });
    await page.waitForTimeout(6000);
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('walk');
    const p = await page.evaluate(() => window.__game!.player.position.toArray());
    expect(Math.hypot(p[0] - 1050, p[2] - 700)).toBeLessThan(330);
    expect(p[1]).toBeGreaterThan(0.5);
    expect(w.errors).toEqual([]);
  });

  test('finds the hidden village, solves riddles for fish and feeds a dragon', async ({ page }) => {
    const w = watch(page);
    await startWith(page, {}, { x: 1100, z: 760 });
    await expect.poll(async () => (await islands(page)).villageFound, { timeout: 10_000 }).toBe(true);
    await page.evaluate(() => {
      const g = window.__game!;
      const f = g.world.villagers.fisherPos;
      g.teleport(f.x + 1.5, f.z + 1.5);
      g.dragon.place(f.x + 6, f.z + 4, 0);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('fisher');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.talk .who')).toHaveText('Rybak Bartek');
    while (await page.getByRole('button', { name: 'Dalej' }).count()) await page.getByRole('button', { name: 'Dalej' }).click();
    await page.getByRole('button', { name: /Zagadka/ }).click();
    await solveRiddle(page);
    await page.getByRole('button', { name: 'Jeszcze jedna!' }).click();
    await solveRiddle(page);
    await page.getByRole('button', { name: /Dziękuję/ }).click();
    await expect.poll(() => mode(page)).toBe('walk');
    expect((await islands(page)).fish).toBe(2);
    await expect(page.locator('.fish-count')).toContainText('2');
    const s = await islands(page);
    expect(s.metFisher).toBe(true);
    expect(s.friend?.name.length).toBeGreaterThan(1);

    // Feed Węgielek from the basket.
    await page.evaluate(() => {
      const g = window.__game!;
      const v = new g.v3();
      g.dragon.headPosition(v);
      const y = g.dragon.yaw;
      g.teleport(v.x + Math.sin(y) * 1.3, v.z + Math.cos(y) * 1.3);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('giveFish');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await islands(page)).fed).toContain('wegielek');
    expect((await islands(page)).fish).toBe(1);
    await page.screenshot({ path: 'test-results/village.png' });
    expect(w.errors).toEqual([]);
  });

  test('wakes the crystals, frees the friend and flies out with the Light Crystal', async ({ page }) => {
    const w = watch(page);
    await startWith(page, { metFisher: true, villageFound: true, crystals: [0, 1, 2] });
    await page.evaluate(() => {
      const g = window.__game!;
      const m = g.world.cave.mouthOut;
      g.teleport(m.x, m.z);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('caveEnter');
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__game!.world.underground), { timeout: 5000 }).toBe(true);
    await expect.poll(() => mode(page), { timeout: 5000 }).toBe('walk');
    await page.screenshot({ path: 'test-results/cave.png' });

    const goto = (x: number, z: number) => page.evaluate(([x, z]) => window.__game!.teleport(x, z), [x, z] as const);
    await goto(5455 + 2, -6 + 2);
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('crystal');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await islands(page)).crystals.length).toBe(4);

    await page.waitForTimeout(1600);
    await goto(5460 - 2, -71 + 1.5);
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('friendFree');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.talk')).toBeVisible({ timeout: 10_000 });
    for (let i = 0; i < 6 && !(await page.getByRole('button', { name: /Cześć/ }).count()); i++) {
      await page.getByRole('button', { name: 'Dalej' }).click({ timeout: 5000 });
    }
    await page.getByRole('button', { name: /Cześć/ }).click();
    await expect.poll(async () => (await islands(page)).friendFreed).toBe(true);
    await expect.poll(() => mode(page)).toBe('walk');

    await goto(5404 + 2.5, -92 + 1.5);
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.kind)).toBe('lightCrystal');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await islands(page)).lightCrystal).toBe(true);
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    expect(await page.evaluate(() => window.__game!.world.underground)).toBe(false);
    // The friend's dragon flies along in the flock.
    expect(await page.evaluate(() => window.__game!.family.flock.has(window.__game!.family.amber))).toBe(true);
    expect(w.errors).toEqual([]);
  });

  test('flies straight into the cave entrance on the dragon', async ({ page }) => {
    const w = watch(page);
    await startWith(page, { metFisher: true, villageFound: true });
    await page.evaluate(() => {
      const g = window.__game!;
      g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
    });
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    // 150 m in front of the entrance, heading for it.
    await page.evaluate(() => {
      const g = window.__game!;
      const m = g.world.cave.mouthInfo;
      const x = m.x + Math.sin(m.yaw) * 150;
      const z = m.z + Math.cos(m.yaw) * 150;
      g.adventure.flight.start(x, m.y + 25, z, m.yaw + Math.PI, 15, 0);
    });
    await expect(page.locator('.ctl-fly .lbl')).toHaveText('Do jaskini', { timeout: 10_000 });
    await expect.poll(() => page.evaluate(() => window.__game!.world.underground), { timeout: 30_000 }).toBe(true);
    await expect.poll(() => mode(page), { timeout: 10_000 }).toBe('walk');
    const s = await page.evaluate(() => ({ riding: window.__game!.adventure.isRiding, dragonFlying: window.__game!.dragon.flying }));
    expect(s).toEqual({ riding: false, dragonFlying: false });
    expect(w.errors).toEqual([]);
  });

  test('lands by the mountain and walks into the cave', async ({ page }) => {
    const w = watch(page);
    await startWith(page, { metFisher: true, villageFound: true });
    await page.evaluate(() => {
      const g = window.__game!;
      g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
    });
    await page.keyboard.press('KeyF');
    await expect.poll(() => mode(page), { timeout: 15_000 }).toBe('fly');
    // The entrance looks out over the alpine lake: come from the side, high up (no glide in), then land.
    const side = await page.evaluate(() => {
      const g = window.__game!;
      const m = g.world.cave.mouthInfo;
      const lake = g.world.hm.waterAt.bind(g.world.hm);
      const pick = [1, -1].map((k) => {
        const sx = Math.cos(m.yaw) * k;
        const sz = -Math.sin(m.yaw) * k;
        return { k, sx, sz, dry: lake(m.x + sx * 30, m.z + sz * 30) === 0 ? 1 : 0 };
      });
      const s = pick.sort((a, b) => b.dry - a.dry)[0];
      g.adventure.flight.start(m.x + s.sx * 60, m.y + 70, m.z + s.sz * 60, Math.atan2(s.sx, s.sz), 12, 0);
      return s;
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      // Press "land" itself (the button would offer the cave here).
      const g = window.__game!;
      (g.adventure.flightScenes as unknown as { startLanding(): void }).startLanding();
    });
    await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('walk');
    const start = await page.evaluate(() => window.__game!.player.position.toArray());
    // Walk to the entrance with the keyboard, the camera pointing the way.
    const t0 = Date.now();
    let leg = 0;
    while (Date.now() - t0 < 90_000 && !(await page.evaluate(() => window.__game!.world.underground))) {
      // Along the hillside beside the entrance first, then in through the arch.
      leg = await page.evaluate(
        ([leg, sx, sz]) => {
          const g = window.__game!;
          if (g.adventure.mode !== 'walk') return leg;
          const m = g.world.cave.mouthInfo;
          const fx = Math.sin(m.yaw);
          const fz = Math.cos(m.yaw);
          const way = [
            [m.x + sx * 22 + fx * 9, m.z + sz * 22 + fz * 9],
            [m.x + fx * 7, m.z + fz * 7],
            [m.x, m.z],
          ];
          const p = g.player.position;
          const [tx, tz] = way[leg];
          if (Math.hypot(tx - p.x, tz - p.z) < 2 && leg < 2) leg++;
          g.rig.orbitYaw = Math.atan2(way[leg][0] - p.x, way[leg][1] - p.z) + Math.PI;
          return leg;
        },
        [leg, side.sx, side.sz] as const,
      );
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(200);
    }
    await page.keyboard.up('KeyW');
    expect(await page.evaluate(() => window.__game!.world.underground)).toBe(true);
    const mouth = await page.evaluate(() => window.__game!.world.cave.mouth.toArray());
    expect(Math.hypot(start[0] - mouth[0], start[2] - mouth[2])).toBeGreaterThan(5);
    await expect.poll(() => mode(page), { timeout: 10_000 }).toBe('walk');
    expect(w.errors).toEqual([]);
  });

  test('lights the lighthouse and holds the festival', async ({ page }) => {
    const w = watch(page);
    await startWith(page, { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, lightCrystal: true, friend: { girl: true, name: 'Hania' } });
    await page.evaluate(() => window.__game!.teleport(1100, 745));
    await expect.poll(() => mode(page), { timeout: 10_000 }).toBe('festival');
    await expect(page.getByRole('button', { name: 'Dalej' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.talk .bubble')).toContainText('Hania wróciła');
    while (await page.getByRole('button', { name: 'Dalej' }).count()) await page.getByRole('button', { name: 'Dalej' }).click();
    await page.getByRole('button', { name: 'Hurra!' }).click();
    await expect.poll(async () => (await islands(page)).festival).toBe(true);
    await expect.poll(() => mode(page)).toBe('walk');
    await page.locator('.album-btn').click();
    await expect(page.locator('.islands-album')).toContainText('Święto latarni');
    await expect(page.locator('.islands-album')).toContainText('Hania');
    expect(w.errors).toEqual([]);
  });
});
