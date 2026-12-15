// Peek-a-boo with a marmot. node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/peek.mjs
import { startDone } from './lib.mjs';
export default async function (page) {
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] } });
  await page.evaluate(() => {
    const g = window.__game;
    const m = g.world.critters.list.find((c) => c.kind === 'marmot');
    const p = m.root.position;
    g.teleport(p.x + 7, p.z + 7);
    g.dragon.place(p.x + 10, p.z + 5, 0);
    g.family.flock.snap(g.dragon);
    const cd = g.adventure.islands.animals.cooldown;
    cd.cow = 999; cd.chase = 999; cd.peek = 0;
  });
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(600);
    const s = await page.evaluate(() => { const ap = window.__game.adventure.islands.animals; const sc = ap.scene; return sc ? `${sc.kind} ${sc.step} ${sc.t.toFixed(1)} up=${sc.marmot?.up.toFixed(2)} kid=${sc.kid.position.toArray().map(v=>v.toFixed(1))} sp=${sc.kid.speed.toFixed(2)} mv=${sc.kid.moving} home=${sc.marmot.home.toArray().map(v=>v.toFixed(1))} fly=${sc.kid.flying}` : 'none'; });
    console.log('peek', s);
    if (s.includes('pop 0.') ) await page.screenshot({ path: 'tools/shots/peek.png' });
  }
}
