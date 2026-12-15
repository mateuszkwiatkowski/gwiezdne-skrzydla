/**
 * The first-meeting story as a small state machine. Pure logic: it reads distances and button
 * presses and says what the dragon should feel and which hint to show. Nothing can fail;
 * walking away just pauses the story.
 */

export type TamingStage =
  | 'approach' // walk up slowly
  | 'reach' // hold out a hand
  | 'bonding' // short cutscene: the dragon touches the hand
  | 'pet' // stroke the dragon
  | 'petting' // stroke animation playing
  | 'fish' // find a fish
  | 'feed' // give the fish
  | 'eating' // the dragon eats
  | 'friends' // "Lećmy razem!"
  | 'done';

export type HintKey =
  | 'approach'
  | 'slowly'
  | 'reach'
  | 'pet'
  | 'findFish'
  | 'giveFish'
  | 'fly'
  | null;

export interface TamingInput {
  dt: number;
  dist: number; // The girl to dragon (m)
  speed: number; // The girl's speed (m/s)
  interact: boolean; // edge
  carryingFish: boolean;
}

export interface TamingFeel {
  stance: 'lie' | 'sit' | 'stand';
  mood: number;
  shy: number;
  curious: boolean;
  watch: boolean; // look at the girl
  eyesClosed: boolean;
  purr: number;
  reach: number;
  follow: boolean; // walk towards the girl
}

export type TamingEvent = 'startle' | 'reachStart' | 'touch' | 'pet' | 'wantsFish' | 'feed' | 'friends' | 'curious';

export const BONDING_TIME = 4.2;
export const PETTING_TIME = 2.6;
export const EATING_TIME = 3.0;
export const SLOW_RADIUS = 13;
export const SLOW_CAP = 2.4;
export const REACH_DIST = 3.4;

export class Taming {
  stage: TamingStage = 'approach';
  /** 0..1 how comfortable the dragon is (only affects body language). */
  trust = 0;
  private timer = 0;
  private startleCooldown = 0;
  private curiousTimer = 2;
  readonly events: TamingEvent[] = [];
  pets = 0;

  constructor(stage: TamingStage = 'approach') {
    this.stage = stage;
  }

  get tamed(): boolean {
    return this.stage === 'friends' || this.stage === 'done';
  }

  /** Speed limit for the girl near the shy dragon (makes "approach slowly" happen naturally). */
  speedCap(dist: number): number {
    if (this.stage !== 'approach' && this.stage !== 'reach') return Infinity;
    return dist < SLOW_RADIUS ? SLOW_CAP : Infinity;
  }

  update(i: TamingInput): void {
    this.events.length = 0;
    this.timer += i.dt;
    this.startleCooldown -= i.dt;
    switch (this.stage) {
      case 'approach': {
        if (i.dist < SLOW_RADIUS + 3 && i.speed > SLOW_CAP + 0.6 && this.startleCooldown <= 0) {
          this.events.push('startle');
          this.startleCooldown = 4;
          this.trust = Math.max(0, this.trust - 0.2);
        }
        if (i.dist < 22) this.trust = Math.min(1, this.trust + i.dt * (i.speed < SLOW_CAP + 0.3 ? 0.12 : 0.02));
        this.curiousTimer -= i.dt;
        if (i.dist < 20 && this.curiousTimer <= 0) {
          this.events.push('curious');
          this.curiousTimer = 4 + Math.random() * 3;
        }
        if (i.dist < REACH_DIST) this.go('reach');
        break;
      }
      case 'reach':
        if (i.dist > REACH_DIST + 2.5) this.go('approach');
        else if (i.interact) {
          this.events.push('reachStart');
          this.go('bonding');
        }
        break;
      case 'bonding':
        if (this.timer > BONDING_TIME * 0.55 && !this.flag('touched')) this.events.push('touch');
        if (this.timer > BONDING_TIME) {
          this.trust = 1;
          this.go('pet');
        }
        break;
      case 'pet':
        if (i.interact && i.dist < REACH_DIST + 1.5) {
          this.pets++;
          this.events.push('pet');
          this.go('petting');
        }
        break;
      case 'petting':
        if (this.timer > PETTING_TIME) {
          this.events.push('wantsFish');
          this.go(i.carryingFish ? 'feed' : 'fish');
        }
        break;
      case 'fish':
        if (i.carryingFish) this.go('feed');
        break;
      case 'feed':
        if (!i.carryingFish) this.go('fish');
        else if (i.interact && i.dist < REACH_DIST + 1.5) {
          this.events.push('feed');
          this.go('eating');
        }
        break;
      case 'eating':
        if (this.timer > EATING_TIME) {
          this.events.push('friends');
          this.go('friends');
        }
        break;
      case 'friends':
      case 'done':
        break;
    }
  }

  private fired = new Set<string>();
  private flag(name: string): boolean {
    const key = `${this.stage}:${name}`;
    if (this.fired.has(key)) return true;
    this.fired.add(key);
    return false;
  }

  private go(stage: TamingStage): void {
    this.stage = stage;
    this.timer = 0;
  }

  /** Called by the game once the first flight starts. */
  finish(): void {
    this.go('done');
  }

  get stageTime(): number {
    return this.timer;
  }

  hint(dist: number, speed: number): HintKey {
    switch (this.stage) {
      case 'approach':
        return dist < SLOW_RADIUS + 3 && speed > SLOW_CAP + 0.6 ? 'slowly' : 'approach';
      case 'reach':
        return 'reach';
      case 'pet':
        return 'pet';
      case 'fish':
        return 'findFish';
      case 'feed':
        return dist < REACH_DIST + 1.5 ? 'giveFish' : 'giveFish';
      case 'friends':
        return 'fly';
      default:
        return null;
    }
  }

  /** How the dragon should behave at this point of the story. */
  feel(dist: number): TamingFeel {
    const near = dist < 18;
    switch (this.stage) {
      case 'approach':
        return {
          stance: dist < 10 ? 'sit' : 'lie',
          mood: 0.2 + this.trust * 0.4,
          shy: Math.max(0, 0.6 - this.trust) * (near ? 1 : 0.3),
          curious: near,
          watch: dist < 30,
          eyesClosed: false,
          purr: 0,
          reach: 0,
          follow: false,
        };
      case 'reach':
        return { stance: 'sit', mood: 0.6, shy: 0.15, curious: true, watch: true, eyesClosed: false, purr: 0, reach: 0.2, follow: false };
      case 'bonding': {
        const t = this.timer / BONDING_TIME;
        return {
          stance: 'sit',
          mood: 0.6 + t * 0.4,
          shy: t < 0.3 ? 0.3 : 0,
          curious: t < 0.4,
          watch: true,
          eyesClosed: t > 0.55,
          purr: t > 0.55 ? 1 : 0,
          reach: t < 0.25 ? 0.2 : Math.min(1, (t - 0.25) * 3.5),
          follow: false,
        };
      }
      case 'pet':
        return { stance: 'sit', mood: 0.85, shy: 0, curious: false, watch: true, eyesClosed: false, purr: 0.3, reach: 0.2, follow: false };
      case 'petting':
        return { stance: 'sit', mood: 1, shy: 0, curious: false, watch: true, eyesClosed: true, purr: 1, reach: 0.5, follow: false };
      case 'fish':
      case 'feed':
        return { stance: 'stand', mood: 0.9, shy: 0, curious: false, watch: true, eyesClosed: false, purr: 0, reach: 0, follow: true };
      case 'eating':
        return { stance: 'stand', mood: 1, shy: 0, curious: false, watch: false, eyesClosed: false, purr: 0, reach: 0, follow: false };
      default:
        return { stance: 'stand', mood: 1, shy: 0, curious: false, watch: true, eyesClosed: false, purr: 0, reach: 0, follow: true };
    }
  }
}
