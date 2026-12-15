/**
 * Shared GLSL snippets. Every shader used to carry its own copy of the same hash and value noise;
 * here they are written once. The names stay local to each shader (`tNoise` in the terrain,
 * `wNoise` in the water…), so snippets never clash when three.js glues chunks together.
 *
 * Two hash variants exist and both are kept: changing the constants would move every pattern
 * (clouds, stars, rock, foam) and the world would look different.
 */

const HASH_DOT = {
  /** Sky, terrain, water, dragon scales. */
  a: 'vec2(127.1, 311.7)',
  /** Waterfalls, cave lake sparkles, tree seeds. */
  b: 'vec2(12.9898, 78.233)',
} as const;

export type HashVariant = keyof typeof HASH_DOT;

/** `float <name>(vec2 p)`: a pseudo-random value in [0, 1) for a 2D point. */
export function hashGlsl(name: string, variant: HashVariant = 'a'): string {
  return `float ${name}(vec2 p) { return fract(sin(dot(p, ${HASH_DOT[variant]})) * 43758.5453); }\n`;
}

/** `float <hash>(vec2)` plus `float <noise>(vec2)`: smooth value noise in [0, 1). */
export function noiseGlsl(hash: string, noise: string, variant: HashVariant = 'a'): string {
  return (
    hashGlsl(hash, variant) +
    `float ${noise}(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(${hash}(i), ${hash}(i + vec2(1, 0)), u.x), mix(${hash}(i + vec2(0, 1)), ${hash}(i + vec2(1, 1)), u.x), u.y);
}\n`
  );
}
