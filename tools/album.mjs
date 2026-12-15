// Album with the new pages: node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/album.mjs
import { startDone } from './lib.mjs';
const SAVE = { fun: { gifts: { found: ['kropka', 'pestka'], given: ['kropka'] }, snowmen: 2, egg: { stage: 'hatched', palette: 1, name: 'Malinka', days: 3, lastDay: '2099-01-01' }, feathers: [0, 2, 4], hideSeek: 1, rings: 2 }, settings: { season: 'winter' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(1500);
  await page.locator('.photo-btn').click();
  await page.waitForTimeout(400);
  await page.locator('.album-btn').click();
  await page.waitForTimeout(500);
  await page.evaluate(() => { const p = document.querySelector('.panel.album'); const h = [...p.querySelectorAll('h3')].find((x) => x.textContent.includes('Nowe')); p.scrollTop = h.offsetTop - 20; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tools/shots/album-fun.png' });
  await page.evaluate(() => { const p = document.querySelector('.panel.album'); const h = [...p.querySelectorAll('h3')].find((x) => x.textContent.includes('Zdjęcia')); p.scrollTop = h.offsetTop - 20; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tools/shots/album-photos.png' });
}
