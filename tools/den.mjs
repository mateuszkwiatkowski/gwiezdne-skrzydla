// The dragon's den: treasures in their places, the wardrobe, dragons dressed up.
// node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/den.mjs
import { startDone } from './lib.mjs';

const ALL = ['shell', 'flower', 'crown', 'necklace', 'star', 'flowers', 'bow', 'lantern', 'cushion', 'hat', 'crystal', 'starlamp'];

export default async function (page) {
  await startDone(page, { settings: { season: 'summer', timeOfDay: process.env.TOD ?? 'day', weather: 'fair' }, fun: { treasures: ALL } });
  const ctx = () => page.evaluate(() => window.__game.adventure.context?.label ?? '-');
  // Each place round the nest gets something.
  for (let i = 0; i < 6; i++) {
    await page.evaluate((i) => { const g = window.__game; const s = g.adventure.fun.den.den.slots[i]; g.teleport(s.x, s.z); }, i);
    await page.waitForTimeout(500);
    console.log('slot', i, await ctx());
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
  }
  // The wardrobe chest: Węgielek gets the flower crown.
  await page.evaluate(() => { const g = window.__game; const c = g.adventure.fun.den.den.chest; g.teleport(c.x + 1.2, c.z + 1.2); });
  await page.waitForTimeout(600);
  console.log('chest', await ctx());
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  await page.locator('.wear-item', { hasText: 'wianek' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'tools/shots/den-wardrobe.png' });
  await page.getByRole('button', { name: 'Gotowe' }).click();
  await page.waitForTimeout(400);
  // Dress the dragons.
  await page.evaluate(() => {
    const g = window.__game;
    const w = g.save.data.fun.worn;
    Object.assign(w, { wegielek: 'crown', perelka: 'necklace', kropka: 'bow', pestka: 'hat', kropelka: 'flower', wicherek: 'star' });
    const c = g.adventure.fun.den.den.centre;
    g.teleport(c.x + 1, c.z + 7);
    g.dragon.place(c.x, c.z + 2, Math.PI);
    g.family.flock.snap(g.dragon);
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/den-player.png' });
  await page.evaluate(() => {
    const g = window.__game;
    const c = g.adventure.fun.den.den.centre;
    g.debugCamera([c.x + 3, c.y + 7, c.z + 14], [c.x, c.y + 0.5, c.z]);
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'tools/shots/den-wide.png' });
  await page.evaluate(() => {
    const g = window.__game;
    const h = new g.v3();
    g.dragon.headPosition(h);
    g.debugCamera([h.x + 1.5, h.y + 0.6, h.z - 3.5], [h.x, h.y + 0.2, h.z]);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'tools/shots/den-crown.png' });
  console.log('den', await page.evaluate(() => JSON.stringify(window.__game.save.data.fun.den)));
}
