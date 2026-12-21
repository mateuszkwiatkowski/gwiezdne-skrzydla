// The dragon's wings in flight, from below against the sun and from the side.
// OUT=before|after node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/wings.mjs
import { startDone } from './lib.mjs';

export default async function (page) {
  const out = process.env.OUT ?? 'now';
  await startDone(page, { settings: { season: 'summer', timeOfDay: 'day', weather: 'fair' } });
  await page.evaluate(() => { const g = window.__game; g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0); });
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 15000 });
  await page.evaluate(() => window.__game.adventure.flight.start(0, 60, 300, Math.PI, 15, 0));
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: '.toasts, .hint { display: none !important; }' });
  await page.screenshot({ path: `tools/shots/wings-${out}-behind.png` });
  for (const [n, cam] of [['below', [-6, -7, -2]], ['side', [9, 1, 2]], ['top', [3, 6, -5]]]) {
    await page.evaluate((cam) => {
      const g = window.__game;
      const p = g.dragon.position;
      g.debugCamera([p.x + cam[0], p.y + cam[1], p.z + cam[2]], [p.x, p.y + 0.8, p.z]);
    }, cam);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `tools/shots/wings-${out}-${n}.png` });
  }
}
