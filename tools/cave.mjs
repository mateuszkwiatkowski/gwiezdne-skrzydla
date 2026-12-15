// Look around the crystal caves. node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/cave.mjs
const L = (u, w) => [5400 + u, 0 + w];
const views = {
  entrance: [[0, 6, 104], [-18, 3, 86]],
  grotto: [[-30, 7, 70], [-46, 2, 60]],
  lake: [[-52, 9, 20], [-50, 1, -10]],
  hall: [[4, 10, -28], [-12, 4, -44]],
  great: [[30, 12, -88], [4, 6, -92]],
  mouth: null,
  mouthAir: null,
};
export default async function (page) {
  await page.evaluate(() => {
    const g = window.__game;
    g.world.setUnderground(true);
    g.world.cave.wake(0, true);
    g.world.cave.wake(2, true);
    g.world.cave.openGate(0, true);
  });
  for (const [name, v] of Object.entries(views)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
    await page.evaluate(([name, v, L0]) => {
      const g = window.__game;
      if (name === 'mouth' || name === 'mouthAir') {
        g.world.setUnderground(false);
        const m = g.world.cave.mouth;
        const yaw = g.world.cave.mouthYaw;
        const far = name === 'mouthAir' ? 110 : 26;
        const up = name === 'mouthAir' ? 45 : 5;
        g.debugCamera([m.x + Math.sin(yaw + 0.3) * far, m.y + up, m.z + Math.cos(yaw + 0.3) * far], [m.x, m.y + 4, m.z]);
        return;
      }
      const [cx, cz] = L0;
      const y = (x, z) => g.world.hm.heightAt(cx + x, cz + z);
      const [p, l] = v;
      g.dragon.place(cx + p[0], cz + p[2], 0);
      g.debugCamera([cx + p[0], y(p[0], p[2]) + p[1], cz + p[2]], [cx + l[0], y(l[0], l[2]) + l[1], cz + l[2]]);
    }, [name, v, [5400, 0]]);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/cave-${name}.png` });
  }
}
