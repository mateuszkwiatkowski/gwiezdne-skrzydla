import { Vector3 } from 'three';
import { T } from '../ui/strings';
import { ALPINE } from '../world/alpine';
import { ALL_ZONES } from '../world/archipelago';
import type { Adventure, Context } from './Adventure';
import { AnimalPlay } from './AnimalPlay';
import { IslandAmbience } from './islandAmbience';
import { CaveScenes } from './CaveScenes';
import { Festival } from './Festival';
import { FriendCompanion } from './FriendCompanion';
import { IslandQuest, type Friend, type IslandEvent } from './IslandQuest';
import { PuzzleCoach } from './puzzles';
import type { Critter } from '../village/Critters';
import { endScene } from './scenes';

const threats: Vector3[] = [];
const VILLAGE_ZONE = ALL_ZONES.find((z) => z.id === 'village')!;
const JUNGLE_ZONE = ALL_ZONES.find((z) => z.id === 'jungle')!;

/**
 * "Wyspy za morzem": runs the village (fisherman, riddles, fish basket, animals and villagers),
 * the dragon feast, and hands the caves and the festival to their scenes.
 */
export class IslandDirector {
  quest = new IslandQuest();
  coach = new PuzzleCoach();
  private talkFace = new Vector3();
  private lastTime = 'day';
  private time = 0;
  readonly caves: CaveScenes;
  readonly friend: FriendCompanion;
  readonly festival: Festival;
  readonly animals: AnimalPlay;
  readonly ambience: IslandAmbience;

  constructor(private a: Adventure) {
    this.caves = new CaveScenes(a, this);
    this.friend = new FriendCompanion(a);
    this.festival = new Festival(a, this);
    this.animals = new AnimalPlay(a);
    this.ambience = new IslandAmbience(a);
  }

  private get d() {
    return this.a.d;
  }

  start(): void {
    const { save, world, ui, audio, camera } = this.d;
    world.critters.onSound = (s, at) => {
      const d = at.distanceTo(camera.position);
      if (d < 70) audio.islands?.animal(s, 0, 1 - d / 70);
    };
    this.quest = new IslandQuest(save.data.islands);
    this.coach = new PuzzleCoach(save.data.settings.puzzles, this.quest.s.puzzleLevel ?? undefined);
    this.coach.topics = save.data.settings.puzzleTopics;
    world.village.setLit(this.quest.s.lightCrystal, true);
    world.village.festival = false;
    world.villagers.festival = false;
    ui.setFish(this.quest.s.fish, false);
    this.caves.start();
    this.animals.stop();
    this.lastTime = world.timeOfDay;
    this.friend.setup(this.quest.friend(), this.quest.s.friendFreed);
  }

  /** The friend as shown to the player: the random pick, or the name a parent chose. */
  friendInfo(): Friend {
    const f = this.quest.friend();
    const n = this.d.save.data.settings.friendName;
    return n ? { girl: f.girl, name: n } : f;
  }

  /** Settings changed: the riddles' starting difficulty. */
  setDifficulty(): void {
    this.coach.setDifficulty(this.d.save.data.settings.puzzles);
    this.coach.topics = this.d.save.data.settings.puzzleTopics;
  }

  save(): void {
    this.quest.s.puzzleLevel = this.coach.level;
    this.d.save.data.islands = this.quest.snapshot();
    this.d.save.flush();
  }

  update(dt: number): void {
    this.time += dt;
    const { world, dragon, family, player, camera } = this.d;
    const a = this.a;
    threats.length = 0;
    threats.push(dragon.position);
    for (const m of family.flock.members) threats.push(m.actor.position);
    const hero = a.isRiding ? dragon.position : player.position;
    world.critters.night = world.timeOfDay === 'night';
    // A new morning: the rooster greets the dawn (or the day, when the parent skips to it).
    if (world.timeOfDay !== this.lastTime) {
      if (world.timeOfDay === 'dawn' || (world.timeOfDay === 'day' && this.lastTime !== 'dawn')) world.critters.crow();
      this.lastTime = world.timeOfDay;
    }
    world.critters.update(dt, this.time, camera.position, threats, hero);
    this.animals.update(dt);
    world.villagers.update(dt, this.time, player.position, camera.position, a.mode === 'talk');
    this.friend.update(dt);
    this.ambience.update(dt);

    // Finding the village: walking in, or flying low over it.
    if (!this.quest.s.villageFound) {
      const [vx, vz] = VILLAGE_ZONE.centre;
      const d = Math.hypot(hero.x - vx, hero.z - vz);
      const low = !a.isRiding || hero.y - world.hm.floorAt(hero.x, hero.z) < 70;
      if (d < VILLAGE_ZONE.radius * 0.85 && low) this.quest.findVillage();
    }
    this.festival.check();
    this.caves.checkWalkIn();
    if (a.mode !== 'festival') this.festival.applyAmbient();
    this.handle(this.quest.take());
  }

  private handle(events: IslandEvent[]): void {
    if (!events.length) return;
    const { ui, audio } = this.d;
    for (const e of events) {
      switch (e.kind) {
        case 'village':
          ui.toast('🏘️', T.village.found);
          audio.discover();
          this.a.later(1.8, () => this.d.world.critters.crow());
          this.ambience.ringBell(3);
          this.a.discover('village');
          break;
        case 'fish':
          ui.setFish(e.total, true);
          break;
        case 'fed':
          ui.setFish(this.quest.s.fish, true);
          break;
        case 'feast':
          ui.toast('🍽️', T.village.feast);
          audio.discover();
          break;
        default:
          break;
      }
    }
    this.save();
  }

  // --- the ✋ button -------------------------------------------------------------------

  /** A high five with the friend: only when nothing else is on offer (they always walk close by). */
  friendContext(p: Vector3): Context {
    if (this.d.world.underground || !this.friend.near(p)) return null;
    return { kind: 'highFive', icon: '🙌', label: T.cave.highFive, run: () => this.friend.giveHighFive() };
  }

  contextNear(p: Vector3): Context {
    const { world } = this.d;
    const cave = this.caves.contextNear(p);
    if (cave || world.underground) return cave;
    const f = world.villagers.fisherPos;
    if (Math.hypot(f.x - p.x, f.z - p.z) < 3.2) return { kind: 'fisher', icon: '💬', label: T.actions.talk, run: () => void this.talkToFisher() };
    const c = world.critters.nearest(p, 2.2);
    if (c) return { kind: 'animal', icon: '🤚', label: T.actions.petAnimal, run: () => this.petAnimal(c) };
    return null;
  }

  private petAnimal(c: Critter): void {
    this.d.world.critters.pet(c);
    const p = this.d.player;
    p.yaw = Math.atan2(c.root.position.x - p.position.x, c.root.position.z - p.position.z);
    this.a.busy = 1.6;
  }

  // --- talking with the fisherman ---------------------------------------------------------

  private async talkToFisher(): Promise<void> {
    const a = this.a;
    const { ui, save, input } = this.d;
    const q = this.quest;
    const F = T.fisher;
    const me = { icon: F.icon, name: F.name };
    this.talkFace.copy(this.d.world.villagers.fisherPos);
    a.setMode('talk');
    this.d.camera.setMode('cinematic', 1.2);
    input.setEnabled(false);
    ui.setHint(null);
    const amber = save.data.settings.amberName;
    const friend = this.friendInfo();
    let lines: string[];
    if (!q.s.metFisher) {
      lines = [...F.first, ...(q.s.friendFreed ? [] : F.friendLost(friend, amber))];
      q.s.metFisher = true;
      this.save();
    } else if (q.s.friendFreed) lines = F.thanks(friend);
    else lines = F.greet;
    for (;;) {
      const options = [
        { label: F.riddle, icon: '🧩', primary: true },
        { label: F.bye, icon: '👋' },
        ...(q.s.friendFreed ? [] : [{ label: F.story, icon: '💬' }]),
      ];
      const pick = await ui.talk.say(me, lines, options);
      if (pick === 0) {
        await ui.talk.riddles(me, this.coach, () => {
          q.reward();
          this.d.audio.sparkle();
        });
        this.save();
        break;
      }
      if (pick === 2) {
        lines = F.friendLost(friend, amber);
        continue;
      }
      break;
    }
    ui.talk.close();
    if (a.mode === 'talk') {
      endScene(a, { pitch: 0.25 });
    }
    if (!ui.pauseOpen) input.setEnabled(true);
  }

  /** While talking: everyone stands still; a side shot keeps both faces above the panel. */
  updateTalk(dt: number): void {
    const { player, camera } = this.d;
    this.a.stepPlayer(dt, null);
    const f = this.talkFace;
    const p = player.position;
    player.yaw = Math.atan2(f.x - p.x, f.z - p.z);
    const dx = f.x - p.x;
    const dz = f.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    const mx = (f.x + p.x) / 2;
    const mz = (f.z + p.z) / 2;
    const my = (f.y + p.y) / 2 + 1.3;
    camera.cinePos.set(mx - (dz / len) * 4.6 - (dx / len) * 1.2, my + 0.9, mz + (dx / len) * 4.6 - (dz / len) * 1.2);
    camera.cineLook.set(mx, my - 1.15, mz);
    camera.updateCinematic(dt);
    this.a.walkPose(dt);
  }

  // --- hints ---------------------------------------------------------------------------

  hint(): string | null {
    const a = this.a;
    const q = this.quest.s;
    if (this.d.world.underground) {
      if (!this.quest.allCrystals) return T.cave.inside(a.dragonName);
      if (!q.friendFreed) return T.cave.allAwake;
      if (!q.lightCrystal) return T.cave.toLight;
      return null;
    }
    if (q.lightCrystal && !q.festival) return q.villageFound ? T.cave.toVillage : T.cave.findVillage;
    const p = a.isRiding ? this.d.dragon.position : this.d.player.position;
    const inJungle = Math.hypot(p.x - JUNGLE_ZONE.centre[0], p.z - JUNGLE_ZONE.centre[1]) < JUNGLE_ZONE.radius + 60;
    if (inJungle && !this.quest.s.villageFound) return T.village.hint;
    if (this.quest.s.villageFound && !this.quest.s.metFisher && Math.hypot(p.x - VILLAGE_ZONE.centre[0], p.z - VILLAGE_ZONE.centre[1]) < 90)
      return T.village.fisherHint;
    const nearMountain = Math.hypot(p.x - ALPINE.centre[0], p.z - ALPINE.centre[1]) < 380;
    if (a.isRiding && nearMountain && !q.lightCrystal && a.mode === 'fly') return T.cave.flyIn;
    if (q.metFisher && !q.friendFreed && nearMountain) return T.cave.hintMountain;
    return null;
  }
}
