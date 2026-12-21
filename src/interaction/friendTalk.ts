/**
 * What the girl's friend says now and then: a short, friendly hint that fits where they are and what
 * is still to do, in the right grammatical gender. Pure logic, unit tested.
 */
import { T } from '../ui/strings';
import type { Friend, IslandSnapshot } from './IslandQuest';

export type FriendPlace = 'village' | 'jungle' | 'mountains' | 'main' | 'sea' | 'cave';

export interface FriendTalkState {
  place: FriendPlace;
  flying: boolean;
  night: boolean;
  /** Something nearby worth pointing at. */
  near: 'cow' | 'marmot' | 'pig' | 'chicken' | null;
  islands: IslandSnapshot;
  /** Names to use (they can be changed in the settings). */
  amber: string;
  dragon: string;
  /** Newer things (optional, so older callers and tests keep working). */
  winter?: boolean;
  rainbow?: boolean;
  baby?: string | null;
  weather?: 'rain' | 'snow' | 'fog' | 'rainbow' | null;
  dawn?: boolean;
}

/** Every line that fits right now (most useful first). */
export function friendLines(f: Friend, s: FriendTalkState, L = T.friend): string[] {
  const q = s.islands;
  const out: string[] = [];
  // What's still to do comes first.
  if (q.lightCrystal && !q.festival) out.push(q.villageFound ? L.toLighthouse : L.showHome);
  if (!q.villageFound) out.push(L.villageHidden);
  if (q.villageFound && q.fish === 0 && !q.feast) out.push(L.riddles);
  if (q.fish > 0 && !q.feast) out.push(L.fishFor(s.amber));
  if (q.feast && !q.festival) out.push(L.feast);
  // The weather and the time of day.
  if (s.weather === 'rainbow') out.push(L.rainbow);
  if (s.weather === 'rain') out.push(L.rain(s.dragon));
  if (s.weather === 'snow') out.push(L.snow);
  if (s.weather === 'fog') out.push(L.fog);
  if (s.dawn) out.push(L.dawn(f.girl));
  // Newer adventures.
  if (s.winter) out.push(L.winter);
  if (s.rainbow === false && q.festival) out.push(L.skyIslands);
  if (s.baby) out.push(L.baby(s.baby));
  // Where we are.
  if (s.place === 'village') out.push(...L.village);
  if (s.place === 'cave') out.push(L.cave);
  if (s.place === 'jungle') out.push(L.jungle);
  if (s.place === 'mountains') out.push(L.mountains);
  if (s.place === 'main') out.push(L.main(s.dragon));
  if (s.place === 'sea' && s.flying) out.push(L.seaFast(f.girl));
  if (s.flying && s.place !== 'sea') out.push(L.flyLow(s.amber));
  if (s.night) out.push(L.night);
  if (s.near) out.push(L[s.near]);
  if (q.festival) out.push(L.bestFriend);
  out.push(L.found(f.girl));
  out.push(L.together);
  return out;
}

/** Pick one line: mostly the most useful one, sometimes something else, never the same twice in a row. */
export function pickFriendLine(f: Friend, s: FriendTalkState, last: string | null, r: () => number = Math.random): string {
  const lines = friendLines(f, s).filter((l) => l !== last);
  if (!lines.length) return last ?? '';
  return r() < 0.5 ? lines[0] : lines[Math.floor(r() * lines.length)];
}
