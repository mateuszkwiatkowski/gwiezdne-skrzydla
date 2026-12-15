import { Bone, CapsuleGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Quaternion, SphereGeometry, Vector3 } from 'three';

/**
 * Stand-in dragon used only if the GLB can't be loaded. Same bone names as the real rig,
 * rigid capsule parts. Clearly simpler than the real model, but the game stays playable.
 */

type B = [name: string, parent: string | null, head: [number, number, number], tail: [number, number, number]];

// Positions in three.js model space (facing +Z, Y up, left = +X), converted from the Blender rig.
const BONES: B[] = [
  ['root', null, [0, 0, 0], [0, 0, -0.3]],
  ['hips', 'root', [0, 0.82, -0.58], [0, 0.84, -0.28]],
  ['spine', 'hips', [0, 0.84, -0.28], [0, 0.86, 0.06]],
  ['chest', 'spine', [0, 0.86, 0.06], [0, 0.98, 0.56]],
  ['neck1', 'chest', [0, 0.98, 0.56], [0, 1.16, 0.84]],
  ['neck2', 'neck1', [0, 1.16, 0.84], [0, 1.36, 1.06]],
  ['head', 'neck2', [0, 1.36, 1.06], [0, 1.44, 1.62]],
  ['jaw', 'head', [0, 1.37, 1.2], [0, 1.32, 1.66]],
  ['eye_L', 'head', [0.14, 1.57, 1.41], [0.18, 1.58, 1.5]],
  ['eye_R', 'head', [-0.14, 1.57, 1.41], [-0.18, 1.58, 1.5]],
  ['ear_L', 'head', [0.2, 1.52, 1.16], [0.37, 1.57, 0.92]],
  ['ear_R', 'head', [-0.2, 1.52, 1.16], [-0.37, 1.57, 0.92]],
  ['wing1_L', 'chest', [0.2, 1.06, 0.36], [0.95, 1.2, 0.16]],
  ['wing2_L', 'wing1_L', [0.95, 1.2, 0.16], [1.78, 1.24, 0.4]],
  ['wingf1_L', 'wing2_L', [1.78, 1.24, 0.4], [3.35, 1.2, -0.02]],
  ['wingf2_L', 'wing2_L', [1.78, 1.24, 0.4], [3.0, 1.13, -0.9]],
  ['wingf3_L', 'wing2_L', [1.78, 1.24, 0.4], [2.15, 1.06, -1.3]],
  ['wing1_R', 'chest', [-0.2, 1.06, 0.36], [-0.95, 1.2, 0.16]],
  ['wing2_R', 'wing1_R', [-0.95, 1.2, 0.16], [-1.78, 1.24, 0.4]],
  ['wingf1_R', 'wing2_R', [-1.78, 1.24, 0.4], [-3.35, 1.2, -0.02]],
  ['wingf2_R', 'wing2_R', [-1.78, 1.24, 0.4], [-3.0, 1.13, -0.9]],
  ['wingf3_R', 'wing2_R', [-1.78, 1.24, 0.4], [-2.15, 1.06, -1.3]],
  ['upperarm_L', 'chest', [0.28, 0.66, 0.42], [0.29, 0.34, 0.47]],
  ['forearm_L', 'upperarm_L', [0.29, 0.34, 0.47], [0.29, 0.08, 0.52]],
  ['upperarm_R', 'chest', [-0.28, 0.66, 0.42], [-0.29, 0.34, 0.47]],
  ['forearm_R', 'upperarm_R', [-0.29, 0.34, 0.47], [-0.29, 0.08, 0.52]],
  ['thigh_L', 'hips', [0.22, 0.76, -0.56], [0.29, 0.43, -0.75]],
  ['shin_L', 'thigh_L', [0.29, 0.43, -0.75], [0.29, 0.1, -0.62]],
  ['thigh_R', 'hips', [-0.22, 0.76, -0.56], [-0.29, 0.43, -0.75]],
  ['shin_R', 'thigh_R', [-0.29, 0.43, -0.75], [-0.29, 0.1, -0.62]],
];

export function buildPlaceholderDragon(): Group {
  const scene = new Group();
  const body = new MeshStandardMaterial({ color: '#1c2030' });
  body.name = 'Body';
  const membrane = new MeshStandardMaterial({ color: '#2a3577' });
  membrane.name = 'Membrane';
  const eye = new MeshStandardMaterial({ color: '#ffb030' });
  eye.name = 'Eye';
  const bones = new Map<string, Bone>();
  const world = new Map<string, Vector3>();
  const up = new Vector3(0, 1, 0);

  const addTube = (parent: Object3D, from: Vector3, to: Vector3, r: number, mat: MeshStandardMaterial) => {
    const len = from.distanceTo(to);
    const m = new Mesh(new CapsuleGeometry(r, Math.max(0.01, len - r), 4, 10), mat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.copy(new Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize()));
    parent.add(m);
  };

  for (const [name, parent, head, tail] of BONES) {
    const b = new Bone();
    b.name = name;
    const h = new Vector3(...head);
    world.set(name, h);
    const p = parent ? bones.get(parent)! : scene;
    b.position.copy(parent ? h.clone().sub(world.get(parent)!) : h);
    p.add(b);
    bones.set(name, b);
    const t = new Vector3(...tail).sub(h);
    const r = name.startsWith('wingf') ? 0.03 : name.startsWith('wing') ? 0.06 : name.startsWith('ear') ? 0.05 : 0.12;
    if (name === 'root' || name.startsWith('eye')) continue;
    addTube(b, new Vector3(), t, name === 'head' ? 0.26 : name === 'chest' || name === 'spine' || name === 'hips' ? 0.36 : r, name.startsWith('ear') ? membrane : body);
  }
  for (const s of ['L', 'R']) {
    const e = new Mesh(new SphereGeometry(0.085, 20, 12), eye);
    e.geometry.applyQuaternion(new Quaternion().setFromUnitVectors(up, new Vector3(s === 'L' ? 0.36 : -0.36, 0.12, 0.92).normalize()));
    bones.get(`eye_${s}`)!.add(e);
  }
  // Tail chain.
  let prev = bones.get('hips')!;
  let prevPos = world.get('hips')!;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const pos = new Vector3(0, 0.8 - 0.3 * t, -0.82 - 2.4 * t);
    const b = new Bone();
    b.name = `tail${i}`;
    b.position.copy(pos.clone().sub(prevPos));
    prev.add(b);
    addTube(b, new Vector3(), new Vector3(0, -0.025, -0.2), 0.2 * (1 - t * 0.8), body);
    prev = b;
    prevPos = pos;
  }
  scene.traverse((o) => {
    o.castShadow = true;
  });
  return scene;
}
