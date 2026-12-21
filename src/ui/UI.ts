import type { Settings } from '../save/SaveSystem';
import { Album, Guide, type AlbumData } from './Album';
import { button, el, renderSettings } from './SettingsPanel';
import { readSeconds } from './readTime';
import { TalkPanel, type TalkSounds } from './TalkPanel';
import { buildHelp, PhotoHud } from './hudExtras';
import { EggPanel } from './EggPanel';
import { SayBubble, Toasts } from './Toasts';
import { T } from './strings';
import { voice } from './Voice';
import { WardrobePanel } from './WardrobePanel';
import { StarPanel } from './StarPanel';
import { LANG, type Lang } from './lang';

export interface MenuState {
  canContinue: boolean;
  canFreeFly: boolean;
}

export interface UICallbacks {
  onMenu(action: 'new' | 'continue' | 'free'): void;
  onSettingsChange(s: Settings): void;
  onResume(): void;
  onPause(): void;
  onMainMenu(): void;
  onExportSave(): string;
  onImportSave(text: string): boolean;
  onAnyGesture(): void;
  album(): AlbumData;
  onGuideTap(): void;
  onPhoto(): void;
  /** Switch language (saves, then reloads the page). */
  onLanguage(lang: Lang): void;
  sfx: TalkSounds;
}

/** All HTML UI: menus, settings, HUD hints and toasts, pause, errors. */
export class UI {
  private loading: HTMLDivElement;
  private loadingBar: HTMLDivElement;
  private menu: HTMLDivElement;
  private menuButtons: { cont: HTMLButtonElement; free: HTMLButtonElement };
  private settingsPanel: HTMLDivElement;
  private helpPanel: HTMLDivElement;
  private pausePanel: HTMLDivElement;
  private album: Album;
  private albumFromHud = false;
  private guide: Guide;
  private counterEl: HTMLDivElement;
  private fishEl: HTMLDivElement;
  private sayBubble: SayBubble;
  readonly talk: TalkPanel;
  readonly egg: EggPanel;
  readonly wardrobe: WardrobePanel;
  readonly stars: StarPanel;
  readonly photo: PhotoHud;
  private counterTimer = 0;
  private confirmPanel: HTMLDivElement;
  private hud: HTMLDivElement;
  private hint: HTMLDivElement;
  private hintText = '';
  private toasts: HTMLDivElement;
  private toastQueue: Toasts;
  private fadeEl: HTMLDivElement;
  private letterbox: HTMLDivElement;
  private pauseBtn: HTMLButtonElement;
  private settings!: Settings;
  private settingsFrom: 'menu' | 'pause' = 'menu';
  private helpFrom: 'menu' | 'pause' = 'menu';

  constructor(
    private root: HTMLElement,
    private cb: UICallbacks,
  ) {
    root.addEventListener('pointerdown', () => cb.onAnyGesture(), { capture: true });
    root.addEventListener('keydown', () => cb.onAnyGesture(), { capture: true });

    // HUD
    this.hud = el('div', 'hud hidden');
    this.hint = el('div', 'hint hidden');
    this.toasts = el('div', 'toasts');
    this.toastQueue = new Toasts(this.toasts);
    this.toastQueue.onShow = (text) => voice.say(text, 'news');
    // A tap on the hint reads it again.
    this.hint.addEventListener('pointerdown', () => {
      if (this.hintText) voice.repeat(this.hintText);
    });
    this.pauseBtn = el('button', 'pause-btn', '⏸');
    this.pauseBtn.setAttribute('aria-label', T.pause.title);
    this.pauseBtn.addEventListener('click', () => cb.onPause());
    this.letterbox = el('div', 'letterbox');
    const albumBtn = el('button', 'album-btn', '📖');
    albumBtn.setAttribute('aria-label', T.album.title);
    albumBtn.addEventListener('click', () => {
      cb.onPause();
      this.hide(this.pausePanel);
      this.albumFromHud = true;
      this.album.show();
    });
    this.counterEl = el('div', 'counter hidden');
    this.fishEl = el('div', 'fish-count hidden');
    this.sayBubble = new SayBubble(el('div', 'say hidden'));
    this.hud.append(this.letterbox, this.hint, this.toasts, this.pauseBtn, albumBtn, this.counterEl, this.fishEl, this.sayBubble.el);
    this.guide = new Guide(this.hud, () => cb.onGuideTap());
    this.photo = new PhotoHud(this.hud, () => cb.onPhoto());
    root.appendChild(this.hud);

    // Loading
    this.loading = el('div', 'screen loading');
    this.loading.innerHTML = `<div class="title-block"><h1>${T.title}</h1><p>${T.subtitle}</p></div>
      <div class="bar"><div class="fill"></div></div><p class="small">${T.loading}</p>`;
    this.loadingBar = this.loading.querySelector('.fill')!;
    root.appendChild(this.loading);

    // Menu
    this.menu = el('div', 'screen menu hidden');
    const title = el('div', 'title-block', `<h1>${T.title}</h1><p>${T.subtitle}</p>`);
    const list = el('div', 'menu-list');
    const bNew = button(T.menu.newGame, '✨', 'primary');
    const bCont = button(T.menu.continue, '▶️', 'primary');
    const bFree = button(T.menu.freeFlight, '🐉');
    const bSet = button(T.menu.settings, '⚙️', 'small-btn');
    const bHelp = button(T.menu.help, '🎮', 'small-btn');
    // The other language, right in the menu (the flag says which one).
    const other: Lang = LANG === 'pl' ? 'en' : 'pl';
    const bLang = button(T.language.names[other].slice(T.language.names[other].indexOf(' ') + 1), T.language.names[other].split(' ')[0], 'small-btn lang-btn');
    bLang.setAttribute('lang', other);
    bLang.addEventListener('click', () => cb.onLanguage(other));
    bNew.addEventListener('click', () => {
      if (this.menuState.canContinue) this.show(this.confirmPanel);
      else cb.onMenu('new');
    });
    bCont.addEventListener('click', () => cb.onMenu('continue'));
    bFree.addEventListener('click', () => cb.onMenu('free'));
    bSet.addEventListener('click', () => this.openSettings('menu'));
    bHelp.addEventListener('click', () => this.openHelp('menu'));
    const row = el('div', 'menu-row');
    row.append(bSet, bHelp, bLang);
    list.append(bCont, bNew, bFree, row);
    this.menu.append(title, list);
    this.menuButtons = { cont: bCont, free: bFree };
    root.appendChild(this.menu);

    // Confirm new game
    this.confirmPanel = el('div', 'panel confirm hidden');
    this.confirmPanel.innerHTML = `<h2>${T.confirmNew.title}</h2><p>${T.confirmNew.body}</p>`;
    const yes = button(T.confirmNew.yes, '✨', 'primary');
    const no = button(T.confirmNew.no, '↩️');
    yes.addEventListener('click', () => {
      this.hide(this.confirmPanel);
      cb.onMenu('new');
    });
    no.addEventListener('click', () => this.hide(this.confirmPanel));
    const crow = el('div', 'menu-row');
    crow.append(no, yes);
    this.confirmPanel.appendChild(crow);
    root.appendChild(this.confirmPanel);

    this.settingsPanel = el('div', 'panel settings hidden');
    root.appendChild(this.settingsPanel);
    this.helpPanel = buildHelp(() => this.closeHelp());
    root.appendChild(this.helpPanel);
    this.album = new Album(root, () => cb.album(), () => {
      if (this.albumFromHud) cb.onResume();
      else this.show(this.pausePanel);
      this.albumFromHud = false;
    });

    // Pause
    this.pausePanel = el('div', 'panel pause hidden');
    this.pausePanel.innerHTML = `<h2>${T.pause.title}</h2>`;
    const pr = button(T.pause.resume, '▶️', 'primary');
    const ps = button(T.pause.settings, '⚙️');
    const ph = button(T.pause.help, '🎮');
    const pp = button(T.pause.places, '📖');
    const pm = button(T.pause.menu, '🏠');
    pr.addEventListener('click', () => cb.onResume());
    ps.addEventListener('click', () => this.openSettings('pause'));
    ph.addEventListener('click', () => this.openHelp('pause'));
    pp.addEventListener('click', () => {
      this.hide(this.pausePanel);
      this.albumFromHud = false;
      this.album.show();
    });
    pm.addEventListener('click', () => cb.onMainMenu());
    const plist = el('div', 'menu-list');
    plist.append(pr, pp, ps, ph, pm);
    this.pausePanel.appendChild(plist);
    root.appendChild(this.pausePanel);

    this.talk = new TalkPanel(root, cb.sfx);
    this.egg = new EggPanel(root);
    this.wardrobe = new WardrobePanel(root);
    this.stars = new StarPanel(root);

    this.fadeEl = el('div', 'fade');
    root.appendChild(this.fadeEl);
    root.appendChild(el('div', 'rotate-prompt', `<div>${T.rotate}</div>`));
  }

  private menuState: MenuState = { canContinue: false, canFreeFly: false };

  private show(e: HTMLElement): void {
    e.classList.remove('hidden');
  }
  private hide(e: HTMLElement): void {
    e.classList.add('hidden');
  }

  setLoading(p: number): void {
    this.loadingBar.style.width = `${Math.round(Math.min(1, Math.max(0.03, p)) * 100)}%`;
  }

  hideLoading(): void {
    // Fading out: clicks already go through to the menu.
    this.loading.classList.add('fade-out');
    setTimeout(() => this.hide(this.loading), 700);
  }

  showMenu(state: MenuState): void {
    voice.stop();
    this.menuState = state;
    this.menuButtons.cont.classList.toggle('hidden', !state.canContinue);
    this.menuButtons.free.classList.toggle('hidden', !state.canFreeFly);
    this.show(this.menu);
    this.hide(this.hud);
    // Bubbles waiting for a tap don't carry over into the next game.
    this.toastQueue.clear();
    this.sayBubble.hide();
    this.hide(this.pausePanel);
  }

  hideMenu(): void {
    this.hide(this.menu);
    this.hide(this.confirmPanel);
    this.show(this.hud);
  }

  showPause(): void {
    voice.stop();
    this.show(this.pausePanel);
  }

  hidePause(): void {
    this.hide(this.pausePanel);
    this.hide(this.settingsPanel);
    this.hide(this.helpPanel);
    this.album.panel.classList.add('hidden');
  }

  get pauseOpen(): boolean {
    return !this.pausePanel.classList.contains('hidden');
  }

  /** Close the top-most sub panel; returns false if nothing was open. */
  back(): boolean {
    if (!this.confirmPanel.classList.contains('hidden')) {
      this.hide(this.confirmPanel);
      return true;
    }
    if (!this.settingsPanel.classList.contains('hidden')) {
      this.closeSettings();
      return true;
    }
    if (!this.helpPanel.classList.contains('hidden')) {
      this.closeHelp();
      return true;
    }
    if (this.album.open) {
      this.album.hide();
      return true;
    }
    return false;
  }

  setHint(text: string | null): void {
    if (!text) {
      if (this.hintText) this.placeToasts(false);
      this.hint.classList.add('hidden');
      this.hintText = '';
      return;
    }
    if (text !== this.hintText) {
      this.hintText = text;
      voice.say(text, 'hint');
      this.hint.textContent = text;
      this.hint.classList.remove('pop');
      void this.hint.offsetWidth;
      this.hint.classList.add('pop');
      this.hint.classList.remove('hidden');
      this.placeToasts(true);
    }
    this.hint.classList.remove('hidden');
  }

  /** News bubbles sit just under the hint (a long hint takes two or three lines). */
  private placeToasts(hint: boolean): void {
    const below = hint ? this.hint.offsetTop + this.hint.offsetHeight + 12 : 0;
    this.toasts.style.top = hint ? `${below}px` : '';
  }

  toast(icon: string, text: string, sub?: string): void {
    this.toastQueue.push(icon, text, sub);
  }

  /** Seconds a line of text should stay up (the parent's reading-pace setting). */
  readTime(text: string): number {
    return readSeconds(text, this.settings?.textWait ?? 'tap');
  }

  setGuide(g: { angle: number; icon: string } | null): void {
    this.guide.set(g);
  }

  /** A small pill that briefly shows a running count (star shards). */
  counter(text: string): void {
    this.counterEl.textContent = text;
    this.counterEl.classList.remove('hidden', 'pop');
    void this.counterEl.offsetWidth;
    this.counterEl.classList.add('pop');
    clearTimeout(this.counterTimer);
    this.counterTimer = window.setTimeout(() => this.counterEl.classList.add('hidden'), 2600);
  }

  /** A speech bubble from someone walking with the girl (her friend). */
  say(icon: string, name: string, text: string): void {
    this.sayBubble.show(icon, name, text);
  }

  /** The friend's bubble is still up (they wait before saying the next thing). */
  get saying(): boolean {
    return this.sayBubble.busy;
  }

  /** Fish in the basket from the fisherman (hidden while there are none). */
  setFish(n: number, pop: boolean): void {
    this.fishEl.innerHTML = `<span>🐟</span><span>${n}</span>`;
    this.fishEl.classList.toggle('hidden', n <= 0);
    if (pop) {
      this.fishEl.classList.remove('pop');
      void this.fishEl.offsetWidth;
      this.fishEl.classList.add('pop');
    }
  }

  setLetterbox(on: boolean): void {
    this.letterbox.classList.toggle('on', on);
  }

  /** The camera's white flash. */
  flash(): void {
    this.photo.flash();
  }

  /** Fade the whole screen to/from a colour. */
  fade(to: number, seconds = 0.6, color = '#fff8ec'): Promise<void> {
    this.fadeEl.style.background = color;
    this.fadeEl.style.transition = `opacity ${seconds}s ease`;
    this.fadeEl.style.opacity = String(to);
    return new Promise((r) => setTimeout(r, seconds * 1000));
  }

  setPauseButton(on: boolean): void {
    this.pauseBtn.classList.toggle('hidden', !on);
  }

  showError(message: string, retry = true): void {
    const e = el('div', 'screen error');
    e.innerHTML = `<div class="panel-inner"><h2>${T.errors.title}</h2><p>${message}</p></div>`;
    if (retry) {
      const b = button(T.errors.retry, '🔄', 'primary');
      b.addEventListener('click', () => location.reload());
      e.querySelector('.panel-inner')!.appendChild(b);
    }
    this.root.appendChild(e);
    this.hide(this.loading);
  }

  // --- settings ----------------------------------------------------------------

  /** Sub panels replace the pause panel while open (it would cover their middle otherwise). */
  private openSettings(from: 'menu' | 'pause'): void {
    this.settingsFrom = from;
    this.renderSettings();
    if (from === 'pause') this.hide(this.pausePanel);
    this.show(this.settingsPanel);
  }

  private closeSettings(): void {
    this.hide(this.settingsPanel);
    if (this.settingsFrom === 'pause') this.show(this.pausePanel);
  }

  private openHelp(from: 'menu' | 'pause'): void {
    this.helpFrom = from;
    if (from === 'pause') this.hide(this.pausePanel);
    this.show(this.helpPanel);
  }

  private closeHelp(): void {
    this.hide(this.helpPanel);
    if (this.helpFrom === 'pause') this.show(this.pausePanel);
  }

  setSettings(s: Settings): void {
    this.settings = { ...s };
    this.toastQueue.pace = this.sayBubble.pace = s.textWait;
    voice.enabled = s.readAloud;
    voice.volume = s.muted ? 0 : Math.max(0.5, s.sfxVolume);
    if (!s.readAloud || s.muted) voice.stop();
    this.hint.classList.toggle('voiced', s.readAloud && voice.available);
  }

  private renderSettings(): void {
    renderSettings(this.settingsPanel, this.settings, {
      change: () => this.cb.onSettingsChange({ ...this.settings }),
      exportSave: () => this.cb.onExportSave(),
      importSave: (text) => this.cb.onImportSave(text),
      toast: (icon, text) => this.toast(icon, text),
      back: () => this.closeSettings(),
      language: (l) => this.cb.onLanguage(l),
    });
  }
}
