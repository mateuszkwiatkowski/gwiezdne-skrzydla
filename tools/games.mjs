// Games: hide-and-seek, photo, rings. node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/games.mjs
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: 'summer' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(2500);
  const ctx = () => page.evaluate(() => { const c = window.__game.adventure.context; return c ? `${c.kind}:${c.label ?? ''}` : '-'; });
  // Hide and seek: stand 6 m from Węgielek.
  await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.hideSeek.sign; g.teleport(s.x + 1.5, s.z + 1.5); g.dragon.place(s.x + 4, s.z - 3, 0); g.family.flock.snap(g.dragon); });
  await page.waitForTimeout(600);
  console.log('hs ctx', await ctx());
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  console.log('hiders', await page.evaluate(() => window.__game.adventure.fun.hideSeek.hiders.length), await page.evaluate(() => document.querySelector('.hint')?.textContent));
  await page.screenshot({ path: 'tools/shots/games-hs.png' });
  for (let i = 0; i < 6; i++) {
    const done = await page.evaluate(() => { const g = window.__game; const h = g.adventure.fun.hideSeek.hiders.find((x) => !x.found); if (!h) return true; g.teleport(h.spot.x + 2, h.spot.z + 1); return false; });
    if (done) break;
    await page.waitForTimeout(500);
  }
  console.log('hs done', await page.evaluate(() => window.__game.save.data.fun.hideSeek));
  // Photo of a cow.
  await page.evaluate(() => {
    const g = window.__game;
    const cow = g.world.critters.list.find((c) => c.kind === 'cow');
    const p = cow.root.position;
    const yaw = Math.atan2(-7, -7);
    g.player.place(p.x + 7, p.z + 7, yaw);
    g.rig.snapBehind(g.player.position, yaw);
  });
  await page.waitForTimeout(800);
  console.log('subjects', await page.evaluate(() => JSON.stringify(window.__game.adventure.fun.photo.subjects().filter((s) => s.dist < 50).map((s) => [s.key, +s.sx.toFixed(2), +s.sy.toFixed(2), +s.dist.toFixed(0)]))));
  await page.locator('.photo-btn').click();
  await page.waitForTimeout(300);
  console.log('photo', await page.evaluate(() => Object.entries(window.__game.save.data.fun.photos).map(([k, v]) => `${k}:${v.length}`).join(',')));
  await page.evaluate(() => { const g = window.__game; const v = Object.values(g.save.data.fun.photos)[0]; if (v) { const i = new Image(); i.src = v; i.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:999;border:4px solid white'; document.body.appendChild(i); } });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tools/shots/games-thumb.png' });
  // Rings: next to Wicherek.
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game; const w = g.family.hatch('wicherek').actor; const v = new g.v3(); w.headPosition(v); g.teleport(v.x + Math.sin(w.yaw) * 1.4, v.z + Math.cos(w.yaw) * 1.4); });
  await page.waitForTimeout(700);
  console.log('ring ctx', await ctx());
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'tools/shots/games-rings.png' });
  for (let i = 0; i < 9; i++) {
    const r = await page.evaluate(() => { const g = window.__game; const rf = g.adventure.fun.rings; const r = rf.rings[rf.next]; if (!r) return 'done'; g.adventure.flight.start(r.x - Math.sin(r.yaw) * 20, r.y, r.z - Math.cos(r.yaw) * 20, r.yaw, 15, 0); return rf.next; });
    if (r === 'done') break;
    await page.waitForTimeout(1800);
  }
  console.log('rings', await page.evaluate(() => window.__game.save.data.fun.rings));
}
