// The lighthouse festival. node tools/shot.mjs http://localhost:5173/ out.png 5000 ./tools/festival.mjs
import { startDone } from './lib.mjs';
const shot = (page, n) => page.screenshot({ path: `tools/shots/festival-${n}.png` });
export default async function (page) {
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, lightCrystal: true, friend: { girl: true, name: 'Hania' }, fish: 3 } });
  await page.evaluate(() => { const g = window.__game; g.teleport(1100, 745); g.dragon.place(1103, 742, 0); });
  await page.waitForFunction(() => window.__game.adventure.mode === 'festival', null, { timeout: 10000 });
  await page.waitForTimeout(4200);
  await shot(page, '01-lighthouse');
  await page.waitForTimeout(4500);
  await shot(page, '02-fire');
  await page.getByRole('button', { name: 'Dalej' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Dalej' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Hurra!' }).click();
  await page.waitForTimeout(2500);
  await shot(page, '03-after');
  console.log('state', await page.evaluate(() => JSON.stringify({ mode: window.__game.adventure.mode, isl: window.__game.adventure.islands.quest.s })));
  await page.evaluate(() => { window.__game.ui.album?.show?.(); });
  await page.locator('.album-btn').click();
  await page.waitForTimeout(600);
  await page.locator('.islands-album').scrollIntoViewIfNeeded();
  await shot(page, '04-album');
}
