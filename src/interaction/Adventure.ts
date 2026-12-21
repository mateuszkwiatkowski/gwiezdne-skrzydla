import { Group, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { CameraRig } from '../camera/CameraRig';
import { damp, dampAngle, smoothstep } from '../core/math';
import { Companion } from '../dragon/Companion';
import type { DragonActor } from '../dragon/DragonActor';
import type { Family } from '../dragon/Family';
import { FlightModel } from '../flight/FlightModel';
import type { LandingPath } from '../flight/Landing';
import type { InputManager } from '../input/InputManager';
import type { InputState } from '../input/InputState';
import type { HeroModel, HeroPose } from '../player/HeroModel';
import type { PlayerController } from '../player/PlayerController';
import type { SaveSystem } from '../save/SaveSystem';
import { T } from '../ui/strings';
import type { UI } from '../ui/UI';
import { POI } from '../world/island';
import { fishMesh } from '../world/Props';
import type { World } from '../world/World';
import { ActionButtons } from './ActionButtons';
import { Cutscenes } from './Cutscenes';
import { Discoveries } from './Discoveries';
import { wireDragonSounds } from './dragonSounds';
import { FlightScenes } from './FlightScenes';
import { Mounts } from './Mounts';
import { Extras, type Action } from './Extras';
import { setupFun, type Fun } from './fun';
import type { DragonId } from './IslandQuest';
import { IslandDirector } from './IslandDirector';
import { QuestDirector } from './QuestDirector';
import { Taming, type HintKey } from './Taming';
import { TamingScenes } from './TamingScenes';
import { Later } from './Later';

export type PlayMode =
  | 'intro'
  | 'walk'
  | 'bonding'
  | 'mounting'
  | 'takeoff'
  | 'fly'
  | 'landing'
  | 'dismount'
  | 'sunset'
  | 'arrive'
  | 'finale'
  | 'talk'
  | 'cave'
  | 'festival'
  | 'stars';

export interface AdventureDeps {
  world: World;
  hero: HeroModel;
  player: PlayerController;
  dragon: DragonActor;
  family: Family;
  camera: CameraRig;
  input: InputManager;
  audio: AudioEngine;
  ui: UI;
  save: SaveSystem;
}

/** What the ✋ button does right now (see `Action`). */
export type Context = Action | null;

const tmp = new Vector3();

/**
 * Game flow on the island. Owns the shared play state; the scenes (taming story, flight,
 * cutscenes) and the family quest live in their own modules and work on this state.
 */
export class Adventure {
  mode: PlayMode = 'walk';
  taming = new Taming();
  readonly flight = new FlightModel();
  private readonly timers = new Later();
  landing: LandingPath | null = null;
  readonly companion = new Companion();
  /** Seconds in the current mode. */
  t = 0;
  /** A fish in the girl's hand (from a story basket); the fisherman's fish are in `islands`. */
  handFish = false;
  readonly fish: Group;
  readonly pose: HeroPose = { walk: 0, speed: 0, reach: 0, pet: 0, carry: 0, ride: 0, wave: 0, jump: 0 };
  /** Seconds of "hands busy" (petting) in walk mode. */
  busy = 0;
  /** Seconds after landing before the next takeoff (so a second tap doesn't fly straight off). */
  flyRest = 0;
  autoWalk: { from: Vector3; to: Vector3; face: Vector3; t: number; dur: number } | null = null;
  readonly headPos = new Vector3();
  readonly heroHead = new Vector3();
  private handPos = new Vector3();
  context: Context = null;

  readonly tamingScenes: TamingScenes;
  readonly flightScenes: FlightScenes;
  readonly cutscenes: Cutscenes;
  readonly director: QuestDirector;
  readonly buttons: ActionButtons;
  readonly islands: IslandDirector;
  readonly discoveries = new Discoveries(this);
  readonly mounts = new Mounts(this);
  /** Winter, the egg, the sky islands, games and photos (see `Extras`). */
  readonly extras = new Extras();
  readonly fun: Fun;

  constructor(readonly d: AdventureDeps) {
    this.fish = fishMesh();
    this.fish.scale.setScalar(1.4);
    this.fish.rotation.set(0, 0, Math.PI / 2);
    this.fish.visible = false;
    d.hero.hand.add(this.fish);
    d.player.onStep = (sandy) => d.audio.step(sandy);
    wireDragonSounds(this);
    this.tamingScenes = new TamingScenes(this);
    this.flightScenes = new FlightScenes(this);
    this.cutscenes = new Cutscenes(this);
    this.director = new QuestDirector(this);
    this.buttons = new ActionButtons(this);
    this.islands = new IslandDirector(this);
    this.fun = setupFun(this);
  }

  // --- starting ------------------------------------------------------------------

  start(kind: 'new' | 'continue' | 'free'): void {
    const { save, player, dragon, camera } = this.d;
    const data = save.data;
    this.timers.clear();
    this.taming = new Taming(data.tamingStage);
    this.taming.pets = data.pets;
    this.handFish = false;
    this.fish.visible = false;
    this.landing = null;
    this.busy = 0;
    this.flyRest = 0;
    this.autoWalk = null;
    this.flightScenes.detachRider();
    this.mounts.reset();
    this.flight.simple = data.settings.simpleFlight;
    this.flight.sensitivity = data.settings.sensitivity;

    const restYaw = Math.atan2(POI.spawn[0] - POI.dragonRest[0], POI.spawn[1] - POI.dragonRest[1]);
    if (kind === 'continue' && data.player) player.place(data.player.x, data.player.z, data.player.yaw);
    else player.place(POI.spawn[0], POI.spawn[1], POI.spawnYaw);
    if (this.taming.tamed && data.dragon && kind === 'continue') dragon.place(data.dragon.x, data.dragon.z, data.dragon.yaw);
    else if (this.taming.tamed) dragon.place(player.position.x + 3, player.position.z - 3, player.yaw);
    else dragon.place(POI.dragonRest[0], POI.dragonRest[1], restYaw);
    dragon.intent.stance = this.taming.tamed ? 'sit' : 'lie';
    dragon.animator.targets.lie = this.taming.tamed ? 0 : 1;
    dragon.animator.targets.sit = this.taming.tamed ? 1 : 0;
    dragon.animator.snap();
    camera.setMode('walk', 0.01);
    camera.snapBehind(player.position, player.yaw);

    if (kind === 'free') {
      this.flightScenes.startFreeFlight();
    } else if (kind === 'new') {
      this.cutscenes.startIntro();
    } else {
      this.setMode('walk');
      this.d.audio.setMood(this.taming.tamed ? 'explore' : 'meet');
    }
    this.director.start();
    this.islands.start();
    this.extras.start();
  }

  setMode(m: PlayMode): void {
    this.mode = m;
    this.t = 0;
  }

  // --- per frame -------------------------------------------------------------------

  update(dt: number, input: InputState): void {
    this.t += dt;
    this.timers.update(dt);
    this.flyRest = Math.max(0, this.flyRest - dt);
    const { dragon, player, hero, camera } = this.d;
    dragon.headPosition(this.headPos);
    this.heroHead.copy(player.position).add(tmp.set(0, 1.0, 0));

    switch (this.mode) {
      case 'intro':
        this.cutscenes.updateIntro(dt, input);
        break;
      case 'walk':
        this.updateWalk(dt, input);
        break;
      case 'bonding':
        this.tamingScenes.updateBonding(dt);
        break;
      case 'sunset':
        this.cutscenes.updateSunset(dt);
        break;
      case 'finale':
        this.cutscenes.updateFinale(dt);
        break;
      case 'talk':
        this.islands.updateTalk(dt);
        break;
      case 'cave':
        this.islands.caves.updateScene(dt);
        break;
      case 'festival':
        this.islands.festival.update(dt);
        break;
      case 'stars':
        this.fun.stars.updateScene(dt);
        break;
      default:
        this.flightScenes.update(dt, input);
    }

    dragon.update(dt);
    this.director.update(dt);
    this.islands.update(dt);
    this.extras.update(dt);
    const riding = this.isRiding;
    this.pose.ride = damp(this.pose.ride, riding ? 1 : 0, 8, dt);
    this.pose.carry = damp(this.pose.carry, (this.offering || this.extras.holding) && !riding ? 1 : 0, 8, dt);
    this.fish.visible = this.offering && !riding;
    this.pose.jump = damp(this.pose.jump, player.grounded || riding ? 0 : 1, 10, dt);
    if (!riding) {
      hero.root.position.copy(player.position);
      hero.root.rotation.set(0, player.yaw, 0);
    }
    hero.update(dt, this.pose);
    camera.finish(dt);
    this.discoveries.update(dt);
    this.buttons.update();
  }

  /** Has a fish to give: in hand, or in the basket from the fisherman. */
  get carrying(): boolean {
    return this.handFish || this.islands.quest.hasFish;
  }

  /** Holding the fish out: always with a story fish, with basket fish only next to a hungry dragon. */
  get offering(): boolean {
    if (this.handFish) return true;
    return this.carrying && !!this.context?.feeds;
  }

  /** Give one fish to a dragon: the one in hand first, else one from the basket. */
  useFish(id: DragonId): void {
    if (this.handFish) {
      this.handFish = false;
      this.islands.quest.noteFed(id);
    } else this.islands.quest.feed(id);
  }

  get isRiding(): boolean {
    return (
      this.mode === 'takeoff' ||
      this.mode === 'fly' ||
      this.mode === 'landing' ||
      (this.mode === 'mounting' && this.t > 0.9) ||
      (this.mode === 'cave' && this.islands.caves.riding)
    );
  }

  get dragonName(): string {
    return this.d.save.data.settings.dragonName;
  }

  // --- walking -------------------------------------------------------------------

  /** Distance from the girl to the dragon's head (what she interacts with), on the ground plane. */
  distToDragon(): number {
    const p = this.d.player.position;
    const head = this.headPos;
    const q = this.d.dragon.position;
    return Math.min(Math.hypot(p.x - head.x, p.z - head.z), Math.hypot(p.x - q.x, p.z - q.z) + 0.6);
  }

  /** Move the girl along a short scripted step (to a dragon's face), or let the player walk. */
  stepPlayer(dt: number, input: InputState | null): void {
    const { player, camera } = this.d;
    if (this.autoWalk) {
      const a = this.autoWalk;
      a.t += dt;
      const k = smoothstep(0, 1, Math.min(1, a.t / a.dur));
      player.position.lerpVectors(a.from, a.to, k);
      player.position.y = this.d.world.hm.heightAt(player.position.x, player.position.z);
      player.yaw = dampAngle(player.yaw, Math.atan2(a.face.x - player.position.x, a.face.z - player.position.z), 8, dt);
      player.speed = a.t < a.dur ? a.from.distanceTo(a.to) / a.dur : 0;
      if (a.t >= a.dur) this.autoWalk = null;
    } else if (input) {
      player.update(dt, input, camera.viewYaw, this.busy <= 0);
    } else {
      player.speed = 0;
    }
  }

  private updateWalk(dt: number, input: InputState): void {
    const { player, camera, dragon, ui, save } = this.d;
    const dist = this.distToDragon();
    const tamedBefore = this.taming.tamed;
    player.speedCap = this.taming.speedCap(dist);
    this.busy = Math.max(0, this.busy - dt);
    this.stepPlayer(dt, input);
    camera.updateWalk(dt, input, player.position, player.yaw, player.speed > 0.3);
    this.walkPose(dt);

    this.context = this.buttons.computeContext(dist);
    const c = this.context;
    const pressed = input.interact && this.busy <= 0;
    // The taming story reads the tap itself; every other action runs on its own.
    const storyInteract = pressed && !!c?.story;

    if (!tamedBefore) {
      this.taming.update({ dt, dist, speed: player.speed, interact: storyInteract, carryingFish: this.carrying });
      this.tamingScenes.handleEvents();
      this.tamingScenes.applyFeel(dist);
    } else {
      this.companion.update(dt, dragon, player.position, player.yaw, player.speed, this.heroHead);
      this.mounts.update();
      if (input.call) {
        this.flightScenes.callDragon(dist);
        this.director.onCall();
      }
    }
    if (pressed && c && !c.story) c.run();
    if (this.mode !== 'walk') return;

    if (input.fly && this.canFly(dist)) {
      this.flightScenes.startMount();
      return;
    }
    if (this.director.wantsFinale && this.busy <= 0 && !this.autoWalk) {
      this.cutscenes.startFinale();
      return;
    }

    // Hints: the taming story first, then the family quest.
    const hintKey: HintKey = this.taming.tamed ? (this.taming.stage === 'friends' ? 'fly' : null) : this.taming.hint(dist, player.speed);
    const hints = save.data.settings.hints;
    ui.setHint(hints ? (hintKey ? T.hints[hintKey](this.dragonName) : this.currentHint()) : null);
    if (this.taming.stage === 'fish' || (this.taming.stage === 'feed' && !this.carrying)) this.tamingScenes.pointAtNearestBasket();
    else if (!this.director.wantsBasket) this.d.world.life.sparkleOn = false;

    if (player.grounded && this.t > 1) {
      // Underground the save remembers the cave mouth, so "Kontynuuj" starts in daylight.
      const safe = this.d.world.underground ? this.d.world.cave.mouthOut : player.lastSafe;
      save.data.player = { x: safe.x, z: safe.z, yaw: player.yaw };
      const dp = this.d.world.underground ? tmp.set(safe.x + 3, 0, safe.z - 2) : dragon.position;
      if (this.taming.tamed) save.data.dragon = { x: dp.x, z: dp.z, yaw: dragon.yaw };
      save.data.sky = this.d.world.env.snapshot();
      save.markDirty();
    }
  }

  walkPose(dt: number): void {
    const p = this.d.player;
    this.pose.walk = damp(this.pose.walk, p.speed > 0.15 ? 1 : 0, 8, dt);
    this.pose.speed = p.speed;
    this.pose.reach = damp(this.pose.reach, this.mode === 'bonding' ? 1 : 0, 5, dt);
    this.pose.pet = damp(this.pose.pet, this.busy > 0.3 ? 1 : 0, 6, dt);
    this.pose.wave = damp(this.pose.wave, 0, 4, dt);
  }

  /** Close enough to climb on Węgielek, Perełka or Bursztyn (see `Mounts`). */
  nearForFlight(dist: number): boolean {
    return this.mounts.inReach(dist);
  }

  canFly(dist: number): boolean {
    return this.nearForFlight(dist) && this.flyRest <= 0 && this.d.dragon.busy !== 'eat';
  }

  handWorld(): Vector3 {
    return this.d.hero.hand.getWorldPosition(this.handPos);
  }

  /** Do something a little later, on game time (waits during pause, dropped by a new adventure). */
  later(seconds: number, fn: () => void): void {
    this.timers.add(seconds, fn);
  }

  /** The line at the top: a game being played first, then the family, the islands, the rest. */
  currentHint(): string | null {
    return this.extras.playingHint() ?? this.director.hint() ?? this.islands.hint() ?? this.extras.hint();
  }

  discover(id: string): void {
    this.discoveries.discover(id);
  }

  /** Where the camera/shadows should focus. */
  get focus(): Vector3 {
    return this.isRiding ? this.d.dragon.position : this.d.player.position;
  }

  get speed01(): number {
    return this.mode === 'fly' ? this.flight.speed01 : 0;
  }
}
