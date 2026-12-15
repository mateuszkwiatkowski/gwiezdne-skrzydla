import { Vector3 } from 'three';
import type { DragonActor } from '../dragon/DragonActor';
import { FEED_REACTIONS } from '../dragon/feedReactions';
import { T } from '../ui/strings';
import { fishMesh } from '../world/Props';
import type { Adventure } from './Adventure';
import type { DragonId } from './IslandQuest';
import { hatchDef } from './Quest';

const head = new Vector3();

/** The display name of a family dragon (names can be changed in the settings). */
export function dragonName(a: Adventure, id: DragonId): string {
  const s = a.d.save.data.settings;
  if (id === 'wegielek') return s.dragonName;
  if (id === 'perelka') return s.whiteName;
  if (id === 'bursztyn') return s.amberName;
  return hatchDef(id).name;
}

/** A fish in a dragon's mouth for the bite, gone after `seconds`. */
export function fishInMouth(a: Adventure, actor: DragonActor, scale: number, seconds: number): void {
  const f = fishMesh();
  f.scale.setScalar(scale);
  f.rotation.set(0, Math.PI / 2, 0);
  actor.mouth.add(f);
  a.later(seconds, () => f.removeFromParent());
}

/** Give a fish to a dragon: everyone enjoys it in their own way. */
export function feedDragon(a: Adventure, actor: DragonActor, id: DragonId, fishScale = 1): void {
  const { ui, world } = a.d;
  const first = !a.islands.quest.isFed(id);
  a.useFish(id);
  const r = FEED_REACTIONS[id];
  actor.play(r.first);
  fishInMouth(a, actor, fishScale, r.fishFor);
  const firstDur = r.first === 'toss' ? 1.6 : 2.8;
  a.later(firstDur, () => {
    if (r.then) actor.play(r.then);
    if (r.puff) world.puffs.emit(r.puff, actor.headPosition(head).add(new Vector3(0, 0.4 * actor.size, 0)));
  });
  if (first) {
    const name = dragonName(a, id);
    ui.toast('🐟', T.village.fedLine[id]?.(name) ?? T.village.fedFirst(name), T.village.fedFirst(name));
  }
}
