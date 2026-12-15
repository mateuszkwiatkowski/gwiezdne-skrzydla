// Hint, news bubbles and the friend's bubble together, to check sizes and overlap.
import { startDone } from './lib.mjs';
// node tools/shot.mjs http://localhost:5173/ out.png 7000 ./tools/texts.mjs   (W=1194 H=834 for iPad 11")
export default async function (page) {
  if (process.env.W) await page.setViewportSize({ width: +process.env.W, height: +process.env.H });
  await startDone(page, { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, crystals: [0, 1, 2, 3], friendFreed: true, friend: { girl: true, name: 'Hania' }, fish: 3 } });
  await page.evaluate(() => {
    const ui = window.__game.ui;
    // The game sets its own hints every frame, so show ours and freeze it for the shot.
    ui.setHint('Poszukaj smoczka w Zielonej Dolinie. Strzałka pokaże Ci drogę!');
    ui.setHint = () => {};
    ui.toast('🏘️', 'Ukryta Wioska', 'Odkryłaś:');
    ui.toast('🐟', 'Kropka mruczy z zamkniętymi oczami.', 'Kropka: mniam! 🐟');
    ui.toast('💎', 'Kryształ się obudził! 2 / 4 ✨');
    ui.say('👧', 'Hania', 'Dziadek Bartek ma zagadki. Za każdą dostaniesz rybkę dla smoków!');
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `tools/shots/texts-${process.env.W ?? 'mac'}.png` });
}
