import { expect, test, type Page } from '@playwright/test';
import { state, waitForMenu, watch } from './helpers';

/** Put the girl in front of a hatchling's face (and Węgielek next to her). */
async function goTo(page: Page, id: string, dist = 1.9): Promise<void> {
  await page.evaluate(
    ([id, dist]) => {
      const g = window.__game!;
      const h = g.family.hatch(id as never);
      const v = new g.v3();
      h.actor.headPosition(v);
      const y = h.homeYaw;
      g.teleport(v.x + Math.sin(y) * (dist as number), v.z + Math.cos(y) * (dist as number));
      g.dragon.place(v.x + Math.sin(y + 1.4) * 7, v.z + Math.cos(y + 1.4) * 7, y);
    },
    [id, dist] as const,
  );
  await page.waitForTimeout(500);
}

const found = async (page: Page) => ((await state(page)) as unknown as { quest: { found: string[] } }).quest.found;

test.describe('family quest', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard flow runs on desktop');

  test('find all five little dragons, meet Perełka and bring the family together', async ({ page }) => {
    const w = watch(page);
    await waitForMenu(page);
    await page.evaluate(() => {
      const g = window.__game!;
      Object.assign(g.save.data, { tamingStage: 'done', tamed: true, flightUnlocked: true, player: { x: 2, z: 398, yaw: Math.PI } });
      g.save.flush();
    });
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await page.getByRole('button', { name: 'Kontynuuj' }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing' && window.__game.adventure.mode === 'walk');
    await expect(page.locator('.toast').first()).toContainText('tęskni za rodziną');
    await expect(page.locator('.guide')).toBeVisible();

    // Kropka under the boat: a gentle pat.
    await goTo(page, 'kropka', 2.4);
    await expect(page.getByRole('button', { name: 'Pogłaszcz' })).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect.poll(() => found(page)).toContain('kropka');

    // Pestka is hungry: fish from the valley basket.
    await page.waitForTimeout(2000);
    await goTo(page, 'pestka');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.hint')).toContainText('głodna');
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__game!.teleport(-22, 52.2));
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.carrying)).toBe(true);
    await goTo(page, 'pestka');
    await expect(page.getByRole('button', { name: 'Daj rybkę' })).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect.poll(() => found(page)).toContain('pestka');

    // Kropelka comes out from behind the waterfall by herself.
    await goTo(page, 'kropelka', 6);
    await expect.poll(() => found(page)).toContain('kropelka');

    // Wicherek needs courage, then a flight together; Perełka is met in the sky.
    await page.waitForTimeout(1500);
    await goTo(page, 'wicherek');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const g = window.__game!;
      g.teleport(g.dragon.position.x + 2, g.dragon.position.z + 2);
    });
    await page.keyboard.press('KeyF');
    await expect.poll(() => found(page), { timeout: 10_000 }).toContain('wicherek');
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('fly');
    await page.evaluate(() => {
      const g = window.__game!;
      const p = g.family.white.position;
      Object.assign(g.adventure.flight, { x: p.x - 20, y: p.y, z: p.z - 20 });
    });
    await expect.poll(() => page.evaluate(() => window.__game!.family.whiteMode), { timeout: 10_000 }).toBe('greet');
    // A star shard on the way.
    await page.evaluate(() => {
      const g = window.__game!;
      const s = g.world.shards.positions[0];
      Object.assign(g.adventure.flight, { x: s.x, y: s.y, z: s.z - 3 });
    });
    await expect(page.locator('.counter')).toContainText('1 / 30');
    await page.keyboard.press('KeyF');
    await expect.poll(async () => (await state(page)).mode, { timeout: 30_000 }).toBe('walk');

    // Śpioszek wakes up; then the homecoming plays and the family stays together.
    await goTo(page, 'spioszek', 2.4);
    await expect(page.getByRole('button', { name: 'Obudź' })).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('finale');
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.director.quest.finale), { timeout: 40_000 }).toBe(true);
    await expect.poll(async () => (await state(page)).mode).toBe('walk');
    expect(await page.evaluate(() => window.__game!.family.flock.members.length)).toBe(6);
    await page.screenshot({ path: 'test-results/family.png' });

    // The album shows the whole family.
    await page.locator('.album-btn').click();
    await expect(page.locator('.album .kid.found')).toHaveCount(6);
    await expect(page.locator('.album')).toContainText('Perełka');
    await page.getByRole('button', { name: 'Gotowe' }).click();
    expect((await state(page)).state).toBe('playing');

    // Survives a reload.
    await page.evaluate(() => window.__game!.save.flush());
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__game!.save.data.quest.finale)).toBe(true);
    expect(w.errors).toEqual([]);
  });
});
