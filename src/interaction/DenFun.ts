import { BoxGeometry, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, Vector3 } from 'three';
import { accessory, WEAR_ON } from '../dragon/accessories';
import type { DragonActor } from '../dragon/DragonActor';
import { PALETTES, BABY_PALETTES } from '../dragon/DragonMaterials';
import { tintedGlowMaterial } from '../render/materials';
import { T } from '../ui/strings';
import { ALL_ZONES } from '../world/archipelago';
import { Den } from '../world/Den';
import type { Adventure } from './Adventure';
import type { Extra, ExtraContext, GuideTarget } from './Extras';
import { nearestGuide } from './Extras';
import { dragonName } from './feeding';
import { DRAGON_IDS, type DragonId } from './IslandQuest';
import { isDeco, isWear, nextDeco, TREASURES, type DecoId, type TreasureId } from './treasures';

const tmp = new Vector3();

interface Marker {
  id: TreasureId;
  at: Vector3;
  mesh: Group;
}

/**
 * Treasures hidden around the islands, and the dragon's den where they go: things to wear in the
 * wardrobe chest, things to make the den cosy on six places round the nest. Each dragon (and the
 * girl's own little one) can wear one thing; it shows on the dragon wherever it goes.
 */
export class DenFun implements Extra {
  readonly den: Den;
  private markers: Marker[] = [];
  private worn = new Map<string, Group>();
  private syncTimer = 0;
  private sparkle = 0;
  private wardrobeOpen = false;

  constructor(private a: Adventure) {
    const { world } = a.d;
    this.den = new Den(world.hm, world.colliders);
    world.scene.add(this.den.group);
    // No grass through the nest and the blanket.
    world.cover.clear(this.den.centre.x, this.den.centre.z, 4);
    const boxM = new MeshStandardMaterial({ color: '#2f8a8a', roughness: 0.5 });
    const trimM = new MeshStandardMaterial({ color: '#ffd34a', roughness: 0.35 });
    const gemM = tintedGlowMaterial({ emissiveIntensity: 1.3, roughness: 0.3 });
    gemM.color.set('#ffe27a');
    for (const t of TREASURES) {
      const at = this.spotFor(t.zone, t.angle, t.dist);
      const g = new Group();
      g.add(new Mesh(new BoxGeometry(0.6, 0.4, 0.45).translate(0, 0.2, 0), boxM), new Mesh(new BoxGeometry(0.64, 0.08, 0.49).translate(0, 0.36, 0), trimM));
      const gem = new Mesh(new OctahedronGeometry(0.16, 0), gemM);
      gem.position.y = 0.85;
      gem.name = 'gem';
      g.add(gem);
      g.traverse((o) => (o.castShadow = true));
      g.position.copy(at);
      g.rotation.y = t.angle;
      world.scene.add(g);
      this.markers.push({ id: t.id, at, mesh: g });
    }
  }

  private get d() {
    return this.a.d;
  }

  private get fun() {
    return this.d.save.data.fun;
  }

  /** A dry, gentle spot near a zone's centre (searching outwards from the planned place). */
  private spotFor(zone: string, angle: number, dist: number): Vector3 {
    const hm = this.d.world.hm;
    const z = ALL_ZONES.find((q) => q.id === zone)!;
    for (let k = 0; k < 80; k++) {
      const r = z.radius * dist + k * 1.5;
      const a = angle + k * 0.37;
      const x = z.centre[0] + Math.cos(a) * r;
      const y = z.centre[1] + Math.sin(a) * r;
      if (hm.waterAt(x, y) <= 0 && hm.heightAt(x, y) > 0.6 && hm.slopeDegAt(x, y) < 18) return new Vector3(x, hm.heightAt(x, y), y);
    }
    return new Vector3(z.centre[0], hm.heightAt(z.centre[0], z.centre[1]), z.centre[1]);
  }

  start(): void {
    for (const m of this.markers) m.mesh.visible = !this.fun.treasures.includes(m.id);
    this.fun.den.forEach((d, i) => this.den.setDeco(i, d));
    for (const g of this.worn.values()) g.removeFromParent();
    this.worn.clear();
    this.syncTimer = 0;
  }

  private get open(): boolean {
    return this.a.taming.tamed;
  }

  update(dt: number): void {
    const { world, player } = this.d;
    const outside = !world.underground;
    this.den.group.visible = outside;
    this.den.update(dt);
    for (const m of this.markers) {
      m.mesh.visible = outside && this.open && !this.fun.treasures.includes(m.id);
      const gem = m.mesh.getObjectByName('gem')!;
      gem.rotation.y += dt * 1.5;
      gem.position.y = 0.85 + Math.sin(this.a.t * 2 + m.at.x) * 0.08;
    }
    // A little twinkle on the nearest hidden treasure, so it's spotted from a distance.
    this.sparkle -= dt;
    if (this.sparkle <= 0 && outside) {
      this.sparkle = 1.6;
      const near = this.markers.find((m) => m.mesh.visible && m.at.distanceTo(player.position) < 40);
      if (near) world.puffs.emit('sparkle', tmp.copy(near.at).setY(near.at.y + 0.9));
    }
    if (outside && this.open && this.den.centre.distanceTo(player.position) < 9) this.a.discover('den');
    this.syncTimer -= dt;
    if (this.syncTimer <= 0) {
      this.syncTimer = 0.5;
      this.syncWorn();
    }
  }

  // --- wearing --------------------------------------------------------------------------

  private actorFor(key: string): DragonActor | null {
    const { family, dragon } = this.d;
    if (key === 'baby') return this.a.fun.egg.baby;
    return (DRAGON_IDS as readonly string[]).includes(key) ? family.actorOf(key as DragonId, dragon) : null;
  }

  /** Each worn thing sits on whichever actor is that dragon now (looks swap while riding others). */
  private syncWorn(): void {
    const want = this.fun.worn;
    for (const [key, g] of this.worn) {
      if (want[key] !== g.name.slice(5)) {
        g.removeFromParent();
        this.worn.delete(key);
      }
    }
    for (const [key, id] of Object.entries(want)) {
      const actor = this.actorFor(key);
      if (!actor || !isWear(id)) continue;
      let g = this.worn.get(key);
      if (!g) {
        g = accessory(id);
        this.worn.set(key, g);
      }
      const holder = WEAR_ON[id] === 'neck' ? actor.neck : actor.crown;
      if (g.parent !== holder) holder.add(g);
    }
  }

  private wearers() {
    const { family, dragon, save } = this.d;
    const s = save.data.settings;
    const out = [{ key: 'wegielek', name: s.dragonName, palette: PALETTES.coal }];
    for (const id of DRAGON_IDS) {
      if (id === 'wegielek') continue;
      if (!family.flock.has(family.actorOf(id, dragon))) continue;
      const pal = id === 'perelka' ? PALETTES.pearl : id === 'bursztyn' ? PALETTES.amber : PALETTES[id];
      out.push({ key: id, name: dragonName(this.a, id), palette: pal });
    }
    const egg = this.fun.egg;
    if (egg.stage === 'hatched' && this.a.fun.egg.baby) out.push({ key: 'baby', name: egg.name, palette: BABY_PALETTES[egg.palette].palette });
    return out;
  }

  private async openWardrobe(): Promise<void> {
    const { ui, input, save, audio } = this.d;
    const items = this.fun.treasures.filter(isWear).map((id) => ({ id, icon: T.fun.treasures.icons[id], name: T.fun.treasures.labels[id] }));
    if (!items.length) {
      ui.toast('🎀', T.fun.wardrobe.empty);
      return;
    }
    this.wardrobeOpen = true;
    this.den.lidWant = 1;
    audio.click();
    input.setEnabled(false);
    await ui.wardrobe.show(
      this.wearers(),
      items,
      (key) => this.fun.worn[key] ?? null,
      (key, item) => {
        if (item && isWear(item)) this.fun.worn[key] = item;
        else delete this.fun.worn[key];
        this.syncWorn();
        audio.sparkle();
        if (item) this.a.discover('wardrobe');
      },
    );
    this.wardrobeOpen = false;
    this.den.lidWant = 0;
    if (!ui.pauseOpen) input.setEnabled(true);
    save.flush();
  }

  // --- the ✋ button ------------------------------------------------------------------------

  context(p: Vector3): ExtraContext | null {
    if (!this.open || this.d.world.underground || this.wardrobeOpen) return null;
    const m = this.markers.find((q) => q.mesh.visible && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 2.4);
    if (m) return { kind: 'extra', icon: '✨', label: T.fun.treasures.open, run: () => this.take(m), pulse: true };
    const den = this.den;
    if (Math.hypot(den.chest.x - p.x, den.chest.z - p.z) < 2.3) return { kind: 'extra', icon: '🎀', label: T.fun.wardrobe.title, run: () => void this.openWardrobe() };
    if (den.centre.distanceTo(p) > 8) return null;
    const placed = this.fun.den;
    for (let i = 0; i < den.slots.length; i++) {
      if (Math.hypot(den.slots[i].x - p.x, den.slots[i].z - p.z) > 1.3) continue;
      const next = nextDeco(this.fun.treasures, placed, i);
      if (!next && !placed[i]) return null;
      const icon = next ? T.fun.treasures.icons[next] : '🔄';
      return { kind: 'extra', icon, label: next ? T.fun.treasures.put(T.fun.treasures.names[next]) : T.fun.treasures.clear, run: () => this.place(i, next) };
    }
    return null;
  }

  private take(m: Marker): void {
    const { ui, audio, world } = this.d;
    this.fun.treasures.push(m.id);
    m.mesh.visible = false;
    world.puffs.emit('sparkle', tmp.copy(m.at).setY(m.at.y + 0.8));
    audio.discover();
    const name = T.fun.treasures.names[m.id];
    ui.toast(T.fun.treasures.icons[m.id], isWear(m.id) ? T.fun.treasures.foundWear(name) : T.fun.treasures.foundDeco(name), T.fun.treasures.count(this.fun.treasures.length, TREASURES.length));
    if (this.fun.treasures.length === TREASURES.length) this.a.later(1.5, () => ui.toast('🏆', T.fun.treasures.all));
    this.a.busy = 0.6;
    this.d.save.flush();
  }

  private place(slot: number, id: DecoId | null): void {
    this.fun.den[slot] = id;
    this.den.setDeco(slot, id);
    if (id) this.d.world.puffs.emit('sparkle', tmp.copy(this.den.slots[slot]).setY(this.den.slots[slot].y + 0.6));
    this.d.audio.sparkle();
    this.a.busy = 0.4;
    this.d.save.markDirty();
  }

  // --- where to go ---------------------------------------------------------------------------

  farGuide(): GuideTarget | null {
    if (!this.open || this.d.world.underground) return null;
    const found = this.fun.treasures;
    // Found something but never been to the den: show the way there first.
    if (found.length && !this.d.save.data.discoveries.includes('den')) return { pos: this.den.centre, icon: '🏡' };
    return nearestGuide(this.a.focus, this.markers.filter((m) => m.mesh.visible).map((m) => m.at), '✨');
  }

  hint(): string | null {
    if (!this.open || this.den.centre.distanceTo(this.d.player.position) > 9) return null;
    const decos = this.fun.treasures.filter(isDeco).length;
    if (!this.fun.treasures.length) return T.fun.treasures.hintEmpty;
    return decos && this.fun.den.every((d) => !d) ? T.fun.treasures.hintPlace : null;
  }
}

