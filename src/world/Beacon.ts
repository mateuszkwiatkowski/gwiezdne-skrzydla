import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';

const vert = /* glsl */ `
varying float vH;
varying vec2 vUv;
void main() {
  vH = uv.y;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const frag = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uFade;
varying float vH;
varying vec2 vUv;
void main() {
  float a = (1.0 - vH) * (1.0 - vH) * 0.55;
  a *= 0.75 + 0.25 * sin(vH * 30.0 - uTime * 3.0);
  // Soft edges around the column.
  a *= 0.6 + 0.4 * sin(vUv.x * 6.28318 * 3.0 + uTime);
  gl_FragColor = vec4(uColor * a * uFade, 1.0);
}`;

/**
 * A gentle column of golden light marking where to go next. Visible from far away
 * (including during flight), fades out when the girl gets close.
 */
export class Beacon {
  readonly mesh: Mesh;
  private mat: ShaderMaterial;
  private fade = 0;
  private target = new Vector3();
  private on = false;

  constructor() {
    this.mat = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { uColor: { value: new Color('#ffcf5a') }, uTime: { value: 0 }, uFade: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
    });
    const geo = new CylinderGeometry(1.6, 2.4, 110, 24, 1, true).translate(0, 55, 0);
    this.mesh = new Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.name = 'beacon';
  }

  set(target: Vector3 | null): void {
    this.on = !!target;
    if (target) this.target.copy(target);
  }

  update(dt: number, time: number, viewer: Vector3): void {
    const d = Math.hypot(viewer.x - this.target.x, viewer.z - this.target.z);
    const want = this.on ? Math.min(1, Math.max(0, (d - 14) / 20)) : 0;
    this.fade += (want - this.fade) * (1 - Math.exp(-3 * dt));
    this.mesh.visible = this.fade > 0.01;
    this.mesh.position.copy(this.target);
    // Wider when far so it stays readable.
    const w = 1 + Math.min(3, d / 250);
    this.mesh.scale.set(w, 1, w);
    this.mat.uniforms.uTime.value = time;
    this.mat.uniforms.uFade.value = this.fade;
  }
}
