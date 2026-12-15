/**
 * Keeps mouse clicks working no matter what (Firefox on macOS lost them once while Space still
 * pressed buttons):
 * - no drag and drop anywhere in the game, so the browser can't get stuck "dragging";
 * - buttons lose focus right after a click, so Space (fly up / jump) never presses them again;
 * - a press that lands on a hidden element (e.g. a captured, just-hidden action button) releases
 *   the capture and goes to whatever is really under the pointer.
 * The last clicks are kept for `__game.debugClicks()`.
 */
export interface ClickLogEntry {
  t: number;
  type: string;
  pointer: string;
  target: string;
  under: string;
  healed: boolean;
}

const describe = (e: Element | null): string => {
  if (!e) return '-';
  const cls = typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '';
  const label = e instanceof HTMLElement ? (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 24) : '';
  return `${e.tagName.toLowerCase()}${cls}${label ? ` "${label}"` : ''}`;
};

/** Not displayed: hidden itself or inside something hidden, or removed from the page. */
export function isGone(e: Element): boolean {
  return !e.isConnected || !!e.closest('.hidden') || (e instanceof HTMLElement && e.getClientRects().length === 0);
}

export function installClickGuard(doc: Document = document): ClickLogEntry[] {
  const log: ClickLogEntry[] = [];
  const push = (entry: ClickLogEntry) => {
    log.push(entry);
    if (log.length > 30) log.shift();
  };
  const isText = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;

  doc.addEventListener('dragstart', (e) => {
    if (!isText(e.target)) e.preventDefault();
  });

  let healed: { id: number; el: HTMLElement } | null = null;
  doc.addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const under = doc.elementFromPoint(e.clientX, e.clientY);
      let fixed = false;
      if (target && isGone(target)) {
        try {
          if (target.hasPointerCapture?.(e.pointerId)) target.releasePointerCapture(e.pointerId);
        } catch {
          /* already released */
        }
        if (under instanceof HTMLElement && under !== target && !isGone(under)) {
          // Hand the press over to what is visible under the pointer.
          e.stopImmediatePropagation();
          e.preventDefault();
          under.dispatchEvent(new PointerEvent('pointerdown', e));
          const btn = under.closest('button');
          if (btn && !btn.classList.contains('ctl')) healed = { id: e.pointerId, el: btn };
          fixed = true;
        }
      }
      push({ t: Math.round(performance.now()), type: 'down', pointer: e.pointerType, target: describe(target), under: describe(under), healed: fixed });
    },
    true,
  );
  doc.addEventListener(
    'pointerup',
    (e) => {
      if (healed && healed.id === e.pointerId) {
        healed.el.click();
        healed = null;
      }
    },
    true,
  );
  doc.addEventListener(
    'click',
    (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      push({ t: Math.round(performance.now()), type: 'click', pointer: '', target: describe(b ?? (e.target as Element | null)), under: '', healed: false });
      // Let the button react first, then drop its focus so Space can't press it again.
      if (b) setTimeout(() => b.blur(), 0);
    },
    true,
  );
  return log;
}
