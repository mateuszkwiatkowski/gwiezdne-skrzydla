// Dragons and animals: cow hello, Pestka and the hens, peek-a-boo, feeding, friend talk.
import { startDone } from './lib.mjs';
// node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/animals.mjs
const shot = (page, n) => page.screenshot({ path: `tools/shots/animals-${n}.png` });
const st = (page) => page.evaluate(() => { const g = window.__game; const ap = g.adventure.islands.animals; return JSON.stringify({ mode: g.adventure.mode, scene: ap.scene && { kind: ap.scene.kind, step: ap.scene.step, t: +ap.scene.t.toFixed(1) }, dragon: g.dragon.busy }); });
export default async function (page) {
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, friend: { girl: true, name: 'Hania' }, fish: 5 } });
  // Cow.
  await page.evaluate(() => {
    const g = window.__game;
    const cow = g.world.critters.list.find((c) => c.kind === 'cow');
    const p = cow.root.position;
    g.teleport(p.x + 8, p.z + 6);
    g.dragon.place(p.x + 6, p.z + 2, 0);
    g.family.flock.snap(g.dragon);
    g.adventure.islands.animals.cooldown.cow = 0;
  });
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(700);
    const s = await st(page);
    console.log('cow', s);
    if (s.includes('"react"')) { await page.waitForTimeout(500); await shot(page, `cow-${i}`); }
  }
  await shot(page, 'cow-end');
  // Pestka and the hens.
  await page.evaluate(() => {
    const g = window.__game;
    const hen = g.world.critters.list.find((c) => c.kind === 'chicken');
    const p = hen.root.position;
    g.teleport(p.x + 6, p.z + 6);
    g.dragon.place(p.x + 9, p.z + 3, 0);
    g.family.flock.snap(g.dragon);
    const ap = g.adventure.islands.animals;
    ap.cooldown.cow = 999; ap.cooldown.chase = 0;
  });
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(1000); console.log('chase', await st(page)); }
  await shot(page, 'chase');
  // Feed Kropka with a basket fish.
  await page.evaluate(() => {
    const g = window.__game;
    g.adventure.islands.animals.stop();
    g.adventure.islands.animals.cooldown.chase = 999;
    const kid = g.family.hatch('kropka').actor;
    const v = new g.v3(); kid.headPosition(v);
    g.teleport(v.x + Math.sin(kid.yaw) * 1.3, v.z + Math.cos(kid.yaw) * 1.3);
  });
  await page.waitForTimeout(600);
  console.log('ctx', await page.evaluate(() => JSON.stringify(window.__game.adventure.context?.kind)));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(3300);
  await shot(page, 'feed-kropka');
  // Friend talks.
  await page.evaluate(() => { window.__game.adventure.islands.friend.chatTimer = 0; });
  await page.waitForTimeout(800);
  await shot(page, 'friend-say');
  console.log('say', await page.evaluate(() => document.querySelector('.say')?.textContent));
}
