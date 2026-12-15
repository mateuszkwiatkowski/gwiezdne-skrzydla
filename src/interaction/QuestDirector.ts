import { Vector3 } from 'three';
import { angleDiff } from '../core/math';
import type { DragonActor } from '../dragon/DragonActor';
import { PALETTES } from '../dragon/DragonMaterials';
import { T } from '../ui/strings';
import type { AlbumData } from '../ui/Album';
import { POI } from '../world/island';
import { SHARD_COUNT } from '../world/Shards';
import type { Adventure, Context } from './Adventure';
import type { GuideTarget } from './Extras';
import { feedDragon } from './feeding';
import type { DragonId } from './IslandQuest';
import { islandAlbum, islandGuide } from './islandGuide';
import { hatchDef, HATCHLINGS, Quest, type HatchAction, type HatchId, type QuestEvent } from './Quest';

const head = new Vector3();

/** Runs "Rodzina Węgielka": hiding hatchlings, Perełka, star shards, hints and the guide arrow. */
export class QuestDirector {
  quest = new Quest(SHARD_COUNT);
  private hintTimer = 0;
  private tempHint: { text: string; t: number } | null = null;
  private prevLeader = new Vector3();
  private leaderSpeed = 0;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  /** Quest is on once Węgielek is the girl's friend. */
  get active(): boolean {
    return this.a.taming.tamed;
  }

  start(): void {
    const { save, family, dragon, world } = this.d;
    this.quest = new Quest(SHARD_COUNT, save.data.quest);
    family.reset(this.quest, dragon);
    world.shards.setCollected(this.quest.shards);
    world.constellation.enabled = this.quest.allShards;
    this.prevLeader.copy(dragon.position);
    this.hintTimer = this.quest.introduced ? this.whereTime() : 0;
    this.tempHint = null;
  }

  /** Keep the family alive in the background of the main menu. */
  updateIdle(dt: number): void {
    const { family, dragon, camera } = this.d;
    family.update(dt, this.quest, dragon, this.a.heroHead, 0, camera.position);
  }

  update(dt: number): void {
    const a = this.a;
    const { family, dragon, world, camera, player } = this.d;
    const moved = dragon.position.distanceTo(this.prevLeader);
    this.prevLeader.copy(dragon.position);
    this.leaderSpeed += (Math.min(60, moved / Math.max(dt, 1e-3)) - this.leaderSpeed) * (1 - Math.exp(-6 * dt));
    family.update(dt, this.quest, dragon, a.heroHead, this.leaderSpeed, camera.position);
    this.hintTimer -= dt;
    if (this.tempHint && (this.tempHint.t -= dt) <= 0) this.tempHint = null;

    if (this.active) {
      const q = this.quest;
      const riding = a.isRiding;
      // Kropelka pops out from behind the waterfall when the girl comes by.
      const kro = family.hatch('kropelka');
      if (!q.isFound('kropelka')) {
        const viewer = riding ? dragon.position : player.position;
        const dd = Math.hypot(viewer.x - kro.home.x, viewer.z - kro.home.z);
        if (dd < (riding ? 45 : 16)) q.reveal('kropelka');
      }
      if (riding) {
        // Meeting Perełka in the sky.
        if (family.whiteMode === 'circling' && dragon.position.distanceTo(family.white.position) < 50) {
          family.greet();
          q.seeWhite();
        }
        const i = world.shards.touching(dragon.position);
        if (i >= 0) {
          q.collectShard(i);
          world.shards.collect(i);
        }
      }
      if (a.taming.stage === 'done' && !q.introduced && a.mode === 'walk') {
        q.introduced = true;
        this.d.ui.toast('🐉', T.quest.intro(a.dragonName));
        this.d.audio.curious();
        this.hintTimer = this.whereTime() + 4;
        this.save();
      }
      this.handle(q.take());
    }
    this.updateGuide();
  }

  /** Long enough to read where the next little dragon hides. */
  private whereTime(): number {
    const next = this.quest.next;
    return this.d.ui.readTime(next ? T.quest.where[next] : '') + 2;
  }

  private setTempHint(text: string): void {
    this.tempHint = { text, t: this.d.ui.readTime(text) + 1 };
  }

  private save(): void {
    this.d.save.data.quest = this.quest.snapshot();
    this.d.save.flush();
  }

  private handle(events: QuestEvent[]): void {
    if (!events.length) return;
    const { ui, audio, family, world, save } = this.d;
    for (const e of events) {
      switch (e.kind) {
        case 'found': {
          const def = hatchDef(e.id);
          const h = family.hatch(e.id);
          family.join(e.id, this.a.isRiding || e.id === 'kropelka');
          h.actor.play('hop');
          audio.discover();
          audio.happy();
          ui.toast(T.placeIcons[def.zone] ?? '🐉', T.quest.joined(def.name), T.quest.foundSub);
          this.hintTimer = this.whereTime();
          break;
        }
        case 'hungry':
          family.hatch(e.id).actor.play('sniff');
          audio.curious();
          this.setTempHint(T.quest.hungry(hatchDef(e.id).name));
          break;
        case 'brave':
          family.hatch(e.id).actor.play('hop');
          audio.happy();
          this.setTempHint(T.quest.brave(hatchDef(e.id).name, this.a.dragonName));
          break;
        case 'family':
          ui.toast('💛', T.quest.allFound);
          break;
        case 'whiteSeen':
          audio.discover();
          ui.toast('🤍', T.quest.whiteSeen(save.data.settings.whiteName));
          break;
        case 'shard':
          audio.sparkle();
          ui.counter(`⭐ ${e.total} / ${SHARD_COUNT}`);
          break;
        case 'allShards':
          world.constellation.enabled = true;
          audio.discover();
          ui.toast('✨', T.quest.allShards);
          break;
      }
    }
    this.save();
  }

  // --- interactions ----------------------------------------------------------------

  /** ✋ context for little dragons near the girl (`dist` is the girl to Węgielek's head). */
  contextNear(p: Vector3, carrying: boolean, dist: number): Context {
    const { family } = this.d;
    for (const h of family.hatchlings) {
      if (this.quest.isFound(h.id)) continue;
      h.actor.headPosition(head);
      if (Math.hypot(head.x - p.x, head.z - p.z) > 2.9) continue;
      const action = this.quest.action(h.id, carrying);
      if (action) {
        const id = h.id;
        return { kind: 'hatch', ...T.hatchActions[action], pulse: true, feeds: action === 'feed', run: () => this.meetHatchling(id, action) };
      }
    }
    let best: DragonActor | null = null;
    let bestD = Math.min(2.6, dist);
    for (const m of family.flock.members) {
      if (m.actor.flying) continue;
      m.actor.headPosition(head);
      const dd = Math.hypot(head.x - p.x, head.z - p.z);
      if (dd < bestD) {
        bestD = dd;
        best = m.actor;
      }
    }
    if (!best) return null;
    const kid = best;
    const id = carrying ? this.d.family.idOf(kid) : null;
    return id
      ? { kind: 'feedKid', icon: '🐟', label: T.actions.giveFish, feeds: true, run: () => this.touchKid(kid, id) }
      : { kind: 'petKid', icon: '🤚', label: T.actions.pet, run: () => this.touchKid(kid, null) };
  }

  /** A hidden little dragon: pet it, feed it, cheer it on or wake it, as the quest asks. */
  private meetHatchling(id: HatchId, action: Exclude<HatchAction, null>): void {
    const actor = this.d.family.hatch(id).actor;
    if (action === 'feed') feedDragon(this.a, actor, id);
    else {
      actor.play('nuzzle');
      this.d.audio.purr(1.8);
    }
    this.quest.interact(id, action === 'feed');
    this.faceAfterTouch(actor);
  }

  /** A little dragon already in the flock: a pat, or a fish when there is one. */
  private touchKid(actor: DragonActor, id: DragonId | null): void {
    if (id) feedDragon(this.a, actor, id);
    else {
      actor.play('nuzzle');
      this.d.audio.purr(1.6);
    }
    this.faceAfterTouch(actor);
  }

  private faceAfterTouch(actor: DragonActor): void {
    const { player } = this.d;
    this.a.busy = 1.8;
    actor.headPosition(head);
    player.yaw = Math.atan2(head.x - player.position.x, head.z - player.position.z);
  }

  /** The 📣 button also wakes the sleepy one. */
  onCall(): void {
    if (this.callWakes) this.quest.call('spioszek');
  }

  get callWakes(): boolean {
    if (this.quest.isFound('spioszek')) return false;
    const h = this.d.family.hatch('spioszek');
    return this.d.player.position.distanceTo(h.home) < 22;
  }

  onTakeoff(): void {
    const w = this.d.family.hatch('wicherek');
    if (this.quest.state.get('wicherek') === 'ready' && this.d.dragon.position.distanceTo(w.actor.position) < 80) this.quest.tookOffNear('wicherek');
  }

  get wantsTakeoff(): boolean {
    return this.quest.state.get('wicherek') === 'ready';
  }

  onLanded(): void {
    this.hintTimer = this.whereTime();
  }

  get wantsFinale(): boolean {
    return this.quest.finalePending;
  }

  finishFinale(): void {
    this.quest.finishFinale();
    this.save();
  }

  /** The hungry hatchling's basket sparkles while the girl has no fish. */
  get wantsBasket(): boolean {
    if (!this.active || this.quest.next !== 'pestka' || this.a.carrying) return false;
    const p = this.d.player.position;
    if (Math.hypot(p.x - POI.basketValley[0], p.z - POI.basketValley[1]) > 70) return false;
    const life = this.d.world.life;
    life.sparkleOn = true;
    life.sparkleTarget.set(POI.basketValley[0], this.d.world.hm.heightAt(POI.basketValley[0], POI.basketValley[1]), POI.basketValley[1]);
    return true;
  }

  // --- hints and the guide -----------------------------------------------------------

  hint(): string | null {
    if (!this.active) return null;
    if (this.tempHint) return this.tempHint.text;
    if (this.quest.finalePending && this.a.isRiding) return T.quest.landForFinale;
    if (this.hintTimer <= 0) return null;
    const next = this.quest.next;
    if (!next) return null;
    if (next === 'wicherek' && this.quest.state.get('wicherek') === 'ready') return T.quest.brave('Wicherek', this.a.dragonName);
    return T.quest.where[next];
  }

  private guideTarget(): GuideTarget | null {
    if (!this.active || this.a.taming.stage !== 'done') return null;
    if (this.a.mode !== 'walk' && this.a.mode !== 'fly') return null;
    const playing = this.a.extras.playingGuide();
    if (playing) return playing;
    const next = this.quest.next;
    if (!next) return islandGuide(this.a.islands, this.a) ?? this.a.extras.guide();
    const h = this.d.family.hatch(next);
    return { pos: h.home, icon: T.placeIcons[hatchDef(next).zone] ?? '✨' };
  }

  private updateGuide(): void {
    const { world, ui, camera } = this.d;
    const g = this.guideTarget();
    world.beacon.set(g && !g.noBeacon ? g.pos : null);
    if (!g) {
      ui.setGuide(null);
      return;
    }
    const viewer = this.a.focus;
    const dist = Math.hypot(g.pos.x - viewer.x, g.pos.z - viewer.z);
    if (dist < 25) {
      ui.setGuide(null);
      return;
    }
    const fwd = camera.viewYaw + Math.PI;
    const rel = angleDiff(fwd, Math.atan2(g.pos.x - viewer.x, g.pos.z - viewer.z));
    ui.setGuide({ angle: -rel, icon: g.icon });
  }

  /** Re-show the hint (tapping the guide arrow). */
  remind(): void {
    this.hintTimer = this.whereTime();
  }

  // --- album ------------------------------------------------------------------------

  album(): AlbumData {
    const s = this.d.save.data;
    return {
      dragonName: s.settings.dragonName,
      family: [
        ...HATCHLINGS.map((h) => ({
          name: h.name,
          palette: PALETTES[h.palette],
          found: this.quest.isFound(h.id),
          where: T.places[h.zone],
          icon: T.placeIcons[h.zone],
        })),
        {
          name: s.settings.whiteName,
          palette: PALETTES.pearl,
          found: this.quest.finale,
          seen: this.quest.whiteSeen,
          where: T.quest.whiteWhere,
          icon: '🤍',
          big: true,
        },
      ],
      shards: this.quest.shards.size,
      shardTotal: SHARD_COUNT,
      places: s.discoveries,
      islands: islandAlbum(this.a.islands, this.a),
    };
  }

  isFound(id: HatchId): boolean {
    return this.quest.isFound(id);
  }
}
