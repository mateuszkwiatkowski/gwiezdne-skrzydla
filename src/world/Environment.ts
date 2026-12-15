import { atmosphereAt, applyWeather, DAY_SECONDS, MORNING, PHASE_CENTRE, phaseAt, type WeatherLook } from '../render/dayCycle';
import { ATMOSPHERES, cloneAtmosphere, lerpAtmosphere, type Atmosphere, type TimeOfDay } from '../render/timeOfDay';
import { AUTUMN, BLOOM, calendarSeason, seasonFor, WIND, type Season, type SeasonName } from './season';
import { easeLook, LOOKS, startWeather, stepWeather, type Place, type WeatherState } from './weatherPlan';

/** The parent's choice: the time of day goes by itself, or stays at one part of the day. */
export type TimeMode = 'auto' | TimeOfDay;
/** Changing weather, or always fine. */
export type WeatherMode = 'live' | 'fair';

export interface EnvSnapshot {
  /** 0..1 clock (0 = dawn). */
  t: number;
  /** Game days played (for seasons that change in the game). */
  day: number;
}

/**
 * Time, weather and season together: the clock goes round, the weather changes now and then, the
 * season follows the calendar (or the parent's choice), and the result is the sky and light the
 * world shows (`compose`). Scenes jump the clock (`showTime`); calm moments keep the weather fine.
 */
export class Environment {
  t = MORNING;
  day = 0;
  timeMode: TimeMode = 'auto';
  weatherMode: WeatherMode = 'live';
  seasonSetting: Season = 'auto';
  /** The clock and the weather only move during free play. */
  running = false;
  /** Fine weather on purpose (the story, scenes, the festival). */
  calm = false;
  place: Place = 'main';
  /** Debug/tests: fast forward. */
  timeScale = 1;
  weather: WeatherState = startWeather();
  readonly look: WeatherLook = { ...LOOKS.fair };
  season: SeasonName = calendarSeason();
  /** A rain shower just ended (the rainbow comes out). */
  onRainEnd: (() => void) | null = null;
  private raining = false;
  private base = cloneAtmosphere(ATMOSPHERES.day);
  private from: Atmosphere | null = null;
  private blendT = 1;
  private blendDur = 1;
  private dateTimer = 0;

  get phase(): TimeOfDay {
    return this.timeMode === 'auto' ? phaseAt(this.t) : this.timeMode;
  }

  /** The weather that's wanted right now. */
  get wanted(): WeatherLook {
    return this.calm || this.weatherMode === 'fair' ? LOOKS.fair : LOOKS[this.weather.sky];
  }

  /** Set by the settings: a fixed part of the day, or the clock. Fades over `seconds`. */
  setTimeMode(mode: TimeMode, seconds: number, current: Atmosphere): void {
    if (mode === this.timeMode) return;
    this.timeMode = mode;
    this.blend(current, seconds);
  }

  /** A scene wants evening, night...: the clock jumps there (or the fixed time changes). */
  showTime(phase: TimeOfDay, seconds: number, current: Atmosphere): void {
    if (this.timeMode === 'auto') this.t = PHASE_CENTRE[phase];
    else this.timeMode = phase;
    this.blend(current, seconds);
  }

  private blend(current: Atmosphere, seconds: number): void {
    if (seconds <= 0) {
      this.from = null;
      this.blendT = 1;
      return;
    }
    this.from = cloneAtmosphere(current);
    this.blendT = 0;
    this.blendDur = seconds;
  }

  /** Where the clock was (a new adventure, with nothing saved yet, starts on a fine morning). */
  restore(s: EnvSnapshot | null | undefined): void {
    this.t = s ? ((s.t % 1) + 1) % 1 : MORNING;
    this.day = s ? Math.max(0, Math.floor(s.day)) : 0;
    this.weather = startWeather();
    this.settle();
  }

  snapshot(): EnvSnapshot {
    return { t: Math.round(this.t * 10000) / 10000, day: this.day };
  }

  /** Jump straight to the wanted weather and season (loading, starting). */
  settle(): void {
    this.season = seasonFor(this.seasonSetting, new Date(), this.day);
    Object.assign(this.look, this.wanted);
    this.raining = this.look.rain > 0.5;
    BLOOM.value = this.season === 'spring' ? 1 : 0;
    AUTUMN.value = this.season === 'autumn' ? 1 : 0;
    WIND.value = this.look.wind;
    this.from = null;
    this.blendT = 1;
  }

  /** Debug/tests: change the weather now. */
  forceWeather(sky: WeatherState['sky'], seconds = 120): void {
    this.weather = { sky, left: seconds };
  }

  update(dt: number): void {
    if (this.running && this.timeMode === 'auto') {
      this.t += (dt * this.timeScale) / DAY_SECONDS;
      if (this.t >= 1) {
        this.t -= 1;
        this.day++;
      }
    }
    this.dateTimer -= dt;
    if (this.dateTimer <= 0) {
      this.dateTimer = 5;
      this.season = seasonFor(this.seasonSetting, new Date(), this.day);
    }
    if (this.running) this.weather = stepWeather(this.weather, dt * this.timeScale, this.place, this.season, this.phase);
    easeLook(this.look, this.wanted, dt * Math.min(this.timeScale, 20), this.calm);
    if (this.raining && this.look.rain < 0.15) {
      this.raining = false;
      this.onRainEnd?.();
    } else if (!this.raining && this.look.rain > 0.5) this.raining = true;
    const k = 1 - Math.exp(-0.15 * dt);
    BLOOM.value += ((this.season === 'spring' ? 1 : 0) - BLOOM.value) * k;
    AUTUMN.value += ((this.season === 'autumn' ? 1 : 0) - AUTUMN.value) * k;
    WIND.value = this.look.wind;
    if (this.blendT < 1) this.blendT = Math.min(1, this.blendT + dt / this.blendDur);
  }

  /** The sky and light right now, into `out`. */
  compose(out: Atmosphere): Atmosphere {
    const b = this.base;
    if (this.timeMode === 'auto') atmosphereAt(this.t, b);
    else lerpAtmosphere(b, ATMOSPHERES[this.timeMode], ATMOSPHERES[this.timeMode], 0);
    applyWeather(b, this.look);
    if (this.from && this.blendT < 1) {
      const k = this.blendT * this.blendT * (3 - 2 * this.blendT);
      return lerpAtmosphere(out, this.from, b, k);
    }
    this.from = null;
    return lerpAtmosphere(out, b, b, 0);
  }
}
