// Rain, rainbow, aurora. node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/weather.mjs
export default async function (page) {
  await page.evaluate(() => { const g = window.__game; g.debugCamera([1110, 12, 765], [1170, 4, 810]); g.world.weather.cycle = 0; });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'tools/shots/weather-rain.png' });
  await page.evaluate(() => { const g = window.__game; g.world.weather.cycle = 0; g.debugCamera([200, 60, 150], [1050, 120, 700]); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/weather-rainbow.png' });
  await page.evaluate(() => { const g = window.__game; g.world.setTimeOfDay('night', 0); g.debugCamera([-500, 120, -300], [-980, 300, -1200]); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/weather-aurora.png' });
  await page.evaluate(() => { const g = window.__game; g.world.setTimeOfDay('day', 0); g.debugCamera([-1000, 170, -860], [-900, 150, -800]); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tools/shots/weather-snow.png' });
}
