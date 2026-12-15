import { clearEdges, createInputState, type InputState } from './InputState';
import { KeyboardMouse } from './KeyboardMouse';
import { TouchControls } from './TouchControls';

/** Aggregates all input sources into one `InputState` per frame. */
export class InputManager {
  readonly state: InputState = createInputState();
  readonly keyboard: KeyboardMouse;
  readonly touch: TouchControls;
  sensitivity = 1;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement, isTouch: boolean) {
    this.keyboard = new KeyboardMouse(canvas, this.state);
    this.touch = new TouchControls(uiRoot, this.state, isTouch);
  }

  /** Call at the start of a frame. */
  poll(): InputState {
    const s = this.state;
    s.moveX = 0;
    s.moveY = 0;
    s.up = false;
    s.down = false;
    s.boost = false;
    s.looking = false;
    s.interactHeld = false;
    this.keyboard.poll();
    this.touch.poll();
    const len = Math.hypot(s.moveX, s.moveY);
    if (len > 1) {
      s.moveX /= len;
      s.moveY /= len;
    }
    s.lookX *= this.sensitivity;
    s.lookY *= this.sensitivity;
    return s;
  }

  /** Call at the end of a frame. */
  endFrame(): void {
    clearEdges(this.state);
  }

  setEnabled(on: boolean): void {
    this.keyboard.enabled = on;
    this.touch.setVisible(on);
    if (!on) {
      clearEdges(this.state);
    }
  }
}
