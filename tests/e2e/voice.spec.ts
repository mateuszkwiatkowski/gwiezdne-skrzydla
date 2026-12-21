import { expect, test } from '@playwright/test';
import { startDone, watch } from './helpers';

test.describe('reading aloud', () => {
  test.skip(({ isMobile }) => isMobile, 'runs on desktop');

  test('hints, news and conversations are read in Polish; a tap on the hint reads it again', async ({ page }) => {
    // Listen in instead of speaking through the speakers.
    await page.addInitScript(() => {
      const w = window as unknown as { __voiceTest: boolean; __spoken: string[] };
      w.__voiceTest = true;
      w.__spoken = [];
      speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
        if (u.text.trim()) w.__spoken.push(`${u.lang}:${u.text}`);
        setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 30);
      };
    });
    const w = watch(page);
    await startDone(page);
    const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
    // The game's own hint (the winter gifts, Santa...) is read as soon as it shows.
    await expect(page.locator('.hint')).toBeVisible();
    const hint = (await page.locator('.hint').textContent())!.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim();
    await expect.poll(spoken).toContain(`pl-PL:${hint}`);
    await page.evaluate(() => window.__game!.ui.toast('🐟', 'Kropka mruczy 🐲'));
    await expect.poll(spoken).toContain('pl-PL:Kropka mruczy');
    const before = (await spoken()).length;
    await page.locator('.hint').click();
    await expect.poll(async () => (await spoken()).length).toBeGreaterThan(before);

    // Switched off in the settings: quiet.
    await page.evaluate(() => {
      const g = window.__game!;
      g.applySettings({ ...g.save.data.settings, readAloud: false });
      g.ui.toast('🤫', 'Cisza');
    });
    await page.waitForTimeout(300);
    expect((await spoken()).some((t) => t.includes('Cisza'))).toBe(false);
    expect(w.errors).toEqual([]);
  });
});
