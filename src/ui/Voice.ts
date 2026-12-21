import { speakable } from './speakable';
import { T } from './strings';

/** What is being read: a conversation comes first, the hint is replaced when it changes. */
export type VoiceChannel = 'talk' | 'hint' | 'news' | 'friend';

/** The parts of the browser's speech synthesis we use (injectable for tests). */
export interface SynthLike {
  speak(u: UtteranceLike): void;
  cancel(): void;
  getVoices(): { lang: string; name: string; localService?: boolean }[];
  addEventListener?(type: 'voiceschanged', fn: () => void): void;
}

export interface UtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: unknown;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

const MAX_QUEUE = 4;

/**
 * Reading aloud for a child who reads slowly: hints, news, the friend's words and conversations,
 * in the system's own Polish voice (works offline, nothing leaves the device). Without a Polish
 * voice the game stays silent rather than reading Polish with an English accent.
 */
export class Voice {
  enabled = true;
  volume = 1;
  private voice: ReturnType<SynthLike['getVoices']>[number] | null = null;
  private queue: { text: string; channel: VoiceChannel }[] = [];
  private current: UtteranceLike | null = null;
  private watchdog: ReturnType<typeof setTimeout> | null = null;
  /** Called when "is there a Polish voice" changes (voices load late in some browsers). */
  onAvailable: (() => void) | null = null;

  constructor(
    private synth: SynthLike | null = typeof speechSynthesis !== 'undefined' ? (speechSynthesis as unknown as SynthLike) : null,
    private make: (text: string) => UtteranceLike = (t) => new SpeechSynthesisUtterance(t) as unknown as UtteranceLike,
    /** The voice's language (`pl-PL`, `en-GB`): a voice of the same language, the same country first. */
    private lang = 'pl-PL',
  ) {
    this.pickVoice();
    synth?.addEventListener?.('voiceschanged', () => {
      const had = this.available;
      this.pickVoice();
      if (had !== this.available) this.onAvailable?.();
    });
  }

  private pickVoice(): void {
    const all = this.synth?.getVoices() ?? [];
    const norm = (l: string) => l.toLowerCase().replace('_', '-');
    const want = norm(this.lang);
    const same = all.filter((v) => norm(v.lang).startsWith(want.slice(0, 2)));
    const score = (v: (typeof all)[number]) =>
      // An on-device voice (offline) first, then the right country, then the nicer "enhanced/premium" ones.
      Number(v.localService ?? true) * 4 + Number(norm(v.lang) === want) * 2 + Number(/premium|enhanced|zosia|serena|kate|daniel/i.test(v.name));
    same.sort((a, b) => score(b) - score(a));
    this.voice = same[0] ?? null;
  }

  /** There is a Polish voice to read with. */
  get available(): boolean {
    return !!this.synth && !!this.voice;
  }

  /** iOS only speaks after a tap: call this from the first tap to unlock the voice. */
  unlock(): void {
    if (!this.available) return;
    const u = this.make(' ');
    u.volume = 0;
    this.synth!.speak(u);
  }

  /** Read something. A conversation interrupts everything; a new hint replaces the old one. */
  say(text: string, channel: VoiceChannel): void {
    if (!this.enabled || !this.available || this.volume <= 0) return;
    const t = speakable(text);
    if (!t) return;
    if (channel === 'talk') this.stop();
    if (channel === 'hint') this.queue = this.queue.filter((q) => q.channel !== 'hint');
    if (this.queue.some((q) => q.text === t)) return;
    this.queue.push({ text: t, channel });
    while (this.queue.length > MAX_QUEUE) this.queue.splice(this.queue.findIndex((q) => q.channel !== 'talk'), 1);
    if (!this.current) this.next();
  }

  /** The 🔊 button: read this again, right now. */
  repeat(text: string): void {
    if (!this.available) return;
    const was = this.enabled;
    this.enabled = true;
    this.say(text, 'talk');
    this.enabled = was;
  }

  /** Quiet: pause, menu, or the setting switched off. */
  stop(): void {
    this.queue = [];
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = null;
    if (this.current) {
      this.current.onend = this.current.onerror = null;
      this.current = null;
      this.synth?.cancel();
    }
  }

  get speaking(): boolean {
    return !!this.current;
  }

  private next(): void {
    const item = this.queue.shift();
    if (!item || !this.synth) {
      this.current = null;
      return;
    }
    const u = this.make(item.text);
    u.lang = this.lang;
    u.voice = this.voice;
    u.rate = 0.92;
    u.pitch = 1.05;
    u.volume = Math.min(1, Math.max(0.3, this.volume));
    const done = () => {
      if (this.current !== u) return;
      if (this.watchdog) clearTimeout(this.watchdog);
      this.current = null;
      this.next();
    };
    u.onend = u.onerror = done;
    this.current = u;
    this.synth.speak(u);
    // Some browsers forget to say "done": move on after a generous time anyway.
    this.watchdog = setTimeout(done, (4 + item.text.length * 0.12) * 1000);
  }
}

/**
 * The one voice of the game (the UI and the conversations share it). Automated browsers (tests,
 * screenshot tools) stay quiet unless a test asks for the voice and listens in (`__voiceTest`).
 */
const automated = typeof navigator !== 'undefined' && navigator.webdriver && !(globalThis as { __voiceTest?: boolean }).__voiceTest;
export const voice = automated ? new Voice(null, undefined, T.speech.lang) : new Voice(undefined, undefined, T.speech.lang);
