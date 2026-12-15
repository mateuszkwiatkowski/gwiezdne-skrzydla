// What the girl sees in the caves (game camera). node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/cave-look.mjs
import { startDone } from './lib.mjs';
const L = (u, w) => [5400 + u, w];
const spots = { arrive: [L(0, 99), 3.6], grotto: [L(-40, 64), 2.4], bridge: [L(-51, 10), 3.1], hall: [L(-8, -32), 3.4], echo: [L(50, -10), 1.2], great: [L(10, -84), 3.4] };
export default async function (page) {
  const crys = (process.env.CRYS ?? '0,1').split(',').filter(Boolean).map(Number);
  await startDone(page, { islands: { metFisher: true, villageFound: true, crystals: crys } });
  await page.evaluate(() => { const g = window.__game; const m = g.world.cave.mouthOut; g.teleport(m.x, m.z); });
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.world.underground && window.__game.adventure.mode === 'walk', null, { timeout: 10000 });
  for (const [name, [[x, z], yaw]] of Object.entries(spots)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
    await page.evaluate(([x, z, yaw]) => { const g = window.__game; g.player.place(x, z, yaw); g.rig.snapBehind(g.player.position, yaw); g.dragon.place(x + Math.sin(yaw + 2.5) * 3, z + Math.cos(yaw + 2.5) * 3, yaw); }, [x, z, yaw]);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `tools/shots/cavelook-${name}.png` });
  }
}
