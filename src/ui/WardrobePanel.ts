import type { DragonPalette } from '../dragon/DragonMaterials';
import { esc } from '../core/text';
import { dragonPortrait } from './Album';
import { button, el } from './SettingsPanel';
import { T } from './strings';

export interface Wearer {
  key: string;
  name: string;
  palette: DragonPalette;
}

export interface WearItem {
  id: string;
  icon: string;
  name: string;
}

/**
 * "Smocza szafa": pick a dragon (big portraits), then something for it to wear (or nothing).
 * The dragon in the world puts it on at once; "Gotowe" closes the chest.
 */
export class WardrobePanel {
  readonly panel: HTMLDivElement;

  constructor(root: HTMLElement) {
    this.panel = el('div', 'panel wardrobe hidden');
    root.appendChild(this.panel);
  }

  get open(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  show(wearers: Wearer[], items: WearItem[], worn: (key: string) => string | null, put: (key: string, item: string | null) => void): Promise<void> {
    const W = T.fun.wardrobe;
    const p = this.panel;
    let who = wearers[0].key;
    return new Promise((resolve) => {
      const render = () => {
        p.innerHTML = `<h2>${W.title}</h2><p class="egg-q">${W.who}</p>`;
        const row = el('div', 'wear-who');
        for (const w of wearers) {
          const b = el('button', `wear-dragon${w.key === who ? ' on' : ''}`, `<span class="portrait">${dragonPortrait(w.palette, true)}</span><span class="nm">${esc(w.name)}</span>`);
          b.addEventListener('click', () => {
            who = w.key;
            render();
          });
          row.appendChild(b);
        }
        p.appendChild(row);
        p.appendChild(el('p', 'egg-q', W.what));
        const grid = el('div', 'wear-items');
        const current = worn(who);
        const none = el('button', `btn wear-item${current ? '' : ' on'}`, `<span class="ic">🚫</span><span>${W.nothing}</span>`);
        none.addEventListener('click', () => {
          put(who, null);
          render();
        });
        grid.appendChild(none);
        for (const it of items) {
          const b = el('button', `btn wear-item${current === it.id ? ' on' : ''}`, `<span class="ic">${it.icon}</span><span>${it.name}</span>`);
          b.addEventListener('click', () => {
            put(who, it.id);
            render();
          });
          grid.appendChild(b);
        }
        p.appendChild(grid);
        const done = button(W.done, '✔️', 'primary');
        done.addEventListener('click', () => {
          p.classList.add('hidden');
          resolve();
        });
        p.appendChild(done);
      };
      render();
      p.classList.remove('hidden');
      p.scrollTop = 0;
    });
  }
}
