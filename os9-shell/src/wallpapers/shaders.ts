// GLSL for the generative wallpapers. Each artwork defines `vec3 art(vec2 uv, vec2 p)`:
//   uv  0..1 across the screen, origin bottom-left
//   p   centred, aspect-correct coordinates (y spans -1..1)
// Everything is driven by uSeed, so one artwork yields endless variations.

const HEADER = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform float uTime;
uniform float uSeed;
uniform float uLight;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return s;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float seed(float n) { return hash(vec2(uSeed * 0.137 + n, n * 1.7 + 3.1)); }
// Piecewise blend through four colours.
vec3 ramp(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  t = clamp(t, 0.0, 1.0) * 3.0;
  return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : mix(c, d, t - 2.0);
}
`;

const FOOTER = `
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec3 col = art(uv, p);
  // Dither: smooth gradients band badly on 8-bit displays without it.
  col += (hash(gl_FragCoord.xy + 0.5) - 0.5) / 160.0;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const SILK = `
float folds(vec2 q) {
  float t = uTime * 0.05;
  q = rot(seed(1.0) * 6.283) * q * (0.85 + seed(2.0) * 0.4) + seed(3.0) * 9.0;
  for (float i = 1.0; i < 6.0; i++) {
    q.x += 0.62 / i * cos(i * 1.9 * q.y + t + uSeed * i * 0.31);
    q.y += 0.55 / i * cos(i * 1.5 * q.x - t * 1.3 + i);
  }
  return sin(q.x * 1.1 + q.y * 1.4) * 0.5 + 0.5;
}
vec3 art(vec2 uv, vec2 p) {
  p += (uMouse - 0.5) * 0.08;
  float e = 0.012;
  float h = folds(p);
  vec3 n = normalize(vec3(h - folds(p + vec2(e, 0)), h - folds(p + vec2(0, e)), e * 2.2));
  float diffuse = max(dot(n, normalize(vec3(-0.5, 0.7, 0.75))), 0.0);
  float sheen = pow(max(dot(n, normalize(vec3(0.3, 0.55, 0.8))), 0.0), 26.0);
  float k = clamp(h * 0.75 + uv.x * 0.25, 0.0, 1.0);
  float pick = floor(seed(5.0) * 4.0);
  vec3 a, b, c, d;
  if (pick < 1.0)      { a = vec3(.05,.03,.17); b = vec3(.29,.12,.52); c = vec3(.86,.30,.46); d = vec3(.99,.68,.42); }
  else if (pick < 2.0) { a = vec3(.01,.07,.14); b = vec3(.02,.26,.38); c = vec3(.10,.58,.60); d = vec3(.80,.90,.70); }
  else if (pick < 3.0) { a = vec3(.05,.04,.20); b = vec3(.15,.20,.62); c = vec3(.46,.43,.96); d = vec3(.97,.70,.86); }
  else                 { a = vec3(.10,.03,.08); b = vec3(.45,.10,.18); c = vec3(.90,.42,.24); d = vec3(.98,.82,.58); }
  vec3 dark = ramp(k, a, b, c, d) * (0.28 + diffuse * 0.85) + d * sheen * 0.22;
  vec3 pale = mix(vec3(.97,.96,.98), ramp(k, b, c, d, vec3(1.0)), 0.36) * (0.70 + diffuse * 0.36) + sheen * 0.12;
  return mix(dark, pale, uLight) * (1.0 - 0.18 * dot(uv - 0.5, uv - 0.5) * (1.0 - uLight));
}
`;

const AURORA = `
float ridge(float x, float n, float f) { return fbm(vec2(x * f + seed(n) * 40.0, n)); }
vec3 sky(vec2 q) {
  float t = uTime * 0.05;
  float y = q.y;
  vec3 col = mix(vec3(.035,.085,.17), vec3(.008,.014,.05), smoothstep(-0.3, 0.95, y));
  col = mix(col, mix(vec3(.99,.83,.76), vec3(.68,.78,.95), smoothstep(-0.3, 0.9, y)), uLight);
  vec2 g = q * 34.0; vec2 id = floor(g);
  float star = step(0.955, hash(id + uSeed)) * smoothstep(0.16, 0.0, length(fract(g) - 0.3 - 0.4 * hash2(id)));
  col += star * (0.55 + 0.45 * sin(uTime * (0.4 + hash(id)) + hash(id) * 40.0)) * (1.0 - uLight);
  float hue = seed(7.0);
  vec3 low = mix(vec3(.10,.95,.58), vec3(.10,.78,.95), hue);
  vec3 high = mix(vec3(.52,.24,.95), vec3(.96,.28,.62), hue);
  for (float i = 0.0; i < 4.0; i++) {
    float x = q.x + 0.35 * sin(q.x * 1.3 + t * 1.6 + i * 2.1) + (uMouse.x - 0.5) * 0.05 * i;
    float base = -0.10 + i * 0.16 + 0.42 * (noise(vec2(x * 0.9 + i * 5.0 + seed(8.0) * 30.0, t + i)) - 0.5);
    float d = y - base;
    float body = smoothstep(-0.05, 0.05, d) * exp(-max(d, 0.0) * (2.6 + i * 0.5));
    float rays = 0.45 + 0.75 * noise(vec2(x * 13.0 + i * 9.0, t * 2.5)) * noise(vec2(x * 4.0 - t, i));
    float veil = 0.35 + 0.65 * noise(vec2(x * 0.7 - t, i * 3.0));
    vec3 tint = mix(low, high, smoothstep(0.0, 0.62, d));
    col += tint * body * rays * veil * mix(0.62, 0.10, uLight);
  }
  return col;
}
vec3 art(vec2 uv, vec2 p) {
  float shore = -0.52;
  bool water = p.y < shore;
  vec2 q = p;
  if (water) {
    float depth = shore - p.y;
    q.y = shore + depth * 1.35;
    q.x += (noise(vec2(p.x * 5.0, p.y * 46.0 + uTime * 0.5)) - 0.5) * 0.09 * smoothstep(0.0, 0.3, depth);
  }
  vec3 col = sky(q);
  vec3 far = mix(vec3(.030,.060,.120), vec3(.70,.66,.80), uLight);
  vec3 near = mix(vec3(.010,.022,.048), vec3(.42,.42,.60), uLight);
  float m1 = shore + 0.05 + 0.62 * pow(ridge(q.x, 11.0, 1.1), 1.7);
  float m2 = shore + 0.42 * pow(ridge(q.x, 12.0, 2.0), 2.1);
  col = mix(col, far, smoothstep(0.004, -0.004, q.y - m1));
  col = mix(col, near, smoothstep(0.004, -0.004, q.y - m2));
  if (water) col = col * mix(0.62, 0.93, uLight) + mix(vec3(.0,.008,.02), vec3(.02,.02,.03), uLight);
  col += mix(vec3(.05,.12,.16), vec3(.12), uLight) * exp(-abs(p.y - shore) * 34.0) * 0.5;
  return col;
}
`;

const CONTOURS = `
float height(vec2 q) {
  q = q * (0.62 + seed(1.0) * 0.3) + seed(2.0) * 50.0;
  float t = uTime * 0.012;
  q += 0.45 * vec2(noise(q * 0.9 + t), noise(q * 0.9 - t + 9.0));
  return noise(q + t) * 0.62 + noise(q * 2.1 - t) * 0.27 + noise(q * 4.3) * 0.08;
}
vec3 art(vec2 uv, vec2 p) {
  vec2 m = (uMouse * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  float h = height(p) + 0.05 * exp(-dot(p - m, p - m) * 5.0);
  float f = h * 26.0;
  float w = fwidth(f);
  float d = abs(fract(f + 0.5) - 0.5);
  float level = floor(f + 0.5);
  float major = 1.0 - step(0.5, mod(level, 5.0));
  float line = 1.0 - smoothstep(w * (0.45 + major * 0.55), w * (1.35 + major * 0.75), d);
  float hue = seed(4.0);
  vec3 ground = mix(mix(vec3(.030,.040,.070), vec3(.075,.085,.135), h), mix(vec3(.965,.950,.920), vec3(.915,.900,.870), h), uLight);
  vec3 cool = mix(vec3(.22,.62,.74), vec3(.45,.46,.95), hue);
  vec3 warm = mix(vec3(.98,.68,.38), vec3(.98,.46,.52), hue);
  vec3 ink = mix(mix(cool, warm, smoothstep(0.38, 0.68, h)), mix(vec3(.24,.26,.32), vec3(.76,.33,.22), smoothstep(0.5, 0.68, h)), uLight);
  return mix(ground, ink, line * (0.30 + major * 0.50));
}
`;

const RIDGES = `
vec3 art(vec2 uv, vec2 p) {
  float pick = floor(seed(3.0) * 3.0);
  vec3 top, low, deep, sun;
  if (pick < 1.0)      { top = vec3(.10,.09,.25); low = vec3(.93,.47,.40); deep = vec3(.05,.04,.13); sun = vec3(1.0,.80,.58); }
  else if (pick < 2.0) { top = vec3(.03,.12,.20); low = vec3(.38,.68,.68); deep = vec3(.01,.06,.10); sun = vec3(.96,.94,.82); }
  else                 { top = vec3(.14,.07,.23); low = vec3(.76,.44,.67); deep = vec3(.06,.03,.12); sun = vec3(1.0,.76,.76); }
  top = mix(top, mix(low, vec3(.90,.93,.98), 0.80), uLight);
  low = mix(low, mix(low, vec3(1.0,.97,.93), 0.66), uLight);
  deep = mix(deep, mix(deep, low, 0.50), uLight);
  vec3 col = mix(low, top, smoothstep(-0.25, 0.95, p.y));
  vec2 c = vec2((seed(1.0) - 0.5) * 1.3, 0.18 + seed(2.0) * 0.28);
  float r = length(p - c + (uMouse - 0.5) * 0.02);
  col = mix(col, sun, smoothstep(0.262, 0.256, r));
  col += (sun - col) * 0.34 * exp(-max(r - 0.25, 0.0) * 3.2);
  for (float i = 0.0; i < 7.0; i++) {
    float k = i / 6.0;
    float x = p.x * (0.7 + k * 0.9) + seed(20.0 + i) * 60.0 + (uMouse.x - 0.5) * 0.12 * k + uTime * 0.0025 * (1.0 + k * 2.0);
    float peak = 0.22 - k * 1.02 + 0.55 * (fbm(vec2(x, i * 3.7)) - 0.42) * (1.15 - k * 0.35);
    vec3 hill = mix(low, deep, pow(k, 0.72) * 0.94 + 0.06);
    float mist = smoothstep(0.0, 0.52, peak - p.y) * (1.0 - k * 0.72);
    mist *= 0.62 + 0.5 * noise(vec2(p.x * 1.4 - uTime * 0.02, i + p.y * 2.0));
    hill = mix(hill, mix(low, sun, 0.25), clamp(mist, 0.0, 1.0) * 0.62);
    col = mix(col, hill, smoothstep(0.004, -0.004, p.y - peak));
  }
  return col;
}
`;

const TESSERA = `
vec3 art(vec2 uv, vec2 p) {
  vec2 q = rot((seed(1.0) - 0.5) * 0.9) * p * 3.1 + seed(2.0) * 30.0;
  vec2 cell = floor(q), f = fract(q), best = vec2(0), near = vec2(0);
  float d1 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 o = 0.5 + 0.42 * sin(uTime * 0.09 + 6.283 * hash2(cell + g));
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < d1) { d1 = d; best = g; near = r; }
  }
  float edge = 9.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = best + vec2(x, y);
    vec2 o = 0.5 + 0.42 * sin(uTime * 0.09 + 6.283 * hash2(cell + g));
    vec2 r = g + o - f;
    if (dot(near - r, near - r) > 0.0001) edge = min(edge, dot(0.5 * (near + r), normalize(r - near)));
  }
  vec2 id = cell + best;
  float tone = hash(id + uSeed);
  // Colour follows a broad diagonal sweep, so the panes read as one composition.
  float sweep = 0.5 + 0.36 * dot(p, normalize(vec2(seed(4.0) - 0.5, 0.55))) + (tone - 0.5) * 0.36;
  float pick = floor(seed(5.0) * 3.0);
  vec3 a, b, c, d;
  if (pick < 1.0)      { a = vec3(.06,.10,.36); b = vec3(.09,.42,.62); c = vec3(.95,.66,.30); d = vec3(.90,.26,.28); }
  else if (pick < 2.0) { a = vec3(.13,.06,.32); b = vec3(.45,.17,.62); c = vec3(.93,.38,.52); d = vec3(.99,.77,.45); }
  else                 { a = vec3(.02,.17,.22); b = vec3(.05,.44,.40); c = vec3(.55,.74,.40); d = vec3(.96,.86,.52); }
  vec3 glass = ramp(sweep, a, b, c, d);
  glass *= 0.62 + 0.42 * tone + 0.16 * fbm(q * 3.0 + tone * 20.0);
  vec2 light = (uMouse * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0) * 0.35 + vec2(0.35, 0.45);
  glass *= 0.66 + 0.75 * exp(-dot(p - light, p - light) * 0.75);
  glass += 0.09 * smoothstep(0.16, 0.03, edge);
  glass = mix(glass, mix(glass, vec3(1.0), 0.45), uLight);
  vec3 lead = mix(vec3(.022,.022,.038), vec3(.985,.980,.970), uLight);
  return mix(lead, glass, smoothstep(0.022, 0.034, edge));
}
`;

// Green hills under a wide sky: midday in light mode, moonlight in dark.
const MEADOW = `
float hill(float x, float n) {
  float s = seed(n) * 40.0;
  return sin(x * (0.7 + 0.35 * seed(n + 0.3)) + s) * 0.17 + sin(x * 1.9 + s * 1.7) * 0.05;
}
vec3 art(vec2 uv, vec2 p) {
  float t = uTime * 0.012;
  p.x += (uMouse.x - 0.5) * 0.05;
  vec3 high = mix(vec3(.01,.06,.17), vec3(.12,.42,.86), uLight);
  vec3 low = mix(vec3(.06,.34,.44), vec3(.70,.89,.98), uLight);
  vec3 col = mix(low, high, smoothstep(-0.15, 1.05, p.y));

  // Flat-bottomed fair-weather clouds, thinning towards the top.
  vec2 q = vec2(p.x * 0.85 + t * 3.0 + uSeed, p.y * 2.1);
  float puff = fbm(q + 0.35 * fbm(q * 2.3 - t * 4.0));
  float cloud = smoothstep(0.52, 0.78, puff + 0.10 * (1.0 - abs(p.y - 0.45) * 1.8));
  float lit = clamp((puff - fbm(q + vec2(0.10, -0.16))) * 2.6 + 0.6, 0.0, 1.0);
  vec3 white = mix(mix(vec3(.10,.30,.40), vec3(.35,.62,.68), lit), mix(vec3(.76,.86,.95), vec3(1.0), lit), uLight);
  col = mix(col, white, cloud * mix(0.5, 0.92, uLight));
  if (uLight < 0.5) {
    vec2 cell = floor(p * 70.0), f = fract(p * 70.0) - 0.5;
    float star = step(0.985, hash(cell + 9.0)) * smoothstep(0.22, 0.0, length(f)) * smoothstep(0.1, 0.8, p.y);
    col += star * (1.0 - cloud) * 0.7;
  }

  // Three hills, near ones lower, greener and sharper.
  for (float i = 0.0; i < 3.0; i++) {
    float x = p.x * (1.0 - i * 0.18) + i * 2.0;
    float top = hill(x, 6.0 + i) - 0.12 - i * 0.30;
    float d = top - p.y;
    float slope = (hill(x + 0.02, 6.0 + i) - hill(x - 0.02, 6.0 + i)) / 0.04;
    float near = i / 2.0;
    vec3 shade = mix(mix(vec3(.02,.15,.18), vec3(.01,.12,.10), near), mix(vec3(.22,.55,.28), vec3(.13,.45,.08), near), uLight);
    vec3 sun = mix(mix(vec3(.07,.36,.38), vec3(.06,.34,.24), near), mix(vec3(.56,.82,.40), vec3(.55,.83,.20), near), uLight);
    float light = clamp(0.55 - slope * 1.1 - d * 0.5, 0.0, 1.0);
    // Cloud shadows drift over the grass.
    light *= 0.62 + 0.38 * smoothstep(0.35, 0.6, fbm(vec2(p.x * 1.1 + t * 5.0 + i * 3.0, p.y * 2.6)));
    float grass = noise(vec2(p.x * 60.0, p.y * 150.0 / (1.0 + d * 2.0))) * 0.6 + fbm(p * vec2(9.0, 22.0) + i) * 0.4;
    vec3 ground = mix(shade, sun, light) * (0.84 + 0.30 * grass * (0.4 + 0.6 * near));
    // Air between here and the far hill.
    ground = mix(ground, low, (1.0 - near) * 0.24);
    float edge = 2.5 / uRes.y;
    col = mix(col, ground, smoothstep(-edge, edge, d));
  }
  return col;
}
`;

export const SHADERS = {
  meadow: MEADOW,
  silk: SILK,
  aurora: AURORA,
  contours: CONTOURS,
  ridges: RIDGES,
  tessera: TESSERA,
} as const;

export const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const buildFragmentShader = (id: keyof typeof SHADERS) => HEADER + SHADERS[id] + FOOTER;
