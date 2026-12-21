import { expect, test } from '@playwright/test';
import { DONE, watch } from './helpers';

test.describe('English', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('plays in English, reads aloud in English, and switches to Polish keeping the save', async ({ page }) => {
    const w = watch(page);
    await page.addInitScript(() => {
      const g = window as unknown as { __voiceTest: boolean; __spoken: string[] };
      g.__voiceTest = true;
      g.__spoken = [];
      speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
        if (u.text.trim()) g.__spoken.push(`${u.lang}:${u.text}`);
        setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 30);
      };
    });
    await page.goto('/?debug&lang=en');
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await expect(page.getByRole('button', { name: /New adventure/ })).toBeVisible();
    expect(await page.evaluate(() => [document.documentElement.lang, document.title])).toEqual(['en', 'Star Wings']);

    // A finished game from before, saved in Polish: the default names follow the language.
    await page.evaluate((s) => window.__game!.save.importText(JSON.stringify(s)), { ...DONE, settings: { dragonName: 'Węgielek', season: 'summer', weather: 'fair' } });
    await page.reload();
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await page.getByRole('button', { name: /Continue$/ }).click();
    await page.waitForFunction(() => window.__game?.state === 'playing' && window.__game.adventure.mode === 'walk');
    expect(await page.evaluate(() => window.__game!.save.data.settings.dragonName)).toBe('Cinder');

    // The fisherman speaks English (and it is read aloud in an English voice).
    await page.evaluate(() => {
      const g = window.__game!;
      const f = g.world.villagers.fisherPos;
      g.teleport(f.x + 2, f.z + 2);
    });
    await expect.poll(() => page.evaluate(() => window.__game!.adventure.context?.label)).toBe('Talk');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.panel.talk')).toContainText('Fisherman Bart');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.some((t) => t.startsWith('en-GB:'))))
      .toBe(true);

    // Back to Polish from the settings: the page reloads, the save stays.
    await page.evaluate(() => window.__game!.save.flush());
    await page.goto('/?debug');
    await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: /Polski/ }).click()]);
    await page.waitForFunction(() => window.__game?.state === 'menu' && document.documentElement.lang === 'pl', null, { timeout: 60_000 });
    await expect(page.getByRole('button', { name: /Kontynuuj$/ })).toBeVisible();
    expect(await page.evaluate(() => window.__game!.save.data.settings.dragonName)).toBe('Węgielek');
    expect(await page.evaluate(() => window.__game!.save.data.tamed)).toBe(true);
    expect(w.errors).toEqual([]);
  });
});
