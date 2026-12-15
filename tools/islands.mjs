// node tools/shot.mjs http://localhost:5173/ out.png 6000 ./tools/islands.mjs   (ONLY=name1,name2)
const views = {
  archipelago: [[0, 900, 1500], [0, 0, -100]],
  jungleApproach: [[700, 80, 380], [1050, 30, 700]],
  jungleBay: [[1260, 90, 980], [1150, 0, 790]],
  village: [[1090, 18, 740], [1170, 2, 810]],
  villageLow: [[1150, 6, 760], [1135, 3, 790]],
  pier: [[1200, 8, 790], [1150, 3, 780]],
  lighthouse: [[1180, 30, 860], [1260, 35, 860]],
  jungleForest: [[960, 30, 620], [1030, 40, 680]],
  alpineApproach: [[-620, 90, -520], [-980, 80, -840]],
  meadow: [[-780, 50, -680], [-960, 80, -860]],
  lake: [[-850, 50, -700], [-910, 36, -748]],
  peaks: [[-1250, 220, -500], [-980, 100, -900]],
  snowfall: [[-880, 60, -720], [-955, 60, -760]],
  bell: [[1150, 6, 775], [1160, 3, 790]],
  fromBeach: [[2, 12, 410], [700, 40, 600]],
};
export default async function (page) {
  const only = process.env.ONLY?.split(',');
  for (const [name, [pos, look]] of Object.entries(views)) {
    if (only && !only.includes(name)) continue;
    await page.evaluate(([p, l]) => window.__game.debugCamera(p, l), [pos, look]);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/shots/isl-${name}.png` });
  }
}
