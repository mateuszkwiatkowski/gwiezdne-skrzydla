/**
 * The contract between gameplay and the dragon's 3D model.
 *
 * To use a different model: put a glTF 2.0 binary in `public/models/`, point `url` at it,
 * and map its bone names below. Only `root`, `hips`, `chest`, `neck1`, `head` are required;
 * every other bone is optional and its procedural animation is simply skipped if missing.
 * Model space: facing +Z, Y up, about 4.5 m long. Use `scale` if the model is in other units.
 *
 * If the GLB contains animation clips, map them in `clips`; the animator will play them as a base
 * layer under the procedural look-at/blink/breathing layers (see DragonActor.useClips).
 */
export const DRAGON_RIG_CONFIG = {
  url: 'models/dragon.glb',
  scale: 1,
  /** Rotation (radians, around Y) applied if the model does not face +Z. */
  yawOffset: 0,
  /** Height of the rider's seat above the root, in model space. */
  seat: { y: 1.32, z: -0.05 },
  bones: {
    root: 'root',
    hips: 'hips',
    spine: 'spine',
    chest: 'chest',
    neck1: 'neck1',
    neck2: 'neck2',
    head: 'head',
    jaw: 'jaw',
    eye_L: 'eye_L',
    eye_R: 'eye_R',
    lid_L: 'lid_L',
    lid_R: 'lid_R',
    ear_L: 'ear_L',
    ear_R: 'ear_R',
    shoulder_L: 'shoulder_L',
    shoulder_R: 'shoulder_R',
    upperarm_L: 'upperarm_L',
    upperarm_R: 'upperarm_R',
    forearm_L: 'forearm_L',
    forearm_R: 'forearm_R',
    hand_L: 'hand_L',
    hand_R: 'hand_R',
    thigh_L: 'thigh_L',
    thigh_R: 'thigh_R',
    shin_L: 'shin_L',
    shin_R: 'shin_R',
    foot_L: 'foot_L',
    foot_R: 'foot_R',
    wing1_L: 'wing1_L',
    wing1_R: 'wing1_R',
    wing2_L: 'wing2_L',
    wing2_R: 'wing2_R',
    wingf1_L: 'wingf1_L',
    wingf1_R: 'wingf1_R',
    wingf2_L: 'wingf2_L',
    wingf2_R: 'wingf2_R',
    wingf3_L: 'wingf3_L',
    wingf3_R: 'wingf3_R',
    tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7', 'tail8', 'tail9', 'tail10', 'tail11', 'tail12'],
  },
  /** Material names in the GLB that get the game's special shaders. */
  materials: {
    body: 'Body',
    membrane: 'Membrane',
    eye: 'Eye',
    horn: 'Horn',
    mouth: 'Mouth',
    claw: 'Claw',
    nose: 'Nose',
  },
  /** Optional clip names (none in the bundled model). */
  clips: {} as Partial<Record<'idle' | 'walk' | 'fly' | 'glide', string>>,
};

export type BoneRole = Exclude<keyof typeof DRAGON_RIG_CONFIG.bones, 'tail'>;
