/**
 * Device-independent input snapshot. Keyboard/mouse and touch both write here;
 * gameplay only ever reads this.
 */
export interface InputState {
  /** Movement / steering, -1..1. moveY > 0 means forward (walk) or up (flight). */
  moveX: number;
  moveY: number;
  /** Camera look delta for this frame, in "screen fractions" (1 = full screen width). */
  lookX: number;
  lookY: number;
  /** True while the player is actively steering the camera. */
  looking: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
  /** Held state of the interaction button (used for "reach out the hand"). */
  interactHeld: boolean;
  // Edge-triggered actions, cleared every frame.
  interact: boolean;
  fly: boolean;
  call: boolean;
  jump: boolean;
  pause: boolean;
}

export function createInputState(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    looking: false,
    up: false,
    down: false,
    boost: false,
    interactHeld: false,
    interact: false,
    fly: false,
    call: false,
    jump: false,
    pause: false,
  };
}

export function clearEdges(s: InputState): void {
  s.interact = false;
  s.fly = false;
  s.call = false;
  s.jump = false;
  s.pause = false;
  s.lookX = 0;
  s.lookY = 0;
}
