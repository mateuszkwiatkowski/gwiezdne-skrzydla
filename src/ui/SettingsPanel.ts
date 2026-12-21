import { cleanName } from '../core/text';
import type { Settings } from '../save/SaveSystem';
import { T } from './strings';
import { voice } from './Voice';
import { LANG, LANGS, type Lang } from './lang';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export function button(label: string, icon: string, cls = ''): HTMLButtonElement {
  const b = el('button', `btn ${cls}`);
  b.innerHTML = `<span class="ic">${icon}</span><span>${label}</span>`;
  return b;
}

export interface SettingsHandlers {
  change(): void;
  exportSave(): string;
  importSave(text: string): boolean;
  toast(icon: string, text: string): void;
  back(): void;
  /** Another language was picked (the page reloads). */
  language(lang: Lang): void;
}

/** Fills the settings panel. Edits `settings` in place and calls `change` after each edit. */
export function renderSettings(p: HTMLElement, settings: Settings, h: SettingsHandlers): void {
  const s = settings;
  const S = T.settings;
  p.innerHTML = `<h2>${S.title}</h2>`;
  const body = el('div', 'settings-body');
  const change = h.change;

  // The language first: a parent who doesn't read Polish can find it straight away.
  const langRow = el('div', 'row');
  langRow.innerHTML = `<span>🌍 ${T.language.title}</span>`;
  const langSeg = el('div', 'seg');
  for (const l of LANGS) {
    const b = el('button', l === LANG ? 'on' : '', T.language.names[l]);
    b.setAttribute('lang', l);
    b.addEventListener('click', () => {
      if (l !== LANG) h.language(l);
    });
    langSeg.appendChild(b);
  }
  langRow.appendChild(langSeg);
  body.appendChild(langRow);

  const slider = (label: string, key: 'musicVolume' | 'sfxVolume' | 'sensitivity', min: number, max: number) => {
    const row = el('label', 'row');
    row.innerHTML = `<span>${label}</span>`;
    const input = el('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = '0.05';
    input.value = String(s[key]);
    input.addEventListener('input', () => {
      settings[key] = parseFloat(input.value);
      change();
    });
    row.appendChild(input);
    body.appendChild(row);
  };
  const toggle = (label: string, key: 'muted' | 'simpleFlight' | 'hints' | 'readAloud', note?: string) => {
    const row = el('label', 'row toggle');
    row.innerHTML = `<span>${label}${note ? `<small>${note}</small>` : ''}</span>`;
    const input = el('input');
    input.type = 'checkbox';
    input.checked = s[key];
    input.addEventListener('change', () => {
      settings[key] = input.checked;
      change();
    });
    row.appendChild(input);
    row.appendChild(el('span', 'switch'));
    body.appendChild(row);
  };
  const segmented = <K extends 'quality' | 'timeOfDay' | 'puzzles' | 'textWait' | 'season' | 'puzzleTopics' | 'weather'>(label: string, key: K, options: Record<string, string>, note?: string) => {
    const row = el('div', 'row');
    row.innerHTML = `<span>${label}${note ? `<small>${note}</small>` : ''}</span>`;
    const seg = el('div', 'seg');
    for (const [val, text] of Object.entries(options)) {
      const b = el('button', s[key] === val ? 'on' : '', text);
      b.addEventListener('click', () => {
        (settings[key] as string) = val;
        seg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        change();
      });
      seg.appendChild(b);
    }
    row.appendChild(seg);
    body.appendChild(row);
  };

  slider(S.music, 'musicVolume', 0, 1);
  slider(S.sfx, 'sfxVolume', 0, 1);
  toggle(S.mute, 'muted');
  toggle(S.simpleFlight, 'simpleFlight', S.simpleFlightNote);
  slider(S.sensitivity, 'sensitivity', 0.5, 1.5);
  toggle(S.hints, 'hints');
  toggle(S.readAloud, 'readAloud', voice.available ? S.readAloudNote : S.readAloudNone);
  segmented(S.textWait, 'textWait', S.textWaits, S.textWaitNote);
  segmented(S.time, 'timeOfDay', S.times, S.timeNote);
  segmented(S.weather, 'weather', S.weathers);
  segmented(S.season, 'season', S.seasons, S.seasonNote);
  segmented(S.quality, 'quality', S.qualities);
  segmented(S.puzzles, 'puzzles', S.puzzleLevels, S.puzzlesNote);
  segmented(S.puzzleTopics, 'puzzleTopics', S.puzzleTopicNames);
  const textRow = (label: string, key: 'dragonName' | 'whiteName' | 'amberName' | 'friendName' | 'playerName', fallback: string, placeholder = '') => {
    const row = el('label', 'row');
    row.innerHTML = `<span>${label}</span>`;
    const input = el('input');
    input.type = 'text';
    input.maxLength = 20;
    input.value = s[key];
    input.placeholder = placeholder;
    input.addEventListener('change', () => {
      settings[key] = cleanName(input.value) || fallback;
      change();
    });
    row.appendChild(input);
    body.appendChild(row);
  };
  textRow(S.playerName, 'playerName', '', S.playerNone);
  textRow(S.name, 'dragonName', T.names.wegielek);
  textRow(S.whiteName, 'whiteName', T.names.perelka);
  textRow(S.amberName, 'amberName', T.names.bursztyn);
  textRow(S.friendName, 'friendName', '', S.friendRandom);

  // Parent section: export/import a save file (stays on this device, no network).
  const parent = el('details', 'parent');
  parent.innerHTML = `<summary>${S.parent}</summary>`;
  const exp = button(S.exportSave, '💾', 'small-btn');
  exp.addEventListener('click', () => {
    const blob = new Blob([h.exportSave()], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gwiezdne-skrzydla-zapis-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const imp = button(S.importSave, '📂', 'small-btn');
  const file = el('input');
  file.type = 'file';
  file.accept = 'application/json,.json';
  file.style.display = 'none';
  imp.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    const ok = h.importSave(await f.text());
    h.toast(ok ? '✅' : '⚠️', ok ? S.importOk : S.importFail);
  });
  parent.append(exp, imp, file);
  body.appendChild(parent);

  p.appendChild(body);
  const back = button(S.back, '✔️', 'primary');
  back.addEventListener('click', h.back);
  p.appendChild(back);
}
