import { esc } from '../core/text';
import { readSeconds, waitsForTap, type TextPace } from './readTime';
import { voice } from './Voice';

interface Pending {
  icon: string;
  text: string;
  sub: string;
}

/** At most this many bubbles at once; the rest wait their turn so none goes by unread. */
const MAX_SHOWN = 2;

/** The little round ✕ that says "tap me to put me away". */
const CLOSE = '<span class="x" aria-hidden="true">✕</span>';

/**
 * The little news bubbles at the top ("Odkryłaś: …", "Kropka: mniam!"). They come one after another
 * and a tap puts one away. With the 'tap' pace they wait for that tap; an old unread one only gives
 * way when newer news is waiting. Otherwise each stays as long as it takes to read it.
 */
export class Toasts {
  private queue: Pending[] = [];
  private shown = 0;
  /** Bubbles that have been up long enough to make room for newer news. */
  private stale: (() => void)[] = [];
  pace: TextPace = 'tap';
  /** A bubble comes up (to read it aloud). */
  onShow: ((text: string) => void) | null = null;

  constructor(readonly el: HTMLElement) {}

  push(icon: string, text: string, sub = ''): void {
    // The same news twice in a row (e.g. two quick events) shows once.
    const last = this.queue[this.queue.length - 1];
    if (last && last.text === text && last.sub === sub) return;
    this.queue.push({ icon, text, sub });
    if (this.shown >= MAX_SHOWN) this.stale.shift()?.();
    this.next();
  }

  private next(): void {
    while (this.shown < MAX_SHOWN && this.queue.length) this.show(this.queue.shift()!);
  }

  private show(p: Pending): void {
    const tap = waitsForTap(this.pace);
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<span class="ic">${p.icon}</span><div>${p.sub ? `<div class="sub">${p.sub}</div>` : ''}<div>${p.text}</div></div>${tap ? CLOSE : ''}`;
    this.el.appendChild(t);
    this.shown++;
    this.onShow?.(p.text);
    let gone = false;
    const hide = () => {
      if (gone) return;
      gone = true;
      clearTimeout(timer);
      this.stale = this.stale.filter((h) => h !== hide);
      t.classList.add('out');
      setTimeout(() => {
        t.remove();
        this.shown--;
        this.next();
      }, 800);
    };
    const up = readSeconds(`${p.sub} ${p.text}`, this.pace) * 1000;
    const timer = setTimeout(() => {
      if (!tap || this.queue.length) hide();
      else this.stale.push(hide);
    }, up);
    t.addEventListener('pointerdown', hide);
  }

  /** Everything put away at once (back to the menu). */
  clear(): void {
    this.queue.length = 0;
    for (const h of [...this.stale]) h();
  }
}

/** The speech bubble of someone walking with the girl (her friend). Same pacing rules as the news. */
export class SayBubble {
  private timer = 0;
  private staleNow = false;
  pace: TextPace = 'tap';

  constructor(readonly el: HTMLElement) {
    el.addEventListener('pointerdown', () => this.hide());
  }

  show(icon: string, name: string, text: string): void {
    const tap = waitsForTap(this.pace);
    this.el.innerHTML = `<span class="ic">${icon}</span><div><div class="who">${esc(name)}</div><div>${text}</div></div>${tap ? CLOSE : ''}`;
    voice.say(text, 'friend');
    this.el.classList.remove('hidden', 'pop');
    void this.el.offsetWidth;
    this.el.classList.add('pop');
    this.staleNow = false;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (tap) this.staleNow = true;
      else this.hide();
    }, readSeconds(text, this.pace) * 1000);
  }

  hide(): void {
    clearTimeout(this.timer);
    this.el.classList.add('hidden');
  }

  /** Still worth waiting for (the friend doesn't talk over an unread bubble). */
  get busy(): boolean {
    return !this.el.classList.contains('hidden') && !this.staleNow;
  }
}
