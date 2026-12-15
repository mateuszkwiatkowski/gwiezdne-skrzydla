// Play through the crystal caves. node tools/shot.mjs http://localhost:5173/ out.png 5000 ./tools/cave-flow.mjs
import { startDone } from './lib.mjs';
const shot = (page, n) => page.screenshot({ path: `tools/shots/caveflow-${n}.png` });
const st = (page) => page.evaluate(() => { const g = window.__game; return JSON.stringify({ mode: g.adventure.mode, ug: g.world.underground, p: g.player.position.toArray().map((v) => +v.toFixed(1)), ctx: g.adventure.context?.kind, isl: g.adventure.islands.quest.s }); });
async function walkTo(page, x, z, ms = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const d = await page.evaluate(([x, z]) => { const g = window.__game; const p = g.player.position; g.rig.orbitYaw = Math.atan2(x - p.x, z - p.z) + Math.PI; return Math.hypot(x - p.x, z - p.z); }, [x, z]);
    if (d < 1.7) break;
    if (Date.now() - t0 > ms - 200) console.log('stuck', x, z, d, await st(page));
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(150);
  }
  await page.keyboard.up('KeyW');
}
async function walkPath(page, pts) { for (const [x, z] of pts) await walkTo(page, x, z); }
const L = (u, w) => [5400 + u, w];
export default async function (page) {
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, fish: 2 } });
  const mouth = await page.evaluate(() => { const g = window.__game; const m = g.world.cave.mouthOut; g.teleport(m.x + 6, m.z + 6); g.dragon.place(m.x + 8, m.z + 4, 0); return [m.x, m.z]; });
  await page.waitForTimeout(1000);
  await walkTo(page, mouth[0], mouth[1]);
  await page.waitForTimeout(500);
  await shot(page, '01-mouth');
  console.log('mouth', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  await shot(page, '02-inside');
  console.log('inside', await st(page));
  // Grotto crystal 0.
  await walkPath(page, [L(-18, 86), L(-42, 62), L(-50, 68)]);
  await shot(page, '03-crystal0');
  console.log('c0', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1800);
  await shot(page, '04-woke0');
  await walkPath(page, [L(-50, 48), L(-56, 36), L(-52, 14), L(-50, 2), L(-50, -12), L(-45, -17)]);
  await shot(page, '05-bridge');
  console.log('c1', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await walkPath(page, [L(-52, -22), L(-30, -34), L(-14, -44)]);
  console.log('c2', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await shot(page, '06-hall');
  await walkPath(page, [L(-6, -36), L(22, -26), L(48, -14), L(55, -6)]);
  console.log('c3', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await walkPath(page, [L(51, -20), L(55, -32), L(58, -42), L(58, -63), L(59, -69)]);
  await shot(page, '07-friend');
  console.log('friend', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  await shot(page, '08-talk');
  for (let i = 0; i < 5 && (await page.getByRole('button', { name: 'Dalej' }).count()); i++) {
    await page.getByRole('button', { name: 'Dalej' }).click();
    await page.waitForTimeout(250);
  }
  await page.getByRole('button', { name: /Cześć/ }).click();
  await page.waitForTimeout(1500);
  console.log('freed', await st(page));
  await walkPath(page, [L(34, -86), L(4, -92)]);
  await shot(page, '09-light');
  console.log('light', await st(page));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2200);
  await shot(page, '10-escape');
  await page.waitForTimeout(4500);
  await shot(page, '11-out');
  console.log('out', await st(page));
  await page.waitForTimeout(4000);
  await shot(page, '12-fly');
}
