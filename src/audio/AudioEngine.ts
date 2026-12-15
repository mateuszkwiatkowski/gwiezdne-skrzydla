/**
 * All sound is synthesised with the Web Audio API: no audio files, nothing copied from films.
 * The context is created on the first user gesture (required by Safari on iPad).
 */
import { impulse, noiseBuffer } from './buffers';
import { IslandSounds } from './IslandSounds';
import { Music, type MusicMood } from './Music';

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private noise!: AudioBuffer;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private waveGain!: GainNode;
  private music: Music | null = null;
  private birdTimer = 2;
  private purrNode: { osc: OscillatorNode; gain: GainNode; lfo: OscillatorNode } | null = null;
  private volumes = { music: 0.6, sfx: 0.8, muted: false };
  private suspendedByVisibility = false;
  private islandSounds: IslandSounds | null = null;

  /** Animals, rain, caves and crystals (null until the first gesture unlocks audio). */
  get islands(): IslandSounds | null {
    if (!this.ctx) return null;
    return (this.islandSounds ??= new IslandSounds(this.ctx, this.sfxBus, this.reverbSend, this.noise));
  }

  /** Call from a click/touch handler. Safe to call many times. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.suspendedByVisibility) void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 2.8);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.5;
    this.reverbSend.connect(this.reverb).connect(this.master);
    this.noise = noiseBuffer(ctx, 3);
    this.startAmbience();
    this.music = new Music(ctx, this.musicBus, this.reverbSend);
    this.applyVolumes();
    // iOS sometimes starts suspended even inside a gesture.
    void ctx.resume();
  }

  setVolumes(music: number, sfx: number, muted: boolean): void {
    this.volumes = { music, sfx, muted };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volumes.muted ? 0 : 1, t, 0.1);
    this.musicBus.gain.setTargetAtTime(this.volumes.music * 0.55, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx, t, 0.1);
  }

  /** Pause all audio while the tab is hidden. */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    this.suspendedByVisibility = hidden;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  get mood(): MusicMood {
    return this.music?.current ?? 'menu';
  }

  setMood(mood: MusicMood): void {
    this.music?.setMood(mood);
  }

  // --- buffers ---------------------------------------------------------------

  private noiseSource(loop = false): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    return src;
  }

  // --- ambience --------------------------------------------------------------

  private startAmbience(): void {
    const ctx = this.ctx!;
    const wind = this.noiseSource(true);
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.sfxBus);
    wind.start();

    const waves = this.noiseSource(true);
    const wf = ctx.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 700;
    const swell = ctx.createGain();
    swell.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain).connect(swell.gain);
    lfo.start();
    this.waveGain = ctx.createGain();
    this.waveGain.gain.value = 0;
    waves.playbackRate.value = 0.7;
    waves.connect(wf).connect(swell).connect(this.waveGain).connect(this.sfxBus);
    waves.start();
  }

  /**
   * Per-frame ambience: wind grows with flight speed and height, waves near the shore,
   * birds in daytime meadows.
   */
  updateAmbience(dt: number, p: { wind: number; waves: number; birds: number }): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.03 + p.wind * 0.3, t, 0.4);
    this.windFilter.frequency.setTargetAtTime(350 + p.wind * 900, t, 0.4);
    this.waveGain.gain.setTargetAtTime(p.waves * 0.6, t, 0.8);
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 1.5 + Math.random() * 4;
      if (Math.random() < p.birds) this.birdSong();
    }
    this.music?.update();
  }

  private birdSong(): void {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + 0.05;
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2200 + Math.random() * 1600;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.sfxBus);
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.06);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.3), t);
      o.frequency.exponentialRampToValueAtTime(base * (0.8 + Math.random() * 0.6), t + 0.07);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);
      o.connect(g).connect(pan);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  // --- one-shot effects ------------------------------------------------------

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  step(sandy: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = sandy ? 'highpass' : 'bandpass';
    f.frequency.value = sandy ? 1800 : 700 + Math.random() * 300;
    const g = ctx.createGain();
    this.env(g, t, sandy ? 0.12 : 0.16, 0.005, sandy ? 0.12 : 0.08);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 2, 0.2);
  }

  flap(strength = 1): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(900, t + 0.12);
    f.frequency.linearRampToValueAtTime(200, t + 0.4);
    const g = ctx.createGain();
    this.env(g, t, 0.35 * strength, 0.06, 0.35);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 2, 0.5);
  }

  /** Friendly rumbling purr; call again to extend, stops by itself. */
  purr(seconds = 2): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (!this.purrNode) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 62;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 23;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.5;
      const am = ctx.createGain();
      am.gain.value = 0.5;
      lfo.connect(lfoGain).connect(am.gain);
      osc.connect(lp).connect(am).connect(gain).connect(this.sfxBus);
      osc.start();
      lfo.start();
      this.purrNode = { osc, gain, lfo };
    }
    const g = this.purrNode.gain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.32, t, 0.15);
    g.setTargetAtTime(0, t + seconds, 0.4);
    this.purrNode.osc.frequency.setTargetAtTime(58 + Math.random() * 10, t, 0.3);
  }

  /** A happy rising chirp-warble from the dragon. */
  happy(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      const g = ctx.createGain();
      const t0 = t + i * 0.18;
      o.type = 'triangle';
      o.frequency.setValueAtTime(260 + i * 60, t0);
      o.frequency.exponentialRampToValueAtTime(520 + i * 90, t0 + 0.16);
      mod.frequency.value = 30;
      modG.gain.value = 25;
      mod.connect(modG).connect(o.frequency);
      this.env(g, t0, 0.16, 0.02, 0.22);
      const lp = ctx.createBiquadFilter();
      lp.frequency.value = 1400;
      o.connect(lp).connect(g).connect(this.sfxBus);
      g.connect(this.reverbSend);
      o.start(t0);
      mod.start(t0);
      o.stop(t0 + 0.3);
      mod.stop(t0 + 0.3);
    }
  }

  /** Soft, curious "hrrm?" */
  curious(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t);
    o.frequency.linearRampToValueAtTime(210, t + 0.35);
    lp.frequency.value = 600;
    this.env(g, t, 0.1, 0.05, 0.35);
    o.connect(lp).connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.45);
  }

  /** Gentle startled "hmf" (never scary). */
  startle(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 500;
    f.Q.value = 2;
    const g = ctx.createGain();
    this.env(g, t, 0.18, 0.01, 0.25);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, 0.3, 0.3);
  }

  chomp(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (let i = 0; i < 3; i++) {
      const t = ctx.currentTime + i * 0.16;
      const src = this.noiseSource();
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200 - i * 250;
      f.Q.value = 1.5;
      const g = ctx.createGain();
      this.env(g, t, 0.25, 0.005, 0.09);
      src.connect(f).connect(g).connect(this.sfxBus);
      src.start(t, Math.random(), 0.15);
    }
  }

  /** Magical sparkle: a quick bright arpeggio. */
  sparkle(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const notes = [1318.5, 1567.98, 1975.53, 2637];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.07;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      this.env(g, t, 0.07, 0.005, 0.5);
      o.connect(g).connect(this.sfxBus);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 0.6);
    });
  }

  /** Discovery chime: warm major triad. */
  discover(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.12;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      this.env(g, t, 0.09, 0.01, 1.2);
      o.connect(g).connect(this.sfxBus);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + 1.4);
    });
  }

  click(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
    this.env(g, t, 0.06, 0.005, 0.1);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.15);
  }

  /** Big whoosh for takeoff. */
  whoosh(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(200, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.8);
    f.frequency.exponentialRampToValueAtTime(300, t + 1.6);
    const g = ctx.createGain();
    this.env(g, t, 0.4, 0.4, 1.3);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, 0, 2);
  }
}

export type { MusicMood };
