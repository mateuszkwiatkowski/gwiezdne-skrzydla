import type { InputState } from './InputState';

/**
 * Desktop controls: WASD/arrows to move, mouse drag (or pointer lock) to look,
 * Space up/jump, C/Ctrl down, Shift faster, E interact, F fly/land, Q call, Esc pause.
 */
export class KeyboardMouse {
  private keys = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  enabled = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private state: InputState,
  ) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    // Esc works in the pause too (closes a panel, or goes back to the game).
    if (e.code === 'Escape') {
      this.state.pause = true;
      return;
    }
    if (!this.enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (e.repeat) return;
    this.keys.add(e.code);
    switch (e.code) {
      case 'KeyE':
      case 'Enter':
        this.state.interact = true;
        break;
      case 'KeyF':
        this.state.fly = true;
        break;
      case 'KeyQ':
        this.state.call = true;
        break;
      case 'Space':
        this.state.jump = true;
        e.preventDefault();
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.enabled || !this.dragging) return;
    const w = Math.max(1, window.innerWidth);
    this.state.lookX += (e.clientX - this.lastX) / w;
    this.state.lookY += (e.clientY - this.lastY) / w;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  /** Merge held keys into the state. Touch input may add on top. */
  poll(): void {
    const k = this.keys;
    const s = this.state;
    if (!this.enabled) return;
    let x = 0;
    let y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (x !== 0 || y !== 0) {
      s.moveX = x;
      s.moveY = y;
    }
    s.up ||= k.has('Space');
    s.down ||= k.has('KeyC') || k.has('ControlLeft') || k.has('ControlRight');
    s.boost ||= k.has('ShiftLeft') || k.has('ShiftRight');
    s.interactHeld ||= k.has('KeyE') || k.has('Enter');
    s.looking ||= this.dragging;
  }

  get canvasEl(): HTMLCanvasElement {
    return this.canvas;
  }
}
