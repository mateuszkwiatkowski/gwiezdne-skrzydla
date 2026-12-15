// Visit the fisherman: talk, solve riddles, feed dragons. node tools/shot.mjs http://localhost:5173/ out.png 5000 ./tools/village.mjs
import { startDone } from './lib.mjs';
const shot = (page, n) => page.screenshot({ path: `tools/shots/village-${n}.png` });
export default async function (page) {
  await startDone(page, { version: 3, tamingStage: 'done', tamed: true, flightUnlocked: true, player: { x: 1100, z: 760, yaw: 0 }, dragon: { x: 1104, z: 756, yaw: 0 }, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] } });
  await page.waitForTimeout(1500);
  const fisher = await page.evaluate(() => { const f = window.__game.world.villagers.fisherPos; return [f.x, f.z]; });
  // Walk up to the fisherman.
  for (let i = 0; i < 160; i++) {
    const d = await page.evaluate(([x, z]) => { const g = window.__game; const p = g.player.position; g.rig.orbitYaw = Math.atan2(x - p.x, z - p.z) + Math.PI; return Math.hypot(x - p.x, z - p.z); }, fisher);
    if (d < 2.2) break;
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(250);
  }
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(800);
  await shot(page, '01-fisher');
  console.log('dbg', await page.evaluate(() => {
    const g = window.__game;
    const p = g.player.position;
    const c = g.world.colliders;
    const out = new Set();
    for (const arr of c.grid.values()) for (const cy of arr) if (Math.hypot(cy.x - p.x, cy.z - p.z) < 6) out.add(cy);
    return JSON.stringify({ cyl: [...out], dyn: c.dynamic.filter((d) => Math.hypot(d.x - p.x, d.z - p.z) < 8) });
  }));
  console.log('ctx', await page.evaluate(([x, z]) => { const g = window.__game; const p = g.player.position; return JSON.stringify({ ctx: g.adventure.context, d: Math.hypot(x - p.x, z - p.z), p: p.toArray() }); }, fisher));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  await shot(page, '02-talk');
  for (let i = 0; i < 6 && (await page.getByRole('button', { name: 'Dalej' }).count()); i++) {
    await page.getByRole('button', { name: 'Dalej' }).click();
    await page.waitForTimeout(300);
  }
  await shot(page, '03-choice');
  await page.getByRole('button', { name: /Zagadka/ }).click();
  for (let r = 0; r < 4; r++) {
    await page.waitForTimeout(500);
    await shot(page, `04-riddle-${r}`);
    const keypad = await page.locator('.pad').count();
    if (keypad) {
      // Try every number until right.
      for (let v = 0; v <= 100; v++) {
        if (await page.locator('.riddle.solved').count()) break;
        for (const ch of String(v)) await page.keyboard.press(`Digit${ch}`);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(30);
      }
    } else {
      const answers = page.locator('.btn.answer');
      const n = await answers.count();
      for (let k = 0; k < n; k++) {
        if (await page.locator('.riddle.solved').count()) break;
        await answers.nth(k).click();
        await page.waitForTimeout(150);
        if (k === 0) await shot(page, `05-after-first-${r}`);
      }
    }
    await shot(page, `06-solved-${r}`);
    if (r < 3) await page.getByRole('button', { name: 'Jeszcze jedna!' }).click();
  }
  await page.getByRole('button', { name: /Dziękuję/ }).click();
  await page.waitForTimeout(800);
  console.log('after', await page.evaluate(() => JSON.stringify({ mode: window.__game.adventure.mode, fish: window.__game.adventure.islands.quest.s })));
  await shot(page, '07-after');
}
