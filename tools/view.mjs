// node tools/shot.mjs URL out.png 6000 ./tools/view.mjs  with VIEW env: JSON {cam, look, intent, overrides, wait}
export default async function (page) {
  const v = JSON.parse(process.env.VIEW || '{}');
  await page.evaluate((v) => {
    const g = window.__game;
    g.dragon.place(0, 60, v.yaw ?? 0);
    g.debugView(v.cam ?? [3, 1.6, 4], v.look ?? [0, 1, 0.3]);
    Object.assign(g.dragon.intent, v.intent ?? {});
    g.dragon.poser.disabled = !!v.rest;
    if (v.fold) Object.assign(g.dragon.animator.fold, v.fold);
    window.__ov = v.overrides ?? null;
    if (window.__ov) setInterval(() => { g.dragon.overrides = { ...window.__ov }; }, 5);
  }, v);
  await page.waitForTimeout(v.wait ?? 2500);
}
