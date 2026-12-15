import { describe, expect, it } from 'vitest';
import { rng } from '../../src/core/math';
import { applyWeather, atmosphereAt, DAY_SECONDS, PHASE_CENTRE, phaseAt } from '../../src/render/dayCycle';
import { ATMOSPHERES, cloneAtmosphere } from '../../src/render/timeOfDay';
import { migrate } from '../../src/save/SaveSystem';
import { Environment } from '../../src/world/Environment';
import { calendarSeason, seasonFor } from '../../src/world/season';
import { duration, easeLook, LOOKS, nextWeather, startWeather, stepWeather, type Sky } from '../../src/world/weatherPlan';

describe('the day goes by', () => {
  it('has dawn, a long day, sunset and a short night, about 20 minutes in all', () => {
    expect(DAY_SECONDS).toBe(1200);
    expect(phaseAt(0.02)).toBe('dawn');
    expect(phaseAt(0.4)).toBe('day');
    expect(phaseAt(0.75)).toBe('sunset');
    expect(phaseAt(0.9)).toBe('night');
    expect(phaseAt(1.02)).toBe('dawn');
    for (const p of ['dawn', 'day', 'sunset', 'night'] as const) expect(phaseAt(PHASE_CENTRE[p])).toBe(p);
  });

  it('keeps the sun above the horizon, bright by day and the stars out at night', () => {
    const a = cloneAtmosphere(ATMOSPHERES.day);
    for (let t = 0; t < 1; t += 0.01) {
      atmosphereAt(t, a);
      expect(a.sunDir.y).toBeGreaterThan(0.05);
      expect(Number.isFinite(a.sunIntensity)).toBe(true);
    }
    expect(atmosphereAt(0.4, a).stars).toBe(0);
    expect(atmosphereAt(0.9, a).stars).toBe(1);
    // The sunset is where it always was, so the cliff viewpoint still looks at it.
    expect(atmosphereAt(0.75, a).sunDir.distanceTo(ATMOSPHERES.sunset.sunDir)).toBeLessThan(1e-6);
  });

  it('moves on with the clock, rolls over to a new day, and jumps for scenes', () => {
    const e = new Environment();
    e.restore({ t: 0.95, day: 2 });
    e.running = true;
    for (let i = 0; i < 70 * 10; i++) e.update(0.1);
    expect(e.day).toBe(3);
    expect(e.phase).toBe('dawn');
    const a = cloneAtmosphere(ATMOSPHERES.day);
    e.showTime('sunset', 0, a);
    expect(e.phase).toBe('sunset');
    e.setTimeMode('night', 0, a);
    e.running = true;
    e.update(100);
    expect(e.phase).toBe('night');
  });

  it('stands still outside free play', () => {
    const e = new Environment();
    e.restore(null);
    const t = e.t;
    e.update(60);
    expect(e.t).toBe(t);
  });
});

describe('the weather', () => {
  const r = rng(3);
  it('starts fine, and rain never follows rain', () => {
    expect(startWeather(r).sky).toBe('clear');
    for (let i = 0; i < 500; i++) expect(nextWeather('rain', 'jungle', 'autumn', 'day', r).sky).not.toBe('rain');
  });

  it('only rains after clouds gather, and showers are short', () => {
    for (let i = 0; i < 300; i++) {
      for (const from of ['clear', 'fair', 'fog'] as Sky[]) expect(nextWeather(from, 'jungle', 'autumn', 'day', r).sky).not.toBe('rain');
      expect(duration('rain', r)).toBeLessThanOrEqual(100);
    }
  });

  it('rains more in the jungle and in autumn than at sea in summer; mist only around dawn', () => {
    const count = (place: 'jungle' | 'sea', season: 'autumn' | 'summer') => {
      let n = 0;
      for (let i = 0; i < 2000; i++) if (nextWeather('cloudy', place, season, 'day', r).sky === 'rain') n++;
      return n;
    };
    expect(count('jungle', 'autumn')).toBeGreaterThan(count('sea', 'summer') * 1.5);
    for (let i = 0; i < 300; i++) expect(nextWeather('clear', 'main', 'spring', 'day', r).sky).not.toBe('fog');
    let fog = 0;
    for (let i = 0; i < 300; i++) if (nextWeather('clear', 'main', 'spring', 'dawn', r).sky === 'fog') fog++;
    expect(fog).toBeGreaterThan(20);
  });

  it('runs through states over time and eases the look smoothly', () => {
    let s = startWeather(r);
    const seen = new Set<Sky>();
    for (let i = 0; i < 20000; i++) {
      s = stepWeather(s, 1, 'jungle', 'spring', i % 1200 < 100 ? 'dawn' : 'day', r);
      seen.add(s.sky);
    }
    expect([...seen].sort()).toEqual(['clear', 'cloudy', 'fair', 'fog', 'rain']);
    const look = { ...LOOKS.clear };
    easeLook(look, LOOKS.rain, 1);
    expect(look.rain).toBe(0); // the clouds come first
    for (let i = 0; i < 200; i++) easeLook(look, LOOKS.rain, 1);
    expect(look.rain).toBeGreaterThan(0.9);
  });

  it('keeps fine weather when asked to', () => {
    const e = new Environment();
    e.restore(null);
    e.weatherMode = 'fair';
    e.running = true;
    e.forceWeather('rain', 999);
    for (let i = 0; i < 300; i++) e.update(1);
    expect(e.look.rain).toBe(0);
  });

  it('dims and greys the light under rain clouds, and mist thickens the fog', () => {
    const a = cloneAtmosphere(ATMOSPHERES.day);
    const b = applyWeather(cloneAtmosphere(ATMOSPHERES.day), LOOKS.rain);
    expect(b.sunIntensity).toBeLessThan(a.sunIntensity * 0.6);
    expect(b.cover).toBe(1);
    const f = applyWeather(cloneAtmosphere(ATMOSPHERES.day), LOOKS.fog);
    expect(f.fogDensity).toBeGreaterThan(a.fogDensity * 3);
  });
});

describe('the seasons', () => {
  it('follow the calendar on auto', () => {
    expect(calendarSeason(new Date(2026, 11, 11))).toBe('winter');
    expect(calendarSeason(new Date(2027, 3, 1))).toBe('spring');
    expect(calendarSeason(new Date(2027, 6, 1))).toBe('summer');
    expect(calendarSeason(new Date(2027, 9, 1))).toBe('autumn');
  });

  it('change every game day on "cycle", or stay put when chosen', () => {
    expect([0, 1, 2, 3, 4].map((d) => seasonFor('cycle', new Date(), d))).toEqual(['spring', 'summer', 'autumn', 'winter', 'spring']);
    expect(seasonFor('autumn', new Date(2026, 11, 1))).toBe('autumn');
  });
});

describe('save v6', () => {
  it('lets the day go by on its own after the update, and remembers the clock from then on', () => {
    const old = migrate({ version: 5, settings: { timeOfDay: 'night', season: 'winter' } });
    expect(old.settings.timeOfDay).toBe('auto');
    expect(old.settings.season).toBe('winter');
    expect(old.settings.weather).toBe('live');
    expect(old.sky).toBeNull();
    const now = migrate({ version: 6, settings: { timeOfDay: 'sunset', weather: 'fair', season: 'cycle' }, sky: { t: 1.25, day: 3 } });
    expect(now.settings).toMatchObject({ timeOfDay: 'sunset', weather: 'fair', season: 'cycle' });
    expect(now.sky).toEqual({ t: 0.25, day: 3 });
  });
});
