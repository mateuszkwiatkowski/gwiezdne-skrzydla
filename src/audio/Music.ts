/**
 * Small generative score: warm pads, a plucked or bell-like melody and soft bass.
 * The moods (exploring, meeting the dragon, flying, the village, the caves) share a key so they blend smoothly.
 * Entirely original and procedural.
 */

export type MusicMood = 'explore' | 'meet' | 'fly' | 'menu' | 'village' | 'cave' | 'jungle' | 'mountains';

interface MoodDef {
  bpm: number;
  chords: number[][]; // semitone offsets from D3 (MIDI 50)
  lead: 'pluck' | 'bell' | 'strings' | 'marimba' | 'flute';
  arp: boolean;
  pulse: boolean;
  /** Little hand drums (the jungle). */
  bongos?: boolean;
  padLevel: number;
  leadLevel: number;
}

const D3 = 50;
const I = [0, 4, 7, 11];
const IV = [5, 9, 12, 16];
const vi = [-3, 0, 4, 7];
const V = [7, 11, 14, 17];
const ii = [2, 5, 9, 12];
const iii = [4, 7, 11, 14];

const MOODS: Record<MusicMood, MoodDef> = {
  menu: { bpm: 70, chords: [I, IV, vi, V], lead: 'bell', arp: false, pulse: false, padLevel: 0.9, leadLevel: 0.6 },
  explore: { bpm: 82, chords: [I, V, vi, IV], lead: 'pluck', arp: true, pulse: false, padLevel: 0.7, leadLevel: 0.8 },
  meet: { bpm: 64, chords: [IV, I, ii, V], lead: 'bell', arp: false, pulse: false, padLevel: 1, leadLevel: 0.7 },
  fly: { bpm: 96, chords: [I, iii, IV, V], lead: 'strings', arp: true, pulse: true, padLevel: 0.85, leadLevel: 1 },
  // A bouncy little harbour tune for the village, and a slow, sparkly one for the caves.
  village: { bpm: 104, chords: [I, IV, I, V], lead: 'pluck', arp: true, pulse: true, padLevel: 0.55, leadLevel: 0.9 },
  cave: { bpm: 54, chords: [vi, IV, I, V], lead: 'bell', arp: false, pulse: false, padLevel: 0.9, leadLevel: 0.45 },
  // Warm marimba and bongos among the jungle trees; an airy flute over the mountain meadows.
  jungle: { bpm: 92, chords: [I, vi, ii, V], lead: 'marimba', arp: false, pulse: false, padLevel: 0.5, leadLevel: 1, bongos: true },
  mountains: { bpm: 66, chords: [I, IV, I, V], lead: 'flute', arp: true, pulse: false, padLevel: 0.75, leadLevel: 0.85 },
};

// D major pentatonic, two octaves, relative to D4 (MIDI 62).
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

function mtof(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export class Music {
  private mood: MusicMood = 'menu';
  private pending: MusicMood | null = null;
  private nextBar = 0;
  private bar = 0;
  private motif: Array<{ step: number; deg: number; len: number }> = [];
  private bus: GainNode;

  constructor(
    private ctx: AudioContext,
    out: GainNode,
    reverb: GainNode,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.8;
    this.bus.connect(out);
    this.bus.connect(reverb);
    this.nextBar = ctx.currentTime + 0.2;
    this.newMotif();
  }

  /** The mood playing now (or about to, at the next bar). */
  get current(): MusicMood {
    return this.pending ?? this.mood;
  }

  setMood(m: MusicMood): void {
    if (m !== this.mood) this.pending = m;
  }

  private newMotif(): void {
    // A 2-bar motif on 8th notes, reused with variations over 4 bars.
    const steps = [0, 2, 3, 4, 6, 8, 10, 11, 12, 14];
    this.motif = [];
    let deg = 4 + Math.floor(Math.random() * 3);
    for (const s of steps) {
      if (Math.random() < 0.35) continue;
      deg = Math.max(0, Math.min(PENTA.length - 1, deg + Math.floor(Math.random() * 5) - 2));
      this.motif.push({ step: s, deg, len: Math.random() < 0.3 ? 3 : 1.6 });
    }
  }

  /** Schedule ahead; call every frame. */
  update(): void {
    const ctx = this.ctx;
    while (this.nextBar < ctx.currentTime + 0.4) {
      if (this.pending && this.bar % 2 === 0) {
        this.mood = this.pending;
        this.pending = null;
        this.newMotif();
      }
      this.scheduleBar(this.nextBar);
      const def = MOODS[this.mood];
      this.nextBar += (60 / def.bpm) * 4;
      this.bar++;
      if (this.bar % 8 === 0) this.newMotif();
    }
  }

  private scheduleBar(t0: number): void {
    const def = MOODS[this.mood];
    const beat = 60 / def.bpm;
    const chord = def.chords[this.bar % def.chords.length];
    const barLen = beat * 4;

    // Pad: soft detuned saws through a lowpass.
    for (const n of chord) this.pad(mtof(D3 + 12 + n), t0, barLen * 1.05, 0.035 * def.padLevel);
    // Bass: root on beat 1 and 3.
    this.bass(mtof(D3 - 12 + chord[0]), t0, beat * 1.8);
    this.bass(mtof(D3 - 12 + chord[0] + (this.bar % 2 ? 7 : 0)), t0 + beat * 2, beat * 1.8);

    // Arpeggio of chord tones in 8ths.
    if (def.arp) {
      for (let i = 0; i < 8; i++) {
        const n = chord[[0, 1, 2, 3, 2, 1, 2, 3][i]] + 24;
        this.pluck(mtof(D3 + n), t0 + i * beat * 0.5, 0.03);
      }
    }
    // Melody from the motif (rest every 4th bar to breathe).
    if (this.bar % 4 !== 3) {
      const half = (this.bar % 2) * 8;
      for (const m of this.motif) {
        if (m.step < half || m.step >= half + 8) continue;
        const t = t0 + (m.step - half) * beat * 0.5;
        let midi = 62 + PENTA[m.deg];
        if (this.bar % 4 === 2) midi += [0, 2, -3][this.bar % 3];
        this.lead(def.lead, mtof(midi), t, m.len * beat * 0.5, 0.06 * def.leadLevel);
      }
    }
    if (def.bongos) {
      // A soft, syncopated pattern on two little drums.
      [0, 1.5, 2, 3, 3.5].forEach((b, i) => this.bongo(t0 + b * beat, i % 2 === 0 ? 300 : 210, i === 0 ? 0.09 : 0.06));
    }
    // Gentle pulse for flying.
    if (def.pulse) {
      for (let i = 0; i < 4; i++) this.thump(t0 + i * beat, i % 2 === 0 ? 0.12 : 0.06);
    }
  }

  private pad(freq: number, t: number, dur: number, level: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(1.2, dur * 0.4));
    g.gain.setValueAtTime(level, t + dur * 0.75);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.8);
    lp.connect(g).connect(this.bus);
    for (const det of [-7, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 1);
    }
  }

  private bass(freq: number, t: number, dur: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pluck(freq: number, t: number, level: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.55);
  }

  private lead(kind: MoodDef['lead'], freq: number, t: number, dur: number, level: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.connect(this.bus);
    if (kind === 'bell') {
      // FM bell / celesta.
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const mg = ctx.createGain();
      car.frequency.value = freq;
      mod.frequency.value = freq * 3.5;
      mg.gain.setValueAtTime(freq * 1.2, t);
      mg.gain.exponentialRampToValueAtTime(1, t + 0.8);
      mod.connect(mg).connect(car.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
      car.connect(g);
      car.start(t);
      mod.start(t);
      car.stop(t + 1.7);
      mod.stop(t + 1.7);
    } else if (kind === 'marimba') {
      // Wooden bar: the note plus a quiet fourth harmonic, both dying away quickly.
      for (const [m, l, d] of [
        [1, 1, 0.9],
        [4, 0.25, 0.15],
      ]) {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq * m;
        og.gain.setValueAtTime(0, t);
        og.gain.linearRampToValueAtTime(level * l, t + 0.004);
        og.gain.exponentialRampToValueAtTime(0.0005, t + d);
        o.connect(og).connect(g);
        o.start(t);
        o.stop(t + d + 0.05);
      }
      g.gain.value = 1;
    } else if (kind === 'flute') {
      // Breathy sine with a slow vibrato.
      const o = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vg = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq * 2;
      vib.frequency.value = 4.6;
      vg.gain.value = freq * 0.012;
      vib.connect(vg).connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.9, t + 0.09);
      g.gain.setValueAtTime(level * 0.8, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.35);
      o.connect(g);
      o.start(t);
      vib.start(t);
      o.stop(t + dur + 0.4);
      vib.stop(t + dur + 0.4);
    } else if (kind === 'pluck') {
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3000, t);
      lp.frequency.exponentialRampToValueAtTime(400, t + 0.4);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.8, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, t + Math.max(0.5, dur * 1.5));
      o.connect(lp).connect(g);
      o.start(t);
      o.stop(t + Math.max(0.55, dur * 1.5 + 0.05));
    } else {
      // Soft strings with vibrato.
      const o = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vg = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      vib.frequency.value = 5.2;
      vg.gain.value = freq * 0.006;
      vib.connect(vg).connect(o.frequency);
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.7, t + 0.12);
      g.gain.setValueAtTime(level * 0.7, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.5);
      o.connect(lp).connect(g);
      o.start(t);
      vib.start(t);
      o.stop(t + dur + 0.6);
      vib.stop(t + dur + 0.6);
    }
  }

  private bongo(t: number, freq: number, level: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.4, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.25);
  }

  private thump(t: number, level: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.25);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.3);
  }
}
