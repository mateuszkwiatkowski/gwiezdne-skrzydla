import { describe, expect, it } from 'vitest';
import doneSave from '../fixtures/done.json' with { type: 'json' };
import { defaultSave, migrate, SAVE_KEY, SAVE_VERSION, SaveSystem, type StorageLike } from '../../src/save/SaveSystem';

class MemStorage implements StorageLike {
  map = new Map<string, string>();
  full = false;
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.full) {
      const e = new Error('quota');
      e.name = 'QuotaExceededError';
      throw e;
    }
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
}

describe('save system', () => {
  it('starts with defaults and no progress', () => {
    const s = new SaveSystem(new MemStorage());
    expect(s.data.tamingStage).toBe('approach');
    expect(s.hasProgress).toBe(false);
    expect(s.data.settings.simpleFlight).toBe(true);
  });

  it('round-trips progress, discoveries, position and settings', () => {
    const st = new MemStorage();
    const a = new SaveSystem(st);
    a.data.tamingStage = 'done';
    a.data.tamed = true;
    a.data.flightUnlocked = true;
    a.discover('lagoon');
    a.discover('lagoon');
    a.data.player = { x: 10, z: 20, yaw: 1 };
    a.data.settings.musicVolume = 0.2;
    a.data.settings.dragonName = 'Iskierka';
    expect(a.flush()).toBe('ok');
    const b = new SaveSystem(st);
    expect(b.data.tamed).toBe(true);
    expect(b.data.flightUnlocked).toBe(true);
    expect(b.data.discoveries).toEqual(['lagoon']);
    expect(b.data.player).toEqual({ x: 10, z: 20, yaw: 1 });
    expect(b.data.settings.musicVolume).toBe(0.2);
    expect(b.data.settings.dragonName).toBe('Iskierka');
    expect(b.hasProgress).toBe(true);
  });

  it('autosaves only after a short delay when dirty', () => {
    const st = new MemStorage();
    const s = new SaveSystem(st);
    s.markDirty();
    s.tick(1);
    expect(st.map.has(SAVE_KEY)).toBe(false);
    s.tick(4);
    expect(st.map.has(SAVE_KEY)).toBe(true);
  });

  it('reports a full storage instead of crashing', () => {
    const st = new MemStorage();
    st.full = true;
    const s = new SaveSystem(st);
    expect(s.flush()).toBe('full');
  });

  it('works without storage at all (private mode)', () => {
    const s = new SaveSystem(null);
    expect(s.flush()).toBe('unavailable');
    expect(s.data.tamingStage).toBe('approach');
  });

  it('survives corrupt data', () => {
    const st = new MemStorage();
    st.setItem(SAVE_KEY, '{not json');
    const s = new SaveSystem(st);
    expect(s.data).toEqual({ ...defaultSave(), updatedAt: 0 });
  });

  it('migrates v1 saves and clamps bad values', () => {
    const m = migrate({ tamed: true, settings: { musicVolume: 7, quality: 'ultra', sensitivity: -3 }, player: { x: 'a' } });
    expect(m.tamingStage).toBe('friends');
    expect(m.tamed).toBe(true);
    expect(m.settings.musicVolume).toBe(1);
    expect(m.settings.quality).toBe('auto');
    expect(m.settings.sensitivity).toBe(0.5);
    expect(m.player).toBeNull();
  });

  it('lets texts wait for a tap unless a parent picked a timed pace', () => {
    expect(migrate({}).settings.textWait).toBe('tap');
    // The old timed setting was too quick, so its value is not carried over.
    expect(migrate({ settings: { textPace: 'slow' } }).settings.textWait).toBe('tap');
    expect(migrate({ settings: { textWait: 'slow' } }).settings.textWait).toBe('slow');
    expect(migrate({ settings: { textWait: 'fast' } }).settings.textWait).toBe('tap');
  });

  it('resumes interrupted cutscenes at a stable point', () => {
    expect(migrate({ tamingStage: 'bonding' }).tamingStage).toBe('pet');
    expect(migrate({ tamingStage: 'eating' }).tamingStage).toBe('friends');
  });

  it('keeps settings when starting a new adventure', () => {
    const s = new SaveSystem(new MemStorage());
    s.data.tamingStage = 'done';
    s.data.settings.muted = true;
    s.resetProgress();
    expect(s.data.tamingStage).toBe('approach');
    expect(s.data.settings.muted).toBe(true);
  });

  it('exports and imports a backup', () => {
    const a = new SaveSystem(new MemStorage());
    a.data.tamingStage = 'done';
    a.discover('glade');
    const text = a.exportText();
    const b = new SaveSystem(new MemStorage());
    expect(b.importText(text)).toBe(true);
    expect(b.data.discoveries).toContain('glade');
    expect(b.importText('nonsense')).toBe(false);
  });
});

describe('names from a save never become HTML', () => {
  it('strips markup characters and keeps names short', async () => {
    const { cleanName, esc } = await import('../../src/core/text');
    expect(cleanName('  <img src=x onerror=alert(1)>  ')).toBe('img src=x onerror=al');
    expect(cleanName('Węgielek')).toBe('Węgielek');
    expect(cleanName('a'.repeat(40))).toHaveLength(20);
    expect(cleanName(42)).toBe('');
    expect(esc('<b>"x"&\'')).toBe('&#60;b&#62;&#34;x&#34;&#38;&#39;');
    const s = migrate({ settings: { dragonName: '<script>x</script>', friendName: '"><svg>' }, islands: { friend: { girl: true, name: '<i>Ola</i>' } } });
    expect(s.settings.dragonName).not.toMatch(/[<>"]/);
    expect(s.settings.friendName).not.toMatch(/[<>"]/);
    expect(s.islands.friend?.name).toBe('iOla/i');
  });
});

describe('save under the old working title', () => {
  it('is picked up once and kept as a backup', () => {
    const st = new MemStorage();
    st.setItem('skrzydla-stary/save', JSON.stringify({ version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, updatedAt: 5 }));
    st.setItem('other/save', JSON.stringify({ version: 6, tamingStage: 'fish', updatedAt: 9 }));
    const s = new SaveSystem(st);
    expect(s.existed).toBe(true);
    expect(s.data.tamingStage).toBe('done');
    s.flush();
    expect(st.map.has(SAVE_KEY)).toBe(true);
    expect(st.map.has('skrzydla-stary/save')).toBe(true);
    // From now on the current key wins.
    st.setItem(SAVE_KEY, JSON.stringify({ version: 6, tamingStage: 'approach', updatedAt: 1 }));
    expect(new SaveSystem(st).data.tamingStage).toBe('approach');
  });
});

describe('calling the player by name', () => {
  it('makes a fitting Polish vocative', async () => {
    const { vocative } = await import('../../src/ui/polish');
    expect(['Hanka', 'Zosia', 'Ola', 'Anna', 'Julka', 'Tomek'].map(vocative)).toEqual(['Hanko', 'Zosiu', 'Olu', 'Anno', 'Julko', 'Tomek']);
  });
  it('keeps the name in the settings', () => {
    expect(defaultSave().settings.playerName).toBe('');
    expect(migrate({ settings: { playerName: ' Ala ' } }).settings.playerName).toBe('Ala');
  });
});

describe('dragon names as the object', () => {
  it('says "Znalazłaś Kropkę / Wicherka / Śpioszka"', async () => {
    const { dragonAccusative } = await import('../../src/ui/polish');
    expect(['Kropka', 'Pestka', 'Wicherek', 'Śpioszek', 'Węgielek', 'Bursztyn'].map(dragonAccusative)).toEqual(['Kropkę', 'Pestkę', 'Wicherka', 'Śpioszka', 'Węgielka', 'Bursztyna']);
  });
});

describe('autosave', () => {
  it('notices a change even when nobody marked it', () => {
    const st = new MemStorage();
    const s = new SaveSystem(st);
    s.tick(5);
    expect(st.map.has(SAVE_KEY)).toBe(false);
    s.data.fun.snowmen = 3;
    s.tick(5);
    expect(JSON.parse(st.map.get(SAVE_KEY)!).fun.snowmen).toBe(3);
  });

  it('keeps unknown setting values out and fills in the defaults', () => {
    const d = migrate({ version: 6, settings: { quality: 'ultra', season: 'winter', weather: 'storm', muted: 'yes', puzzles: 'harder' } }).settings;
    expect([d.quality, d.season, d.weather, d.muted, d.puzzles]).toEqual(['auto', 'winter', 'live', false, 'harder']);
  });

  it('the shared "all done" fixture is a current save (bump it with SAVE_VERSION)', () => {
    expect(doneSave.version).toBe(SAVE_VERSION);
    expect(migrate(doneSave).version).toBe(SAVE_VERSION);
  });
});
