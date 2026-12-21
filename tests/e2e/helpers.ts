import doneSave from '../fixtures/done.json' with { type: 'json' };
import type { Page } from '@playwright/test';

export interface DebugState {
  state: string;
  mode: string;
  stage: string;
  tamed: boolean;
  player: number[];
  dragon: number[];
  fps: number;
  discoveries: string[];
  placeholder: boolean;
}

export const state = (page: Page): Promise<DebugState> => page.evaluate(() => window.__game!.debugState() as unknown as DebugState);

/** Collects console errors and any network request that leaves the local server. */
export function watch(page: Page): { errors: string[]; external: string[] } {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('console', (m) => {
    // Firefox reports requests cut short by a test's own page.reload(); that's not a game error.
    if (m.type() === 'error' && !m.text().includes('Navigated away from page')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) external.push(r.url());
  });
  return { errors, external };
}

export async function waitForPlay(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__game?.state === 'playing' && window.__game.adventure.mode === 'walk', null, { timeout: 30_000 });
}

export async function waitForMenu(page: Page): Promise<void> {
  await page.goto('/?debug');
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60_000 });
}

/** Point the camera at a target so "forward" walks there, then hold forward until close. */
export async function walkTo(page: Page, x: number, z: number, maxMs = 30_000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const d = await page.evaluate(
      ([x, z]) => {
        const g = window.__game!;
        const p = g.player.position;
        g.rig.orbitYaw = Math.atan2(x - p.x, z - p.z) + Math.PI;
        return Math.hypot(x - p.x, z - p.z);
      },
      [x, z],
    );
    if (d < 1.2) break;
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(200);
  }
  await page.keyboard.up('KeyW');
}

/** A spot in front of the dragon's face. */
export const faceSpot = (page: Page, dist = 2.2): Promise<[number, number]> =>
  page.evaluate((dist) => {
    const g = window.__game!;
    const v = new g.v3();
    g.dragon.headPosition(v);
    const y = g.dragon.yaw;
    return [v.x + Math.sin(y) * dist, v.z + Math.cos(y) * dist] as [number, number];
  }, dist);

/** Touch-drag via synthetic pointer events (what the on-screen joystick listens to). */
export async function touchDrag(page: Page, selector: string, from: [number, number], to: [number, number], holdMs: number): Promise<void> {
  await page.evaluate(
    async ({ selector, from, to, holdMs }) => {
      const el = document.querySelector(selector)!;
      const opts = (x: number, y: number) => ({ pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true });
      el.dispatchEvent(new PointerEvent('pointerdown', opts(...from)));
      for (let i = 1; i <= 5; i++) {
        const x = from[0] + ((to[0] - from[0]) * i) / 5;
        const y = from[1] + ((to[1] - from[1]) * i) / 5;
        window.dispatchEvent(new PointerEvent('pointermove', opts(x, y)));
        await new Promise((r) => setTimeout(r, 16));
      }
      await new Promise((r) => setTimeout(r, holdMs));
      window.dispatchEvent(new PointerEvent('pointerup', opts(...to)));
    },
    { selector, from, to, holdMs },
  );
}

/** Everything done so far (all quests finished); the same save the tools/ scripts use. */
export const DONE: Record<string, unknown> = doneSave;

/** Import a save, reload and wait for the menu. */
export async function loadSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await waitForMenu(page);
  await page.evaluate((s) => window.__game!.save.importText(JSON.stringify(s)), save);
  await page.reload();
  await page.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 90_000 });
}

/** Press „Kontynuuj” and wait until the girl walks. */
export async function continueGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: /(Kontynuuj|Continue)$/ }).click();
  await waitForPlay(page);
}

/** Import a save and continue the game from it. */
export async function startSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await loadSave(page, save);
  await continueGame(page);
}

/** Everything done plus extra save fields per test, then continue. */
export async function startDone(page: Page, extra: Record<string, unknown> = {}): Promise<void> {
  await startSave(page, { ...DONE, ...extra });
}
