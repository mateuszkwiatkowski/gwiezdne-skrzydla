import { T } from '../ui/strings';
import type { Adventure, Context } from './Adventure';

/** What the ✋ button means right now, and which on-screen buttons to show. */
export class ActionButtons {
  constructor(private a: Adventure) {}

  /** The ✋ action, in order of priority: the first thing on offer here wins. */
  computeContext(dist: number): Context {
    const a = this.a;
    const p = a.d.player.position;
    const { stage, tamed } = a.taming;
    const S = a.tamingScenes;
    const A = T.actions;
    if (a.busy > 0) return null;
    if (!a.carrying && this.activeBaskets().some((b) => Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 2.4)) {
      return { kind: 'takeFish', icon: '🐟', label: A.takeFish, run: () => S.takeFish() };
    }
    // Gifts, snowmen, the egg...: right here, before anything else.
    const extra = tamed && !a.isRiding ? a.extras.context(p) : null;
    if (extra) return extra;
    // Little dragons nearby come before Węgielek (he's big and always around).
    const kid = tamed ? a.director.contextNear(p, a.carrying, dist) : null;
    if (kid) return kid;
    const island = tamed ? a.islands.contextNear(p) : null;
    if (island) return island;
    if (a.carrying && (stage === 'feed' || tamed) && dist < 4.9) {
      return { kind: 'giveFish', icon: '🐟', label: A.giveFish, feeds: true, story: !tamed, run: () => S.feedFree() };
    }
    if (stage === 'reach') return { kind: 'reach', icon: '✋', label: A.reach, story: true, run: () => {} };
    if ((stage === 'pet' || tamed) && dist < 4.6) return { kind: 'pet', icon: '🤚', label: A.pet, story: !tamed, run: () => S.petFree() };
    if (tamed && a.d.world.props.cliffViewpoint.distanceTo(p) < 9 && a.d.world.timeOfDay !== 'sunset') {
      return { kind: 'sunset', icon: '🌅', label: A.sunset, run: () => a.cutscenes.startSunset() };
    }
    // Last: the friend always walks next to the girl, so a high five mustn't hide anything else.
    return tamed ? a.islands.friendContext(p) : null;
  }

  /**
   * Free fish baskets are only there while the story needs them: on the beach until Węgielek
   * is tamed, in the valley until the hungry hatchling is fed. Otherwise fish come from the fisherman.
   */
  activeBaskets(): Array<{ pos: { x: number; z: number } }> {
    const a = this.a;
    const B = a.d.world.props.baskets;
    const out = [];
    if (!a.taming.tamed) out.push(B[0]);
    else if (!a.director.isFound('pestka')) out.push(B[3]);
    return out;
  }

  private showBaskets(): void {
    const active = this.activeBaskets();
    for (const b of this.a.d.world.props.baskets) b.mesh.visible = active.includes(b);
  }

  update(): void {
    const a = this.a;
    this.showBaskets();
    const tc = a.d.input.touch;
    const dist = a.distToDragon();
    const m = a.mode;
    a.d.ui.photo.setVisible(a.taming.tamed && (m === 'walk' || m === 'fly'));
    if (m === 'fly') {
      const cave = a.islands.caves.flyInOffered;
      const fly = cave ? { icon: '💎', label: T.cave.enter } : { icon: '🛬', label: T.actions.land };
      const trick = { icon: '✨', label: T.fun.tricks.button };
      tc.setContext({ mode: 'fly', interact: trick, fly, call: false, pulseInteract: a.d.save.data.fun.tricks === 0, pulseFly: a.director.wantsFinale || cave });
      return;
    }
    if (m === 'landing' || m === 'dismount') {
      // The landing button stays put, greyed out, so it's clear the tap worked.
      tc.setContext({ mode: 'busy', interact: null, fly: { icon: '🛬', label: T.flight.landing }, flyDisabled: true, call: false, pulseInteract: false, pulseFly: false });
      return;
    }
    if (m !== 'walk') {
      tc.setContext({ mode: 'busy', interact: null, fly: null, call: false, pulseInteract: false, pulseFly: false });
      return;
    }
    const c = a.context;
    const interact = c ? { icon: c.icon, label: c.label } : null;
    const canFly = a.canFly(dist);
    const resting = !canFly && a.flyRest > 0 && a.nearForFlight(dist);
    const stage = a.taming.stage;
    tc.setContext({
      mode: 'walk',
      interact,
      fly: canFly || resting ? { icon: a.mounts.icon, label: T.actions.fly } : null,
      flyDisabled: resting,
      call: a.taming.tamed && (dist > 10 || a.director.callWakes),
      pulseInteract: (!a.taming.tamed && !!c && stage !== 'approach') || !!c?.pulse,
      pulseFly: canFly && (stage === 'friends' || a.director.wantsTakeoff),
    });
  }
}
