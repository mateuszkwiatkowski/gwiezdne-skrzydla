// Winter look: node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/winter.mjs   (ONLY=beach,village,...)
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: 'winter' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  const only = process.env.ONLY?.split(',');
  const shot = async (name, fn) => {
    if (only && !only.includes(name)) return;
    await page.evaluate(fn);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/winter-${name}.png` });
  };
  await shot('play', () => {});
  await shot('beach', () => { const g = window.__game; const t = g.world.winter.treeSpots[1]; g.debugCamera([t.x + 14, t.y + 6, t.z + 14], [t.x, t.y + 3, t.z]); });
  await shot('village', () => { const g = window.__game; const t = g.world.winter.treeSpots[0]; g.debugCamera([t.x + 18, t.y + 7, t.z + 12], [t.x, t.y + 3, t.z]); });
  await shot('valley', () => window.__game.debugCamera([60, 30, 220], [-20, 8, 60]));
  await shot('lake', () => window.__game.debugCamera([-880, 60, -720], [-955, 40, -760]));
  await shot('air', () => window.__game.debugCamera([300, 140, 600], [0, 20, 100]));
  await shot('gift', () => { const g = window.__game; const s = g.adventure.fun.winter.spots.get('kropka'); g.debugCamera([s.x + 4, s.y + 2.5, s.z + 4], [s.x, s.y + 0.4, s.z]); });
  await shot('scarf', () => { const g = window.__game; const d = g.dragon.position; g.debugCamera([d.x + Math.sin(g.dragon.yaw) * 5 + 2, d.y + 2.6, d.z + Math.cos(g.dragon.yaw) * 5], [d.x, d.y + 1.4, d.z]); });
  await shot('snowman', () => { const g = window.__game; const s = g.adventure.fun.winter.snowmen[0]; s.man.progress = 4; g.debugCamera([s.at.x + 4, s.at.y + 2, s.at.z + 5], [s.at.x, s.at.y + 1.2, s.at.z]); });
}
