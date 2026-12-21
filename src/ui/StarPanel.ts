import { cleanName } from '../core/text';
import { EL_HI, EL_LO, type Link, NAME_IDEAS, type Star, SPAN_AZ, tapStar } from '../interaction/starDrawing';
import { button, el } from './SettingsPanel';
import { T } from './strings';

const W = 100;
const H = 64;

/**
 * Drawing a constellation: the night sky over the den, a dozen big stars to tap; lines join them.
 * Then a name (a few ideas to tap, or your own). Resolves with the drawing, or null for "not now".
 */
export class StarPanel {
  readonly panel: HTMLDivElement;

  constructor(root: HTMLElement) {
    this.panel = el('div', 'panel stars hidden');
    root.appendChild(this.panel);
  }

  get open(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  draw(stars: Star[], centreAz: number, sfx: () => void): Promise<{ links: Link[]; name: string } | null> {
    const S = T.fun.stars;
    const p = this.panel;
    const xy = ([az, e]: Star) => [((az - (centreAz - SPAN_AZ / 2)) / SPAN_AZ) * W, ((EL_HI - e) / (EL_HI - EL_LO)) * H];
    let links: Link[] = [];
    let picked: number | null = null;
    return new Promise((resolve) => {
      const close = (v: { links: Link[]; name: string } | null) => {
        p.classList.add('hidden');
        resolve(v);
      };
      const render = () => {
        p.innerHTML = `<h2>${S.title}</h2><p class="egg-q">${links.length ? S.more : S.how}</p>`;
        const lines = links
          .map(([a, b]) => {
            const [x1, y1] = xy(stars[a]);
            const [x2, y2] = xy(stars[b]);
            return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
          })
          .join('');
        const dots = stars
          .map((s, i) => {
            const [x, y] = xy(s);
            return `<g class="star${i === picked ? ' on' : ''}" data-i="${i}"><circle class="hit" cx="${x}" cy="${y}" r="5.5"/><circle class="glow" cx="${x}" cy="${y}" r="2.6"/><circle class="dot" cx="${x}" cy="${y}" r="1.3"/></g>`;
          })
          .join('');
        const sky = el('div', 'star-sky', `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${lines}${dots}</svg>`);
        sky.querySelectorAll<SVGGElement>('.star').forEach((g) =>
          g.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            sfx();
            ({ links, picked } = tapStar(links, picked, Number(g.dataset.i)));
            render();
          }),
        );
        p.appendChild(sky);
        const row = el('div', 'talk-options');
        const undo = button(S.undo, '↩️');
        undo.disabled = !links.length;
        undo.addEventListener('click', () => {
          links = links.slice(0, -1);
          picked = null;
          render();
        });
        const done = button(S.done, '✔️', 'primary');
        done.disabled = links.length < 2;
        done.addEventListener('click', () => naming());
        const later = button(S.later, '🌙');
        later.addEventListener('click', () => close(null));
        row.append(later, undo, done);
        p.appendChild(row);
      };
      const naming = () => {
        p.innerHTML = `<h2>${S.nameTitle}</h2>`;
        const input = el('input', 'egg-name');
        input.type = 'text';
        input.maxLength = 20;
        input.value = NAME_IDEAS[Math.floor(Math.random() * NAME_IDEAS.length)];
        input.setAttribute('aria-label', S.nameTitle);
        const ideas = el('div', 'egg-names');
        for (const n of NAME_IDEAS) {
          const b = button(n, '', 'small-btn');
          b.addEventListener('click', () => (input.value = n));
          ideas.appendChild(b);
        }
        const ok = button(S.done, '✔️', 'primary');
        ok.addEventListener('click', () => close({ links, name: cleanName(input.value) || NAME_IDEAS[0] }));
        p.append(input, ideas, ok);
      };
      render();
      p.classList.remove('hidden');
    });
  }
}
