// Fixed views for before/after comparisons. OUT=before|after node tools/shot.mjs URL x.png 7000 ./tools/look.mjs
const views = {
  beach: [[20, 8, 420], [-9, 4, 364]],
  valley: [[60, 30, 220], [-20, 8, 60]],
  overview: [[0, 260, 650], [0, 0, 0]],
  cliffs: [[150, 60, -150], [270, 60, -290]],
  lagoon: [[-250, 30, 20], [-352, 0, -40]],
  jungleBay: [[1260, 90, 980], [1150, 0, 790]],
  village: [[1090, 18, 740], [1170, 2, 810]],
  peaks: [[-1250, 220, -500], [-980, 100, -900]],
  meadow: [[-780, 50, -680], [-960, 80, -860]],
  flyHigh: [[300, 140, 600], [0, 20, 100]],
};
export default async function (page) {
  const out = process.env.OUT ?? 'after';
  const only = process.env.ONLY?.split(',');
  for (const [name, [pos, look]] of Object.entries(views)) {
    if (only && !only.includes(name)) continue;
    await page.evaluate(([p, l]) => window.__game.debugCamera(p, l), [pos, look]);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/${out}/${name}.png` });
  }
  if (!only || only.includes('sunset')) {
    await page.evaluate(() => { window.__game.world.setTimeOfDay('sunset', 0); window.__game.debugCamera([150, 60, -150], [400, 40, -350]); });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/${out}/sunset.png` });
  }
  if (!only || only.includes('night')) {
    await page.evaluate(() => { window.__game.world.setTimeOfDay('night', 0); window.__game.debugCamera([-120, 40, -250], [-150, 21, -332]); });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/${out}/night.png` });
  }
}
