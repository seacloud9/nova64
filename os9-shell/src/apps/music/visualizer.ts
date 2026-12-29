// Sound-driven pictures. Each is one fragment shader fed by a 256x2 texture:
// the spectrum on the first row and the waveform on the second.
import { VERTEX_SHADER } from '../../wallpapers/shaders';

export const VISUALS = [
  { id: 'lagoon', name: 'Lagoon' },
  { id: 'spectrum', name: 'Spectrum' },
  { id: 'orb', name: 'Orb' },
] as const;
export type VisualId = (typeof VISUALS)[number]['id'];

const BANDS = 256;

const HEADER = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uSound;
uniform float uTime;   // seconds, runs faster with the music
uniform vec4 uLevel;   // bass, mid, treble, overall
out vec4 outColor;

float spec(float x) { return texture(uSound, vec2(clamp(x, 0.004, 0.996), 0.25)).r; }
float wave(float x) { return texture(uSound, vec2(clamp(x, 0.004, 0.996), 0.75)).r * 2.0 - 1.0; }
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 ramp(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  t = clamp(t, 0.0, 1.0) * 3.0;
  return t < 1.0 ? mix(a, b, smoothstep(0.0, 1.0, t)) : t < 2.0 ? mix(b, c, smoothstep(0.0, 1.0, t - 1.0)) : mix(c, d, smoothstep(0.0, 1.0, t - 2.0));
}
// Slow, folded water: the backdrop here and what the glass bends elsewhere.
vec3 water(vec2 p) {
  float t = uTime * 0.22;
  p += 0.4 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.5 - t * 0.8));
  p += (0.2 + 0.12 * uLevel.x) * vec2(sin(p.y * 3.4 - t * 1.4), cos(p.x * 2.9 + t * 1.1));
  float v = sin(p.x * 1.9 + t) + sin(p.y * 1.6 - t * 0.7) + sin((p.x + p.y) * 1.3 + t * 0.5);
  return ramp(v / 6.0 + 0.44 + uLevel.w * 0.1, vec3(0.0, 0.03, 0.1), vec3(0.0, 0.18, 0.36), vec3(0.02, 0.5, 0.56), vec3(0.46, 0.92, 0.7));
}
`;

const FOOTER = `
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  vec3 col = paint(uv, p);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const LAGOON = `
vec3 paint(vec2 uv, vec2 p) {
  float wide = uRes.x / min(uRes.x, uRes.y);
  vec3 col = water(p) * (0.45 + 0.55 * uv.y);
  // Light from the surface, leaning with the bass.
  float shaft = pow(0.5 + 0.5 * sin((p.x + p.y * 0.35) * 5.0 + sin(uTime * 0.3) * 2.0), 5.0);
  col += vec3(0.25, 0.7, 0.65) * shaft * uv.y * uv.y * (0.12 + 0.3 * uLevel.x);

  // Ribbons ride the waveform.
  for (float i = 0.0; i < 5.0; i++) {
    float lane = (i - 2.0) * 0.13;
    float ends = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x);
    float y = lane + 0.16 * sin(p.x * 1.3 + uTime * 0.45 + i * 0.9) + wave(uv.x * 0.6 + i * 0.08) * ends * (0.35 + 0.1 * i);
    float d = abs(p.y - y);
    vec3 tint = mix(vec3(0.15, 0.6, 1.0), vec3(0.45, 1.0, 0.7), i / 4.0);
    float loud = 0.25 + spec(0.08 + i * 0.17);
    col += tint * loud * (0.0045 / (d + 0.006) + 0.10 * exp(-d * 9.0));
  }

  // Bubbles: each one listens to its own band and swells with it.
  for (float i = 0.0; i < 15.0; i++) {
    float h = hash(i + 1.0), h2 = hash(i + 31.0);
    float climb = fract(h2 + uTime * (0.018 + 0.03 * h));
    float r = (0.035 + 0.11 * h * h) * (1.0 + 0.9 * spec(0.05 + 0.8 * hash(i + 71.0)));
    vec2 c = vec2((hash(i + 11.0) * 2.0 - 1.0) * wide + 0.08 * sin(uTime * 0.8 + i * 2.0), climb * 2.7 - 1.35);
    vec2 q = (p - c) / r;
    float d = length(q);
    if (d > 1.0) continue;
    float edge = smoothstep(1.0, 1.0 - 0.03 / r * 0.2, d);
    vec3 inside = water(c + q * r * (1.0 - 0.75 * d * d) * -1.6) * 1.15 + 0.03;
    inside += vec3(0.6, 1.0, 0.95) * pow(d, 7.0) * 0.55;
    inside += smoothstep(0.34, 0.05, length((q - vec2(-0.38, 0.5)) * vec2(1.0, 1.5))) * 0.85;
    inside += vec3(0.4, 1.0, 0.8) * smoothstep(0.55, 0.0, length(q - vec2(0.3, -0.62))) * 0.35;
    col = mix(col, inside, edge * 0.92);
  }
  return col;
}`;

const SPECTRUM = `
const float BARS = 36.0;
// Colour of the bars at a point above the floor, with coverage in alpha.
vec4 bars(vec2 uv, float y) {
  float cell = uv.x * BARS;
  float i = floor(cell), x = fract(cell) * 2.0 - 1.0;
  float v = spec((i + 0.5) / BARS);
  float top = 0.012 + v * 0.62;
  float aspect = uRes.y / uRes.x * BARS * 2.0;
  // Rounded shoulders.
  float r = 0.3;
  vec2 q = vec2(max(abs(x) - (0.74 - r), 0.0), max((y - top) * aspect + r, 0.0));
  float cover = smoothstep(r + 0.06, r - 0.06, length(q)) * step(0.0, y);
  float h = y / 0.62;
  vec3 col = ramp(h, vec3(0.0, 0.2, 0.5), vec3(0.0, 0.5, 0.85), vec3(0.1, 0.82, 0.76), vec3(0.65, 1.0, 0.6));
  // Glass: bright left flank, dark right edge, lit from inside near the top.
  col *= 0.62 + 0.45 * smoothstep(0.8, -0.8, x);
  col += vec3(0.75, 1.0, 1.0) * smoothstep(0.26, 0.0, abs(x + 0.4)) * 0.34;
  col += vec3(0.5, 1.0, 0.85) * exp(-max(top - y, 0.0) * 26.0) * (0.25 + 0.6 * v);
  return vec4(col, cover);
}
vec3 paint(vec2 uv, vec2 p) {
  float floorY = 0.27;
  float wide = uRes.x / min(uRes.x, uRes.y);
  vec3 col = mix(vec3(0.0, 0.1, 0.19), vec3(0.0, 0.025, 0.08), smoothstep(floorY, 1.0, uv.y));
  col += water(p * 0.7) * 0.2;
  // Soft lights out of focus behind the bars.
  for (float i = 0.0; i < 9.0; i++) {
    vec2 c = vec2((hash(i + 3.0) * 2.0 - 1.0) * wide, hash(i + 17.0) * 1.5 - 0.35 + 0.05 * sin(uTime * 0.4 + i));
    float r = 0.08 + 0.2 * hash(i + 29.0);
    float disc = smoothstep(r, r * 0.86, length(p - c));
    col += mix(vec3(0.0, 0.45, 0.8), vec3(0.2, 0.9, 0.6), hash(i + 41.0)) * disc * (0.04 + 0.2 * spec(hash(i + 53.0) * 0.8));
  }
  col += vec3(0.05, 0.5, 0.55) * exp(-abs(uv.y - floorY) * 9.0) * (0.15 + 0.5 * uLevel.x);

  vec4 bar = bars(uv, uv.y - floorY);
  col = mix(col, bar.rgb, bar.a * 0.94);
  if (uv.y < floorY) {
    float depth = (floorY - uv.y) / floorY;
    vec2 ripple = uv + vec2(sin(uv.y * 150.0 + uTime * 2.0) * 0.0022 * depth, 0.0);
    vec4 below = bars(ripple, (floorY - uv.y) * 1.25);
    col = mix(col * 0.75, below.rgb, below.a * 0.42 * (1.0 - depth) * (1.0 - depth));
  }
  return col;
}`;

const ORB = `
vec3 paint(vec2 uv, vec2 p) {
  float r = length(p), a = atan(p.x, p.y) / 3.14159265;  // 0 at the top, +-1 at the bottom
  float side = abs(a);
  float size = 0.5 + 0.07 * uLevel.x;
  vec3 col = mix(vec3(0.0, 0.13, 0.22), vec3(0.0, 0.02, 0.07), smoothstep(0.2, 1.9, r));
  col += water(p * 0.6 + 3.0) * 0.16;

  // Rays: the spectrum mirrored around the orb.
  const float RAYS = 128.0;
  float cell = (a * 0.5 + 0.5) * RAYS;
  float mid = (floor(cell) + 0.5) / RAYS * 2.0 - 1.0;
  float v = spec(abs(mid) * 0.86 + 0.02);
  float inner = size + 0.05, outer = inner + 0.015 + v * 0.42;
  float width = abs(fract(cell) - 0.5) * r * 6.2831853 / RAYS;
  float px = 2.0 / min(uRes.x, uRes.y);
  float ray = smoothstep(0.0085 + px, 0.0085 - px, width) * smoothstep(inner - px, inner + px, r) * smoothstep(outer + px, outer - px, r);
  vec3 tint = mix(vec3(0.1, 0.55, 1.0), vec3(0.5, 1.0, 0.6), smoothstep(0.0, 0.9, side));
  col = mix(col, tint * (0.65 + 0.7 * (r - inner) / 0.3) + 0.08, ray);
  col += tint * v * 0.14 * exp(-abs(r - inner) * 5.0) * step(size, r);

  // A ring of sound just outside the rays.
  float line = size + 0.5 + wave(side) * 0.16;
  col += vec3(0.4, 0.95, 1.0) * (0.0022 / (abs(r - line) + 0.004)) * (0.15 + 0.7 * uLevel.w);

  // The orb: a glass ball full of water.
  float d = r / size;
  if (d < 1.0) {
    vec2 q = p / size;
    float z = sqrt(1.0 - d * d);
    vec3 ball = water(q * (1.5 - 0.6 * z) + vec2(uTime * 0.05, 0.0)) * (0.55 + 0.8 * z);
    float level = wave(q.x * 0.25 + 0.5) * 0.9 * z;
    ball += vec3(0.7, 1.0, 0.95) * 0.012 / (abs(q.y - level) + 0.018) * z * (0.35 + uLevel.w);
    ball += vec3(0.3, 0.85, 1.0) * pow(d, 6.0) * 0.6;
    ball += vec3(0.4, 1.0, 0.75) * smoothstep(0.8, 0.0, length(q - vec2(0.0, -0.75))) * (0.15 + 0.4 * uLevel.x);
    // One broad window of light along the top, as on a gel button.
    float gloss = smoothstep(1.0, 0.92, length((q - vec2(0.0, 0.5)) / vec2(0.74, 0.42)));
    ball += gloss * mix(0.08, 0.5, smoothstep(0.1, 0.92, q.y));
    col = mix(col, ball, smoothstep(1.0, 1.0 - 3.0 * px / size, d));
  }
  return col;
}`;

const SHADERS: Record<VisualId, string> = { lagoon: LAGOON, spectrum: SPECTRUM, orb: ORB };

/** Reads the analyser into the texture's bytes. Exported for tests. */
export function fillSpectrum(out: Uint8Array, bins: Uint8Array, sampleRate: number) {
  const nyquist = sampleRate / 2;
  const low = 40;
  const high = Math.min(14000, nyquist * 0.95);
  for (let i = 0; i < BANDS; i++) {
    // Equal steps in pitch, not in hertz, so bass doesn't fill half the picture.
    const from = (low * (high / low) ** (i / BANDS) * bins.length) / nyquist;
    const to = (low * (high / low) ** ((i + 1) / BANDS) * bins.length) / nyquist;
    let value = 0;
    if (to - from < 1) {
      const base = Math.floor(from);
      value = bins[base] + (bins[Math.min(base + 1, bins.length - 1)] - bins[base]) * (from - base);
    } else {
      for (let b = Math.floor(from); b < to; b++) value = Math.max(value, bins[b]);
    }
    // Highs carry less energy, so lift them to match.
    out[i] = Math.min(255, value * (0.82 + (0.45 * i) / BANDS));
  }
}

const mean = (data: Uint8Array, from: number, to: number) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += data[i];
  return sum / (to - from) / 255;
};

export function createVisualizer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  gl.bindVertexArray(gl.createVertexArray());
  const programs = new Map<VisualId, WebGLProgram>();
  const pixels = new Uint8Array(BANDS * 2).fill(128, BANDS);
  const spectrum = pixels.subarray(0, BANDS);
  let bins = new Uint8Array(0);
  let samples = new Uint8Array(0);
  let time = 20;
  const levels = [0, 0, 0, 0];

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, BANDS, 2, 0, gl.RED, gl.UNSIGNED_BYTE, pixels);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }

  const getProgram = (id: VisualId) => {
    const cached = programs.get(id);
    if (cached) return cached;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, HEADER + SHADERS[id] + FOOTER],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        console.error(`[visualizer] ${id}:`, gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    programs.set(id, program);
    return program;
  };

  return {
    /** Draws one frame. Returns false once the sound has died away, so the loop can rest. */
    draw(id: VisualId, analyser: AnalyserNode | null, playing: boolean, dt: number, calm: boolean): boolean {
      if (analyser && playing) {
        if (bins.length !== analyser.frequencyBinCount) {
          bins = new Uint8Array(analyser.frequencyBinCount);
          samples = new Uint8Array(BANDS * 4);
        }
        analyser.getByteFrequencyData(bins);
        fillSpectrum(spectrum, bins, analyser.context.sampleRate);
        analyser.getByteTimeDomainData(samples);
        // Start where the wave crosses upwards, so the line holds still.
        let start = 0;
        while (start < BANDS * 2 && !(samples[start] < 128 && samples[start + 1] >= 128)) start++;
        if (start === BANDS * 2) start = 0;
        for (let i = 0; i < BANDS; i++) pixels[BANDS + i] = samples[start + i * 2];
      } else {
        const fade = Math.exp(-dt * 3.5);
        for (let i = 0; i < BANDS; i++) {
          spectrum[i] = Math.floor(spectrum[i] * fade);
          pixels[BANDS + i] = 128 + Math.trunc((pixels[BANDS + i] - 128) * fade);
        }
      }
      const target = [mean(spectrum, 0, 60), mean(spectrum, 60, 150), mean(spectrum, 150, 256), mean(spectrum, 0, 256)];
      const ease = 1 - Math.exp(-dt * 12);
      target.forEach((value, i) => (levels[i] += (value - levels[i]) * ease));
      time += dt * (calm ? 0.25 : 0.55 + levels[3] * 2.2);

      const program = getProgram(id);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BANDS, 2, gl.RED, gl.UNSIGNED_BYTE, pixels);
      gl.uniform2f(gl.getUniformLocation(program, 'uRes'), canvas.width, canvas.height);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), time);
      gl.uniform4f(gl.getUniformLocation(program, 'uLevel'), levels[0], levels[1], levels[2], levels[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return playing || levels[3] > 0.002;
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
