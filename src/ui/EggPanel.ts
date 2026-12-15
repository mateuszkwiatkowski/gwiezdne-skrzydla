import { cleanName } from '../core/text';
import type { DragonPalette } from '../dragon/DragonMaterials';
import { button, el } from './SettingsPanel';
import { T } from './strings';

export interface EggChoice {
  palette: number;
  name: string;
}

/**
 * "Your little dragon has hatched!": pick its colours (big round swatches, the dragon changes
 * at once) and a name (a few ideas to tap, or type your own), then "Gotowe".
 */
export class EggPanel {
  readonly panel: HTMLDivElement;

  constructor(root: HTMLElement) {
    this.panel = el('div', 'panel egg hidden');
    root.appendChild(this.panel);
  }

  get open(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  ask(palettes: { name: string; palette: DragonPalette }[], names: string[], preview: (i: number) => void, start: EggChoice): Promise<EggChoice> {
    const p = this.panel;
    p.innerHTML = `<h2>${T.fun.egg.panelTitle}</h2><p class="egg-q">${T.fun.egg.colours}</p>`;
    const choice = { ...start };
    const swatches = el('div', 'egg-swatches');
    palettes.forEach((c, i) => {
      const b = el('button', `swatch${i === choice.palette ? ' on' : ''}`);
      b.setAttribute('aria-label', c.name);
      b.style.background = `radial-gradient(circle at 35% 30%, ${c.palette.belly} 0 22%, ${c.palette.back} 23% 62%, ${c.palette.membrane} 63%)`;
      b.innerHTML = `<span class="star" style="color:${c.palette.starA}">✦</span><span class="nm">${c.name}</span>`;
      b.addEventListener('click', () => {
        choice.palette = i;
        swatches.querySelectorAll('.swatch').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        preview(i);
      });
      swatches.appendChild(b);
    });
    p.appendChild(swatches);
    p.appendChild(el('p', 'egg-q', T.fun.egg.name));
    const input = el('input', 'egg-name');
    input.type = 'text';
    input.maxLength = 16;
    input.value = choice.name;
    input.setAttribute('aria-label', T.fun.egg.nameLabel);
    const ideas = el('div', 'egg-names');
    for (const n of names) {
      const b = el('button', 'btn small-btn', n);
      b.addEventListener('click', () => (input.value = n));
      ideas.appendChild(b);
    }
    p.append(input, ideas);
    const done = button(T.fun.egg.done, '✔️', 'primary');
    p.appendChild(done);
    p.classList.remove('hidden');
    return new Promise((resolve) => {
      done.addEventListener('click', () => {
        choice.name = cleanName(input.value, 16) || start.name;
        p.classList.add('hidden');
        resolve(choice);
      });
    });
  }
}
