// Tricks in the air: a barrel roll and a loop, with the little dragons copying.
// node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/tricks.mjs
import { startDone } from './lib.mjs';

export default async function (page) {
  await startDone(page, { settings: { season: 'summer', timeOfDay: 'day', weather: 'fair' } });
  await page.evaluate(() => { const g = window.__game; g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0); g.family.flock.snap(g.dragon); });
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 15000 });
  await page.evaluate(() => window.__game.adventure.flight.start(0, 70, 300, Math.PI, 15, 0));
  await page.waitForTimeout(3000);
  for (const [n, waits] of [['roll', [400, 400]], ['roll2', [300]], ['loop', [600, 500, 500]]]) {
    await page.keyboard.press('KeyE');
    for (let i = 0; i < waits.length; i++) {
      await page.waitForTimeout(waits[i]);
      await page.screenshot({ path: `tools/shots/trick-${n}-${i}.png` });
    }
    await page.waitForTimeout(2500);
  }
  console.log('tricks', await page.evaluate(() => window.__game.save.data.fun.tricks));
}
