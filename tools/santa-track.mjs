// Where the sleigh is on screen (walking camera turned towards it) through a fly-over.
import { startDone } from './lib.mjs';
const SAVE = { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, friendFreed: true, lightCrystal: true, festival: true, friend: { girl: true, name: 'Hania' } }, settings: { season: 'winter', timeOfDay: 'night' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__game.adventure.fun.santa.begin());
  for (const t of [0.35, 0.42, 0.5, 0.58, 0.65]) {
    await page.evaluate((t) => { const g = window.__game; g.adventure.fun.santa.t = t; }, t);
    await page.waitForTimeout(150);
    await page.evaluate(() => { const g = window.__game; const p = g.adventure.fun.santa.sleigh.root.position; const e = g.player.position; g.rig.orbitYaw = Math.atan2(e.x - p.x, e.z - p.z); });
    await page.waitForTimeout(900);
    console.log('t', t, await page.evaluate(() => JSON.stringify(window.__game.adventure.fun.photo.subjects().filter((s) => s.key === 'santa').map((s) => [+s.sx.toFixed(2), +s.sy.toFixed(2), +s.dist.toFixed(0)]))));
    if (t === 0.5) await page.screenshot({ path: 'tools/shots/santa-mid.png' });
  }
}
