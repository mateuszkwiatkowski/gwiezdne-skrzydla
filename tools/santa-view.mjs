// Santa seen from the girl's own camera (on foot, then flying). node tools/shot.mjs URL x.png 7000 ./tools/santa-view.mjs
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: 'winter', timeOfDay: 'night' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.world.setTimeOfDay('night', 0); g.adventure.fun.santa.begin(); g.adventure.fun.santa.t = 0.36; });
  await page.waitForTimeout(400);
  // Turn the walking camera towards the sleigh.
  await page.evaluate(() => { const g = window.__game; const p = g.adventure.fun.santa.sleigh.root.position; const e = g.player.position; g.rig.orbitYaw = Math.atan2(e.x - p.x, e.z - p.z); g.rig.orbitPitch = 0.05; });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'tools/shots/santa-walk.png' });
  console.log('walk', await page.evaluate(() => { const s = window.__game.adventure.fun.santa; return JSON.stringify({ t: +s.t.toFixed(2), guide: document.querySelector('.guide-icon')?.textContent, beacon: window.__game.world.beacon.mesh.visible, disc: window.__game.save.data.discoveries.includes('santa') }); }));
  // From the girl's eyes straight at the sleigh (the viewer mode freezes the game, so this comes last).
  await page.evaluate(() => { window.__game.adventure.fun.santa.t = 0.3; });
  await page.waitForTimeout(250);
  await page.evaluate(() => { const g = window.__game; const p = g.adventure.fun.santa.sleigh.root.position; const e = g.player.position; g.debugCamera([e.x, e.y + 1.5, e.z], [p.x, p.y, p.z]); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'tools/shots/santa-eyes.png' });
}
