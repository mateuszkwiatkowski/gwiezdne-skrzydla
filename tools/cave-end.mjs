// The end of the caves: Light Crystal and the escape. node tools/shot.mjs http://localhost:5173/ out.png 5000 ./tools/cave-end.mjs
import { startDone } from './lib.mjs';
const shot = (page, n) => page.screenshot({ path: `tools/shots/caveend-${n}.png` });
const st = (page) => page.evaluate(() => { const g = window.__game; return JSON.stringify({ mode: g.adventure.mode, ug: g.world.underground, p: g.player.position.toArray().map((v) => +v.toFixed(1)), ctx: g.adventure.context?.kind, flock: g.family.flock.members.length, friend: g.adventure.islands.friend.state }); });
export default async function (page) {
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, friend: { girl: false, name: 'Staś' } } });
  await page.waitForTimeout(800);
  await shot(page, '00-outside-with-friend');
  await page.evaluate(() => { const g = window.__game; const m = g.world.cave.mouthOut; g.teleport(m.x, m.z); });
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const g = window.__game; g.teleport(5404 + 3, -92 + 1.5); g.dragon.place(5410, -88, 0); });
  await page.waitForTimeout(1500);
  console.log('hall', await st(page));
  await shot(page, '01-hall');
  await page.keyboard.press('KeyE');
  for (const [i, ms] of [[2, 1200], [3, 1500], [4, 1500], [5, 2500]]) {
    await page.waitForTimeout(ms);
    await shot(page, `0${i}-escape`);
  }
  console.log('after', await st(page));
  await page.waitForTimeout(5000);
  await shot(page, '06-fly');
  console.log('fly', await st(page));
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'walk', null, { timeout: 40000 });
  await page.waitForTimeout(3500);
  await shot(page, '07-landed');
  console.log('landed', await st(page));
}
