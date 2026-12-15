import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  RingGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { rng, smoothstep } from '../core/math';
import type { Atmosphere } from '../render/timeOfDay';
import { ALPINE } from './alpine';

type Fall = 'rain' | 'snow' | 'leaves';

/** Falling drops (rain), flakes (snow) or leaves and petals, in a box that wraps around the camera, all on the GPU. */
function precipitation(count: number, kind: Fall): { obj: LineSegments | Points; mat: ShaderMaterial } {
  const snow = kind !== 'rain';
  const leaf = kind === 'leaves';
  const r = rng(kind === 'rain' ? 13 : kind === 'snow' ? 31 : 47);
  const n = snow ? count : count * 2;
  const pos = new Float32Array(n * 3);
  const end = new Float32Array(n);
  for (let i = 0; i < count; i++) {
    const x = r() * 60;
    const y = r() * 36;
    const z = r() * 60;
    if (snow) {
      pos.set([x, y, z], i * 3);
      end[i] = r();
    } else {
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2 + 1] = 1;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new BufferAttribute(end, 1));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCam: { value: new Vector3() },
      uAmount: { value: 0 },
      uWind: { value: 0.3 },
      uColorA: { value: new Color('#ffffff') },
      uColorB: { value: new Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      attribute float aEnd;
      uniform float uTime;
      uniform vec3 uCam;
      uniform float uWind;
      varying float vA;
      varying float vPick;
      void main() {
        vec3 p = position;
        float speed = ${kind === 'rain' ? '16.0' : kind === 'snow' ? '1.6' : '1.1'};
        p.y = mod(p.y - uTime * speed${kind === 'rain' ? ' * (0.85 + 0.3 * aEnd)' : ''}, 36.0);
        // The wind blows everything sideways (and slants the rain).
        p.x += uTime * uWind * ${kind === 'rain' ? '3.0' : '2.2'};
        ${
          kind === 'rain'
            ? 'p.y += aEnd * 1.4; p.x += aEnd * (0.12 + uWind * 0.6);'
            : leaf
              ? 'p.x += sin(uTime * 1.3 + position.z) * 1.8; p.z += cos(uTime * 1.1 + position.x) * 1.8;'
              : 'p.x += sin(uTime * 0.7 + position.z) * 1.2; p.z += cos(uTime * 0.6 + position.x) * 1.2;'
        }
        // Wrap around the camera so the drops are always near.
        vec3 w = uCam + mod(p - uCam + vec3(30.0, 18.0, 30.0), vec3(60.0, 36.0, 60.0)) - vec3(30.0, 18.0, 30.0);
        vA = 1.0 - smoothstep(18.0, 30.0, length(w.xz - uCam.xz));
        vPick = aEnd;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = ${kind === 'rain' ? '1.0' : kind === 'snow' ? '90.0 / -mv.z' : '(110.0 + 60.0 * aEnd) / -mv.z'};
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vA;
      varying float vPick;
      void main() {
        ${
          leaf
            ? `// A little tumbling oval leaf or petal.
               float a = uTime * (1.5 + vPick * 2.0) + vPick * 20.0;
               vec2 c = gl_PointCoord - 0.5;
               c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
               c.y *= 2.2 - 1.2 * abs(sin(a * 0.7));
               if (dot(c, c) > 0.2) discard;
               vec3 col = mix(uColorA, uColorB, step(0.5, vPick));`
            : snow
              ? 'vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; vec3 col = vec3(1.0);'
              : 'vec3 col = vec3(0.75, 0.82, 0.9);'
        }
        gl_FragColor = vec4(col, vA * uAmount * ${kind === 'rain' ? '0.7' : kind === 'snow' ? '0.85' : '0.95'});
      }`,
  });
  const obj = snow ? new Points(geo, mat) : new LineSegments(geo, mat);
  obj.frustumCulled = false;
  return { obj, mat };
}

function rainbow(): { mesh: Mesh; mat: ShaderMaterial } {
  const inner = 190;
  const outer = 228;
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount;
      varying vec2 vP;
      vec3 band(float t) {
        // Violet inside, red outside.
        vec3 c = mix(vec3(0.55, 0.2, 0.85), vec3(0.2, 0.35, 1.0), smoothstep(0.0, 0.2, t));
        c = mix(c, vec3(0.2, 0.85, 0.35), smoothstep(0.25, 0.45, t));
        c = mix(c, vec3(1.0, 0.95, 0.2), smoothstep(0.5, 0.65, t));
        c = mix(c, vec3(1.0, 0.55, 0.1), smoothstep(0.7, 0.8, t));
        return mix(c, vec3(1.0, 0.15, 0.15), smoothstep(0.82, 0.95, t));
      }
      void main() {
        float t = (length(vP) - ${inner.toFixed(1)}) / ${(outer - inner).toFixed(1)};
        float edge = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t);
        float feet = smoothstep(0.0, 60.0, vP.y);
        gl_FragColor = vec4(band(t) * edge * feet * uAmount * 0.6, 1.0);
      }`,
  });
  const mesh = new Mesh(new RingGeometry(inner, outer, 96, 1, 0, Math.PI), mat);
  mesh.frustumCulled = false;
  return { mesh, mat };
}

function aurora(): { group: Group; mat: ShaderMaterial } {
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.012 + uTime * 0.15) * 40.0 + sin(p.x * 0.031 - uTime * 0.1) * 15.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmount;
      varying vec2 vUv;
      void main() {
        float rays = 0.55 + 0.45 * sin(vUv.x * 90.0 + sin(vUv.x * 13.0 + uTime * 0.4) * 4.0);
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y)) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.75, 0.35, 1.0), smoothstep(0.35, 0.95, vUv.y));
        gl_FragColor = vec4(c * rays * fade * uAmount * 0.32, 1.0);
      }`,
  });
  const group = new Group();
  for (let i = 0; i < 3; i++) {
    const m = new Mesh(new PlaneGeometry(900, 160, 64, 1), mat);
    m.position.set(ALPINE.centre[0] - 150 + i * 120, 330 + i * 30, ALPINE.centre[1] - 380 - i * 90);
    m.rotation.y = 0.35 - i * 0.2;
    m.frustumCulled = false;
    group.add(m);
  }
  return { group, mat };
}

/** What the weather wants right now (from `Environment`). */
export interface WeatherInput {
  look: { rain: number; wind: number };
  season: string;
}

const PETALS: [string, string] = ['#ffc8dc', '#ffffff'];
const LEAVES: [string, string] = ['#e8762a', '#c8402a'];

/**
 * Weather you can see: rain (or snow in winter) anywhere in the archipelago, snow flurries high in
 * the mountains, spring petals and autumn leaves drifting down, a rainbow after each shower, and
 * northern lights over the peaks at night. All optional (quality profile).
 */
export class Weather {
  readonly group = new Group();
  private rain = precipitation(3200, 'rain');
  private snow = precipitation(900, 'snow');
  private leaves = precipitation(260, 'leaves');
  private bow = rainbow();
  private lights = aurora();
  private rainAmt = 0;
  private bowAmt = 0;
  enabled = true;
  /** 0..1 winter: snow instead of rain, and a few flakes even in fine weather. */
  winter = 0;

  constructor() {
    this.group.add(this.rain.obj, this.snow.obj, this.leaves.obj, this.bow.mesh, this.lights.group);
  }

  /** How hard it rains where the girl is (for sounds and the dragons). */
  get rainAmount(): number {
    return this.rainAmt;
  }

  /** The rainbow comes out (after a shower). */
  rainbow(): void {
    this.bowAmt = 1.6;
  }

  get rainbowAmount(): number {
    return Math.min(1, this.bowAmt);
  }

  update(dt: number, time: number, cam: Vector3, a: Atmosphere, w: WeatherInput): void {
    this.group.visible = this.enabled;
    if (!this.enabled) return;
    const stars = a.stars;
    const wind = w.look.wind;
    const low = 1 - smoothstep(60, 160, cam.y);
    const target = w.look.rain * (1 - this.winter) * low;
    this.rainAmt += (target - this.rainAmt) * Math.min(1, dt * 0.6);
    this.bowAmt = Math.max(0, this.bowAmt - dt / 50);
    const set = (m: ShaderMaterial, amount: number) => {
      m.uniforms.uTime.value = time;
      m.uniforms.uCam.value.copy(cam);
      m.uniforms.uAmount.value = amount;
      m.uniforms.uWind.value = wind;
    };
    set(this.rain.mat, this.rainAmt);
    this.rain.obj.visible = this.rainAmt > 0.01;

    // The rainbow stands opposite the sun, far out, wherever the girl is.
    if (this.bowAmt > 0.01) {
      const away = Math.atan2(-a.sunDir.x, -a.sunDir.z);
      this.bow.mesh.position.set(cam.x + Math.sin(away) * 520, -30, cam.z + Math.cos(away) * 520);
      this.bow.mesh.rotation.y = away + Math.PI;
    }
    this.bow.mat.uniforms.uAmount.value = Math.min(1, this.bowAmt) * (1 - stars);
    this.bow.mesh.visible = this.bowAmt > 0.01 && stars < 0.9;

    // Snow: flurries up in the mountains; in winter whenever it would rain (and a few flakes anyway).
    const [ax, az] = ALPINE.centre;
    const peaks = (1 - smoothstep(250, 380, Math.hypot(cam.x - ax, cam.z - az))) * smoothstep(80, 120, cam.y);
    const winterSnow = this.winter * (0.12 + 0.88 * w.look.rain) * (1 - smoothstep(130, 200, cam.y));
    const snow = Math.max(peaks, winterSnow);
    set(this.snow.mat, snow);
    this.snow.obj.visible = snow > 0.01;

    // Petals in spring, leaves in autumn, drifting down near the ground.
    const spring = w.season === 'spring';
    const autumn = w.season === 'autumn';
    const leaves = (spring || autumn ? Math.min(1, 0.55 + wind * 0.6) : 0) * (1 - smoothstep(60, 140, cam.y));
    set(this.leaves.mat, leaves);
    if (spring || autumn) {
      const [c1, c2] = spring ? PETALS : LEAVES;
      this.leaves.mat.uniforms.uColorA.value.set(c1);
      this.leaves.mat.uniforms.uColorB.value.set(c2);
    }
    this.leaves.obj.visible = leaves > 0.01;

    // Northern lights over the mountains on clear nights.
    this.lights.mat.uniforms.uTime.value = time;
    this.lights.mat.uniforms.uAmount.value = smoothstep(0.5, 0.9, stars) * (1 - smoothstep(0.6, 0.9, a.cover));
    this.lights.group.visible = stars > 0.5 && a.cover < 0.9;
  }
}
