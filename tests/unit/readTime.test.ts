import { describe, expect, it } from 'vitest';
import { readSeconds, waitsForTap, wordCount } from '../../src/ui/readTime';

describe('time to read a text', () => {
  const long = 'Gdzieś na tej wyspie ukrywa się wioska. Wypatruj jej z góry, może zobaczysz dachy domków nad zatoką 👀';

  it('waits for a tap by default, and an unread bubble keeps its place for at least 25 s', () => {
    expect(waitsForTap('tap')).toBe(true);
    expect(waitsForTap('slow')).toBe(false);
    expect(readSeconds('Odkryłaś: Plaża Przyjaźni')).toBe(25);
    expect(readSeconds(long)).toBeGreaterThan(55);
    expect(readSeconds(long + ' ' + long)).toBe(60);
  });

  it('gives a slow reader about two seconds a word, never less than 14 s nor more than 35 s', () => {
    expect(readSeconds('Odkryłaś: Plaża Przyjaźni', 'slow')).toBe(14);
    expect(readSeconds(long, 'slow')).toBeGreaterThan(30);
    expect(readSeconds(long + ' ' + long, 'slow')).toBe(35);
  });

  it('is quicker on the normal pace', () => {
    const t = 'Rybak przy pomoście ma dla ciebie zagadki, chodź do niego';
    expect(readSeconds(t, 'normal')).toBeLessThan(readSeconds(t, 'slow'));
    expect(readSeconds('Hej', 'normal')).toBe(8);
  });

  it('counts emoji and numbers as half a word and ignores markup', () => {
    expect(wordCount('🐟 × 3')).toBe(1.5);
    expect(wordCount('<b>Mniam</b> rybka')).toBe(2);
  });
});
