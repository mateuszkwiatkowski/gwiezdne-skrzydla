// Draws the app icon (night sky, crescent moon, the dragon's two amber eyes) and writes PNGs.
// Usage: node tools/make-icons.mjs
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const exe = process.env.PW_CHROME || undefined;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage();
const draw = (size) => page.evaluate((S) => {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const k = S / 512;
  const bg = g.createRadialGradient(256 * k, 200 * k, 40 * k, 256 * k, 256 * k, 380 * k);
  bg.addColorStop(0, '#3c5fa8');
  bg.addColorStop(1, '#141c38');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  // stars
  const stars = [[90, 90, 5], [420, 70, 4], [380, 160, 3], [70, 220, 3], [450, 250, 5], [140, 150, 2.5], [300, 60, 3]];
  for (const [x, y, r] of stars) {
    g.fillStyle = '#fff4c4';
    g.beginPath(); g.arc(x * k, y * k, r * k, 0, Math.PI * 2); g.fill();
  }
  // crescent moon
  g.fillStyle = '#ffd76a';
  g.beginPath(); g.arc(360 * k, 120 * k, 56 * k, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#26386c';
  g.beginPath(); g.arc(384 * k, 104 * k, 50 * k, 0, Math.PI * 2); g.fill();
  // dragon head silhouette
  g.fillStyle = '#1a1f33';
  g.beginPath(); g.ellipse(256 * k, 400 * k, 210 * k, 170 * k, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(256 * k, 330 * k, 170 * k, 130 * k, 0, 0, Math.PI * 2); g.fill();
  // little curled horns
  g.strokeStyle = '#e2dcef'; g.lineWidth = 18 * k; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo((256 + s * 90) * k, 230 * k);
    g.quadraticCurveTo((256 + s * 150) * k, 170 * k, (256 + s * 170) * k, 215 * k); g.stroke();
  }
  // eyes
  for (const s of [-1, 1]) {
    const x = (256 + s * 70) * k, y = 330 * k;
    const ig = g.createRadialGradient(x, y, 4 * k, x, y, 46 * k);
    ig.addColorStop(0, '#ffe08a'); ig.addColorStop(0.75, '#e08a20'); ig.addColorStop(1, '#5a2a08');
    g.fillStyle = ig; g.beginPath(); g.arc(x, y, 46 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#05060a'; g.beginPath(); g.arc(x, y + 3 * k, 22 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 12 * k, y - 14 * k, 9 * k, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x - 12 * k, y + 14 * k, 4 * k, 0, Math.PI * 2); g.fill();
  }
  // smile
  g.strokeStyle = '#3a4466'; g.lineWidth = 7 * k;
  g.beginPath(); g.arc(256 * k, 400 * k, 40 * k, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  return c.toDataURL('image/png').split(',')[1];
}, size);
for (const [size, name] of [[512, 'icon-512.png'], [192, 'icon-192.png'], [180, 'apple-touch-icon.png']]) {
  writeFileSync(`public/icons/${name}`, Buffer.from(await draw(size), 'base64'));
}
await browser.close();
console.log('icons written');
