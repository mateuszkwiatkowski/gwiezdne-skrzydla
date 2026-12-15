// Sky islands: views, landing on the big one, picking feathers. node tools/shot.mjs URL x.png 7000 ./tools/sky.mjs
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: process.env.SEASON ?? 'summer' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'tools/shots/sky-from-beach.png' });
  await page.evaluate(() => { const g = window.__game; g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0); });
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 15000 });
  await page.evaluate(() => window.__game.adventure.flight.start(-160, 175, 820, 0, 12, 0));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/sky-fly.png' });
  await page.keyboard.press('KeyF');
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(500);
    if (await page.evaluate(() => window.__game.adventure.mode === 'walk')) break;
  }
  await page.waitForTimeout(1500);
  console.log('landed', await page.evaluate(() => { const g = window.__game; return JSON.stringify({ mode: g.adventure.mode, p: g.player.position.toArray().map((v) => +v.toFixed(1)), d: g.dragon.position.toArray().map((v) => +v.toFixed(1)), kids: g.family.flock.members.map((m) => +m.actor.position.y.toFixed(0)) }); }));
  await page.screenshot({ path: 'tools/shots/sky-landed.png' });
  // Walk to the red feather.
  await page.evaluate(() => { const g = window.__game; const f = g.adventure.fun.sky.feathers[0].position; g.teleport(f.x + 1.5, f.z + 1.5); });
  await page.waitForTimeout(1200);
  console.log('feathers', await page.evaluate(() => JSON.stringify(window.__game.save.data.fun.feathers)));
  // Try walking off the edge.
  const before = await page.evaluate(() => window.__game.player.position.y);
  await page.evaluate(() => { const g = window.__game; g.teleport(-160 + 27, 880); g.rig.orbitYaw = -Math.PI / 2; });
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000); await page.keyboard.up('KeyW');
  console.log('edge', await page.evaluate(() => window.__game.player.position.toArray().map((v) => +v.toFixed(1))), before);
}
