// Screenshots of the family: Perełka and the hatchlings in their hiding spots.
export default async function (page) {
  const shot = (n) => page.screenshot({ path: `tools/shots/fam-${n}.png` });
  await page.evaluate(() => {
    const g = window.__game;
    const w = g.family.white;
    g.debugView([0, 0, 0], [0, 0, 0]);
    w.place(0, 60, 0.5);
    g.family.whiteMode = 'home';
    w.intent.stance = 'stand';
    w.intent.mood = 0.9;
    const d = w.position;
    g.debugCamera([d.x + 2.2, d.y + 1.9, d.z + 4.2], [d.x, d.y + 1.2, d.z + 0.8]);
  });
  await page.waitForTimeout(2500);
  await shot('white');
  for (const id of ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek']) {
    await page.evaluate((id) => {
      const g = window.__game;
      const h = g.family.hatch(id);
      const p = h.actor.position;
      const y = h.homeYaw;
      g.debugCamera([p.x + Math.sin(y) * 4.5 + Math.cos(y) * 1.5, p.y + 2.4, p.z + Math.cos(y) * 4.5 - Math.sin(y) * 1.5], [p.x, p.y + 0.5, p.z]);
    }, id);
    await page.waitForTimeout(1500);
    await shot(id);
  }
}
