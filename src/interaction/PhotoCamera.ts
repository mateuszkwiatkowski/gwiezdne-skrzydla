import { Vector3 } from 'three';
import { MAX_PHOTOS } from '../save/fun';
import { VILLAGE } from '../village/villageLayout';
import type { Adventure } from './Adventure';
import type { Extra } from './Extras';
import { dragonName } from './feeding';
import { pickSubject, type Subject } from './games';
import { DRAGON_IDS } from './IslandQuest';
import { T } from '../ui/strings';

const v = new Vector3();

/** Everything that can be photographed, with its album label. */
export const PHOTO_SUBJECTS = T.fun.photo.subjects;

/**
 * The 📷 button: a little snapshot of what the girl is looking at. If something nice is in the
 * middle of the picture (an animal, a dragon, a friend), the photo goes into the album under its
 * name. Thumbnails are tiny JPEGs (about 10 KB) so the save stays small.
 */
export class PhotoCamera implements Extra {
  /** Set by the game: renders a frame and returns a small JPEG of it. */
  capture: (() => string | null) | null = null;

  constructor(private a: Adventure) {}

  private get d() {
    return this.a.d;
  }

  start(): void {}
  update(): void {}

  /** Album label of a subject key (dragons by their current names). */
  label(key: string): string {
    if ((DRAGON_IDS as readonly string[]).includes(key)) return dragonName(this.a, key as (typeof DRAGON_IDS)[number]);
    if (key === 'baby') return this.d.save.data.fun.egg.name || PHOTO_SUBJECTS.baby.label;
    if (key === 'friend') return this.a.islands.friendInfo().name;
    return PHOTO_SUBJECTS[key]?.label ?? key;
  }

  /** What's in front of the camera right now. */
  subjects(): Subject[] {
    const { world, family, dragon, camera } = this.d;
    const cam = camera.camera;
    cam.updateMatrixWorld();
    const out: Subject[] = [];
    const add = (key: string, p: Vector3, up = 1, reach?: number) => {
      v.copy(p);
      v.y += up;
      const dist = v.distanceTo(cam.position);
      v.project(cam);
      if (v.z > 1 || v.z < -1) return;
      out.push({ key, sx: v.x, sy: v.y, dist, reach });
    };
    if (!world.underground) {
      for (const c of world.critters.list) if (c.root.visible) add(c.kind, c.root.position, 0.5);
      add('fisher', new Vector3(VILLAGE.fisher.x, world.hm.heightAt(VILLAGE.fisher.x, VILLAGE.fisher.z), VILLAGE.fisher.z));
    }
    const fr = this.a.islands.friend;
    if (fr.state === 'with' || world.underground) add('friend', fr.pos);
    add(family.leaderId, dragon.position, 1.2);
    for (const actor of family.all) {
      if (!actor.root.visible) continue;
      const id = family.idOf(actor);
      if (id) add(id, actor.position, 0.8 * actor.size);
    }
    const baby = this.a.fun.egg.baby;
    if (baby?.root.visible) add('baby', baby.position, 0.5);
    const sleigh = this.a.fun.santa.sleigh.root;
    if (sleigh.visible) add('santa', sleigh.position, 1.5, 120);
    for (const x of family.extra) if (x.root.name.startsWith('cloud') && x.root.visible) add('cloud', x.position, 0.8);
    const sea = this.a.fun.sea.life;
    const dolphin = sea.dolphinAbove();
    if (dolphin) add('dolphin', dolphin, 0.3, 80);
    const whale = sea.whalePos();
    if (whale) add('whale', whale, 1.5, 160);
    return out;
  }

  take(): void {
    const { save, ui, audio } = this.d;
    const img = this.capture?.() ?? null;
    audio.click();
    ui.flash();
    if (!img) return;
    const key = pickSubject(this.subjects());
    if (!key) {
      ui.toast('📷', T.fun.photo.nothing);
      return;
    }
    const photos = save.data.fun.photos;
    const isNew = !(key in photos);
    if (isNew && Object.keys(photos).length >= MAX_PHOTOS) return;
    photos[key] = img;
    const count = Object.keys(photos).length;
    ui.toast(PHOTO_SUBJECTS[key]?.icon ?? '📷', T.fun.photo.took(this.label(key)), isNew ? T.fun.photo.count(count, Object.keys(PHOTO_SUBJECTS).length) : T.fun.photo.again);
    if (count >= 10) this.a.discover('photos');
    save.flush();
  }
}
