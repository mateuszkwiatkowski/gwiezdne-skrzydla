// Does the render resolution keep changing? Every change resizes the canvas (and the post-processing
// buffers); done at the wrong moment it shows as a blink. Logs each change, the frame rate per second
// and the frame-time hitches, in the menu, walking and flying. Chromium (Retina-sized window, like a
// Mac) and WebKit (iPad). node tools/blink.mjs http://localhost:5173/ [seconds per place]
// A slower graphics card: SLOW=2.2 adds 2.2 ms of work per megapixel drawn to each frame
// CLIFF=1: past ~12 ms the frame misses the screen refresh and waits for the next one (30 fps), as a
// busy graphics card does under vsync (the window size: W=1728 H=1000, BROWSER=chromium|webkit for one browser).
import { chromium, devices, webkit } from '@playwright/test';
import { startDone, withDebug } from './lib.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const secs = +(process.argv[3] ?? 25);
const only = process.env.BROWSER;

const runs = [
  ['chromium-mac', () => chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), { viewport: { width: +(process.env.W ?? 1728), height: +(process.env.H ?? 1000) }, deviceScaleFactor: 2 }],
  ['webkit-ipad', () => webkit.launch(), { ...devices['iPad Pro 11 landscape'] }],
].filter(([n]) => !only || n.startsWith(only));

/** Installed in the page: wraps the renderer's resize and samples each frame. */
function monitor(slow) {
  const g = window.__game;
  if (slow.ms && !g.renderer.__slow) {
    g.renderer.__slow = true;
    const render = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene) => {
      render(scene);
      const c = g.renderer.gl.domElement;
      let cost = (slow.ms * c.width * c.height) / 1e6;
      if (slow.cliff && cost > 12) cost = 28;
      const until = performance.now() + cost;
      while (performance.now() < until);
    };
  }
  const log = (window.__blink = { resizes: [], seconds: [], hitches: 0 });
  const gl = g.renderer.gl;
  const setSize = gl.setSize.bind(gl);
  let lastW = 0;
  gl.setSize = (w, h, s) => {
    setSize(w, h, s);
    const bw = gl.domElement.width;
    if (bw !== lastW) log.resizes.push({ t: +(performance.now() / 1000).toFixed(1), px: +g.renderer.adaptive.pixelRatio.toFixed(2), w: bw });
    lastW = bw;
  };
  let last = performance.now(), n = 0, acc = 0;
  const tick = (now) => {
    const dt = now - last;
    last = now;
    if (dt > 50) log.hitches++;
    n++;
    acc += dt;
    if (acc >= 1000) {
      log.seconds.push(Math.round((n * 1000) / acc));
      n = 0;
      acc = 0;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function measure(p, place) {
  await p.evaluate(() => { const b = window.__blink; b.resizes = []; b.seconds = []; b.hitches = 0; });
  await p.waitForTimeout(secs * 1000);
  const r = await p.evaluate(() => ({ ...window.__blink, px: window.__game.renderer.adaptive.pixelRatio, quality: window.__game.profile.name }));
  const fps = r.seconds;
  console.log(`  ${place.padEnd(5)} ${r.quality} px ${r.px.toFixed(2)} | resizes ${r.resizes.length} | hitches ${r.hitches} | fps min ${Math.min(...fps)} avg ${Math.round(fps.reduce((a, b) => a + b, 0) / fps.length)} max ${Math.max(...fps)}`);
  if (r.resizes.length) console.log('        ' + r.resizes.map((e) => `${e.t}s→${e.px}`).join('  '));
}

for (const [name, launch, ctxOpts] of runs) {
  const b = await launch();
  const ctx = await b.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(withDebug(url));
  await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 120000 });
  console.log(name);
  await p.evaluate(monitor, { ms: +(process.env.SLOW ?? 0), cliff: !!process.env.CLIFF });
  await measure(p, 'menu');
  await startDone(p, { settings: { season: 'summer', weather: 'fair' } });
  await p.evaluate(monitor, { ms: +(process.env.SLOW ?? 0), cliff: !!process.env.CLIFF });
  await measure(p, 'walk');
  await p.evaluate(() => { const g = window.__game; g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0); });
  await p.keyboard.press('f');
  await p.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 20000 }).catch(() => {});
  await p.evaluate(() => window.__game.adventure.flight.start(0, 60, 300, 0.6, 15, 0));
  await p.keyboard.down('w');
  await measure(p, 'fly');
  await p.keyboard.up('w');
  if (errors.length) console.log('  errors', errors.slice(0, 5));
  await b.close();
}
