/** How each dragon enjoys a fish: its own little routine, sparkle and a line for the first time. */
import type { DragonId } from '../interaction/IslandQuest';
import type { DragonAction } from './actions';
import type { PuffKind } from '../world/Puffs';

export interface FeedReaction {
  /** The eating itself (most dragons 'eat'; some show off). */
  first: DragonAction;
  /** What comes right after. */
  then: DragonAction | null;
  puff: PuffKind | null;
  /** Fish stays in the mouth until then (seconds). */
  fishFor: number;
}

export const FEED_REACTIONS: Record<DragonId, FeedReaction> = {
  // Węgielek tosses it up and catches it.
  wegielek: { first: 'toss', then: 'hop', puff: 'sparkle', fishFor: 0.8 },
  // Kropka purrs with her eyes closed.
  kropka: { first: 'eat', then: 'nuzzle', puff: 'hearts', fishFor: 1.1 },
  // Pestka gobbles it and sniffs around for more.
  pestka: { first: 'eat', then: 'sniff', puff: null, fishFor: 1.1 },
  // Kropelka splashes about happily.
  kropelka: { first: 'eat', then: 'hop', puff: 'splash', fishFor: 1.1 },
  // Wicherek flutters his little wings.
  wicherek: { first: 'eat', then: 'flutter', puff: 'sparkle', fishFor: 1.1 },
  // Śpioszek yawns: a full tummy makes him sleepy.
  spioszek: { first: 'eat', then: 'yawn', puff: null, fishFor: 1.1 },
  // Perełka bows gracefully to say thank you.
  perelka: { first: 'eat', then: 'bow', puff: 'hearts', fishFor: 1.1 },
  // Bursztyn: one snap and it's gone, then a proud flutter.
  bursztyn: { first: 'toss', then: 'flutter', puff: 'sparkle', fishFor: 0.8 },
};
