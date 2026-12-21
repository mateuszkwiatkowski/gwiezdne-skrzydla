// Life at sea: dolphins, a whale, glowing fish at night, a fish caught skimming the waves.
// node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/sea.mjs
import { startDone } from './lib.mjs';

const shot = (page, n) => page.screenshot({ path: `tools/shots/sea-${n}.png` });
const SEA = [700, 380];

/** Back from a still close-up (debugCamera freezes the game) to flying. */
const unview = (page) => page.evaluate(() => {
  const g = window.__game;
  g.state = 'playing';
  g.input.setEnabled(true);
  g.rig.setMode('fly', 0.01);
});

async function fly(page, y, yaw = 0.6) {
  await page.evaluate(([x, z, y, yaw]) => {
    const g = window.__game;
    g.adventure.flight.start(x, y, z, yaw, 15, 0);
  }, [...SEA, y, yaw]);
}

export default async function (page) {
  await startDone(page, { settings: { season: 'summer', timeOfDay: 'day', weather: 'fair' } });
  await page.evaluate(() => {
    const g = window.__game;
    g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0);
  });
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 15000 });
  await fly(page, 30);
  await page.waitForTimeout(1500);
  console.log('place', await page.evaluate(() => window.__game.world.env.place));
  await page.evaluate(() => {
    const g = window.__game;
    const f = g.adventure.flight;
    g.adventure.fun.sea.life.startDolphins({ x: f.x, z: f.z, yaw: f.yaw }, 1);
  });
  for (const [i, wait] of [[1, 2500], [2, 1100], [3, 1300]]) {
    await page.waitForTimeout(wait);
    await shot(page, `dolphins-${i}`);
  }
  // A close look from the side.
  await page.evaluate(() => {
    const g = window.__game;
    const d = g.adventure.fun.sea.life.dolphinAbove() ?? g.dragon.position;
    g.debugCamera([d.x + 8, 3, d.z - 6], [d.x, 0.5, d.z]);
  });
  await page.waitForTimeout(400);
  await shot(page, 'dolphins-close');
  await unview(page);

  await page.evaluate(() => {
    const g = window.__game;
    const f = g.adventure.flight;
    g.adventure.fun.sea.life.startWhale({ x: f.x, z: f.z, yaw: f.yaw }, 1);
  });
  await page.waitForTimeout(4600);
  await shot(page, 'whale');
  await page.evaluate(() => {
    const g = window.__game;
    const w = g.adventure.fun.sea.life.whalePos();
    if (w) g.debugCamera([w.x + 18, 6, w.z + 14], [w.x, 1, w.z]);
  });
  await page.waitForTimeout(600);
  await shot(page, 'whale-close');
  await unview(page);

  // Skimming: low over the waves.
  await fly(page, 9);
  await page.waitForTimeout(2500);
  await shot(page, 'skim');
  console.log('fish', await page.evaluate(() => JSON.stringify({ fish: window.__game.adventure.islands.quest.s.fish, sea: window.__game.save.data.fun.sea })));

  // Night: the glowing fish.
  await page.evaluate(() => {
    const g = window.__game;
    g.applySettings({ ...g.save.data.settings, timeOfDay: 'night' });
    g.world.setTimeOfDay('night', 0);
  });
  await fly(page, 25);
  await page.waitForTimeout(4000);
  await shot(page, 'night');
  console.log('sea', await page.evaluate(() => JSON.stringify(window.__game.save.data.fun.sea)));
}
