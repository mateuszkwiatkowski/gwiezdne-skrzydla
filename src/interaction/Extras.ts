import type { Vector3 } from 'three';
import type { FunSnapshot } from '../save/fun';
import type { Adventure } from './Adventure';

/**
 * What the ✋ button does right now: its icon and label, and what happens on a tap. Every action
 * (the taming story, little dragons, islands, caves, extras) is one of these.
 */
export interface Action {
  /** A short id ('pet', 'fisher', 'extra'...): for tests and debugging, never for dispatch. */
  kind: string;
  icon: string;
  label: string;
  run: () => void;
  /** The button pulses to draw the eye. */
  pulse?: boolean;
  /** The girl holds out a fish for this one. */
  feeds?: boolean;
  /** A step of the taming story: `Taming` handles the tap (and `run` is not called). */
  story?: boolean;
}

/** An extra's action (gift, snowman, egg, feather, game, photo...). */
export type ExtraContext = Action & { kind: 'extra' };

export interface GuideTarget {
  pos: Vector3;
  icon: string;
  /** No light pillar at the target (it's moving in the sky). */
  noBeacon?: boolean;
}

/**
 * One of the things added after the island adventure. Each lives in its own module and plugs in
 * here: per-frame update, the ✋ button near something, the guide arrow, a hint, and starting over.
 */
export interface Extra {
  /** New adventure, continue or free flight: rebuild from the save. */
  start(): void;
  update(dt: number): void;
  /** Something to do right here (the girl at `p`, on foot). */
  context?(p: Vector3): ExtraContext | null;
  /** Where the arrow points when nothing more important is going on. */
  guide?(): GuideTarget | null;
  /** Where the arrow points when nothing at all is going on (far-away goals). */
  farGuide?(): GuideTarget | null;
  /** A line for the hint at the top, when nothing more important is going on. */
  hint?(): string | null;
  /** A game is going on: its hint and arrow come before everything else. */
  readonly playing?: boolean;
  /** The girl holds something in her hands (a gift, the egg). */
  readonly holding?: boolean;
}

export class Extras {
  readonly list: Extra[] = [];

  add<T extends Extra>(e: T): T {
    this.list.push(e);
    return e;
  }

  start(): void {
    for (const e of this.list) e.start();
  }

  update(dt: number): void {
    for (const e of this.list) e.update(dt);
  }

  context(p: Vector3): ExtraContext | null {
    for (const e of this.list) {
      const c = e.context?.(p);
      if (c) return c;
    }
    return null;
  }

  /** Games being played first, then the rest in the order they were added. */
  private get ordered(): Extra[] {
    return [...this.list.filter((e) => e.playing), ...this.list.filter((e) => !e.playing)];
  }

  /** The arrow of a game being played right now (it wins over every other goal). */
  playingGuide(): GuideTarget | null {
    for (const e of this.list) if (e.playing) {
      const g = e.guide?.();
      if (g) return g;
    }
    return null;
  }

  guide(): GuideTarget | null {
    for (const e of this.ordered) {
      const g = e.guide?.();
      if (g) return g;
    }
    for (const e of this.list) {
      const g = e.farGuide?.();
      if (g) return g;
    }
    return null;
  }

  /** The hint of a game being played right now (it wins over every other hint). */
  playingHint(): string | null {
    for (const e of this.list) if (e.playing) {
      const h = e.hint?.();
      if (h) return h;
    }
    return null;
  }

  hint(): string | null {
    for (const e of this.ordered) {
      const h = e.hint?.();
      if (h) return h;
    }
    return null;
  }

  get holding(): boolean {
    return this.list.some((e) => e.holding);
  }
}

/** The nearest of some places, as an arrow target (null if there are none). */
export function nearestGuide(from: Vector3, places: Iterable<Vector3>, icon: string): GuideTarget | null {
  let best: Vector3 | null = null;
  let bd = Infinity;
  for (const p of places) {
    const d = p.distanceTo(from);
    if (d < bd) [best, bd] = [p, d];
  }
  return best ? { pos: best, icon } : null;
}

type FunCounter = { [K in keyof FunSnapshot]: FunSnapshot[K] extends number ? K : never }[keyof FunSnapshot];

/** A game won or a thing made: count it in the album, note the discovery, save right away. */
export function countDone(a: Adventure, counter: FunCounter, discovery: string): void {
  const { save } = a.d;
  save.data.fun[counter]++;
  a.discover(discovery);
  save.flush();
}
