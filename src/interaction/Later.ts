/**
 * Small delayed actions ("a moment later, show this") that run on game time: they wait while the game
 * is paused and are dropped when a new adventure starts (unlike setTimeout).
 */
export class Later {
  private list: { t: number; fn: () => void }[] = [];

  add(seconds: number, fn: () => void): void {
    this.list.push({ t: seconds, fn });
  }

  update(dt: number): void {
    if (!this.list.length) return;
    const due: (() => void)[] = [];
    this.list = this.list.filter((e) => {
      e.t -= dt;
      if (e.t > 0) return true;
      due.push(e.fn);
      return false;
    });
    for (const fn of due) fn();
  }

  clear(): void {
    this.list = [];
  }
}
