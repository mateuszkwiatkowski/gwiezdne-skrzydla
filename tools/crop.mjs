// Zoomed crop of distant grass, post-processing on and off. node tools/shot.mjs URL x.png 8000 ./tools/crop.mjs
export default async function (page) {
  const spot = (process.env.SPOT ?? '-10,150,3.14').split(',').map(Number);
  await page.evaluate(([x, z, yaw, tod]) => {
    const g = window.__game;
    g.world.setTimeOfDay(tod, 0);
    const y = g.world.hm.heightAt(x, z) + 1.6;
    g.debugCamera([x, y, z], [x + Math.sin(yaw) * 40, y - 1.5, z + Math.cos(yaw) * 40]);
  }, [...spot, process.env.TOD ?? 'day']);
  if (process.env.MSAA !== undefined)
    await page.evaluate((n) => {
      const r = window.__game.renderer;
      r.fx = new r.fx.constructor(r.gl, window.__game.world.scene, window.__game.camera, n);
      r.resize();
    }, +process.env.MSAA);
  await page.waitForTimeout(1500);
  const clip = { x: 600, y: 480, width: 420, height: 140 };
  await page.screenshot({ path: 'tools/shots/crop-on.png', clip });
  await page.evaluate(() => { window.__fxSaved = window.__game.renderer.fx; window.__game.renderer.fx = null; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'tools/shots/crop-off.png', clip });
  await page.evaluate(() => { window.__game.renderer.fx = window.__fxSaved; });
}
