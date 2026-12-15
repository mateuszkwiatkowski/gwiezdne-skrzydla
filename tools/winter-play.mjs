// Winter gameplay: pick Kropka's gift, give it, build a snowman. node tools/shot.mjs URL x.png 7000 ./tools/winter-play.mjs
import { startDone } from './lib.mjs';
const SAVE = { settings: { season: 'winter' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  const ctx = () => page.evaluate(() => { const c = window.__game.adventure.context; return c ? `${c.kind}:${c.label ?? ''}` : '-'; });
  await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.winter.spots.get('kropka'); g.teleport(s.x + 1.2, s.z + 1.2); });
  await page.waitForTimeout(500);
  console.log('at gift', await ctx());
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(900);
  console.log('carrying', await page.evaluate(() => JSON.stringify(window.__game.adventure.fun.winter.gifts.snapshot())));
  await page.screenshot({ path: 'tools/shots/wp-carry.png' });
  await page.evaluate(() => { const g = window.__game; const k = g.family.hatch('kropka').actor; const v = new g.v3(); k.headPosition(v); g.teleport(v.x + Math.sin(k.yaw) * 1.4, v.z + Math.cos(k.yaw) * 1.4); });
  await page.waitForTimeout(500);
  console.log('at kropka', await ctx());
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'tools/shots/wp-give.png' });
  console.log('given', await page.evaluate(() => JSON.stringify(window.__game.save.data.fun.gifts)));
  await page.evaluate(() => { const g = window.__game; const s = g.adventure.fun.winter.snowmen[0].at; g.teleport(s.x + 2.2, s.z + 2.2); });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(900);
    console.log('snow', await ctx());
    await page.keyboard.press('KeyE');
  }
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'tools/shots/wp-snowman.png' });
  console.log('snowmen', await page.evaluate(() => window.__game.save.data.fun.snowmen));
}
