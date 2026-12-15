// Free-flies to both new islands and lands. node tools/shot.mjs http://localhost:5173/ out.png 4000 ./tools/fly-islands.mjs
const st = (page) => page.evaluate(() => window.__game.debugState());
const shot = (page, n) => page.screenshot({ path: `tools/shots/fly-${n}.png` });
async function flyTo(page, x, z, y, name) {
  await page.evaluate(([x, z, y]) => {
    const g = window.__game;
    const f = g.adventure.flight;
    // Start 260 m before the target, heading towards it.
    const yaw = Math.atan2(x - f.x, z - f.z);
    f.start(x - Math.sin(yaw) * 260, y, z - Math.cos(yaw) * 260, yaw, 16, 0);
    g.rig.snapFly(f.x, f.y, f.z, f.yaw);
  }, [x, z, y]);
  await page.waitForTimeout(9000);
  await shot(page, `${name}-air`);
  console.log(name, 'air', JSON.stringify(await st(page)));
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'walk', null, { timeout: 40000 });
  await page.waitForTimeout(1500);
  await shot(page, `${name}-landed`);
  console.log(name, 'landed', JSON.stringify(await st(page)));
}
export default async function (page) {
  await page.evaluate(() => {
    window.__game.save.importText(JSON.stringify({ version: 3, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] } }));
  });
  await page.reload();
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 });
  await page.getByText('Swobodne latanie').click();
  await page.waitForTimeout(3000);
  await flyTo(page, 1050, 700, 90, 'jungle');
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 20000 });
  await flyTo(page, -900, -760, 120, 'alpine');
  // Fly out to sea and check the dragon turns back.
  await page.keyboard.press('KeyF');
  await page.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 20000 });
  await page.evaluate(() => { const f = window.__game.adventure.flight; f.start(-1500, 80, -1500, Math.PI * 1.25, 20, 0); });
  await page.waitForTimeout(12000);
  console.log('return', JSON.stringify(await st(page)), await page.evaluate(() => window.__game.adventure.flight.returning));
}
