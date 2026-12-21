// Bath time in the lagoon: scrub, shake, brush. node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/bath.mjs
import { startDone } from './lib.mjs';

export default async function (page) {
  await startDone(page, { settings: { season: 'summer', timeOfDay: 'day', weather: 'fair' } });
  const spot = await page.evaluate(() => {
    const g = window.__game;
    // From the lagoon's middle outwards to the first dry, flat sand.
    for (let r = 10; r < 120; r += 2) {
      const x = -352 + r * 0.7;
      const z = -28 + r * 0.7;
      if (g.world.hm.floorAt(x, z) > 0.4 && g.world.hm.waterAt(x, z) <= 0) {
        g.teleport(x + 2, z + 2);
        g.dragon.place(x, z, -2.3);
        return [x, z];
      }
    }
    return null;
  });
  console.log('spot', JSON.stringify(spot));
  const ctx = () => page.evaluate(() => { const a = window.__game.adventure; const c = a.fun.care; return `${a.context?.label ?? '-'} d=${a.distToDragon().toFixed(1)} done=${c.done} rest=${c.rest.toFixed(0)} busy=${a.busy.toFixed(1)} db=${window.__game.dragon.busy}`; });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 14; i++) {
    const c = await ctx();
    console.log('ctx', c);
    if (c.startsWith('-')) {
      await page.waitForTimeout(700);
      continue;
    }
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(i === 3 ? 2200 : 900);
    if (i === 1 || i === 4 || i === 6) await page.screenshot({ path: `tools/shots/bath-${i}.png` });
  }
  console.log('baths', await page.evaluate(() => window.__game.save.data.fun.baths));
}
