import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';

/** Every .ts file under src/. */
function sources(dir = 'src'): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/**
 * Our materials patch three.js shaders by replacing `#include <chunk>` lines (onBeforeCompile).
 * A string replace fails silently, so after a three.js upgrade a renamed chunk would quietly drop
 * the snow, the wind or the dragon's star freckles. This keeps every chunk we rely on in sight.
 */
describe('shader patches', () => {
  const patched = new Set<string>();
  for (const f of sources()) {
    const s = readFileSync(f, 'utf8');
    if (!s.includes('onBeforeCompile')) continue;
    for (const m of s.matchAll(/\.replace\(\s*'#include <(\w+)>'/g)) patched.add(m[1]);
  }

  it('finds the patches', () => {
    expect(patched.size).toBeGreaterThan(5);
  });

  it.each([...patched])('three.js still has #include <%s> in the standard material', (chunk) => {
    const sh = ShaderLib.physical;
    expect(sh.vertexShader.includes(`#include <${chunk}>`) || sh.fragmentShader.includes(`#include <${chunk}>`)).toBe(true);
  });
});
