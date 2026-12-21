import { describe, expect, it } from 'vitest';
import { speakable } from '../../src/ui/speakable';
import { Voice, type SynthLike, type UtteranceLike } from '../../src/ui/Voice';

describe('text read aloud', () => {
  it('drops pictures and says the math signs', () => {
    expect(speakable('Zbierz pióra 🪶 (2 / 7)')).toBe('Zbierz pióra (2 / 7)');
    expect(speakable('7 + 5 = ?')).toBe('7 plus 5 równa się ile?');
    expect(speakable('12 − 4 = ?')).toBe('12 minus 4 równa się ile?');
    expect(speakable('□ + 4 = 9')).toBe('ile plus 4 równa się 9');
    expect(speakable('Brawo! 🎉 Wszystkie smoczki znalezione! 🐲✨')).toBe('Brawo! Wszystkie smoczki znalezione!');
  });

  it('reads capitalised words as words, single letters as letters', () => {
    expect(speakable('Ile liter ma słowo KOT? 🐱')).toBe('Ile liter ma słowo kot?');
    expect(speakable('ŁÓDKA i A')).toBe('łódka i A');
    expect(speakable('Sylaby: RY - BA')).toBe('Sylaby: ry, ba');
  });
});

class FakeSynth implements SynthLike {
  spoken: UtteranceLike[] = [];
  cancelled = 0;
  voices = [{ lang: 'en-US', name: 'Alex' }, { lang: 'pl-PL', name: 'Zosia', localService: true }];
  speak(u: UtteranceLike) {
    this.spoken.push(u);
  }
  cancel() {
    this.cancelled++;
  }
  getVoices() {
    return this.voices;
  }
  finish() {
    this.spoken[this.spoken.length - 1].onend?.();
  }
}

const make = (text: string) => ({ text, lang: '', rate: 1, pitch: 1, volume: 1, voice: null, onend: null, onerror: null }) as UtteranceLike;

describe('the voice', () => {
  it('reads in Polish, one thing after another', () => {
    const s = new FakeSynth();
    const v = new Voice(s, make);
    expect(v.available).toBe(true);
    v.say('Pierwsza 🐟', 'news');
    v.say('Druga', 'news');
    expect(s.spoken.map((u) => u.text)).toEqual(['Pierwsza']);
    expect(s.spoken[0].lang).toBe('pl-PL');
    s.finish();
    expect(s.spoken.map((u) => u.text)).toEqual(['Pierwsza', 'Druga']);
    v.stop();
  });

  it('replaces a waiting hint, and a conversation interrupts everything', () => {
    const s = new FakeSynth();
    const v = new Voice(s, make);
    v.say('Nowina', 'news');
    v.say('Cieplej', 'hint');
    v.say('Zimniej', 'hint');
    s.finish();
    expect(s.spoken.map((u) => u.text)).toEqual(['Nowina', 'Zimniej']);
    v.say('Dzień dobry!', 'talk');
    expect(s.cancelled).toBe(1);
    expect(s.spoken.at(-1)!.text).toBe('Dzień dobry!');
    v.stop();
  });

  it('stays silent without a Polish voice, when switched off, or muted', () => {
    const s = new FakeSynth();
    s.voices = [{ lang: 'en-US', name: 'Alex' }];
    const none = new Voice(s, make);
    expect(none.available).toBe(false);
    none.say('Cześć', 'talk');
    expect(s.spoken).toHaveLength(0);
    const s2 = new FakeSynth();
    const off = new Voice(s2, make);
    off.enabled = false;
    off.say('Cześć', 'hint');
    off.enabled = true;
    off.volume = 0;
    off.say('Cześć', 'hint');
    expect(s2.spoken).toHaveLength(0);
    // The 🔊 button reads even with the setting off.
    off.volume = 1;
    off.enabled = false;
    off.repeat('Jeszcze raz');
    expect(s2.spoken.map((u) => u.text)).toEqual(['Jeszcze raz']);
    off.stop();
  });
});
