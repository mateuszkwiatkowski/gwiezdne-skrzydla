import type { Adventure } from './Adventure';
import { EggStory } from './EggStory';
import { HideSeek } from './HideSeek';
import { PhotoCamera } from './PhotoCamera';
import { RingFlight } from './RingFlight';
import { SantaFlyby } from './SantaFlyby';
import { SkyQuest } from './SkyQuest';
import { WeatherFun } from './WeatherFun';
import { WinterFun } from './WinterFun';
import { SeaFun } from './SeaFun';
import { TrickFun } from './TrickFun';
import { CareFun } from './CareFun';
import { DenFun } from './DenFun';
import { StarFun } from './StarFun';

/** Everything added after the island adventure, plugged into the adventure (see `Extras`). */
export function setupFun(a: Adventure) {
  return {
    // First: it sets up time, weather and season for the others.
    weather: a.extras.add(new WeatherFun(a)),
    sea: a.extras.add(new SeaFun(a)),
    tricks: a.extras.add(new TrickFun(a)),
    // Order matters for hints and the arrow: the sky first (only when close to it), then the rest.
    sky: a.extras.add(new SkyQuest(a)),
    // The girl's own present from Santa comes before the dragons' gifts.
    santa: a.extras.add(new SantaFlyby(a)),
    winter: a.extras.add(new WinterFun(a)),
    egg: a.extras.add(new EggStory(a)),
    care: a.extras.add(new CareFun(a)),
    den: a.extras.add(new DenFun(a)),
    stars: a.extras.add(new StarFun(a)),
    // Next to Wicherek his ring flight wins over hide-and-seek (offered anywhere near Węgielek).
    rings: a.extras.add(new RingFlight(a)),
    hideSeek: a.extras.add(new HideSeek(a)),
    photo: a.extras.add(new PhotoCamera(a)),
  };
}

export type Fun = ReturnType<typeof setupFun>;
