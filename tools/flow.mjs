// Drives the whole taming story with real keyboard input and takes screenshots on the way.
const shot = (page, n) => page.screenshot({ path: `tools/shots/flow-${n}.png` });
const st = (page) => page.evaluate(() => window.__game.debugState());
async function walkTo(page, x, z, slow = true, maxMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const r = await page.evaluate(([x, z]) => {
      const g = window.__game;
      const p = g.player.position;
      const dx = x - p.x, dz = z - p.z;
      const d = Math.hypot(dx, dz);
      // Point the camera at the target so "W" walks there.
      g.rig.orbitYaw = Math.atan2(dx, dz) + Math.PI;
      return d;
    }, [x, z]);
    if (r < 1.2) break;
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(250);
  }
  await page.keyboard.up('KeyW');
}
export default async function (page) {
  await page.getByText('Nowa przygoda').click();
  await page.waitForTimeout(7500);
  await shot(page, '01-start');
  const hp = await page.evaluate(() => { const g = window.__game; const v = new (g.v3)(); g.dragon.headPosition(v); const y = g.dragon.yaw; return [v.x + Math.sin(y) * 2.2, v.z + Math.cos(y) * 2.2]; });
  await walkTo(page, hp[0], hp[1]);
  await page.waitForTimeout(600);
  console.log('near', JSON.stringify(await st(page)));
  await shot(page, '02-near');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(2200);
  await shot(page, '03-bonding');
  await page.waitForTimeout(2600);
  await shot(page, '04-touch');
  console.log('after bonding', JSON.stringify(await st(page)));
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1200);
  await shot(page, '05-pet');
  await page.waitForTimeout(2500);
  console.log('after pet', JSON.stringify(await st(page)));
  await walkTo(page, 29, 384.6, false);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(500);
  await shot(page, '06-fish');
  const h2 = await page.evaluate(() => { const g = window.__game; const v = new (g.v3)(); g.dragon.headPosition(v); return [v.x, v.z]; });
  await walkTo(page, h2[0] + 1.5, h2[1] + 1.5);
  await page.waitForTimeout(500);
  console.log('before feed', JSON.stringify(await st(page)));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1000);
  await shot(page, '07-eat');
  await page.waitForTimeout(3000);
  console.log('after feed', JSON.stringify(await st(page)));
  await shot(page, '08-friends');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(1500);
  await shot(page, '09-takeoff');
  await page.waitForTimeout(3000);
  await shot(page, '10-fly');
  await page.keyboard.down('KeyA');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(2500);
  await shot(page, '11-turn');
  await page.keyboard.up('KeyA');
  await page.keyboard.up('ShiftLeft');
  await page.waitForTimeout(3000);
  console.log('flying', JSON.stringify(await st(page)));
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(5000);
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(2000);
  await shot(page, '11b-island');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(4000);
  await shot(page, '12-landing');
  await page.waitForTimeout(9000);
  console.log('landed', JSON.stringify(await st(page)));
  await shot(page, '13-landed');
}
