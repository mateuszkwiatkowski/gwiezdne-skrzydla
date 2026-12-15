import type { MusicMood } from '../audio/Music';
import type { TimeOfDay } from '../render/timeOfDay';
import type { Adventure, PlayMode } from './Adventure';

/**
 * Move the clock to a part of the day for a scene (sunset on the cliff, the family's night...).
 * With a fixed time of day in the settings, the scene's time becomes the new fixed time; with 'auto'
 * the day simply carries on from there.
 */
export function sceneTime(a: Adventure, phase: TimeOfDay, seconds: number): void {
  const { world, save } = a.d;
  world.setTimeOfDay(phase, seconds);
  if (save.data.settings.timeOfDay !== 'auto') save.data.settings.timeOfDay = phase;
  save.markDirty();
}

/** Start a little scene: film bars, no hint, the gentle music, and (optionally) a film camera. */
export function beginScene(a: Adventure, mode: PlayMode, opts: { time?: [TimeOfDay, number]; blend?: number; cineRate?: number } = {}): void {
  const { ui, audio, camera } = a.d;
  ui.setLetterbox(true);
  ui.setHint(null);
  if (opts.time) sceneTime(a, ...opts.time);
  audio.setMood('meet');
  if (opts.blend !== undefined) camera.setMode('cinematic', opts.blend);
  if (opts.cineRate !== undefined) camera.cineRate = opts.cineRate;
  a.setMode(mode);
}

/** Back to walking: film bars off, the camera swings behind the girl (or to `yaw`). */
export function endScene(a: Adventure, opts: { yaw?: number; pitch?: number; blend?: number; mood?: MusicMood } = {}): void {
  const { ui, audio, camera, player } = a.d;
  ui.setLetterbox(false);
  camera.orbitYaw = opts.yaw ?? player.yaw + Math.PI;
  if (opts.pitch !== undefined) camera.orbitPitch = opts.pitch;
  camera.setMode('walk', opts.blend ?? 1.2);
  if (opts.mood) audio.setMood(opts.mood);
  a.setMode('walk');
}
