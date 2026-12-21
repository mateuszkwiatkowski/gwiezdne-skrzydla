// The English version: menu, settings, a hint, the fisherman's riddle, the album, the wardrobe.
// GAME_LANG=en node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/english.mjs
import { startDone } from './lib.mjs';

const shot = (page, n) => page.screenshot({ path: `tools/shots/en-${n}.png` });

export default async function (page) {
  await shot(page, 'menu');
  await page.getByRole('button', { name: /Settings/ }).click();
  await page.waitForTimeout(300);
  await shot(page, 'settings');
  await page.getByRole('button', { name: /Done/ }).click();
  await startDone(page, { settings: { season: 'summer', weather: 'fair', timeOfDay: 'day' } });
  await page.waitForTimeout(1500);
  await shot(page, 'walk');
  // The fisherman and a riddle.
  await page.evaluate(() => { const g = window.__game; const f = g.world.villagers.fisherPos; g.teleport(f.x + 2, f.z + 2); });
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1200);
  await shot(page, 'fisher');
  for (let i = 0; i < 4; i++) {
    const next = page.locator('.panel.talk:not(.hidden) .btn', { hasText: /Next|A riddle/ }).first();
    if (!(await next.count())) break;
    await next.click();
    await page.waitForTimeout(500);
  }
  await shot(page, 'riddle');
  console.log('talk', await page.locator('.panel.talk').innerText().catch(() => '-'));
  await page.locator('.panel.talk .btn', { hasText: 'bye' }).click();
  await page.waitForTimeout(800);
  // The album, then the wardrobe in the den (with all the treasures).
  await page.locator('.album-btn').click();
  await page.waitForTimeout(500);
  await shot(page, 'album');
  await page.evaluate(() => { const p = document.querySelector('.panel.album'); p.scrollTop = p.scrollHeight; });
  await page.waitForTimeout(300);
  await shot(page, 'album-end');
  await page.getByRole('button', { name: /Done/ }).click();
  await page.evaluate(() => {
    const g = window.__game;
    g.save.data.fun.treasures = ['crown', 'bow', 'hat', 'star', 'necklace', 'flower'];
    const c = g.adventure.fun.den.den.chest;
    g.teleport(c.x + 1.2, c.z + 1.2);
  });
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  await shot(page, 'wardrobe');
}
