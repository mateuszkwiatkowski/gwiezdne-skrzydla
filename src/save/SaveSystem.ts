import { cleanName } from '../core/text';
import { PACKS, T } from '../ui/strings';
/**
 * Local, versioned save data. No accounts, no network. Storage is injected so it can be tested.
 */
import type { QualityLevel } from '../core/quality';
import type { EnvSnapshot, TimeMode, WeatherMode } from '../world/Environment';
import type { Season } from '../world/season';
import { defaultFun, migrateFun, type FunSnapshot } from './fun';
import type { TextPace } from '../ui/readTime';
import type { TamingStage } from '../interaction/Taming';
import { defaultIslands, migrateIslands, type IslandSnapshot } from '../interaction/IslandQuest';
import type { Difficulty, PuzzleTopics } from '../interaction/puzzles';
import { HATCH_IDS, type HatchId, type QuestSnapshot } from '../interaction/Quest';

export const SAVE_KEY = 'gwiezdne-skrzydla/save';
/** Where saves lived when the game had a working title ("skrzydla-…/save"); read once, never deleted. */
const LEGACY_KEY = /^skrzydla-[\w-]+\/save$/;
export const SAVE_VERSION = 6;

export interface Settings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  quality: QualityLevel;
  sensitivity: number; // 0.5..1.5
  simpleFlight: boolean;
  hints: boolean;
  /** How long texts stay on screen: 'tap' = until tapped, for a beginner reader.
   *  Replaces `textPace`, whose timed 'slow' default turned out too quick, so old values are dropped. */
  textWait: TextPace;
  /** 'auto': the day goes by on its own; otherwise always that part of the day. */
  timeOfDay: TimeMode;
  /** Changing weather, or always fine. */
  weather: WeatherMode;
  /** Summer, winter, or by the calendar. */
  season: Season;
  dragonName: string;
  whiteName: string;
  /** The friend's dragon. */
  amberName: string;
  /** The friend's name chosen by a parent ('' = the name picked at random). */
  friendName: string;
  /** The player's name, used now and then by the people in the game ('' = no name). */
  playerName: string;
  /** Read hints, news and conversations aloud (the system's Polish voice, offline). */
  readAloud: boolean;
  /** How hard the fisherman's riddles start (they adapt by themselves). */
  puzzles: Difficulty;
  /** Numbers, letters, or both. */
  puzzleTopics: PuzzleTopics;
}

export interface SaveData {
  version: number;
  tamingStage: TamingStage;
  tamed: boolean;
  flightUnlocked: boolean;
  discoveries: string[];
  player: { x: number; z: number; yaw: number } | null;
  dragon: { x: number; z: number; yaw: number } | null;
  fishFed: number;
  pets: number;
  quest: QuestSnapshot;
  islands: IslandSnapshot;
  /** Winter, the egg, the sky islands, games and photos (v5). */
  fun: FunSnapshot;
  /** The clock and the game days played (v6). */
  sky: EnvSnapshot | null;
  settings: Settings;
  updatedAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  quality: 'auto',
  sensitivity: 1,
  simpleFlight: true,
  hints: true,
  textWait: 'tap',
  timeOfDay: 'auto',
  weather: 'live',
  season: 'auto',
  dragonName: T.names.wegielek,
  whiteName: T.names.perelka,
  amberName: T.names.bursztyn,
  friendName: '',
  playerName: '',
  readAloud: true,
  puzzles: 'normal',
  puzzleTopics: 'both',
};

export function defaultQuest(): QuestSnapshot {
  return { found: [], whiteSeen: false, introduced: false, finale: false, shards: [] };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    tamingStage: 'approach',
    tamed: false,
    flightUnlocked: false,
    discoveries: [],
    player: null,
    dragon: null,
    fishFed: 0,
    pets: 0,
    quest: defaultQuest(),
    islands: defaultIslands(),
    fun: defaultFun(),
    sky: null,
    settings: { ...DEFAULT_SETTINGS },
    updatedAt: 0,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

/** The newest save under an old working-title key, if there is no save under the current one. */
function legacySave(storage: StorageLike): string | null {
  if (!storage.key || !storage.length) return null;
  let best: string | null = null;
  let bestAt = -1;
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k || !LEGACY_KEY.test(k)) continue;
    const text = storage.getItem(k);
    try {
      const at = Number((JSON.parse(text ?? '') as { updatedAt?: unknown }).updatedAt) || 0;
      if (at > bestAt) [best, bestAt] = [text, at];
    } catch {
      /* not a save */
    }
  }
  return best;
}

const STAGES: TamingStage[] = ['approach', 'reach', 'bonding', 'pet', 'petting', 'fish', 'feed', 'eating', 'friends', 'done'];

function num(v: unknown, fallback: number, lo = -Infinity, hi = Infinity): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}

function name(v: unknown, fallback: string): string {
  return cleanName(v) || fallback;
}

/**
 * A big dragon's name: a name a parent chose stays; the default name of any language (Węgielek,
 * Cinder…) becomes the default of the language played now, so switching language renames him too.
 */
function dragon(v: unknown, id: 'wegielek' | 'perelka' | 'bursztyn'): string {
  const n = name(v, T.names[id]);
  return Object.values(PACKS).some((p) => p.names[id] === n) ? T.names[id] : n;
}

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

// The values each setting may take (anything else in a save falls back to the default).
const QUALITY_LEVELS = ['auto', 'low', 'medium', 'high'] as const satisfies readonly QualityLevel[];
const TEXT_WAITS = ['tap', 'slow', 'normal'] as const satisfies readonly TextPace[];
const TIME_MODES = ['auto', 'dawn', 'day', 'sunset', 'night'] as const satisfies readonly TimeMode[];
const WEATHER_MODES = ['live', 'fair'] as const satisfies readonly WeatherMode[];
const SEASONS = ['auto', 'cycle', 'spring', 'summer', 'autumn', 'winter'] as const satisfies readonly Season[];
const DIFFICULTIES = ['easier', 'normal', 'harder'] as const satisfies readonly Difficulty[];
const PUZZLE_TOPICS = ['math', 'letters', 'both'] as const satisfies readonly PuzzleTopics[];

/** v5 and older had no clock. */
function migrateSky(v: unknown): EnvSnapshot | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const t = typeof o.t === 'number' && Number.isFinite(o.t) ? ((o.t % 1) + 1) % 1 : 0.15;
  const day = typeof o.day === 'number' && Number.isFinite(o.day) ? Math.max(0, Math.floor(o.day)) : 0;
  return { t, day };
}

/** Validate and upgrade anything we find in storage. Never throws. */
export function migrate(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const s = (r.settings ?? {}) as Record<string, unknown>;
  const version = typeof r.version === 'number' ? r.version : 0;
  const D = DEFAULT_SETTINGS;
  const settings: Settings = {
    musicVolume: num(s.musicVolume, D.musicVolume, 0, 1),
    sfxVolume: num(s.sfxVolume, D.sfxVolume, 0, 1),
    muted: bool(s.muted, D.muted),
    quality: oneOf(s.quality, QUALITY_LEVELS, D.quality),
    sensitivity: num(s.sensitivity, D.sensitivity, 0.5, 1.5),
    simpleFlight: bool(s.simpleFlight, D.simpleFlight),
    hints: bool(s.hints, D.hints),
    textWait: oneOf(s.textWait, TEXT_WAITS, D.textWait),
    // Before v6 the time of day could only be fixed (and scenes set it): from now on it goes by itself.
    timeOfDay: version >= 6 ? oneOf(s.timeOfDay, TIME_MODES, D.timeOfDay) : 'auto',
    weather: oneOf(s.weather, WEATHER_MODES, D.weather),
    season: oneOf(s.season, SEASONS, D.season),
    dragonName: dragon(s.dragonName, 'wegielek'),
    whiteName: dragon(s.whiteName, 'perelka'),
    amberName: dragon(s.amberName, 'bursztyn'),
    friendName: name(s.friendName, D.friendName),
    playerName: name(s.playerName, D.playerName),
    readAloud: bool(s.readAloud, D.readAloud),
    puzzles: oneOf(s.puzzles, DIFFICULTIES, D.puzzles),
    puzzleTopics: oneOf(s.puzzleTopics, PUZZLE_TOPICS, D.puzzleTopics),
  };
  // v2 had no quest.
  const q = (r.quest ?? {}) as Record<string, unknown>;
  const quest: QuestSnapshot = {
    found: Array.isArray(q.found) ? HATCH_IDS.filter((id: HatchId) => (q.found as unknown[]).includes(id)) : [],
    whiteSeen: q.whiteSeen === true,
    introduced: q.introduced === true,
    finale: q.finale === true,
    shards: Array.isArray(q.shards)
      ? [...new Set(q.shards.filter((i): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 100))]
      : [],
  };
  // v1 stored a boolean `tamed` only.
  let stage = STAGES.includes(r.tamingStage as TamingStage) ? (r.tamingStage as TamingStage) : 'approach';
  const tamed = r.tamed === true || stage === 'friends' || stage === 'done';
  if (tamed && stage !== 'done') stage = r.flightUnlocked === true ? 'done' : 'friends';
  // Mid-cutscene stages resume at a stable point.
  if (stage === 'bonding' || stage === 'petting') stage = 'pet';
  if (stage === 'eating') stage = 'friends';
  if (stage === 'reach') stage = 'approach';
  const pos = (v: unknown) => {
    if (!v || typeof v !== 'object') return null;
    const p = v as Record<string, unknown>;
    if (typeof p.x !== 'number' || typeof p.z !== 'number' || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    return { x: p.x, z: p.z, yaw: num(p.yaw, 0) };
  };
  return {
    version: SAVE_VERSION,
    tamingStage: stage,
    tamed: tamed || stage === 'friends' || stage === 'done',
    flightUnlocked: r.flightUnlocked === true || stage === 'done',
    discoveries: Array.isArray(r.discoveries) ? r.discoveries.filter((d): d is string => typeof d === 'string').slice(0, 50) : [],
    player: pos(r.player),
    dragon: pos(r.dragon),
    fishFed: num(r.fishFed, 0, 0),
    pets: num(r.pets, 0, 0),
    quest,
    // v3 had no islands.
    islands: migrateIslands(r.islands),
    // v4 had none of the extras.
    fun: migrateFun(r.fun),
    sky: migrateSky(r.sky),
    settings,
    updatedAt: num(r.updatedAt, 0),
  };
}

export type SaveResult = 'ok' | 'full' | 'unavailable';

export class SaveSystem {
  data: SaveData;
  private dirty = false;
  private timer = 0;
  /** What was written last (see `text`). */
  private written = '';
  lastResult: SaveResult = 'ok';
  /** True if there is a real save from a previous session. */
  readonly existed: boolean;

  constructor(private storage: StorageLike | null) {
    let raw: unknown = null;
    try {
      const text = storage ? (storage.getItem(SAVE_KEY) ?? legacySave(storage)) : null;
      raw = text ? JSON.parse(text) : null;
    } catch {
      raw = null;
    }
    this.existed = raw !== null;
    this.data = migrate(raw);
    this.written = this.text();
  }

  /** The save as it would be written (without the timestamp, to tell real changes apart). */
  private text(): string {
    return JSON.stringify({ ...this.data, updatedAt: 0 });
  }

  get hasProgress(): boolean {
    return this.existed && (this.data.tamingStage !== 'approach' || this.data.player !== null);
  }

  markDirty(): void {
    this.dirty = true;
  }

  /**
   * Autosave: every few seconds, write if anything changed. `markDirty` is a hint, not a must:
   * a change somebody forgot to mark is still noticed by comparing with what was written last.
   */
  tick(dt: number): void {
    this.timer += dt;
    if (this.timer <= 4) return;
    if (this.dirty || this.text() !== this.written) this.flush();
    else this.timer = 0;
  }

  flush(): SaveResult {
    this.timer = 0;
    this.dirty = false;
    if (!this.storage) return (this.lastResult = 'unavailable');
    const text = this.text();
    this.data.updatedAt = Date.now();
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.written = text;
      this.lastResult = 'ok';
    } catch (e) {
      const name = (e as { name?: string })?.name ?? '';
      this.lastResult = /quota/i.test(name) || /quota/i.test(String(e)) ? 'full' : 'unavailable';
    }
    return this.lastResult;
  }

  /** Start a new adventure but keep the settings. */
  resetProgress(): void {
    const settings = this.data.settings;
    this.data = defaultSave();
    this.data.settings = settings;
    this.flush();
  }

  exportText(): string {
    return JSON.stringify(this.data, null, 2);
  }

  importText(text: string): boolean {
    try {
      this.data = migrate(JSON.parse(text));
      this.flush();
      return true;
    } catch {
      return false;
    }
  }

  discover(id: string): boolean {
    if (this.data.discoveries.includes(id)) return false;
    this.data.discoveries.push(id);
    this.markDirty();
    return true;
  }
}

export function browserStorage(): StorageLike | null {
  try {
    const s = window.localStorage;
    const k = '__test__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}
