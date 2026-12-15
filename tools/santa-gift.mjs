// Santa's present under the beach tree, then the girl in her new hat.
import { startDone } from './lib.mjs';
const SAVE = { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, friendFreed: true, lightCrystal: true, festival: true, friend: { girl: true, name: 'Hania' } }, fun: { santaSeen: 1, santaGift: 'waiting' }, settings: { season: 'winter', timeOfDay: 'sunset' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.santa.giftSpot; g.teleport(s.x + 2.5, s.z + 2.5); });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: 'tools/shots/santa-gift.png' });
  await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.santa.giftSpot; g.teleport(s.x + 1.2, s.z + 1.2); });
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.teleport(g.player.position.x + 9, g.player.position.z + 6); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const g = window.__game; const e = g.player.position; const y = g.player.yaw; g.debugCamera([e.x + Math.sin(y) * 2.6, e.y + 1.5, e.z + Math.cos(y) * 2.6], [e.x, e.y + 1.0, e.z]); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'tools/shots/santa-hat.png' });
}
