/**
 * Short one-off dragon actions layered over the pose: eating, hops, head tilts, and the little
 * personal touches (sneezing at a cow, yawning, bowing, tossing a fish, fluttering the wings).
 */
import { clamp, lerp, smoothstep } from '../core/math';
import type { PoseTargets } from './DragonAnimator';

export type DragonAction = 'eat' | 'hop' | 'tilt' | 'sniff' | 'startle' | 'nuzzle' | 'sneeze' | 'yawn' | 'bow' | 'toss' | 'flutter';
export type DragonEvent = 'chomp' | 'happy' | 'purr' | 'flap' | 'step' | 'curious' | 'startle' | 'land' | 'sneeze' | 'yawn';

export const ACTION_DUR: Record<DragonAction, number> = {
  eat: 2.8,
  hop: 1.4,
  tilt: 1.8,
  sniff: 1.4,
  startle: 1.2,
  nuzzle: 2.2,
  sneeze: 1.5,
  yawn: 2,
  bow: 1.8,
  toss: 1.6,
  flutter: 1.6,
};

/** Write the pose for action `kind` at time `t`; `once` fires an event a single time. */
export function applyAction(kind: DragonAction, t: number, dur: number, T: PoseTargets, once: (key: string, at: number, ev: DragonEvent) => void): void {
  switch (kind) {
    case 'eat': {
      // Lower the head, snap, toss the head back, chew, then a happy wiggle.
      T.lookWeight = t < 1.0 ? 0.3 : T.lookWeight;
      T.headDown = smoothstep(0, 0.4, t) * (1 - smoothstep(0.75, 1.0, t));
      T.jaw = t > 0.35 && t < 0.62 ? 1 : t > 1.25 && t < 2.1 ? 0.25 * (0.5 + 0.5 * Math.sin(t * 22)) : 0;
      if (t > 0.9 && t < 1.3) {
        T.lookPitch = 0.7;
        T.lookWeight = 1;
        T.lookYaw = 0;
      }
      T.mood = lerp(T.mood, 1, smoothstep(1.2, 2.0, t));
      T.wag = smoothstep(1.2, 1.8, t);
      once('chomp', 0.6, 'chomp');
      once('happy', 2.1, 'happy');
      break;
    }
    case 'hop':
      T.hop = (clamp(t / dur, 0, 1) * 2) % 1;
      T.wag = 1;
      T.mood = 1;
      T.wingsOpen = Math.max(T.wingsOpen, 0.35 * Math.sin((t / dur) * Math.PI));
      T.sit = 0;
      T.lie = 0;
      once('happy', 0.05, 'happy');
      break;
    case 'tilt':
      T.tilt = Math.sin((t / dur) * Math.PI) * 1;
      once('curious', 0.1, 'curious');
      break;
    case 'sniff':
      T.reach = Math.max(T.reach, 0.6 + Math.sin(t * 14) * 0.15);
      break;
    case 'startle':
      T.shy = 1;
      T.crouch = 0.6 * Math.sin((t / dur) * Math.PI);
      once('startle', 0.05, 'startle');
      break;
    case 'nuzzle':
      T.eyesClosed = 1;
      T.purr = 1;
      T.reach = Math.max(T.reach, 0.5);
      T.tilt = Math.sin(t * 2.4) * 0.5;
      T.mood = 1;
      once('purr', 0.1, 'purr');
      break;
    case 'sneeze': {
      // A tickle: head goes up, eyes squeeze, then a big "pff!" forward and a little shake.
      const up = smoothstep(0, 0.55, t) * (1 - smoothstep(0.55, 0.65, t));
      T.lookWeight = 1;
      T.lookYaw = t > 0.7 ? Math.sin(t * 30) * 0.15 * (1 - smoothstep(0.7, 1.2, t)) : 0;
      T.lookPitch = up * 0.6 - smoothstep(0.58, 0.68, t) * (1 - smoothstep(0.8, 1.2, t)) * 0.5;
      T.eyesClosed = t > 0.35 && t < 0.9 ? 1 : 0;
      T.jaw = t > 0.45 && t < 0.6 ? 0.3 : 0;
      T.crouch = 0.3 * smoothstep(0.55, 0.65, t) * (1 - smoothstep(0.7, 1.0, t));
      once('sneeze', 0.62, 'sneeze');
      break;
    }
    case 'yawn':
      T.jaw = smoothstep(0.1, 0.8, t) * (1 - smoothstep(1.2, 1.7, t));
      T.eyesClosed = t > 0.3 && t < 1.5 ? 1 : 0;
      T.lookWeight = 1;
      T.lookYaw = 0;
      T.lookPitch = 0.35 * Math.sin(clamp(t / 1.6, 0, 1) * Math.PI);
      once('yawn', 0.2, 'yawn');
      break;
    case 'bow': {
      // A polite, graceful bow.
      const k = smoothstep(0, 0.5, t) * (1 - smoothstep(1.2, 1.7, t));
      T.headDown = Math.max(T.headDown, 0.75 * k);
      T.crouch = 0.35 * k;
      T.eyesClosed = k > 0.6 ? 1 : 0;
      T.wingsOpen = Math.max(T.wingsOpen, 0.25 * k);
      once('purr', 0.6, 'purr');
      break;
    }
    case 'toss':
      // Throw the fish up and catch it.
      T.lookWeight = 1;
      T.lookYaw = 0;
      T.lookPitch = t < 0.3 ? -0.3 : t < 0.55 ? 0.9 : lerp(0.9, 0, smoothstep(0.9, 1.4, t));
      T.jaw = (t > 0.25 && t < 0.4) || (t > 0.7 && t < 0.85) ? 1 : 0;
      T.wag = smoothstep(0.9, 1.2, t);
      T.mood = 1;
      once('chomp', 0.8, 'chomp');
      once('happy', 1.2, 'happy');
      break;
    case 'flutter':
      T.wingsOpen = Math.max(T.wingsOpen, 0.55 + 0.35 * Math.sin(t * 16));
      T.hop = t < 0.8 ? (t / 0.8) % 1 : 0;
      T.mood = 1;
      T.wag = 1;
      once('happy', 0.1, 'happy');
      break;
  }
}
