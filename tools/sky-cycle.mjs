// Times of day, weather and seasons from fixed views. node tools/shot.mjs http://localhost:5173/ x.png 7000 ./tools/sky-cycle.mjs  (ONLY=dawn,rain,...)
import { startDone } from './lib.mjs';
const SAVE = { version: 6, tamingStage: 'done', tamed: true, flightUnlocked: true, quest: { found: ['kropka', 'pestka', 'kropelka', 'wicherek', 'spioszek'], whiteSeen: true, introduced: true, finale: true, shards: [] }, islands: { metFisher: true, villageFound: true, friendFreed: true, lightCrystal: true, festival: true, friend: { girl: true, name: 'Hania' } }, settings: { season: 'summer' } };
const VIEW = [[60, 30, 220], [-20, 8, 60]];
const SHOTS = {
  dawn: { t: 0.05 },
  morning: { t: 0.15 },
  noon: { t: 0.35 },
  afternoon: { t: 0.6 },
  sunset: { t: 0.75 },
  night: { t: 0.9 },
  cloudy: { t: 0.4, sky: 'cloudy' },
  rain: { t: 0.4, sky: 'rain', ground: true },
  fog: { t: 0.08, sky: 'fog' },
  spring: { t: 0.4, season: 'spring', ground: true },
  autumn: { t: 0.4, season: 'autumn', ground: true },
  autumnAir: { t: 0.5, season: 'autumn' },
};
export default async function (page) {
  await startDone(page, SAVE);
  await page.waitForTimeout(800);
  const only = process.env.ONLY?.split(',');
  for (const [name, s] of Object.entries(SHOTS)) {
    if (only && !only.includes(name)) continue;
    await page.evaluate(([s, view]) => {
      const g = window.__game;
      const e = g.world.env;
      e.t = s.t;
      e.seasonSetting = s.season ?? 'summer';
      e.forceWeather(s.sky ?? 'clear', 999);
      g.world.settleEnvironment();
      g.world.weather.rainbow && (g.world.weather.bowAmt = 0);
      if (s.ground) {
        const x = -10, z = 150;
        const y = g.world.hm.heightAt(x, z) + 1.7;
        g.debugCamera([x, y, z], [x - 30, y + 2, z - 40]);
      } else g.debugCamera(view[0], view[1]);
    }, [s, VIEW]);
    await page.waitForTimeout(3200);
    await page.screenshot({ path: `tools/shots/cycle-${name}.png` });
  }
}
