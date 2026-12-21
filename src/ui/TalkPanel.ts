import type { Puzzle, PuzzleCoach, PuzzleVisual } from '../interaction/puzzles';
import { button, el } from './SettingsPanel';
import { T } from './strings';
import './talk.css';
import { voice } from './Voice';

export interface Speaker {
  icon: string;
  name: string;
}

export interface TalkOption {
  label: string;
  icon: string;
  primary?: boolean;
}

export interface TalkSounds {
  click(): void;
  right(): void;
  wrong(): void;
}

const fishRow = (n: number, cls = '') =>
  Array.from({ length: n }, (_, i) => `<span class="f ${cls}${i > 0 && i % 5 === 0 ? ' gap' : ''}">🐟</span>`).join('');

/** Pictures that help count: fish in groups, boats, coins, a balance, baskets of ten. */
export function visualHtml(v: PuzzleVisual): string {
  switch (v.kind) {
    case 'fish':
      if (v.op === '+') return `<div class="grp">${fishRow(v.groups[0])}</div><b>+</b><div class="grp">${fishRow(v.groups[1])}</div>`;
      return `<div class="grp">${fishRow(v.groups[0] - v.groups[1])}${fishRow(v.groups[1], 'gone')}</div>`;
    case 'boats':
      return Array.from({ length: v.boats }, () => `<div class="boat"><div>${fishRow(v.each)}</div><div class="hull">🛶</div></div>`).join('');
    case 'coins':
      return v.coins.map((c) => `<span class="coin c${c}">${c}<small>${T.puzzle.coinUnit}</small></span>`).join('');
    case 'scale':
      return `<div class="pan">${fishRow(v.left)}</div><span class="beam">⚖️</span><div class="pan">${fishRow(v.right)}</div>`;
    case 'tens': {
      const b = (n: number, cls = '') => Array.from({ length: n }, () => `<span class="ten ${cls}">🧺<small>10</small></span>`).join('');
      return v.op === '+' ? `${b(v.groups[0])}<b>+</b>${b(v.groups[1])}` : `${b(v.groups[0] - v.groups[1])}${b(v.groups[1], 'gone')}`;
    }
  }
}

/**
 * Conversations with the villagers and the fisherman's riddles, in a big friendly panel.
 * Everything waits for the child; a wrong answer only greys out that button and shows a hint.
 */
export class TalkPanel {
  readonly panel: HTMLDivElement;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    root: HTMLElement,
    private sfx: TalkSounds,
  ) {
    this.panel = el('div', 'panel talk hidden');
    root.appendChild(this.panel);
  }

  get open(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  close(): void {
    voice.stop();
    this.panel.classList.add('hidden');
    this.setKeys(null);
  }

  private setKeys(h: ((e: KeyboardEvent) => void) | null): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = h;
    if (h) window.addEventListener('keydown', h);
  }

  private head(s: Speaker, text: string): string {
    const again = voice.available ? `<button class="say-again" aria-label="${T.talk.again}">🔊</button>` : '';
    return `<div class="talk-head"><span class="who-ic">${s.icon}</span><span class="who">${s.name}</span>${again}</div><div class="bubble">${text}</div>`;
  }

  /** Show the head and bubble, read the line aloud, and let 🔊 read it again. */
  private speak(s: Speaker, text: string, spoken = text): void {
    this.panel.innerHTML = this.head(s, text);
    voice.say(spoken, 'talk');
    this.panel.querySelector('.say-again')?.addEventListener('click', () => voice.repeat(spoken));
  }

  /** Lines one after another, then a choice. Resolves with the chosen option's index. */
  say(s: Speaker, lines: string[], options: TalkOption[]): Promise<number> {
    this.panel.classList.remove('hidden');
    return new Promise((resolve) => {
      let i = 0;
      const show = () => {
        const last = i >= lines.length - 1;
        this.speak(s, lines[i]);
        const row = el('div', 'talk-options');
        const opts = last ? options : [{ label: T.talk.next, icon: '➡️', primary: true }];
        opts.forEach((o, k) => {
          const b = button(o.label, o.icon, o.primary ? 'primary' : '');
          b.addEventListener('click', () => {
            this.sfx.click();
            if (!last) {
              i++;
              show();
            } else {
              this.setKeys(null);
              resolve(k);
            }
          });
          row.appendChild(b);
        });
        this.panel.appendChild(row);
        this.setKeys((e) => {
          if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
            e.preventDefault();
            (row.querySelector('.btn.primary') ?? row.querySelector('.btn'))?.dispatchEvent(new MouseEvent('click'));
          }
        });
      };
      show();
    });
  }

  /** Riddles until the child says thank you. `onRight` hands out the fish. */
  riddles(s: Speaker, coach: PuzzleCoach, onRight: () => void): Promise<void> {
    this.panel.classList.remove('hidden');
    return new Promise((resolve) => {
      const done = () => {
        this.setKeys(null);
        resolve();
      };
      const ask = () => this.renderRiddle(s, coach, coach.next(), onRight, ask, done);
      ask();
    });
  }

  private renderRiddle(s: Speaker, coach: PuzzleCoach, p: Puzzle, onRight: () => void, again: () => void, done: () => void): void {
    const R = T.riddle;
    this.speak(s, p.story ?? R.ask, p.say ?? (p.story ?? `${R.ask} ${p.prompt}`));
    const body = el('div', 'riddle');
    if (p.kind !== 'story') body.appendChild(el('div', 'prompt', p.prompt.replace('?', '<span class="q">?</span>').replace('□', '<span class="q">□</span>')));
    const vis = el('div', 'visual' + (p.showVisual ? '' : ' hidden'), p.visual ? visualHtml(p.visual) : '');
    const hint = el('div', 'hint-line hidden');
    const answers = el('div', 'answers');
    body.append(vis, hint, answers);
    this.panel.appendChild(body);
    const foot = el('div', 'talk-options');
    const bye = button(R.bye, '👋');
    bye.addEventListener('click', () => {
      this.sfx.click();
      done();
    });
    foot.appendChild(bye);
    this.panel.appendChild(foot);

    const right = () => {
      this.sfx.right();
      onRight();
      this.panel.querySelector('.bubble')!.innerHTML = R.right(p.answer);
      voice.say(R.right(p.answer), 'talk');
      body.classList.add('solved');
      vis.classList.remove('hidden');
      answers.innerHTML = '';
      hint.classList.add('hidden');
      const more = button(R.more, '🧩', 'primary');
      more.addEventListener('click', () => {
        this.sfx.click();
        again();
      });
      foot.prepend(more);
      this.setKeys((e) => {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          more.click();
        }
      });
    };
    const wrong = () => {
      this.sfx.wrong();
      this.panel.querySelector('.bubble')!.innerHTML = R.almost;
      hint.textContent = p.hint;
      voice.say(`${R.almost} ${p.hint}`, 'talk');
      hint.classList.remove('hidden');
      if (p.visual) vis.classList.remove('hidden');
    };

    if (p.input === 'choices') {
      for (const c of p.choices) {
        const b = el('button', 'btn answer', c);
        b.addEventListener('click', () => {
          if (b.disabled) return;
          if (coach.answer(p, c)) {
            b.classList.add('good');
            right();
          } else {
            b.disabled = true;
            b.classList.add('wrong');
            wrong();
          }
        });
        answers.appendChild(b);
      }
      this.setKeys((e) => {
        const k = e.key === '<' || e.key === '>' || e.key === '=' ? e.key : /^\d$/.test(e.key) ? e.key : null;
        if (!k) return;
        const b = [...answers.querySelectorAll<HTMLButtonElement>('.btn.answer')].find((x) => x.textContent === k);
        b?.click();
      });
    } else {
      // A number pad: big digits, rub out, and a tick to check.
      let value = '';
      const shown = el('div', 'pad-value', '&nbsp;');
      const pad = el('div', 'pad');
      const set = (v: string) => {
        value = v.slice(0, 3);
        shown.textContent = value || '\u00a0';
      };
      const check = () => {
        if (!value) return;
        if (coach.answer(p, value)) right();
        else {
          shown.classList.remove('shake');
          void shown.offsetWidth;
          shown.classList.add('shake');
          set('');
          wrong();
        }
      };
      for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✔']) {
        const b = el('button', 'btn key' + (k === '✔' ? ' primary' : ''), k);
        b.addEventListener('click', () => {
          this.sfx.click();
          if (k === '⌫') set(value.slice(0, -1));
          else if (k === '✔') check();
          else set(value + k);
        });
        pad.appendChild(b);
      }
      answers.append(shown, pad);
      this.setKeys((e) => {
        if (/^\d$/.test(e.key)) set(value + e.key);
        else if (e.key === 'Backspace') set(value.slice(0, -1));
        else if (e.key === 'Enter') check();
        else return;
        e.preventDefault();
      });
    }
  }
}
