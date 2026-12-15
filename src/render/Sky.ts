import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { noiseGlsl } from './glsl';
import type { Atmosphere } from './timeOfDay';

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}`;

const frag = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec3 uSunDir;
uniform vec3 uCloud;
uniform float uStars;
uniform float uTime;
uniform float uNight;
uniform float uCover;
varying vec3 vDir;

${noiseGlsl('hash', 'noise')}float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += noise(p) * a; p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}

void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
  // Slightly darker below the horizon so the sea line reads well.
  col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.2, d.y));

  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunGlow * (pow(sd, 6.0) * 0.35 + pow(sd, 64.0) * 0.6);
  float disc = smoothstep(0.9993, 0.9997, sd);
  col = mix(col, uSunGlow * (uNight > 0.5 ? 1.3 : 3.0), disc);

  // Stars
  if (uStars > 0.001 && d.y > 0.0) {
    vec2 sp = d.xz / (d.y + 0.35) * 220.0;
    vec2 cell = floor(sp);
    float r = hash(cell);
    vec2 c = fract(sp) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6;
    float star = step(0.965, r) * smoothstep(0.12, 0.0, length(c));
    float tw = 0.7 + 0.3 * sin(uTime * 2.0 + r * 60.0);
    col += vec3(0.85, 0.9, 1.0) * star * tw * uStars * smoothstep(0.0, 0.25, d.y);
  }

  // Soft painterly clouds on a virtual plane.
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.12) * 1.6 + vec2(uTime * 0.004, uTime * 0.0015);
    float n = fbm(uv);
    // More cloud the cloudier the weather (0.5 = the usual few fair-weather clouds).
    float lo = mix(0.66, 0.3, uCover);
    float cov = smoothstep(lo, lo + 0.28, n);
    float shade = fbm(uv * 1.7 + 4.0);
    vec3 cc = uCloud * (0.82 + 0.25 * shade) + uSunGlow * pow(sd, 4.0) * 0.25;
    col = mix(col, cc, cov * smoothstep(0.0, 0.18, d.y) * mix(0.9, 0.97, uCover));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  readonly mesh: Mesh;
  private mat: ShaderMaterial;

  constructor() {
    this.mat = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new Color() },
        uHorizon: { value: new Color() },
        uSunGlow: { value: new Color() },
        uSunDir: { value: new Vector3(0, 1, 0) },
        uCloud: { value: new Color() },
        uStars: { value: 0 },
        uTime: { value: 0 },
        uNight: { value: 0 },
        uCover: { value: 0.5 },
      },
    });
    this.mesh = new Mesh(new SphereGeometry(1000, 32, 16), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  apply(a: Atmosphere, night: boolean): void {
    const u = this.mat.uniforms;
    (u.uZenith.value as Color).copy(a.zenith);
    (u.uHorizon.value as Color).copy(a.horizon);
    (u.uSunGlow.value as Color).copy(a.sunGlow);
    (u.uSunDir.value as Vector3).copy(a.sunDir);
    (u.uCloud.value as Color).copy(a.cloudColor);
    u.uStars.value = a.stars;
    u.uNight.value = night ? 1 : 0;
    u.uCover.value = a.cover;
  }

  update(time: number, cameraPos: Vector3): void {
    this.mat.uniforms.uTime.value = time;
    this.mesh.position.copy(cameraPos);
  }
}
