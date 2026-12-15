// Find over-bright or broken (NaN/Inf) pixels in the raw HDR frame and which objects cause them.
// node tools/shot.mjs URL out.png 7000 ./tools/hdrscan.mjs   (VIEW=x,y,z,lx,ly,lz)
export default async function (page) {
  const spot = (process.env.SPOT ?? '-10,150,3.14').split(',').map(Number);
  await page.evaluate(([x, z, yaw, tod]) => {
    const g = window.__game;
    g.world.setTimeOfDay(tod, 0);
    const y = g.world.hm.heightAt(x, z) + 1.6;
    g.debugCamera([x, y, z], [x + Math.sin(yaw) * 40, y - 1.5, z + Math.cos(yaw) * 40]);
  }, [...spot, process.env.TOD ?? 'day']);
  await page.waitForTimeout(1500);
  await page.evaluate(([s, t, f]) => { window.__samples = s; window.__type = t; window.__full = f; }, [+(process.env.SAMPLES ?? 0), +(process.env.TYPE ?? 1015), !!process.env.FULL]);
  const r = await page.evaluate(() => {
    const g = window.__game;
    const gl = g.renderer.gl;
    const RT = g.renderer.fx.composer.renderTarget1.constructor;
    const W = 1366, H = 1024;
    const rt = new RT(W, H, { type: +(window.__type ?? 1015), samples: window.__samples ?? 0 });
    const buf = new Float32Array(W * H * 4);
    const scan = () => {
      gl.setRenderTarget(rt);
      gl.render(g.world.scene, g.camera);
      gl.setRenderTarget(null);
      gl.readRenderTargetPixels(rt, 0, 0, W, H, buf);
      let nan = 0, hot = 0, max = 0;
      const r0 = window.__full ? 0 : Math.floor(H * (1 - 620 / 1024)), r1 = window.__full ? H : Math.floor(H * (1 - 480 / 1024));
      for (let i = r0 * W; i < r1 * W; i++) {
        const m = Math.max(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]);
        if (!Number.isFinite(m)) nan++;
        else { if (m > (window.__thr ?? 2.2)) hot++; if (m > max) max = m; }
      }
      return { nan, hot, max: +max.toFixed(1) };
    };
    window.__thr = g.world.atmosphere.stars > 0.5 ? 0.65 : 2.2;
    const out = { thr: window.__thr, all: scan() };
    const all = [];
    g.world.scene.children.forEach((o, i) => {
      all.push([`${i}:${o.name || o.type}`, o]);
      if (o.isGroup) o.children.forEach((c, j) => all.push([`${i}.${j}:${c.name || c.type}`, c]));
    });
    for (const [label, o] of all) {
      if (!o.visible) continue;
      o.visible = false;
      const s = scan();
      o.visible = true;
      if (s.nan !== out.all.nan || (!window.__full && Math.abs(s.hot - out.all.hot) > 0)) out[`-${label}`] = s;
    }
    return out;
  });
  console.log('scan', JSON.stringify(r));
}
