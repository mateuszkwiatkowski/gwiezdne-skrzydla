// Frame rate in a few heavy places, Chromium and Firefox. node tools/fps.mjs http://localhost:4173/
import { chromium, firefox } from '@playwright/test';
import { withDebug } from './lib.mjs';
const url = process.argv[2] ?? 'http://localhost:4173/';
const places = {
  beachMenu: null,
  village: [[1090, 18, 740], [1170, 2, 810]],
  jungleAir: [[700, 120, 380], [1050, 30, 700]],
  alpine: [[-780, 50, -680], [-960, 80, -860]],
  mainOverview: [[0, 260, 650], [0, 0, 0]],
};
for (const [name, type] of [['chromium', chromium], ['firefox', firefox]]) {
  const browser = await type.launch(name === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
  const page = await browser.newPage({ viewport: { width: 1366, height: 1024 } });
  await page.goto(withDebug(url));
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 90000 });
  const out = [];
  for (const [place, v] of Object.entries(places)) {
    if (v) await page.evaluate(([p, l]) => window.__game.debugCamera(p, l), v);
    await page.waitForTimeout(5000);
    out.push(`${place}: ${await page.evaluate(() => window.__game.stats.fps.toFixed(0))} fps, px ${await page.evaluate(() => window.__game.renderer.adaptive.pixelRatio.toFixed(2))}`);
  }
  console.log(name, '|', out.join(' | '));
  await browser.close();
}
