import { Bone, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { DRAGON_RIG_CONFIG, type BoneRole } from './DragonRig';

interface BoneRec {
  bone: Object3D;
  restLocal: Quaternion;
  restWorld: Quaternion; // orientation in model space at rest
  restWorldInv: Quaternion;
  restPos: Vector3;
  restScale: Vector3;
  parentRestWorldInv: Matrix4;
  delta: Quaternion; // accumulated model-space rotation this frame
  offset: Vector3; // model-space translation this frame
  scale: number;
  dirty: boolean;
}

const AX = new Vector3(1, 0, 0);
const AY = new Vector3(0, 1, 0);
const AZ = new Vector3(0, 0, 1);
const tmpQ = new Quaternion();
const tmpQ2 = new Quaternion();
const tmpV = new Vector3();

/**
 * Applies procedural rotations to the dragon's bones in *model space* (X = dragon's left,
 * Y = up, Z = forward), independent of how each bone's local axes were authored.
 * Every frame: `begin()`, then any number of rot/offset calls, then `commit()`.
 */
export class DragonPoser {
  private recs = new Map<string, BoneRec>();
  readonly tail: BoneRec[] = [];

  constructor(modelRoot: Object3D) {
    modelRoot.updateMatrixWorld(true);
    const rootInv = new Matrix4().copy(modelRoot.matrixWorld).invert();
    const byName = new Map<string, Object3D>();
    modelRoot.traverse((o) => {
      if ((o as Bone).isBone || o.name) byName.set(o.name, o);
    });
    const make = (bone: Object3D): BoneRec => {
      const world = new Matrix4().multiplyMatrices(rootInv, bone.matrixWorld);
      const restWorld = new Quaternion();
      world.decompose(new Vector3(), restWorld, new Vector3());
      const parentWorld = bone.parent ? new Matrix4().multiplyMatrices(rootInv, bone.parent.matrixWorld) : new Matrix4();
      return {
        bone,
        restLocal: bone.quaternion.clone(),
        restWorld,
        restWorldInv: restWorld.clone().invert(),
        restPos: bone.position.clone(),
        restScale: bone.scale.clone(),
        parentRestWorldInv: parentWorld.invert(),
        delta: new Quaternion(),
        offset: new Vector3(),
        scale: 1,
        dirty: false,
      };
    };
    const map = DRAGON_RIG_CONFIG.bones;
    for (const [role, name] of Object.entries(map)) {
      if (role === 'tail') continue;
      const b = byName.get(name as string);
      if (b) this.recs.set(role, make(b));
    }
    for (const name of map.tail) {
      const b = byName.get(name);
      if (b) this.tail.push(make(b));
    }
  }

  has(role: BoneRole): boolean {
    return this.recs.has(role);
  }

  /** Bone object for attaching things (rider, carried fish). */
  bone(role: BoneRole): Object3D | undefined {
    return this.recs.get(role)?.bone;
  }

  /** Bone's rest direction (its local +Y, which glTF bones conventionally point along) in model space. */
  restAxis(role: BoneRole, out = new Vector3()): Vector3 {
    const r = this.recs.get(role);
    if (!r) return out.set(0, 0, 1);
    return out.set(0, 1, 0).applyQuaternion(r.restWorld);
  }

  begin(): void {
    for (const r of this.recs.values()) this.reset(r);
    for (const r of this.tail) this.reset(r);
  }

  private reset(r: BoneRec): void {
    r.delta.identity();
    r.offset.set(0, 0, 0);
    r.scale = 1;
    r.dirty = true;
  }

  private rotRec(r: BoneRec | undefined, axis: Vector3, angle: number): void {
    if (!r || angle === 0) return;
    tmpQ.setFromAxisAngle(axis, angle);
    r.delta.premultiply(tmpQ);
  }

  /** Rotation about model X: positive tips a forward-pointing bone downwards. */
  rotX(role: BoneRole, a: number): void {
    this.rotRec(this.recs.get(role), AX, a);
  }
  /** Rotation about model Y: positive turns a forward-pointing bone to the dragon's left. */
  rotY(role: BoneRole, a: number): void {
    this.rotRec(this.recs.get(role), AY, a);
  }
  /** Rotation about model Z: positive rolls the top towards the dragon's right. */
  rotZ(role: BoneRole, a: number): void {
    this.rotRec(this.recs.get(role), AZ, a);
  }
  rotAxis(role: BoneRole, axis: Vector3, a: number): void {
    this.rotRec(this.recs.get(role), axis, a);
  }

  tailRot(i: number, ax: 'x' | 'y' | 'z', a: number): void {
    this.rotRec(this.tail[i], ax === 'x' ? AX : ax === 'y' ? AY : AZ, a);
  }

  offset(role: BoneRole, x: number, y: number, z: number): void {
    const r = this.recs.get(role);
    if (r) r.offset.set(x, y, z);
  }

  scale(role: BoneRole, s: number): void {
    const r = this.recs.get(role);
    if (r) r.scale = s;
  }

  /** Debug: show the bind pose. */
  disabled = false;

  commit(): void {
    if (this.disabled) {
      for (const r of [...this.recs.values(), ...this.tail]) this.reset(r);
    }
    for (const r of this.recs.values()) this.apply(r);
    for (const r of this.tail) this.apply(r);
  }

  private apply(r: BoneRec): void {
    // local = restLocal * (restWorld^-1 * delta * restWorld)
    tmpQ2.copy(r.restWorldInv).multiply(r.delta).multiply(r.restWorld);
    r.bone.quaternion.copy(r.restLocal).multiply(tmpQ2);
    if (r.offset.lengthSq() > 0) {
      // Model-space offset into the parent's (rest) space.
      tmpV.copy(r.offset).transformDirection(r.parentRestWorldInv).multiplyScalar(r.offset.length());
      r.bone.position.copy(r.restPos).add(tmpV);
    } else {
      r.bone.position.copy(r.restPos);
    }
    r.bone.scale.copy(r.restScale).multiplyScalar(r.scale);
  }
}
