// Plays through the family quest with debug teleports and real key presses.
const shot = (page, n) => page.screenshot({ path: `tools/shots/q-${n}.png` });
const st = (page) => page.evaluate(() => window.__game.debugState());
const near = (page, id, dist = 1.9) =>
  page.evaluate(([id, dist]) => {
    const g = window.__game;
    const h = g.family.hatch(id);
    const v = new g.v3();
    h.actor.headPosition(v);
    const y = h.homeYaw;
    g.teleport(v.x + Math.sin(y) * dist, v.z + Math.cos(y) * dist);
    g.player.yaw = y + Math.PI;
    g.rig.orbitYaw = y + 0.5;
    // Węgielek comes along.
    g.dragon.place(v.x + Math.sin(y + 1.4) * 7, v.z + Math.cos(y + 1.4) * 7, y);
  }, [id, dist]);
export default async function (page) {
  await page.evaluate(() => {
    const g = window.__game;
    Object.assign(g.save.data, { tamingStage: 'done', tamed: true, flightUnlocked: true, player: { x: 2, z: 398, yaw: Math.PI } });
    g.save.flush();
  });
  await page.reload();
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 });
  await page.getByRole('button', { name: 'Kontynuuj' }).click();
  await page.waitForTimeout(2500);
  await shot(page, '01-intro');
  console.log('start', JSON.stringify((await st(page)).quest));

  await near(page, 'kropka', 2.4);
  await page.waitForTimeout(800);
  await shot(page, '02-kropka');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  await shot(page, '03-kropka-found');
  console.log('kropka', JSON.stringify((await st(page)).quest.found));

  await near(page, 'pestka');
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  await shot(page, '04-pestka-hungry');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.teleport(-22, 52.2); });
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  console.log('carrying', await page.evaluate(() => window.__game.adventure.carrying));
  await near(page, 'pestka');
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2500);
  await shot(page, '05-pestka-found');
  console.log('pestka', JSON.stringify((await st(page)).quest.found));

  await near(page, 'kropelka', 6);
  await page.waitForTimeout(2500);
  await shot(page, '06-kropelka');

  await near(page, 'wicherek');
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await shot(page, '07-wicherek-brave');
  await page.evaluate(() => { const g = window.__game; const d = g.dragon.position; g.teleport(d.x + 2, d.z + 2); });
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(6000);
  await shot(page, '08-flock-flying');
  console.log('wicherek', JSON.stringify((await st(page))));
  // Fly towards Perełka and collect a shard on the way.
  await page.evaluate(() => {
    const g = window.__game;
    const w = g.family.white.position;
    const f = g.adventure.flight;
    f.x = w.x - 30; f.y = w.y; f.z = w.z - 30;
  });
  await page.waitForTimeout(3000);
  await shot(page, '09-white-sky');
  await page.evaluate(() => {
    const g = window.__game;
    const p = g.world.shards.positions[2];
    const f = g.adventure.flight;
    f.x = p.x; f.y = p.y; f.z = p.z - 4;
  });
  await page.waitForTimeout(1200);
  await shot(page, '10-shard');
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'walk', null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await shot(page, '11-landed-flock');

  await near(page, 'spioszek', 2.4);
  await page.waitForTimeout(800);
  await shot(page, '12-spioszek');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(4500);
  await shot(page, '13-finale-a');
  await page.waitForTimeout(4000);
  await shot(page, '14-finale-b');
  await page.waitForTimeout(7000);
  await shot(page, '15-after');
  console.log('end', JSON.stringify(await st(page)));
  await page.locator('.album-btn').click();
  await page.waitForTimeout(600);
  await shot(page, '16-album');
}
