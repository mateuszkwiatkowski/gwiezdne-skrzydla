// Shared helpers for the screenshot scripts in tools/ (run through tools/shot.mjs).
import DONE from '../tests/fixtures/done.json' with { type: 'json' };

/** Everything finished so far (same save as the e2e tests use). */
export { DONE };

/**
 * The debug handle `window.__game` only exists in dev or with ?debug in the address. The language
 * is Polish unless GAME_LANG=en (the scripts look for Polish labels).
 */
export function withDebug(url) {
  const u = new URL(url);
  u.searchParams.set('debug', '');
  if (!u.searchParams.has('lang')) u.searchParams.set('lang', process.env.GAME_LANG ?? 'pl');
  return u.href;
}

/** Load a save ("everything done" plus `extra`), reload and press „Kontynuuj”. */
export async function startDone(page, extra = {}) {
  await page.evaluate((s) => window.__game.save.importText(JSON.stringify(s)), { ...DONE, ...extra });
  await page.reload();
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 });
  await page.getByRole('button', { name: /(Kontynuuj|Continue)$/ }).click();
  await page.waitForFunction(() => window.__game?.state === 'playing' && window.__game.adventure.mode === 'walk', null, { timeout: 30000 });
}
