/** Test and debug helpers exposed through `window.__game` (see Game). */
import type { Game } from './Game';

export function debugState(g: Game): Record<string, unknown> {
  const a = g.adventure;
  return {
    state: g.state,
    mode: a?.mode,
    stage: a?.taming.stage,
    tamed: a?.taming.tamed,
    player: g.player?.position.toArray().map((v) => +v.toFixed(2)),
    dragon: g.dragon?.position.toArray().map((v) => +v.toFixed(2)),
    flightAltitude: a ? +(a.flight.y - g.world.hm.floorAt(a.flight.x, a.flight.z)).toFixed(2) : null,
    fps: +g.stats.fps.toFixed(1),
    pixelRatio: g.renderer?.adaptive.pixelRatio,
    discoveries: g.save.data.discoveries,
    placeholder: g.placeholder,
    quest: a?.director.quest.snapshot(),
    white: g.family?.whiteMode,
  };
}

/** Freeze gameplay and look at the dragon from a fixed camera. */
export function debugView(g: Game, cam: [number, number, number], look: [number, number, number]): void {
  g.state = 'viewer';
  g.ui.hideMenu();
  g.input.setEnabled(false);
  const d = g.dragon.position;
  g.rig.setMode('cinematic', 0.01);
  g.rig.cinePos.set(d.x + cam[0], d.y + cam[1], d.z + cam[2]);
  g.rig.cineLook.set(d.x + look[0], d.y + look[1], d.z + look[2]);
  g.rig.snapCinematic();
}

/** Absolute camera placement for screenshots of the world. */
export function debugCamera(g: Game, pos: [number, number, number], look: [number, number, number]): void {
  g.state = 'viewer';
  g.ui.hideMenu();
  g.input.setEnabled(false);
  g.rig.setMode('cinematic', 0.01);
  g.rig.cinePos.set(...pos);
  g.rig.cineLook.set(...look);
  g.rig.snapCinematic();
}
