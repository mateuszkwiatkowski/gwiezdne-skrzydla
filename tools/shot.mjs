// Usage: node tools/shot.mjs <url> <out.png> [waitMs] [script.js]   (BROWSER=firefox for Firefox)
import { chromium, firefox } from '@playwright/test';
import { withDebug } from './lib.mjs';
const [url, out, wait = '6000', scriptFile] = process.argv.slice(2);
const browser = process.env.BROWSER === 'firefox' ? await firefox.launch() : await chromium.launch({ executablePath: process.env.PW_CHROME || undefined, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(withDebug(url));
await page.waitForTimeout(+wait);
if (scriptFile) {
  const { default: fn } = await import(new URL(scriptFile, `file://${process.cwd()}/`).href);
  await fn(page);
}
await page.screenshot({ path: out });
console.log(logs.filter((l) => !l.includes("[vite]")).slice(0, 60).map((l) => l.slice(0, 1500)).join('\n'));
console.log(JSON.stringify(await page.evaluate(() => window.__game?.debugState?.())));
await browser.close();
