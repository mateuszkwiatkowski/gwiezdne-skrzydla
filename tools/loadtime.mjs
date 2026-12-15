// How long until the menu is ready. node tools/loadtime.mjs URL
import { chromium } from '@playwright/test';
import { withDebug } from './lib.mjs';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 1024 } });
const t0 = Date.now();
await p.goto(withDebug(process.argv[2] ?? 'http://localhost:5173/'));
await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 120000 });
console.log('menu after', Date.now() - t0, 'ms');
await b.close();
