import type { DragonActor } from '../dragon/DragonActor';
import { FLIGHT_STYLES, type MountId } from '../flight/FlightModel';
import type { Adventure } from './Adventure';
import { T } from '../ui/strings';

/** Button icon for each dragon the girl can fly on. */
const MOUNT_ICONS: Record<MountId, string> = { wegielek: '🐉', perelka: '🤍', bursztyn: '🧡' };

/**
 * Which dragon the girl can climb on: Węgielek always (once tamed), Perełka once she's home with
 * the family, Bursztyn once the friend is back. The nearest one within reach wins.
 */
export class Mounts {
  private near = false;
  /** The dragon the 🐉 button would take off on right now. */
  choice: MountId = 'wegielek';
  /** Mounts already tried (first ride on each one gets a little greeting). */
  private greeted = new Set<MountId>(['wegielek']);

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  /** Distance from the girl to the nearest rideable dragon (`leaderDist` is the leader's, by its head). */
  nearest(leaderDist: number): number {
    const { family, player } = this.d;
    let best = leaderDist;
    this.choice = family.mount;
    const p = player.position;
    const others: DragonActor[] = [];
    if (family.whiteMode === 'home') others.push(family.white);
    if (this.a.islands.friend.state === 'with') others.push(family.amber);
    for (const o of others) {
      if (o.flying || !o.root.visible) continue;
      const d = Math.hypot(o.position.x - p.x, o.position.z - p.z) + 0.6;
      if (d < best) {
        best = d;
        const id = family.idOf(o);
        this.choice = id === 'perelka' || id === 'bursztyn' || id === 'wegielek' ? id : family.mount;
      }
    }
    return best;
  }

  /** Close enough to climb on (a little more room to leave than to arrive, so the button doesn't flicker). */
  inReach(leaderDist: number): boolean {
    const dist = this.nearest(leaderDist);
    this.near = dist < (this.near ? 8.5 : 7);
    return this.a.taming.tamed && this.near && !this.d.world.underground;
  }

  get icon(): string {
    return MOUNT_ICONS[this.choice];
  }

  /** Climb on the chosen dragon: the leader takes on its look (see `Family.wear`). */
  wearChoice(): void {
    const { family, dragon, ui, save } = this.d;
    const id = this.choice;
    family.wear(id, dragon);
    this.a.flight.style = FLIGHT_STYLES[id];
    if (!this.greeted.has(id)) {
      this.greeted.add(id);
      const s = save.data.settings;
      const name = id === 'perelka' ? s.whiteName : s.amberName;
      ui.toast(MOUNT_ICONS[id], T.fun.mounts[id === 'perelka' ? 'perelka' : 'bursztyn'](name));
    }
  }

  /** Back on the ground: quietly turn the leader back into Węgielek once everyone stands still. */
  update(): void {
    const { family, dragon } = this.d;
    if (family.mount !== 'wegielek' && this.a.mode === 'walk' && this.a.t > 1.5) family.restore(dragon, false);
  }

  /** New game, menu, a scene behind a fade: Węgielek again at once. */
  reset(): void {
    this.d.family.restore(this.d.dragon, true);
    this.a.flight.style = FLIGHT_STYLES.wegielek;
  }
}
