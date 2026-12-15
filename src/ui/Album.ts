import { esc } from '../core/text';
import type { DragonPalette } from '../dragon/DragonMaterials';
import { T } from './strings';
import { funSection, type AlbumFun } from './albumFun';

type FamilyCard = { name: string; palette: DragonPalette; found: boolean; seen?: boolean; where: string; icon: string; big?: boolean };

/** The islands over the sea: village, crystals, the friend, the feast and the festival. */
export interface AlbumIslands {
  village: boolean;
  fishermanMet: boolean;
  crystals: number;
  crystalTotal: number;
  friend: string | null;
  friendGirl: boolean;
  amber: FamilyCard;
  fed: number;
  fedTotal: number;
  feast: boolean;
  festival: boolean;
}

export interface AlbumData {
  dragonName: string;
  family: FamilyCard[];
  shards: number;
  shardTotal: number;
  places: string[];
  islands: AlbumIslands;
  fun?: AlbumFun;
}

function islandsSection(d: AlbumIslands): HTMLElement {
  const A = T.album;
  const box = el('div', 'islands-album');
  box.appendChild(el('h3', '', A.islands));
  const row = (done: boolean, icon: string, text: string, extra = '') =>
    el('div', `isl-row ${done ? 'found' : ''}`, `<span class="ic">${done ? icon : '❔'}</span><span>${done ? text : '…'}</span>${extra}`);
  box.appendChild(row(d.village, '🏘️', A.village));
  box.appendChild(row(d.fishermanMet, '🎣', A.fisher));
  const gems = Array.from({ length: d.crystalTotal }, (_, i) => `<span class="gem ${i < d.crystals ? 'on' : ''}">💎</span>`).join('');
  box.appendChild(row(d.crystals > 0, '✨', A.crystals, `<span class="gems">${gems}</span>`));
  box.appendChild(row(!!d.friend, d.friendGirl ? '👧' : '👦', A.friend(d.friend ?? '')));
  const pct = Math.round((d.fed / d.fedTotal) * 100);
  box.appendChild(
    el('div', `isl-row ${d.feast ? 'found' : ''}`, `<span class="ic">🍽️</span><span>${d.feast ? A.feast : A.feastSoon}</span><div class="shard-bar small"><div style="width:${pct}%"></div><span>🐟 ${d.fed} / ${d.fedTotal}</span></div>`),
  );
  box.appendChild(row(d.festival, '🏮', A.festival));
  return box;
}

/** A small portrait of one of our dragons, drawn as SVG in its own colours. */
let portraitId = 0;

export function dragonPortrait(p: DragonPalette, known: boolean): string {
  const gid = `ir${portraitId++}`;
  const body = known ? p.back : '#9aa0b4';
  const snout = known ? p.belly : '#b8bdcc';
  const wing = known ? p.membrane : '#8a90a6';
  const horn = known ? p.horn : '#c8ccd8';
  const iris = known ? p.irisOuter : '#7a7f92';
  const irisIn = known ? p.irisInner : '#a0a4b4';
  const eye = (cx: number) =>
    known
      ? `<circle cx="${cx}" cy="56" r="11" fill="url(#${gid})"/><circle cx="${cx}" cy="57" r="5" fill="#06070c"/><circle cx="${cx + 4}" cy="52" r="2.6" fill="#fff"/>`
      : `<circle cx="${cx}" cy="56" r="10" fill="#7a7f92"/>`;
  return `<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><radialGradient id="${gid}"><stop offset="0" stop-color="${irisIn}"/><stop offset="1" stop-color="${iris}"/></radialGradient></defs>
    <path d="M8 70 Q4 30 34 36 L38 62 Z" fill="${wing}"/><path d="M112 70 Q116 30 86 36 L82 62 Z" fill="${wing}"/>
    <path d="M38 34 Q28 12 44 12" stroke="${horn}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M82 34 Q92 12 76 12" stroke="${horn}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="62" rx="40" ry="36" fill="${body}"/>
    <ellipse cx="60" cy="80" rx="24" ry="15" fill="${snout}"/>
    ${eye(44)}${eye(76)}
    <path d="M52 86 Q60 92 68 86" stroke="${known ? '#3a4466' : '#6f7488'}" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${known ? '' : '<text x="60" y="70" font-size="34" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700">?</text>'}
  </svg>`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/** "Mój album": the dragon family, star shards and discovered places. No scores, no timers. */
export class Album {
  readonly panel: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private data: () => AlbumData,
    private onClose: () => void,
  ) {
    this.panel = el('div', 'panel album hidden');
    parent.appendChild(this.panel);
  }

  get open(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  show(): void {
    const d = this.data();
    const A = T.album;
    const p = this.panel;
    p.innerHTML = `<h2>${A.title}</h2><h3>${esc(A.family(d.dragonName))}</h3>`;
    const fam = el('div', 'family-grid');
    for (const f of d.family) fam.appendChild(this.card(f));
    if (d.islands.amber.found) fam.appendChild(this.card(d.islands.amber));
    p.appendChild(fam);
    p.appendChild(islandsSection(d.islands));
    if (d.fun) p.appendChild(funSection(d.fun));

    const pct = Math.round((d.shards / d.shardTotal) * 100);
    p.appendChild(
      el(
        'div',
        'shards-row',
        `<h3>${A.shards}</h3><div class="shard-bar"><div style="width:${pct}%"></div><span>⭐ ${d.shards} / ${d.shardTotal}</span></div><small>${A.shardsNote}</small>`,
      ),
    );

    p.appendChild(el('h3', '', A.places));
    const found = new Set(d.places);
    const grid = el('div', 'places-grid');
    for (const [id, name] of Object.entries(T.places)) {
      const has = found.has(id);
      grid.appendChild(el('div', `place ${has ? 'found' : ''}`, `<span class="ic">${has ? T.placeIcons[id] : '❔'}</span><span>${has ? name : '…'}</span>`));
    }
    p.appendChild(grid);
    const back = el('button', 'btn primary', `<span class="ic">✔️</span><span>${T.settings.back}</span>`);
    back.addEventListener('click', () => this.hide());
    p.appendChild(back);
    p.classList.remove('hidden');
    p.scrollTop = 0;
  }

  private card(f: FamilyCard): HTMLElement {
    const known = f.found || !!f.seen;
    const card = el('div', `kid ${f.found ? 'found' : ''} ${f.big ? 'big' : ''}`);
    card.innerHTML = `<div class="portrait">${dragonPortrait(f.palette, known)}</div>
      <div class="kid-name">${known ? esc(f.name) : '…'}</div>
      <div class="kid-where">${f.found ? '💛' : `${f.icon} ${f.seen ? T.album.seen : f.where}`}</div>`;
    return card;
  }

  hide(): void {
    if (!this.open) return;
    this.panel.classList.add('hidden');
    this.onClose();
  }
}

/** Arrow at the top of the screen pointing towards the next little dragon. */
export class Guide {
  readonly el: HTMLButtonElement;
  private arrow: HTMLSpanElement;
  private icon: HTMLSpanElement;
  private lastIcon = '';

  constructor(parent: HTMLElement, onTap: () => void) {
    this.el = el('button', 'guide hidden');
    this.el.setAttribute('aria-label', T.fun.controls.guide);
    this.arrow = el('span', 'guide-arrow', '➤');
    this.icon = el('span', 'guide-icon');
    this.el.append(this.arrow, this.icon);
    this.el.addEventListener('click', onTap);
    parent.appendChild(this.el);
  }

  set(g: { angle: number; icon: string } | null): void {
    this.el.classList.toggle('hidden', !g);
    if (!g) return;
    // The arrow glyph points right; rotate so that 0 means "straight ahead" (up).
    this.arrow.style.transform = `rotate(${(g.angle * 180) / Math.PI - 90}deg)`;
    if (g.icon !== this.lastIcon) {
      this.lastIcon = g.icon;
      this.icon.textContent = g.icon;
    }
  }
}
