export default async function (page) {
  await page.evaluate(() => {
    const g = window.__game;
    const b = g.world.village.bellPos;
    g.debugCamera([b.x - 6, b.y + 1, b.z - 7], [b.x, b.y - 0.5, b.z]);
    g.adventure.islands.ambience.ringBell(2);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'tools/shots/bell.png' });
}
