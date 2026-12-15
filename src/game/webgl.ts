import type { OpticalFilterMode } from './types';

export interface WebGLSceneParams {
  time: number;
  camX: number;
  camY: number;
  depthNorm: number; // 0 = shallows, 1 = abyss
  sunIntensity: number; // 0..1 day/night & cloud cover
  dayPhase?: number; // 0..1 diel cycle LUT
  tidalSurge?: number; // 0..1 stormy tidal surge
  inSunbeam?: number; // 0..1 subsurface wrap-diffuse fin glow
  playerScreenX: number; // 0..1
  playerScreenY: number; // 0..1
  playerColor: [number, number, number];
  dashPulse: number; // 0..1 chromatic aberration + radial blur
  shockwaveX: number; // 0..1
  shockwaveY: number; // 0..1
  shockwavePulse: number; // 0..1 cavitation refractive shockwave
  lowHpPulse: number; // 0..1 vignette
  bossDarkness: number; // 0..1 abyssal angler darkness
  opticalFilter: OpticalFilterMode;
  sonarPulse: number; // 0..1 comb-jelly expanding sonar wave
  thermoclineYScreen: number; // screen normalized Y of 1000m thermocline
  feverPulse: number; // 0..1 Aposematic Fever warning strobe
  chemoOverlay: boolean; // Eulerian chemical plume overlay
  apertureBlur: number; // 0..1 Photo Mode bokeh depth of field
  qualityScale: number; // 0.5..1.0
  entityCanvas?: HTMLCanvasElement | null;
  dyeGrid?: Uint8Array | null;
  dyeSize?: number;
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_cam;
uniform float u_depth;
uniform float u_sun;
uniform float u_dayPhase;
uniform float u_tidalSurge;
uniform float u_inSunbeam;
uniform vec2 u_playerUv;
uniform vec3 u_playerColor;
uniform float u_dash;
uniform vec2 u_shockUv;
uniform float u_shockPulse;
uniform float u_lowHp;
uniform float u_bossDark;
uniform int u_filterMode; // 0=std, 1=UV, 2=polarized, 3=SEM, 4=haeckel
uniform float u_sonar;
uniform float u_thermoY;
uniform float u_fever;
uniform float u_chemo;
uniform float u_aperture;
uniform float u_hasEntityTex;

uniform sampler2D u_entityTex;
uniform sampler2D u_dyeTex;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float causticLayer(vec2 uv, float t) {
  vec2 i = floor(uv);
  vec2 f = fract(uv);
  float minDist = 1.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      float h = hash21(i + neighbor);
      vec2 pt = neighbor + 0.5 + 0.42 * sin(t + 6.2831 * vec2(h, fract(h * 17.3)));
      float d = length(pt - f);
      minDist = min(minDist, d);
    }
  }
  return pow(clamp(1.0 - minDist, 0.0, 1.0), 3.6);
}

// Soft hexagonal lens bokeh cell for foreground marine snow
float hexBokeh(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
}

vec3 acesToneMap(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 aspect = vec2(u_res.x / max(1.0, u_res.y), 1.0);
  vec2 uv = v_uv;

  // 1. Refractive cavitation shockwave distortion with RGB channel split
  vec2 distort = vec2(0.0);
  float shockRgbSplit = 0.0;
  if (u_shockPulse > 0.01) {
    vec2 sdiff = (uv - u_shockUv) * aspect;
    float sdist = length(sdiff);
    float ringPos = (1.0 - u_shockPulse) * 0.65;
    float ringBand = exp(-pow((sdist - ringPos) * 18.0, 2.0)) * u_shockPulse;
    distort += normalize(sdiff + 0.0001) * ringBand * 0.028;
    shockRgbSplit = ringBand * 0.008;
  }

  // 2. Thermocline / Halocline optical shimmer + thermal convection waves near 1000m
  float thermoDist = abs(uv.y - (1.0 - u_thermoY));
  if (thermoDist < 0.065) {
    float wave = sin(uv.x * 30.0 + u_time * 3.4) * 0.0052 * (1.0 - thermoDist / 0.065);
    distort.y += wave;
  }

  vec2 dUv = clamp(uv + distort, 0.0, 1.0);
  vec2 worldUv = (dUv - 0.5) * aspect + u_cam * 0.00055;

  // 3. Beer-Lambert Spectral Attenuation + Diel Twilight Choreography
  float depthMeters = u_depth * 3000.0;
  vec3 beerLambert = vec3(
    exp(-depthMeters * 0.0040),
    exp(-depthMeters * 0.0014),
    exp(-depthMeters * 0.00072)
  );

  // Diel palette shift: golden-cyan noon -> coral sunset -> electric indigo twilight -> starlit silver midnight
  float duskFactor = smoothstep(0.18, 0.35, u_dayPhase) * (1.0 - smoothstep(0.45, 0.65, u_dayPhase));
  float nightFactor = smoothstep(0.45, 0.72, u_dayPhase) * (1.0 - smoothstep(0.85, 1.0, u_dayPhase));

  vec3 shallowSun = mix(vec3(0.055, 0.36, 0.46), vec3(0.26, 0.16, 0.28), duskFactor * 0.55);
  shallowSun = mix(shallowSun, vec3(0.02, 0.09, 0.19), nightFactor * 0.65);
  vec3 twilightDeep = vec3(0.022, 0.068, 0.17);
  vec3 abyssBlack = vec3(0.006, 0.013, 0.032);

  vec3 col = mix(shallowSun * beerLambert + vec3(0.012, 0.052, 0.105), twilightDeep, smoothstep(0.08, 0.58, u_depth));
  col = mix(col, abyssBlack, smoothstep(0.55, 1.0, u_depth));
  col *= (0.44 + 0.56 * u_sun);

  // Tidal Surge stormy teal-indigo atmospheric wash
  if (u_tidalSurge > 0.01) {
    float swell = 0.5 + 0.5 * sin(worldUv.x * 2.2 - u_time * 1.8);
    col = mix(col, vec3(0.02, 0.12, 0.22) + vec3(0.04, 0.01, 0.05) * swell, u_tidalSurge * 0.35);
  }

  // 4. Multi-layer Parallax Reef & Trench Silhouettes
  float ridge1 = 0.24 + 0.08 * sin(worldUv.x * 2.4 + 1.1) + 0.04 * cos(worldUv.x * 5.3);
  float ridge2 = 0.16 + 0.06 * sin(worldUv.x * 3.8 + 4.2);
  float ridge3 = 0.11 + 0.04 * sin(worldUv.x * 6.4 + 2.0);
  if (dUv.y < ridge1) col = mix(col, col * 0.72, 0.55);
  if (dUv.y < ridge2) col = mix(col, col * 0.55, 0.75);
  if (dUv.y < ridge3) col = mix(col, col * 0.42, 0.80);

  // 5. Chromatic-dispersed Dual-Pass Voronoi Caustics
  float cR = causticLayer(worldUv * 4.3 + vec2(u_time * 0.08 + 0.014, u_time * 0.05), u_time * 0.9);
  float cG = causticLayer(worldUv * 4.3 + vec2(u_time * 0.08, u_time * 0.05), u_time * 0.9);
  float cB = causticLayer(worldUv * 4.3 + vec2(u_time * 0.08 - 0.014, u_time * 0.05), u_time * 0.9);
  float cSub = causticLayer(worldUv * 7.2 - vec2(u_time * 0.05, -u_time * 0.04), u_time * 1.18);
  vec3 prismCaustic = vec3(cR, cG, cB) * 0.68 + vec3(cSub) * 0.40;
  float causticFade = max(0.04, 1.0 - u_depth * 1.35) * (0.35 + 0.65 * u_sun);
  col += prismCaustic * vec3(0.24, 0.76, 0.96) * causticFade * 0.68;

  // 6. Volumetric Mie-Scattered God-rays + Drifting Cloud Shadow Sweeps
  float rayCoord = worldUv.x * 3.6 + (1.0 - dUv.y) * 0.85;
  float ray = (sin(rayCoord * 3.1 + u_time * 0.42) * 0.5 + 0.5) * (sin(rayCoord * 5.9 - u_time * 0.25) * 0.5 + 0.5);
  float cloudMask = 0.58 + 0.42 * noise2(vec2(worldUv.x * 1.9 - u_time * 0.055, 1.0));
  float rayFade = pow(dUv.y, 1.25) * max(0.0, 1.0 - u_depth * 1.18) * u_sun * cloudMask;
  vec3 rayCol = mix(vec3(0.32, 0.84, 0.98), vec3(0.98, 0.68, 0.45), duskFactor * 0.5);
  col += rayCol * pow(ray, 2.0) * rayFade * 0.30;

  // 7. Snell's Window Sky Dome & Total Internal Reflection Border near 0m
  if (u_depth < 0.16) {
    float surfaceProximity = 1.0 - u_depth / 0.16;
    float domeDist = length(vec2((dUv.x - 0.5) * aspect.x, 1.0 - dUv.y));
    float snellCone = smoothstep(0.62, 0.22, domeDist);
    float rippleGlint = pow(noise2(worldUv * 12.0 + vec2(u_time * 0.6, 0.0)), 3.0);
    col += mix(vec3(0.18, 0.52, 0.68), vec3(0.65, 0.94, 1.0), snellCone) * surfaceProximity * u_sun * (0.34 + rippleGlint * 0.32) * smoothstep(0.58, 0.98, dUv.y);
  }

  // 8. Halocline / Thermocline iridescent sheen line
  if (thermoDist < 0.015) {
    float sheen = 1.0 - thermoDist / 0.015;
    col += vec3(0.22, 0.64, 0.88) * sheen * 0.36;
  }

  // 9. Multi-layer Depth-Sorted Marine Snow & Soft Hexagonal Foreground Bokeh
  float snow1 = step(0.9962, noise2(worldUv * 68.0 + vec2(0.0, u_time * 0.35)));
  float snow2 = step(0.9974, noise2(worldUv * 118.0 + vec2(u_time * 0.05, u_time * 0.22)));
  // Foreground 1.35x bokeh hexagons
  vec2 fgUv = ((dUv - 0.5) * aspect + u_cam * 0.00074) * 14.0 + vec2(u_time * 0.04, -u_time * 0.09);
  vec2 fgCell = floor(fgUv);
  float fgHash = hash21(fgCell);
  float fgBokeh = 0.0;
  if (fgHash > 0.92) {
    vec2 local = fract(fgUv) - 0.5 - vec2(sin(fgHash * 31.0), cos(fgHash * 19.0)) * 0.22;
    fgBokeh = smoothstep(0.26, 0.16, hexBokeh(local)) * (0.10 + u_aperture * 0.16);
  }
  col += vec3(0.38, 0.82, 0.96) * (snow1 * 0.35 + snow2 * 0.25 + fgBokeh) * (0.45 + 0.55 * u_depth);

  // 10. Fluid Dye & Chemical Plume Field (R = Amino-acid scent, G = Chloroplast/Gametes, B = Noctiluca shear, A = Ink/Soot)
  vec2 dyeUv = clamp((u_cam + (dUv - 0.5) * vec2(1280.0, 720.0)) / vec2(3400.0, 3200.0), 0.0, 1.0);
  vec4 dye = texture(u_dyeTex, vec2(dyeUv.x, dyeUv.y));
  col = mix(col, vec3(0.01, 0.015, 0.025), clamp(dye.a * 0.85, 0.0, 0.85));
  col += vec3(0.18, 0.78, 0.98) * dye.b * 0.65;
  col += vec3(0.25, 0.92, 0.52) * dye.g * 0.48;
  if (u_chemo > 0.5) {
    float scentBands = sin(dye.r * 22.0 - u_time * 3.0) * 0.5 + 0.5;
    col += vec3(0.98, 0.45, 0.32) * (dye.r * 0.65 + dye.r * scentBands * 0.35);
    col += vec3(0.20, 0.95, 0.80) * dye.b * 0.35;
  }

  // 11. Composite Offscreen Canvas2D Entities through WebGL2 Optical Pipeline!
  if (u_hasEntityTex > 0.5) {
    vec2 entUv = vec2(dUv.x, 1.0 - dUv.y);
    vec2 texel = 1.0 / max(vec2(1.0), u_res);

    // Chromatic dispersion during Jet Dash or Cavitation Shockwave
    float totalDisp = u_dash * 0.0042 + shockRgbSplit;
    vec4 ent = texture(u_entityTex, entUv);
    if (totalDisp > 0.0005) {
      float entR = texture(u_entityTex, entUv + vec2(totalDisp, 0.0)).r;
      float entB = texture(u_entityTex, entUv - vec2(totalDisp, 0.0)).b;
      ent.r = mix(ent.r, entR, 0.75);
      ent.b = mix(ent.b, entB, 0.75);
    }

    // Photo Mode Aperture DoF Bokeh Blur outside player focal plane
    if (u_aperture > 0.02) {
      float radDist = smoothstep(0.18, 0.68, length(dUv - u_playerUv));
      float blurRad = u_aperture * radDist * 5.0;
      if (blurRad > 0.2) {
        vec4 bSum = ent * 0.36;
        bSum += texture(u_entityTex, entUv + vec2(texel.x * blurRad, 0.0)) * 0.16;
        bSum += texture(u_entityTex, entUv - vec2(texel.x * blurRad, 0.0)) * 0.16;
        bSum += texture(u_entityTex, entUv + vec2(0.0, texel.y * blurRad)) * 0.16;
        bSum += texture(u_entityTex, entUv - vec2(0.0, texel.y * blurRad)) * 0.16;
        ent = bSum;
      }
    }

    // Multi-tap Kawase-inspired HDR Bioluminescent Bloom
    vec3 bloom = vec3(0.0);
    float bSpread = 3.0;
    vec2 offs[4] = vec2[](
      vec2(bSpread, bSpread),
      vec2(-bSpread, bSpread),
      vec2(bSpread, -bSpread),
      vec2(-bSpread, -bSpread)
    );
    for (int i = 0; i < 4; i++) {
      vec4 s1 = texture(u_entityTex, entUv + offs[i] * texel);
      vec4 s2 = texture(u_entityTex, entUv + offs[i] * texel * 2.5);
      vec4 s3 = texture(u_entityTex, entUv + offs[i] * texel * 4.2);
      float lum1 = dot(s1.rgb, vec3(0.299, 0.587, 0.114));
      float lum2 = dot(s2.rgb, vec3(0.299, 0.587, 0.114));
      float lum3 = dot(s3.rgb, vec3(0.299, 0.587, 0.114));
      bloom += s1.rgb * smoothstep(0.50, 0.92, lum1) * s1.a * 0.22;
      bloom += s2.rgb * smoothstep(0.52, 0.94, lum2) * s2.a * 0.14;
      bloom += s3.rgb * smoothstep(0.56, 0.96, lum3) * s3.a * 0.08;
    }

    // Project animated Voronoi caustics + Beer-Lambert depth tint onto all submerged bodies
    vec3 entTinted = ent.rgb * mix(vec3(1.0), beerLambert * 0.72 + 0.34, clamp(u_depth * 0.65, 0.0, 0.65));
    entTinted += prismCaustic * vec3(0.20, 0.62, 0.82) * causticFade * 0.38 * ent.a;

    // Subsurface wrap-diffuse backlighting & Wet Fresnel mucus specular rim
    float alphaN = texture(u_entityTex, entUv + vec2(0.0, texel.y * 2.0)).a;
    float alphaS = texture(u_entityTex, entUv - vec2(0.0, texel.y * 2.0)).a;
    float alphaE = texture(u_entityTex, entUv + vec2(texel.x * 2.0, 0.0)).a;
    float alphaW = texture(u_entityTex, entUv - vec2(texel.x * 2.0, 0.0)).a;
    float gradA = abs(alphaN - alphaS) + abs(alphaE - alphaW);
    float edgeMask = clamp(gradA * 0.65 + (1.0 - ent.a) * 0.18, 0.0, 1.0) * ent.a;
    vec3 sssTint = mix(vec3(0.35, 0.90, 1.0), vec3(0.95, 0.88, 0.48), u_inSunbeam * 0.55);
    entTinted += sssTint * edgeMask * (0.42 + u_inSunbeam * 0.26);

    col = mix(col, entTinted, ent.a);
    col += bloom * (0.68 + 0.62 * u_depth);
  }

  // 12. Dynamic Bioluminescent Player Point-Light + Tyndall Silt Halo
  vec2 pDiff = (dUv - u_playerUv) * aspect;
  float pDist = length(pDiff);
  float bioHalo = exp(-pDist * 4.2) * (0.30 + 0.52 * u_depth);
  col += u_playerColor * bioHalo;

  // Aposematic Fever neon strobe border
  if (u_fever > 0.01) {
    float strobe = sin(u_time * 20.0) * 0.5 + 0.5;
    float edgeGlow = smoothstep(0.32, 0.95, length(dUv - 0.5));
    col += mix(vec3(0.98, 0.2, 0.45), vec3(0.98, 0.82, 0.15), strobe) * edgeGlow * u_fever * 0.42;
  }

  // Comb-Jelly Thin-Film Interference Sonar Rainbow Ring
  if (u_sonar > 0.01) {
    float sRad = (1.0 - u_sonar) * 0.85;
    float sRing = exp(-pow((pDist - sRad) * 28.0, 2.0)) * u_sonar;
    vec3 thinFilm = 0.5 + 0.5 * cos(6.2831 * (pDist * 4.0 + vec3(0.0, 0.33, 0.67)));
    col += mix(vec3(0.55, 0.85, 1.0), thinFilm, 0.6) * sRing * 0.88;
  }

  // Dash edge hydrodynamic cyan streak glow
  if (u_dash > 0.01) {
    float edge = smoothstep(0.25, 0.95, length(dUv - 0.5));
    col += vec3(0.16, 0.48, 0.74) * edge * u_dash * 0.48;
  }

  // Abyssal Angler Darkness
  if (u_bossDark > 0.01) {
    float vis = exp(-pDist * 3.1);
    col *= mix(1.0, 0.14 + 0.86 * vis, u_bossDark);
  }

  // Critical Low-HP Pulse
  if (u_lowHp > 0.01) {
    float vig = smoothstep(0.32, 0.82, length(dUv - 0.5));
    col = mix(col, vec3(0.58, 0.05, 0.14), vig * u_lowHp * 0.58);
  }

  // 13. Scientific Optical Lens Filters
  if (u_filterMode == 1) {
    col = vec3(col.r * 0.35, col.g * 0.72, max(col.b * 0.95, 0.06)) + u_playerColor * bioHalo * 1.1;
  } else if (u_filterMode == 2) {
    float pol = sin(worldUv.x * 24.0 + worldUv.y * 18.0 + u_time * 1.4) * 0.5 + 0.5;
    col += vec3(pol * 0.12, (1.0 - pol) * 0.10, 0.16) * (0.5 + prismCaustic.g);
  } else if (u_filterMode == 3) {
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = vec3(lum * 0.95, lum * 1.0, lum * 1.08);
  } else if (u_filterMode == 4) {
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(vec3(0.08, 0.14, 0.19), vec3(0.84, 0.80, 0.70), pow(lum, 0.72) * 0.72);
  }

  // 14. Optical Barrel Lens Falloff + Subtle Abyssal Film Grain
  float cornerVignette = smoothstep(0.45, 1.05, length(dUv - 0.5));
  col *= 1.0 - cornerVignette * (0.14 + 0.18 * u_depth);

  if (u_depth > 0.55) {
    float grain = (hash21(dUv * u_res + fract(u_time) * 100.0) - 0.5) * 0.022 * (u_depth - 0.45);
    col += grain;
  }

  col = acesToneMap(col * 1.12);
  outColor = vec4(col, 1.0);
}`;

export class WebGLCausticRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private entityTex: WebGLTexture | null = null;
  private dyeTex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.init();
  }

  isSupported(): boolean {
    return this.gl !== null && this.program !== null;
  }

  private init(): void {
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) return;
      this.gl = gl;

      const vs = this.compile(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = this.compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      this.program = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.entityTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.entityTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.dyeTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dyeTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const empty = new Uint8Array([0, 0, 0, 0]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, empty);

      for (const name of [
        'u_time',
        'u_res',
        'u_cam',
        'u_depth',
        'u_sun',
        'u_dayPhase',
        'u_tidalSurge',
        'u_inSunbeam',
        'u_playerUv',
        'u_playerColor',
        'u_dash',
        'u_shockUv',
        'u_shockPulse',
        'u_lowHp',
        'u_bossDark',
        'u_filterMode',
        'u_sonar',
        'u_thermoY',
        'u_fever',
        'u_chemo',
        'u_aperture',
        'u_hasEntityTex',
        'u_entityTex',
        'u_dyeTex',
      ]) {
        this.uniforms[name] = gl.getUniformLocation(prog, name);
      }
    } catch {
      this.gl = null;
    }
  }

  private compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  resize(width: number, height: number, qualityScale: number): void {
    const scale = Math.max(0.5, Math.min(1, qualityScale));
    this.canvas.width = Math.max(1, Math.floor(width * scale));
    this.canvas.height = Math.max(1, Math.floor(height * scale));
    if (this.gl) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  render(params: WebGLSceneParams): boolean {
    if (!this.gl || !this.program) return false;
    const gl = this.gl;
    const filterMap: Record<OpticalFilterMode, number> = {
      standard: 0,
      uv_fluorescence: 1,
      polarized: 2,
      sem: 3,
      haeckel: 4,
    };

    gl.useProgram(this.program);

    if (params.entityCanvas && this.entityTex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.entityTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.entityCanvas);
      gl.uniform1i(this.uniforms.u_entityTex, 0);
      gl.uniform1f(this.uniforms.u_hasEntityTex, 1.0);
    } else {
      gl.uniform1f(this.uniforms.u_hasEntityTex, 0.0);
    }

    if (params.dyeGrid && params.dyeSize && this.dyeTex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dyeTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        params.dyeSize,
        params.dyeSize,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        params.dyeGrid
      );
      gl.uniform1i(this.uniforms.u_dyeTex, 1);
    }

    gl.uniform1f(this.uniforms.u_time, params.time);
    gl.uniform2f(this.uniforms.u_res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.uniforms.u_cam, params.camX, params.camY);
    gl.uniform1f(this.uniforms.u_depth, params.depthNorm);
    gl.uniform1f(this.uniforms.u_sun, params.sunIntensity);
    gl.uniform1f(this.uniforms.u_dayPhase, params.dayPhase ?? 0.25);
    gl.uniform1f(this.uniforms.u_tidalSurge, params.tidalSurge ?? 0);
    gl.uniform1f(this.uniforms.u_inSunbeam, params.inSunbeam ?? 0);
    gl.uniform2f(this.uniforms.u_playerUv, params.playerScreenX, 1.0 - params.playerScreenY);
    gl.uniform3f(
      this.uniforms.u_playerColor,
      params.playerColor[0],
      params.playerColor[1],
      params.playerColor[2]
    );
    gl.uniform1f(this.uniforms.u_dash, params.dashPulse);
    gl.uniform2f(this.uniforms.u_shockUv, params.shockwaveX, 1.0 - params.shockwaveY);
    gl.uniform1f(this.uniforms.u_shockPulse, params.shockwavePulse);
    gl.uniform1f(this.uniforms.u_lowHp, params.lowHpPulse);
    gl.uniform1f(this.uniforms.u_bossDark, params.bossDarkness);
    gl.uniform1i(this.uniforms.u_filterMode, filterMap[params.opticalFilter]);
    gl.uniform1f(this.uniforms.u_sonar, params.sonarPulse);
    gl.uniform1f(this.uniforms.u_thermoY, params.thermoclineYScreen);
    gl.uniform1f(this.uniforms.u_fever, params.feverPulse);
    gl.uniform1f(this.uniforms.u_chemo, params.chemoOverlay ? 1.0 : 0.0);
    gl.uniform1f(this.uniforms.u_aperture, params.apertureBlur);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    return true;
  }
}
