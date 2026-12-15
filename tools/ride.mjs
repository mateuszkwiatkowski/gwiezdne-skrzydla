// Fly on Perełka (or Bursztyn): RIDE=perelka|bursztyn node tools/shot.mjs http://localhost:5173/ x.png 6000 ./tools/ride.mjs
import { startDone } from './lib.mjs';
export default async function (page) {
  const ride = process.env.RIDE ?? 'perelka';
  await startDone(page);
  await page.waitForTimeout(2500);
  const st = () => page.evaluate(() => { const g = window.__game; return JSON.stringify({ mode: g.adventure.mode, mount: g.family.mount, choice: g.adventure.mounts.choice, size: g.dragon.size, pal: g.dragon.materials.palette.back, wflying: g.family.white.flying, icon: document.querySelector('.ctl-fly .ic')?.textContent }); });
  await page.evaluate((ride) => {
    const g = window.__game;
    const o = ride === 'perelka' ? g.family.white : g.family.amber;
    const p = o.position;
    g.teleport(p.x + 2, p.z + 2);
  }, ride);
  await page.waitForTimeout(400);
  console.log('near', await st());
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(1200);
  console.log('mount', await st());
  await page.waitForTimeout(3000);
  console.log('fly', await st());
  await page.screenshot({ path: `tools/shots/ride-${ride}.png` });
  await page.keyboard.press('KeyF');
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(700);
    const s = await st();
    if (i % 3 === 0) console.log('land', s);
    if (s.includes('"mount":"wegielek"')) { console.log('restored', s); break; }
  }
  await page.screenshot({ path: `tools/shots/ride-${ride}-after.png` });
}
