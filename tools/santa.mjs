// Santa's sleigh on a winter night: node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/santa.mjs  (TOD=night|sunset|day)
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: 'winter', timeOfDay: process.env.TOD ?? 'night' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  const tod = process.env.TOD ?? 'night';
  await page.evaluate((tod) => { const g = window.__game; g.world.setTimeOfDay(tod, 0); g.adventure.fun.santa.begin(); }, tod);
  // Close-up: freeze the sleigh mid-way and look at it from the side.
  await page.waitForTimeout(500);
  await page.evaluate(() => { const s = window.__game.adventure.fun.santa; s.t = 0.5; });
  await page.waitForTimeout(150);
  await page.evaluate(() => { const g = window.__game; const r = g.adventure.fun.santa.sleigh.root; const p = r.position; const y = r.rotation.y; g.debugCamera([p.x + Math.cos(y) * 14 + Math.sin(y) * 4, p.y + 3, p.z - Math.sin(y) * 14 + Math.cos(y) * 4], [p.x + Math.sin(y) * 3, p.y + 1.5, p.z + Math.cos(y) * 3]); g.adventure.fun.santa.t = 0.5; });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `tools/shots/santa-close-${tod}.png` });
  console.log('state', await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.santa; return JSON.stringify({ playing: s.playing, t: +s.t.toFixed(2), pos: s.sleigh.root.position.toArray().map((v) => +v.toFixed(0)), player: g.player.position.toArray().map((v) => +v.toFixed(0)) }); }));
}
