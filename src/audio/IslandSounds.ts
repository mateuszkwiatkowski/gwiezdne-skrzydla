/**
 * Synthesised sounds for the islands over the sea: farm animals, cow bells, marmots, parrots,
 * seagulls, rain, cave drips and the singing crystals. Soft and friendly, no files.
 */
export type AnimalSound = 'oink' | 'cluck' | 'crow' | 'quack' | 'moo' | 'bell' | 'whistle' | 'squawk';

/** A gentle pentatonic: each crystal sings one note, together they make a little tune. */
const CRYSTAL_NOTES = [523.25, 659.25, 783.99, 1046.5];

export class IslandSounds {
  private rainGain: GainNode;
  private noise: AudioBuffer;
  private caveGain: GainNode;
  private fallGain: GainNode;
  private dripTimer = 1;
  private gullTimer = 6;

  constructor(
    private ctx: AudioContext,
    private out: GainNode,
    private reverb: GainNode,
    noise: AudioBuffer,
  ) {
    this.noise = noise;
    // Rain: filtered noise, faded in and out.
    const rain = ctx.createBufferSource();
    rain.buffer = noise;
    rain.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(hp).connect(this.rainGain).connect(out);
    rain.start();
    // Cave hum: a deep, quiet drone with lots of echo.
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 55;
    this.caveGain = ctx.createGain();
    this.caveGain.gain.value = 0;
    hum.connect(this.caveGain).connect(out);
    this.caveGain.connect(reverb);
    hum.start();
    // Waterfall: a steady, soft roar.
    const fall = ctx.createBufferSource();
    fall.buffer = noise;
    fall.loop = true;
    fall.playbackRate.value = 0.6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    this.fallGain = ctx.createGain();
    this.fallGain.gain.value = 0;
    fall.connect(lp).connect(this.fallGain).connect(out);
    fall.start();
  }

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, pan = 0, wet = false): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, peak, Math.min(0.03, dur * 0.2), dur);
    o.connect(g).connect(p).connect(this.out);
    if (wet) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  /** Crystal i wakes up and sings. */
  crystal(i: number): void {
    const t = this.ctx.currentTime;
    const f = CRYSTAL_NOTES[i % CRYSTAL_NOTES.length];
    this.tone('sine', f, f, t, 2.6, 0.12, 0, true);
    this.tone('sine', f * 2, f * 2, t + 0.02, 1.6, 0.04, 0, true);
    this.tone('triangle', f * 1.5, f * 1.5, t + 0.25, 1.8, 0.03, 0.3, true);
  }

  /**
   * Sleigh bells: a little cluster of bright jingles (random, no tune). `level` 0..1 by distance,
   * `pan` -1..1 left/right. Call a few times a second while the sleigh is around.
   */
  sleighBells(level: number, pan = 0): void {
    if (level < 0.02) return;
    const t = this.ctx.currentTime;
    const notes = [2349, 2637, 2960, 3136, 3520];
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const f = notes[Math.floor(Math.random() * notes.length)] * (0.99 + Math.random() * 0.02);
      const at = t + i * 0.045 + Math.random() * 0.02;
      this.tone('triangle', f, f, at, 0.22, 0.035 * level, pan, true);
      // A slightly out-of-tune partial gives the metal shimmer.
      this.tone('sine', f * 2.76, f * 2.76, at, 0.12, 0.012 * level, pan, false);
    }
  }

  /** A rising bell note for ring `i` of the cloud-ring flight (a scale going up). */
  chime(i: number): void {
    const t = this.ctx.currentTime;
    const f = 523.25 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][i % 8] / 12);
    this.tone('sine', f, f, t, 1.4, 0.1, 0, true);
    this.tone('sine', f * 2, f * 2, t + 0.01, 0.8, 0.03, 0, true);
  }

  /** All four notes together: the Light Crystal. */
  lightCrystal(): void {
    CRYSTAL_NOTES.forEach((_, i) => setTimeout(() => this.crystal(i), i * 180));
  }

  /** A burst of filtered noise (sneezes, licks, splashes). */
  private hiss(t: number, dur: number, f0: number, f1: number, peak: number, type: BiquadFilterType = 'bandpass'): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    this.env(g, t, peak, Math.min(0.02, dur * 0.2), dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 1.5, dur + 0.1);
  }

  /** A dragon's sneeze: a little "hih…" then a soft "pff!". `size` < 1 for the little ones. */
  sneeze(size = 1): void {
    const t = this.ctx.currentTime;
    const p = 1 / Math.max(0.4, size);
    this.tone('sine', 380 * p, 520 * p, t, 0.25, 0.03);
    this.hiss(t + 0.02, 0.3, 900 * p, 1400 * p, 0.05);
    this.hiss(t + 0.32, 0.35, 2600, 500, 0.22 * Math.min(1, size + 0.3));
    this.tone('triangle', 180 * p, 90 * p, t + 0.32, 0.25, 0.05);
  }

  /** A long sleepy yawn. */
  yawn(size = 1): void {
    const t = this.ctx.currentTime;
    const p = 1 / Math.max(0.4, size);
    this.tone('sine', 220 * p, 330 * p, t, 0.5, 0.05, 0, true);
    this.tone('sine', 330 * p, 150 * p, t + 0.5, 0.9, 0.05, 0, true);
    this.hiss(t, 1.3, 600, 300, 0.04, 'lowpass');
  }

  /** A cow's big wet lick. */
  lick(): void {
    const t = this.ctx.currentTime;
    this.hiss(t, 0.35, 1200, 400, 0.12, 'lowpass');
    this.tone('sine', 300, 180, t + 0.05, 0.2, 0.03);
  }

  /** A happy chirp from a little dragon. */
  chirp(size = 0.5): void {
    const t = this.ctx.currentTime;
    const p = 1 / Math.max(0.4, size);
    this.tone('triangle', 520 * p, 780 * p, t, 0.12, 0.04, 0, true);
    this.tone('triangle', 640 * p, 900 * p, t + 0.13, 0.14, 0.035, 0, true);
  }

  /** The harbour bell: warm strikes with long ringing partials. */
  harbourBell(strikes = 1, vol = 1): void {
    for (let k = 0; k < strikes; k++) {
      const t = this.ctx.currentTime + k * 1.1;
      for (const [m, a, d] of [
        [1, 0.09, 3.5],
        [2.0, 0.04, 2.2],
        [2.76, 0.03, 1.6],
        [5.4, 0.015, 0.8],
      ] as const)
        this.tone('sine', 392 * m, 392 * m, t, d, a * vol, 0, true);
    }
  }

  /** A soft "ding" for a right answer. */
  right(): void {
    const t = this.ctx.currentTime;
    this.tone('triangle', 784, 784, t, 0.5, 0.09, 0, true);
    this.tone('triangle', 1175, 1175, t + 0.12, 0.7, 0.08, 0, true);
  }

  /** A gentle "hmm?" for a slip: two soft low notes, nothing scary. */
  hmm(): void {
    const t = this.ctx.currentTime;
    this.tone('sine', 330, 300, t, 0.25, 0.06);
    this.tone('sine', 300, 340, t + 0.22, 0.3, 0.05);
  }

  animal(kind: AnimalSound, pan = 0, vol = 1): void {
    const t = this.ctx.currentTime + 0.01;
    const v = vol;
    switch (kind) {
      case 'moo':
        this.tone('sawtooth', 140, 110, t, 1.1, 0.05 * v, pan);
        this.tone('sine', 140, 115, t, 1.1, 0.06 * v, pan);
        break;
      case 'bell': {
        // Alpine cow bell: two inharmonic partials, a little out of tune with each other.
        const f = 820 + Math.random() * 120;
        this.tone('sine', f, f, t, 1.4, 0.05 * v, pan, true);
        this.tone('sine', f * 2.76, f * 2.76, t, 0.6, 0.02 * v, pan, true);
        break;
      }
      case 'oink':
        for (let k = 0; k < 2; k++) this.tone('square', 220, 170, t + k * 0.18, 0.13, 0.025 * v, pan);
        break;
      case 'cluck':
        for (let k = 0; k < 3; k++) this.tone('triangle', 700, 450, t + k * 0.11, 0.07, 0.04 * v, pan);
        break;
      case 'crow':
        this.tone('sawtooth', 500, 900, t, 0.35, 0.03 * v, pan);
        this.tone('sawtooth', 900, 600, t + 0.35, 0.6, 0.03 * v, pan);
        break;
      case 'quack':
        for (let k = 0; k < 2; k++) this.tone('sawtooth', 420, 300, t + k * 0.2, 0.12, 0.03 * v, pan);
        break;
      case 'whistle':
        this.tone('sine', 2600, 3200, t, 0.35, 0.05 * v, pan, true);
        break;
      case 'squawk':
        this.tone('square', 1300, 900, t, 0.18, 0.02 * v, pan);
        this.tone('square', 1500, 1100, t + 0.2, 0.15, 0.015 * v, pan);
        break;
    }
  }

  /** Per frame: rain over the jungle, drips and hum in the caves, gulls over the bay. */
  update(dt: number, p: { rain: number; cave: boolean; gulls: number; fall: number }): void {
    const t = this.ctx.currentTime;
    this.fallGain.gain.setTargetAtTime(p.fall * 0.5, t, 0.6);
    this.rainGain.gain.setTargetAtTime(p.rain * 0.35, t, 0.6);
    this.caveGain.gain.setTargetAtTime(p.cave ? 0.05 : 0, t, 0.8);
    if (p.cave) {
      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        this.dripTimer = 0.6 + Math.random() * 2.2;
        const f = 1400 + Math.random() * 1400;
        this.tone('sine', f, f * 0.5, t, 0.12, 0.05, Math.random() * 1.6 - 0.8, true);
      }
    }
    this.gullTimer -= dt;
    if (this.gullTimer <= 0) {
      this.gullTimer = 4 + Math.random() * 9;
      if (Math.random() < p.gulls) {
        const pan = Math.random() * 1.6 - 0.8;
        for (let k = 0; k < 3; k++) this.tone('triangle', 1500, 1050, t + k * 0.22, 0.2, 0.025, pan, true);
      }
    }
  }
}
