import { clamp } from '../core/math';
import type { InputState } from './InputState';
import { T } from '../ui/strings';

export interface ControlContext {
  mode: 'walk' | 'fly' | 'busy';
  interact: { icon: string; label: string } | null;
  fly: { icon: string; label: string } | null;
  /** Show the fly button greyed out (landing in progress, a short rest after landing). */
  flyDisabled?: boolean;
  call: boolean;
  /** Pulse the interact button to draw attention (tutorial). */
  pulseInteract: boolean;
  pulseFly: boolean;
}

type HoldKey = 'up' | 'down' | 'boost' | 'interactHeld';

/**
 * On-screen controls. On touch devices: floating left joystick, right-side drag to look,
 * and big buttons. On desktop only the action buttons are shown (they also work with a mouse).
 */
export class TouchControls {
  readonly root: HTMLDivElement;
  private joyBase: HTMLDivElement;
  private joyKnob: HTMLDivElement;
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, y: 0 };
  private lookId: number | null = null;
  private lookLast = { x: 0, y: 0 };
  private holds: Record<HoldKey, Set<number>> = {
    up: new Set(),
    down: new Set(),
    boost: new Set(),
    interactHeld: new Set(),
  };
  private btn: Record<'interact' | 'fly' | 'call' | 'up' | 'down' | 'boost', HTMLButtonElement>;
  private lastContextKey = '';
  sensitivity = 1;

  constructor(
    parent: HTMLElement,
    private state: InputState,
    touch: boolean,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'controls' + (touch ? ' is-touch' : ' is-desktop');
    const C = T.fun.controls;
    this.root.innerHTML = `
      <div class="joy-zone"></div>
      <div class="look-zone"></div>
      <div class="joy-base hidden"><div class="joy-knob"></div></div>
      <div class="btn-cluster">
        <button class="ctl ctl-call" data-act="call" aria-label="${C.callDragon}"><span class="ic">📣</span><span class="lbl">${C.call}</span></button>
        <button class="ctl ctl-fly" data-act="fly"><span class="ic">🐉</span><span class="lbl">${C.fly}</span></button>
        <button class="ctl ctl-interact big" data-act="interact"><span class="ic">✋</span><span class="lbl"></span></button>
      </div>
      <div class="fly-cluster">
        <button class="ctl ctl-boost" data-hold="boost" aria-label="${C.boost}"><span class="ic">💨</span><span class="lbl">${C.boost}</span></button>
        <button class="ctl ctl-up" data-hold="up" aria-label="${C.up}"><span class="ic">⬆️</span></button>
        <button class="ctl ctl-down" data-hold="down" aria-label="${C.down}"><span class="ic">⬇️</span></button>
      </div>`;
    parent.appendChild(this.root);
    this.joyBase = this.root.querySelector('.joy-base')!;
    this.joyKnob = this.root.querySelector('.joy-knob')!;
    const q = (s: string) => this.root.querySelector<HTMLButtonElement>(s)!;
    this.btn = {
      interact: q('.ctl-interact'),
      fly: q('.ctl-fly'),
      call: q('.ctl-call'),
      up: q('.ctl-up'),
      down: q('.ctl-down'),
      boost: q('.ctl-boost'),
    };

    for (const b of this.root.querySelectorAll<HTMLButtonElement>('button.ctl')) this.wireButton(b);
    if (touch) {
      const joyZone = this.root.querySelector<HTMLDivElement>('.joy-zone')!;
      const lookZone = this.root.querySelector<HTMLDivElement>('.look-zone')!;
      joyZone.addEventListener('pointerdown', this.onJoyDown);
      lookZone.addEventListener('pointerdown', this.onLookDown);
      window.addEventListener('pointermove', this.onMove, { passive: false });
      window.addEventListener('pointerup', this.onUp);
      window.addEventListener('pointercancel', this.onUp);
    }
    // Prevent iOS long-press callouts and double-tap zoom inside the controls.
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    // A button must never stay "held": let go everywhere when the pointer is released or the window loses focus.
    window.addEventListener('pointerup', (e) => this.releasePointer(e.pointerId));
    window.addEventListener('pointercancel', (e) => this.releasePointer(e.pointerId));
    window.addEventListener('blur', () => this.releaseAll());
  }

  private releasePointer(id: number): void {
    for (const set of Object.values(this.holds)) set.delete(id);
    for (const b of Object.values(this.btn)) {
      if (b.hasPointerCapture?.(id)) b.releasePointerCapture(id);
      if (!this.anyHold(b)) b.classList.remove('pressed');
    }
  }

  private anyHold(b: HTMLButtonElement): boolean {
    const hold = b.dataset.hold as HoldKey | undefined;
    return !!hold && this.holds[hold].size > 0;
  }

  /** Forget every press and give back any captured pointer (hidden buttons, pause, focus lost). */
  private releaseAll(only?: HTMLButtonElement): void {
    for (const b of only ? [only] : Object.values(this.btn)) {
      b.classList.remove('pressed');
      for (const id of this.pressedBy.get(b) ?? []) {
        if (b.hasPointerCapture?.(id)) b.releasePointerCapture(id);
        for (const set of Object.values(this.holds)) set.delete(id);
      }
      this.pressedBy.delete(b);
    }
  }
  private pressedBy = new Map<HTMLButtonElement, number[]>();

  private wireButton(b: HTMLButtonElement): void {
    const act = b.dataset.act as 'interact' | 'fly' | 'call' | undefined;
    const hold = b.dataset.hold as HoldKey | undefined;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (b.classList.contains('disabled')) return;
      // Fingers may slide off a held button; a mouse doesn't need it (and Firefox can keep it stuck).
      if (e.pointerType !== 'mouse') b.setPointerCapture?.(e.pointerId);
      this.pressedBy.set(b, [...(this.pressedBy.get(b) ?? []), e.pointerId]);
      b.classList.add('pressed');
      if (act) this.state[act] = true;
      if (act === 'interact') this.holds.interactHeld.add(e.pointerId);
      if (hold) this.holds[hold].add(e.pointerId);
    });
    const release = (e: PointerEvent) => {
      b.classList.remove('pressed');
      for (const set of Object.values(this.holds)) set.delete(e.pointerId);
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
  }

  private onJoyDown = (e: PointerEvent): void => {
    if (this.joyId !== null) return;
    e.preventDefault();
    this.joyId = e.pointerId;
    this.joyOrigin = { x: e.clientX, y: e.clientY };
    this.joyVec = { x: 0, y: 0 };
    this.joyBase.style.left = `${e.clientX}px`;
    this.joyBase.style.top = `${e.clientY}px`;
    this.joyBase.classList.remove('hidden');
    this.joyKnob.style.transform = 'translate(-50%, -50%)';
  };

  private onLookDown = (e: PointerEvent): void => {
    if (this.lookId !== null) return;
    e.preventDefault();
    this.lookId = e.pointerId;
    this.lookLast = { x: e.clientX, y: e.clientY };
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerId === this.joyId) {
      const radius = Math.min(80, window.innerHeight * 0.1);
      let dx = e.clientX - this.joyOrigin.x;
      let dy = e.clientY - this.joyOrigin.y;
      const len = Math.hypot(dx, dy);
      if (len > radius) {
        dx = (dx / len) * radius;
        dy = (dy / len) * radius;
      }
      this.joyVec = { x: dx / radius, y: -dy / radius };
      this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      e.preventDefault();
    } else if (e.pointerId === this.lookId) {
      const w = Math.max(1, window.innerWidth);
      this.state.lookX += ((e.clientX - this.lookLast.x) / w) * 1.4;
      this.state.lookY += ((e.clientY - this.lookLast.y) / w) * 1.4;
      this.lookLast = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  };

  private onUp = (e: PointerEvent): void => {
    if (e.pointerId === this.joyId) {
      this.joyId = null;
      this.joyVec = { x: 0, y: 0 };
      this.joyBase.classList.add('hidden');
    }
    if (e.pointerId === this.lookId) this.lookId = null;
  };

  poll(): void {
    const s = this.state;
    if (this.joyId !== null) {
      // Small dead zone, then a soft response curve for fine control.
      const len = Math.hypot(this.joyVec.x, this.joyVec.y);
      const k = len < 0.12 ? 0 : clamp((len - 0.12) / 0.88, 0, 1) / Math.max(len, 1e-4);
      s.moveX = this.joyVec.x * k;
      s.moveY = this.joyVec.y * k;
    }
    s.looking ||= this.lookId !== null;
    s.up ||= this.holds.up.size > 0;
    s.down ||= this.holds.down.size > 0;
    s.boost ||= this.holds.boost.size > 0;
    s.interactHeld ||= this.holds.interactHeld.size > 0;
  }

  setContext(c: ControlContext): void {
    const key = JSON.stringify(c);
    if (key === this.lastContextKey) return;
    this.lastContextKey = key;
    const show = (el: HTMLButtonElement, on: boolean) => {
      el.classList.toggle('hidden', !on);
      if (!on) this.releaseAll(el);
    };
    show(this.btn.interact, !!c.interact);
    if (c.interact) {
      this.btn.interact.querySelector('.ic')!.textContent = c.interact.icon;
      this.btn.interact.querySelector('.lbl')!.textContent = c.interact.label;
      this.btn.interact.setAttribute('aria-label', c.interact.label);
    }
    show(this.btn.fly, !!c.fly);
    if (c.fly) {
      this.btn.fly.querySelector('.ic')!.textContent = c.fly.icon;
      this.btn.fly.querySelector('.lbl')!.textContent = c.fly.label;
      this.btn.fly.setAttribute('aria-label', c.fly.label);
    }
    this.btn.fly.classList.toggle('disabled', !!c.flyDisabled);
    if (c.flyDisabled) this.releaseAll(this.btn.fly);
    show(this.btn.call, c.call);
    this.btn.interact.classList.toggle('pulse', c.pulseInteract);
    this.btn.fly.classList.toggle('pulse', c.pulseFly);
    this.root.classList.toggle('flying', c.mode === 'fly');
    this.root.classList.toggle('busy', c.mode === 'busy');
    if (c.mode !== 'fly') for (const b of [this.btn.up, this.btn.down, this.btn.boost]) this.releaseAll(b);
  }

  setVisible(v: boolean): void {
    this.root.classList.toggle('hidden', !v);
    if (!v) {
      this.joyId = null;
      this.lookId = null;
      this.joyBase.classList.add('hidden');
      this.releaseAll();
      for (const set of Object.values(this.holds)) set.clear();
    }
  }
}
