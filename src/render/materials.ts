import { CanvasTexture, MeshStandardMaterial, type MeshStandardMaterialParameters, type WebGLProgramParametersWithUniforms } from 'three';

function tintEmissive(sh: WebGLProgramParametersWithUniforms): void {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;',
  );
}

/**
 * A material that glows in its own colour (vertex or instance colours) rather than white: one
 * material for many coloured lanterns, crystals, mushrooms or fairy lights.
 */
export function tintedGlowMaterial(params: MeshStandardMaterialParameters): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', ...params });
  m.onBeforeCompile = tintEmissive;
  m.customProgramCacheKey = () => 'tinted-glow';
  return m;
}

let dot: CanvasTexture | null = null;

/** A soft round white dot (sprites, sparkles, glow halos). One shared texture. */
export function softDot(): CanvasTexture {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return (dot = new CanvasTexture(c));
}
