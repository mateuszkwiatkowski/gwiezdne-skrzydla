import { esc } from '../core/text';
import type { DragonPalette } from '../dragon/DragonMaterials';
import { dragonPortrait } from './Album';
import { T } from './strings';

/** The newer things in the album: winter, the girl's own dragon, the sky islands, games and photos. */
export interface AlbumFun {
  winter: boolean;
  giftsGiven: number;
  giftsTotal: number;
  snowmen: number;
  baby: { name: string; palette: DragonPalette; days: number } | null;
  eggFound: boolean;
  feathers: { color: string; found: boolean }[];
  rainbow: boolean;
  hideSeek: number;
  rings: number;
  sea: { icon: string; name: string; seen: boolean }[];
  caught: number;
  tricks: number;
  baths: number;
  treasures: number;
  treasuresTotal: number;
  stars: string[];
  photos: { key: string; label: string; icon: string; img: string | null }[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

const row = (done: boolean, icon: string, text: string, extra = '') =>
  el('div', `isl-row ${done ? 'found' : ''}`, `<span class="ic">${done ? icon : '❔'}</span><span>${done ? text : '…'}</span>${extra}`);

export function funSection(d: AlbumFun): HTMLElement {
  const box = el('div', 'fun-album');
  box.appendChild(el('h3', '', T.fun.albumFun.title));
  if (d.baby) {
    const card = el('div', 'baby-card');
    const age = T.fun.albumFun.babyAge(d.baby.days);
    card.innerHTML = `<div class="portrait">${dragonPortrait(d.baby.palette, true)}</div><div><div class="kid-name">${esc(d.baby.name)}</div><div class="kid-where">${T.fun.albumFun.myBaby} · ${age}</div></div>`;
    box.appendChild(card);
  } else box.appendChild(row(false, '🐣', ''));
  if (d.winter || d.giftsGiven > 0) {
    box.appendChild(row(d.giftsGiven > 0, '🎁', d.giftsGiven >= d.giftsTotal ? T.fun.albumFun.allGifts : T.fun.albumFun.gifts, `<span class="gems">🎁 ${d.giftsGiven} / ${d.giftsTotal}</span>`));
    box.appendChild(row(d.snowmen > 0, '⛄', T.fun.albumFun.snowmen, `<span class="gems">⛄ ${d.snowmen}</span>`));
  }
  const dots = d.feathers.map((f) => `<span class="feather ${f.found ? 'on' : ''}" style="background:${f.found ? f.color : '#c8ccd8'}"></span>`).join('');
  box.appendChild(row(d.feathers.some((f) => f.found), d.rainbow ? '🌈' : '🪶', d.rainbow ? T.fun.albumFun.rainbow : T.fun.albumFun.feathers, `<span class="gems">${dots}</span>`));
  box.appendChild(row(d.hideSeek > 0, '🙈', T.fun.albumFun.hideSeek, `<span class="gems">🙈 ${d.hideSeek}</span>`));
  box.appendChild(row(d.rings > 0, '🪽', T.fun.albumFun.rings, `<span class="gems">🪽 ${d.rings}</span>`));
  const sea = d.sea.map((c) => `<span class="sea-one ${c.seen ? 'on' : ''}" title="${c.seen ? c.name : '…'}">${c.seen ? c.icon : '❔'}</span>`).join('');
  box.appendChild(row(d.sea.some((c) => c.seen) || d.caught > 0, '🐬', T.fun.albumFun.sea, `<span class="gems">${sea} 🐟 ${d.caught}</span>`));
  box.appendChild(row(d.tricks > 0, '💫', T.fun.albumFun.tricks, `<span class="gems">💫 ${d.tricks}</span>`));
  box.appendChild(row(d.baths > 0, '🫧', T.fun.albumFun.baths, `<span class="gems">🫧 ${d.baths}</span>`));
  box.appendChild(row(d.treasures > 0, '🏡', T.fun.albumFun.treasures, `<span class="gems">✨ ${d.treasures} / ${d.treasuresTotal}</span>`));
  box.appendChild(row(d.stars.length > 0, '⭐', T.fun.albumFun.stars, d.stars.length ? `<span class="gems">${d.stars.map(esc).join(', ')}</span>` : ''));

  box.appendChild(el('h3', '', T.fun.albumFun.photos(d.photos.filter((p) => p.img).length, d.photos.length)));
  const grid = el('div', 'photo-grid');
  for (const p of d.photos) {
    grid.appendChild(
      el('div', `photo ${p.img ? 'found' : ''}`, p.img ? `<img src="${p.img}" alt=""><span>${p.label}</span>` : `<div class="blank">${p.icon}</div><span>…</span>`),
    );
  }
  box.appendChild(grid);
  return box;
}
