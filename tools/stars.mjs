// Stargazing at the den: draw a constellation, name it, see it in the sky.
// node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/stars.mjs
import { startDone } from './lib.mjs';

export default async function (page) {
  await startDone(page, { settings: { season: 'summer', weather: 'fair' } });
  await page.evaluate(() => { const g = window.__game; const c = g.adventure.fun.den.den.centre; g.teleport(c.x + 1, c.z + 1); g.dragon.place(c.x + 3, c.z + 3, 0); });
  await page.waitForTimeout(800);
  console.log('ctx', await page.evaluate(() => window.__game.adventure.context?.label));
  await page.keyboard.press('KeyE');
  await page.waitForSelector('.panel.stars:not(.hidden)', { timeout: 15000 });
  await page.waitForTimeout(400);
  const stars = page.locator('.star-sky .star');
  for (const i of [0, 4, 7, 2, 0]) {
    await stars.nth(i).dispatchEvent('pointerdown');
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: 'tools/shots/stars-draw.png' });
  await page.getByRole('button', { name: 'Gotowe' }).click();
  await page.waitForTimeout(300);
  await page.locator('.panel.stars input').fill('Mój Latawiec');
  await page.getByRole('button', { name: 'Gotowe' }).click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/stars-sky.png' });
  await page.waitForFunction(() => window.__game.adventure.mode === 'walk', null, { timeout: 15000 });
  console.log('stars', await page.evaluate(() => JSON.stringify(window.__game.save.data.fun.stars)));
}
