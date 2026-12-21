import { type Object3D, PerspectiveCamera, Vector3 } from 'three';
import { setPlayerName } from '../ui/polish';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGLB } from '../assets/loader';
import { AudioEngine } from '../audio/AudioEngine';
import { CameraRig } from '../camera/CameraRig';
import { DragonActor } from '../dragon/DragonActor';
import { applyDragonMaterials, type DragonPalette } from '../dragon/DragonMaterials';
import { Family } from '../dragon/Family';
import { DRAGON_RIG_CONFIG } from '../dragon/DragonRig';
import { buildPlaceholderDragon } from '../dragon/PlaceholderDragon';
import { installClickGuard, type ClickLogEntry } from '../input/clickGuard';
import { InputManager } from '../input/InputManager';
import { Adventure } from '../interaction/Adventure';
import { HeroModel } from '../player/HeroModel';
import { PlayerController } from '../player/PlayerController';
import { Renderer } from '../render/Renderer';
import { browserStorage, SaveSystem, type Settings } from '../save/SaveSystem';
import { T } from '../ui/strings';
import { UI } from '../ui/UI';
import { POI } from '../world/island';
import { World } from '../world/World';
import { debugCamera, debugState, debugView } from './debug';
import { funAlbum } from '../interaction/funAlbum';
import { snapshot } from '../render/snapshot';
import { Ambience } from '../audio/ambience';
import type { DeviceInfo } from './device';
import { resolveProfile, type QualityProfile } from './quality';
import { voice } from '../ui/Voice';
import { setLang } from '../ui/lang';

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export type GameState = 'loading' | 'menu' | 'playing' | 'paused' | 'viewer';

/** Bootstraps all systems, runs the loop and switches between menu, play and pause. */
export class Game {
  /** iOS speaks only after the first tap. */
  private voiceUnlocked = false;
  state: GameState = 'loading';
  /** Set when the dragon model failed to load and the stand-in is used. */
  placeholder = false;
  readonly camera: PerspectiveCamera;
  readonly save: SaveSystem;
  readonly audio = new AudioEngine();
  private ambience!: Ambience;
  readonly ui: UI;
  renderer!: Renderer;
  world!: World;
  input!: InputManager;
  dragon!: DragonActor;
  family!: Family;
  hero!: HeroModel;
  player!: PlayerController;
  rig!: CameraRig;
  adventure!: Adventure;
  profile: QualityProfile;
  private last = 0;
  private time = 0;
  private running = false;
  private contextLost = false;
  private menuAngle = 0;
  /** True while the menu fades into the game (a second tap must not start it again). */
  private starting = false;
  private clickLog: ClickLogEntry[];
  /** Frame-time stats for tests and the debug overlay. */
  readonly stats = { fps: 0, frames: 0, acc: 0 };

  constructor(
    private canvas: HTMLCanvasElement,
    private uiRoot: HTMLElement,
    readonly device: DeviceInfo,
  ) {
    this.clickLog = installClickGuard();
    this.save = new SaveSystem(browserStorage());
    this.profile = resolveProfile(this.save.data.settings.quality, device);
    this.camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.15, this.profile.drawDistance);
    this.ui = new UI(uiRoot, {
      onMenu: (a) => this.startPlay(a),
      onSettingsChange: (s) => this.applySettings(s),
      onResume: () => this.resume(),
      onPause: () => this.pause(),
      onMainMenu: () => this.toMenu(),
      onLanguage: (lang) => {
        this.save.flush();
        setLang(lang);
      },
      onExportSave: () => {
        this.save.flush();
        return this.save.exportText();
      },
      onImportSave: (text) => {
        const ok = this.save.importText(text);
        if (ok) {
          this.applySettings(this.save.data.settings);
          this.toMenu();
        }
        return ok;
      },
      onAnyGesture: () => {
        this.audio.unlock();
        if (!this.voiceUnlocked) {
          this.voiceUnlocked = true;
          voice.unlock();
        }
      },
      album: () => ({ ...this.adventure.director.album(), fun: funAlbum(this.adventure) }),
      onGuideTap: () => this.adventure?.director.remind(),
      onPhoto: () => this.adventure?.fun.photo.take(),
      sfx: {
        click: () => this.audio.click(),
        right: () => this.audio.discover(),
        wrong: () => this.audio.curious(),
      },
    });
    this.ui.setSettings(this.save.data.settings);
  }

  async init(): Promise<void> {
    const ui = this.ui;
    ui.setLoading(0.05);
    await nextFrame();
    this.renderer = new Renderer(this.canvas, this.profile, this.camera, {
      onContextLost: () => {
        this.contextLost = true;
        ui.toast('⏳', T.errors.contextLost);
      },
      onContextRestored: () => {
        this.contextLost = false;
        this.renderer.resize();
      },
    });
    ui.setLoading(0.12);
    await nextFrame();
    this.world = new World(this.renderer.gl, this.profile);
    this.renderer.setScene(this.world.scene);
    ui.setLoading(0.45);
    await nextFrame();

    // Dragon: the GLB if possible, otherwise a simple stand-in so the game still works.
    let model: Object3D;
    try {
      const gltf = await loadGLB(DRAGON_RIG_CONFIG.url, (p) => ui.setLoading(0.45 + p * 0.4));
      model = gltf.scene;
    } catch (e) {
      console.warn('Dragon model failed to load, using placeholder', e);
      model = buildPlaceholderDragon();
      this.placeholder = true;
    }
    // Every dragon shares the same rig; clone it before materials are swapped in.
    const source = model;
    const makeDragon = (palette: DragonPalette, size: number): DragonActor => {
      const m = this.placeholder ? buildPlaceholderDragon() : cloneSkinned(source);
      return new DragonActor(m, applyDragonMaterials(m, palette), this.world.hm, this.world.colliders, size);
    };
    this.family = new Family(this.world, makeDragon);
    this.dragon = new DragonActor(model, applyDragonMaterials(model), this.world.hm, this.world.colliders);
    this.world.scene.add(this.dragon.root);
    ui.setLoading(0.9);
    await nextFrame();

    this.hero = new HeroModel();
    this.world.scene.add(this.hero.root);
    this.player = new PlayerController(this.world.hm, this.world.colliders);
    this.rig = new CameraRig(this.camera, this.world.hm, this.world.colliders);
    this.input = new InputManager(this.canvas, this.uiRoot, this.device.touch);
    this.input.setEnabled(false);
    this.adventure = new Adventure({
      world: this.world,
      hero: this.hero,
      player: this.player,
      dragon: this.dragon,
      family: this.family,
      camera: this.rig,
      input: this.input,
      audio: this.audio,
      ui: this.ui,
      save: this.save,
    });
    this.applySettings(this.save.data.settings, true);
    this.ambience = new Ambience(this.world, this.audio);
    this.adventure.fun.photo.capture = () => {
      this.renderer.render(this.world.scene);
      return snapshot(this.canvas);
    };

    // Warm up shaders so the first frames of play don't stutter.
    this.setupMenuScene();
    this.renderer.gl.compile(this.world.scene, this.camera);
    ui.setLoading(1);
    await nextFrame();

    document.addEventListener('visibilitychange', () => {
      const hidden = document.hidden;
      this.audio.setHidden(hidden);
      if (hidden) {
        this.save.flush();
        if (this.state === 'playing') this.pause();
      }
    });
    window.addEventListener('pagehide', () => this.save.flush());

    if (this.save.lastResult === 'unavailable' || !browserStorage()) ui.toast('💾', T.errors.storageOff);
    if (this.placeholder) ui.toast('🐉', T.modelFallback);
    ui.hideLoading();
    this.toMenu();
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  // --- states ------------------------------------------------------------------

  private setupMenuScene(): void {
    const data = this.save.data;
    this.world.setUnderground(false);
    this.family.setUnderground(false, this.dragon);
    const tamed = data.tamed;
    this.player.place(POI.spawn[0], POI.spawn[1], POI.spawnYaw);
    this.hero.root.position.copy(this.player.position);
    this.hero.root.rotation.y = POI.spawnYaw;
    const restYaw = Math.atan2(POI.spawn[0] - POI.dragonRest[0], POI.spawn[1] - POI.dragonRest[1]);
    this.dragon.place(POI.dragonRest[0], POI.dragonRest[1], restYaw);
    this.dragon.intent.stance = tamed ? 'sit' : 'lie';
    this.dragon.intent.lookAt = null;
    this.dragon.intent.mood = tamed ? 0.9 : 0.4;
    this.rig.setMode('cinematic', 0.01);
    this.menuCamera(0, true);
    this.adventure.director.start();
  }

  private menuCamera(dt: number, snap = false): void {
    this.menuAngle += dt * 0.04;
    const c = this.dragon.position;
    const a = this.menuAngle + 2.4;
    this.rig.cinePos.set(c.x + Math.sin(a) * 15, c.y + 4.5, c.z + Math.cos(a) * 15);
    this.rig.cineLook.set(c.x, c.y + 1.4, c.z);
    this.rig.cineRate = 4;
    if (snap) this.rig.snapCinematic();
    else this.rig.updateCinematic(dt);
  }

  private toMenu(): void {
    this.save.flush();
    this.state = 'menu';
    this.input.setEnabled(false);
    this.ui.hidePause();
    this.ui.setLetterbox(false);
    this.ui.setHint(null);
    this.setupMenuScene();
    this.ui.showMenu({ canContinue: this.save.hasProgress, canFreeFly: this.save.data.flightUnlocked });
    this.audio.setMood('menu');
  }

  private async startPlay(kind: 'new' | 'continue' | 'free'): Promise<void> {
    if (this.starting || this.state !== 'menu') return;
    this.starting = true;
    try {
      this.audio.unlock();
      this.audio.click();
      await this.ui.fade(1, 0.5);
      if (kind === 'new') this.save.resetProgress();
      this.ui.hideMenu();
      this.adventure.start(kind);
      this.state = 'playing';
      this.input.setEnabled(true);
    } finally {
      this.starting = false;
    }
    await this.ui.fade(0, 0.8);
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.setEnabled(false);
    this.ui.showPause();
    this.save.flush();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.ui.hidePause();
    this.state = 'playing';
    this.input.setEnabled(true);
    this.last = performance.now();
  }

  // --- settings ----------------------------------------------------------------------

  applySettings(s: Settings, initial = false): void {
    const prevQuality = this.save.data.settings.quality;
    const prevTime = this.save.data.settings.timeOfDay;
    this.save.data.settings = { ...s };
    this.save.markDirty();
    this.ui.setSettings(s);
    setPlayerName(s.playerName);
    this.audio.setVolumes(s.musicVolume, s.sfxVolume, s.muted);
    if (!this.input) return;
    this.input.sensitivity = s.sensitivity;
    this.adventure.flight.simple = s.simpleFlight;
    this.adventure.flight.sensitivity = s.sensitivity;
    this.adventure.islands.setDifficulty();
    const env = this.world.env;
    env.weatherMode = s.weather;
    if (s.season !== env.seasonSetting) {
      env.seasonSetting = s.season;
      // A new season shows at once (snow, blossom...) when the parent picks it.
      if (!initial) this.world.settleEnvironment();
    }
    if (initial || s.timeOfDay !== prevTime) this.world.setTimeMode(s.timeOfDay, initial ? 0 : 2.5);
    if (!initial && s.quality !== prevQuality) {
      this.profile = resolveProfile(s.quality, this.device);
      this.renderer.setProfile(this.profile);
      this.world.setQuality(this.profile);
      this.camera.far = this.profile.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    if (initial) this.renderer.setProfile(this.profile);
    if (!initial) this.save.flush();
  }

  // --- loop ------------------------------------------------------------------------------

  private frame = (now: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(0.1, Math.max(0, raw));
    if (this.contextLost) return;
    this.stats.acc += raw;
    this.stats.frames++;
    if (this.stats.acc >= 1) {
      this.stats.fps = this.stats.frames / this.stats.acc;
      this.stats.acc = 0;
      this.stats.frames = 0;
    }
    this.time += dt;

    const input = this.input.poll();
    if (this.state === 'playing') {
      if (input.pause) {
        this.input.endFrame();
        this.pause();
        return;
      }
      this.adventure.update(dt, input);
      this.save.tick(dt);
      if (this.save.lastResult === 'full') {
        this.ui.toast('💾', T.errors.storageFull);
        this.save.lastResult = 'ok';
      }
    } else if (this.state === 'menu') {
      this.menuCamera(dt);
      this.dragon.update(dt);
      this.adventure.director.updateIdle(dt);
      this.hero.update(dt, { walk: 0, speed: 0, reach: 0, pet: 0, carry: 0, ride: 0, wave: 0, jump: 0 });
      this.rig.finish(dt);
    } else if (this.state === 'viewer') {
      this.dragon.update(dt);
      this.adventure.director.updateIdle(dt);
      this.rig.updateCinematic(dt);
      this.rig.finish(dt);
    } else if (this.state === 'paused' && input.pause) {
      if (!this.ui.back()) this.resume();
    }
    this.input.endFrame();

    // The clock and the weather only go on while playing.
    if (this.state !== 'playing') this.world.env.running = false;
    const focus = this.state === 'playing' ? this.adventure.focus : this.dragon.position;
    this.world.update(dt, this.time, this.camera.position, focus);
    const p = this.state === 'playing' ? this.adventure.focus : this.dragon.position;
    const flying = this.state === 'playing' && this.adventure.isRiding;
    this.ambience.update(dt, p, flying, flying ? this.adventure.speed01 : 0);
    this.renderer.setMood({ night: this.world.atmosphere.stars, underground: this.world.underground });
    this.renderer.render(this.world.scene);
    this.renderer.adapt(raw);
  };

  // --- test/debug handles (see debug.ts) ---------------------------------------------

  debugState(): Record<string, unknown> {
    return debugState(this);
  }

  /** Debug: freeze gameplay and look at the dragon from a fixed camera. */
  debugView(cam: [number, number, number], look: [number, number, number]): void {
    debugView(this, cam, look);
  }

  /** Debug: absolute camera placement for screenshots of the world. */
  debugCamera(pos: [number, number, number], look: [number, number, number]): void {
    debugCamera(this, pos, look);
  }

  /** The last clicks and taps: what they hit and what was really under the pointer (Cmd+Opt+K). */
  debugClicks(): ClickLogEntry[] {
    console.table(this.clickLog);
    return this.clickLog.slice();
  }

  /** For tests: move the girl somewhere instantly. */
  teleport(x: number, z: number): void {
    this.player.place(x, z, this.player.yaw);
    this.rig.snapBehind(this.player.position, this.player.yaw);
  }

  get v3(): typeof Vector3 {
    return Vector3;
  }
}
