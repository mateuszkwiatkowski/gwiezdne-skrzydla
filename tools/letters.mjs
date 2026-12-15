// A letter riddle at the fisherman's: node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/letters.mjs
import { startDone } from './lib.mjs';
const SAVE = { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, friend: { girl: true, name: 'Hania' } }, settings: { season: 'summer', puzzleTopics: 'letters' } };
export default async function (page) {
  await startDone(page, SAVE);
  await page.evaluate(() => { const g = window.__game; const f = g.world.villagers.fisherPos; g.teleport(f.x + 1.5, f.z + 1.5); });
  await page.waitForTimeout(800);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(800);
  while (await page.getByRole('button', { name: 'Dalej' }).count()) await page.getByRole('button', { name: 'Dalej' }).click();
  await page.getByRole('button', { name: /Zagadka/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'tools/shots/letters-1.png' });
  for (let i = 0; i < 3; i++) {
    const answers = page.locator('.btn.answer');
    const n = await answers.count();
    for (let k = 0; k < n && !(await page.locator('.riddle.solved').count()); k++) await answers.nth(k).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Jeszcze jedna!' }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `tools/shots/letters-${i + 2}.png` });
  }
}
