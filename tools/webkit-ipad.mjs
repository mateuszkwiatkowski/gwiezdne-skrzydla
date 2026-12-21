// The game in WebKit (Safari's engine) with an iPad Pro 11" screen and touch: loads, plays, no errors.
// node tools/webkit-ipad.mjs http://localhost:5173/
import { devices, webkit } from '@playwright/test';
import { startDone, withDebug } from './lib.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const b = await webkit.launch();
const ctx = await b.newContext({ ...devices['iPad Pro 11 landscape'] });
const p = await ctx.newPage();
const errors = [];
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(withDebug(url));
await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 120000 });
await p.screenshot({ path: 'tools/shots/webkit-menu.png' });
await startDone(p, { settings: { season: 'summer', weather: 'fair' } });
await p.waitForTimeout(3000);
await p.screenshot({ path: 'tools/shots/webkit-walk.png' });
const info = await p.evaluate(() => ({ fps: window.__game.stats.fps.toFixed(0), touch: document.querySelector('.controls')?.className, webgl2: !!document.createElement('canvas').getContext('webgl2') }));
// Fly a moment over the sea and try a trick with the on-screen buttons.
await p.evaluate(() => { const g = window.__game; g.dragon.place(g.player.position.x + 2, g.player.position.z - 2, 0); });
await p.locator('.ctl-fly').tap();
await p.waitForFunction(() => window.__game.adventure.mode === 'fly', null, { timeout: 20000 });
await p.evaluate(() => window.__game.adventure.flight.start(700, 40, 380, 0.6, 15, 0));
await p.waitForTimeout(1500);
await p.locator('.ctl-interact').tap();
await p.waitForTimeout(1200);
await p.screenshot({ path: 'tools/shots/webkit-fly.png' });
const tricks = await p.evaluate(() => window.__game.save.data.fun.tricks);
console.log(JSON.stringify({ ...info, tricks, errors }));
await b.close();
