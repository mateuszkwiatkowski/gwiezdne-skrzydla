/**
 * Ground colours of the new islands (GLSL injected into the terrain material, see Terrain.ts).
 * Surface channels: r sand, g path, b forest, a special (village ground / alpine meadow).
 */
export function terrainPalette(style: 'jungle' | 'alpine'): string {
  return style === 'jungle' ? JUNGLE : ALPINE;
}

const COMMON = /* glsl */ `
    vec2 p = vWPos.xz;
    float n1 = tNoise(p * 0.05);
    float n2 = tNoise(p * 0.21);
    float n3 = tNoise(p * 0.9);
    float slope = 1.0 - clamp(vWNormal.y, 0.0, 1.0);
    float h = vWPos.y;
    float r1 = triNoise(vWPos * 0.05, vWNormal);
    float r2 = triNoise(vWPos * 0.21, vWNormal);
    float r3 = triNoise(vWPos * 0.9, vWNormal);
    // On steep faces use the three-sided noise everywhere, so nothing smears down the cliffs.
    float steep = smoothstep(0.2, 0.45, slope);
    n1 = mix(n1, r1, steep);
    n2 = mix(n2, r2, steep);
    n3 = mix(n3, r3, steep);
`;

/** Lush, saturated greens, red earth paths, coral-white sand and dark mossy basalt. */
const JUNGLE = /* glsl */ `
  {
    ${COMMON}
    vec3 grass = mix(srgb(vec3(0.24, 0.56, 0.2)), srgb(vec3(0.38, 0.66, 0.2)), n1);
    grass = mix(grass, srgb(vec3(0.18, 0.46, 0.22)), n2 * 0.6);
    grass *= 0.9 + 0.2 * n3;
    // Big soft patches of lighter and darker meadow, so the island reads well from the air.
    float macro = tNoise(p * 0.011) * 0.65 + tNoise(p * 0.027 + 5.0) * 0.35;
    grass *= 0.82 + 0.34 * macro;
    grass = mix(grass, grass * vec3(1.12, 1.02, 0.7), smoothstep(0.55, 0.85, macro) * 0.5);
    vec3 forest = mix(srgb(vec3(0.17, 0.33, 0.14)), srgb(vec3(0.3, 0.3, 0.14)), n2);
    vec3 sand = mix(srgb(vec3(0.95, 0.88, 0.72)), srgb(vec3(0.98, 0.93, 0.8)), n2);
    sand = mix(srgb(vec3(0.72, 0.64, 0.48)), sand, smoothstep(0.2, 1.3, h));
    vec3 path = mix(srgb(vec3(0.66, 0.38, 0.24)), srgb(vec3(0.56, 0.32, 0.2)), n3);
    vec3 village = mix(srgb(vec3(0.62, 0.5, 0.34)), srgb(vec3(0.5, 0.6, 0.3)), n1 * 0.7);
    float strata = 0.5 + 0.5 * sin(h * 0.7 + r1 * 5.0);
    vec3 rock = mix(srgb(vec3(0.3, 0.31, 0.29)), srgb(vec3(0.44, 0.42, 0.37)), r3 * 0.5 + strata * 0.3 + r1 * 0.2);
    vec3 moss = srgb(vec3(0.24, 0.45, 0.2));

    vec3 col = grass;
    col = mix(col, forest, vSurf.b);
    col = mix(col, village, vSurf.a);
    col = mix(col, path, vSurf.g * 0.9);
    col = mix(col, sand, vSurf.r);
    float rockW = smoothstep(0.24, 0.4, slope + (n2 - 0.5) * 0.14);
    // Mossy basalt: dark rock with soft green patches and hanging moss along the strata.
    float mossW = smoothstep(0.4, 0.62, r1 * 0.7 + r2 * 0.5 - 0.1 + strata * 0.15) * (1.0 - vSurf.r);
    vec3 mossy = mix(srgb(vec3(0.2, 0.36, 0.17)), srgb(vec3(0.32, 0.5, 0.2)), r3);
    col = mix(col, mix(rock, mossy, mossW * 0.85), rockW);
    col = mix(col, srgb(vec3(0.45, 0.62, 0.55)), smoothstep(0.0, -6.0, h) * 0.6);
    diffuseColor.rgb = col;
  }`;

/** Alpine meadows, spruce needles, grey granite, pebbles and snow on the peaks. */
const ALPINE = /* glsl */ `
  {
    ${COMMON}
    vec3 grass = mix(srgb(vec3(0.44, 0.66, 0.28)), srgb(vec3(0.6, 0.72, 0.32)), n1);
    grass = mix(grass, srgb(vec3(0.66, 0.66, 0.4)), smoothstep(55.0, 90.0, h) * 0.6);
    grass *= 0.9 + 0.2 * n3;
    // Big soft patches of lighter and darker meadow, so the island reads well from the air.
    float macro = tNoise(p * 0.011) * 0.65 + tNoise(p * 0.027 + 5.0) * 0.35;
    grass *= 0.82 + 0.34 * macro;
    grass = mix(grass, grass * vec3(1.12, 1.02, 0.7), smoothstep(0.55, 0.85, macro) * 0.5);
    vec3 meadow = mix(srgb(vec3(0.5, 0.72, 0.3)), srgb(vec3(0.62, 0.78, 0.34)), n2);
    vec3 forest = mix(srgb(vec3(0.24, 0.36, 0.2)), srgb(vec3(0.34, 0.32, 0.22)), n2);
    vec3 pebbles = mix(srgb(vec3(0.58, 0.57, 0.54)), srgb(vec3(0.72, 0.7, 0.66)), n3);
    vec3 path = mix(srgb(vec3(0.72, 0.68, 0.6)), srgb(vec3(0.62, 0.58, 0.5)), n3);
    float strata = 0.5 + 0.5 * sin(h * 0.4 + r1 * 5.0 + r2 * 2.0);
    vec3 rock = mix(srgb(vec3(0.48, 0.5, 0.54)), srgb(vec3(0.68, 0.68, 0.68)), strata * 0.5 + r3 * 0.5);
    rock *= 0.85 + 0.3 * r2;
    vec3 snow = mix(srgb(vec3(0.9, 0.93, 0.98)), srgb(vec3(1.0, 1.0, 1.0)), n2);

    vec3 col = grass;
    col = mix(col, meadow, vSurf.a);
    col = mix(col, forest, vSurf.b);
    col = mix(col, path, vSurf.g * 0.9);
    col = mix(col, pebbles, vSurf.r);
    float rockW = smoothstep(0.24, 0.4, slope + (n2 - 0.5) * 0.12);
    rockW = max(rockW, smoothstep(85.0, 110.0, h + n1 * 18.0) * 0.7);
    col = mix(col, rock, rockW);
    // Snow settles on the high, flatter parts.
    float snowLine = 104.0 + (n1 - 0.5) * 26.0 + (n3 - 0.5) * 4.0;
    float snowW = smoothstep(snowLine - 6.0, snowLine + 6.0, h) * (1.0 - smoothstep(0.5, 0.75, slope));
    snowW = max(snowW, smoothstep(snowLine + 22.0, snowLine + 34.0, h) * 0.85);
    col = mix(col, snow, snowW);
    col = mix(col, srgb(vec3(0.42, 0.52, 0.55)), smoothstep(0.0, -6.0, h) * 0.6);
    diffuseColor.rgb = col;
  }`;
