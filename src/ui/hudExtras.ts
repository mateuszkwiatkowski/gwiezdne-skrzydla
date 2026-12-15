import { button, el } from './SettingsPanel';
import { T } from './strings';

/** "Sterowanie": the controls for tablet and keyboard. */
export function buildHelp(onBack: () => void): HTMLDivElement {
  const p = el('div', 'panel help hidden');
  const H = T.help;
  let rows = '';
  for (const [tablet, keys] of Object.values(H.rows)) rows += `<tr><td>${tablet}</td><td class="key">${keys}</td></tr>`;
  p.innerHTML = `<h2>${H.title}</h2><table><thead><tr><th>${H.tablet}</th><th>${H.keyboard}</th></tr></thead><tbody>${rows}</tbody></table>`;
  const back = button(T.settings.back, '✔️', 'primary');
  back.addEventListener('click', onBack);
  p.appendChild(back);
  return p;
}

/** The 📷 button (top right, under the arrow) and the white flash of a photo. */
export class PhotoHud {
  readonly btn: HTMLButtonElement;
  private flashEl: HTMLDivElement;

  constructor(hud: HTMLElement, onTap: () => void) {
    this.btn = el('button', 'photo-btn hidden', '📷');
    this.btn.setAttribute('aria-label', T.fun.controls.photo);
    this.btn.addEventListener('click', onTap);
    this.flashEl = el('div', 'photo-flash');
    hud.append(this.btn, this.flashEl);
  }

  setVisible(on: boolean): void {
    this.btn.classList.toggle('hidden', !on);
  }

  flash(): void {
    this.flashEl.classList.remove('go');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('go');
  }
}
