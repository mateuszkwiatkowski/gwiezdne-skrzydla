// Measures sparkle/flicker in distant grass at eye level, with post-processing on and off.
// BROWSER=firefox node tools/shot.mjs URL out.png 8000 ./tools/flicker.mjs   (TOD=day|sunset|night, SPOT=x,z,yaw)
export default async function (page) {
  const spot = (process.env.SPOT ?? '-10,150,3.14').split(',').map(Number);
  await page.evaluate(([x, z, yaw, tod]) => {
    const g = window.__game;
    g.world.setTimeOfDay(tod, 0);
    const y = g.world.hm.heightAt(x, z) + 1.6;
    g.debugCamera([x, y, z], [x + Math.sin(yaw) * 40, y - 1.5, z + Math.cos(yaw) * 40]);
  }, [...spot, process.env.TOD ?? 'day']);
  await page.waitForTimeout(1500);
  const measure = (fx) =>
    page.evaluate(async (fx) => {
      const g = window.__game;
      const r = g.renderer;
      const saved = r.fx;
      if (!fx) r.fx = null;
      const src = r.gl.domElement;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      let prev = null;
      let flick = 0;
      let spark = 0;
      let hot = 0;
      const N = 10;
      for (let f = 0; f < N; f++) {
        await new Promise((res) => setTimeout(res, 90));
        await new Promise((res) => requestAnimationFrame(() => res()));
        r.render(g.world.scene);
        ctx.drawImage(src, 0, 0);
        // The band of distant grass just below the meadow's far edge.
        const y0 = Math.floor(c.height * 0.5);
        const y1 = Math.floor(c.height * 0.66);
        const d = ctx.getImageData(0, y0, c.width, y1 - y0).data;
        const w = c.width;
        const h = y1 - y0;
        const lum = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
        for (let y = 1; y < h - 1; y++)
          for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            const nb = (lum[i - 1] + lum[i + 1] + lum[i - w] + lum[i + w]) / 4;
            if (lum[i] - nb > 45) spark++;
            if (lum[i] > 215) hot++;
          }
        if (prev) for (let i = 0; i < w * h; i++) if (Math.abs(lum[i] - prev[i]) > 30) flick++;
        prev = lum;
      }
      r.fx = saved;
      return { hot: Math.round(hot / N), spark: Math.round(spark / N), flicker: Math.round(flick / (N - 1)) };
    }, fx);
  console.log('fx-on ', JSON.stringify(await measure(true)));
  console.log('fx-off', JSON.stringify(await measure(false)));
  await page.screenshot({ path: 'tools/shots/flicker.png' });
}
