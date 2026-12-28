// Matrix rain: three depths of falling glyphs that now and then spell out the console's name.
import * as THREE from 'three';
import { ThreeSaver, paintTexture } from './stage';

const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789NOVAZ:=*+<>';
const GRID = 8;

const RAIN = `
  uniform sampler2D uGlyphs;
  uniform sampler2D uWord;     // NOVA 64 on one line
  uniform sampler2D uWordTall; // and on two, for portrait screens

  float glyph(vec2 f, float n) {
    return texture2D(uGlyphs, (vec2(mod(n, ${GRID}.0), floor(n / ${GRID}.0)) + f) / ${GRID}.0).r;
  }
  // size: glyph height. word: how strongly the hidden name shows through.
  vec3 rain(vec2 p, float size, float seed, float word) {
    vec2 g = p / size * vec2(1.3, 1.0);
    vec2 cell = floor(g);
    float column = hash(vec2(cell.x, seed));
    float speed = mix(3.0, 11.0, hash(vec2(cell.x, seed + 3.0)));
    float tail = mix(12.0, 34.0, hash(vec2(cell.x, seed + 7.0)));
    // Rows since the head of the drop passed this cell.
    float k = mod(cell.y + uTime * speed + column * 200.0, tail * 1.5);
    float lit = exp(-3.2 * k / tail) * step(k, tail);
    float head = smoothstep(1.6, 0.4, k);

    vec2 centre = (cell + 0.5) * size / vec2(1.3, 1.0);
    bool tall = uAspect < 1.0;
    vec2 w = centre / (min(3.0, uAspect * 1.75) * vec2(1.0, tall ? 0.7 : 0.25)) + 0.5;
    float inWord = word * step(0.0, w.x) * step(w.x, 1.0) * step(0.0, w.y) * step(w.y, 1.0) * (tall ? texture2D(uWordTall, w).r : texture2D(uWord, w).r);
    float shimmer = 0.75 + 0.25 * sin(uTime * 3.0 + hash(cell) * 40.0);
    lit = max(lit * (1.0 - 0.6 * word), inWord * shimmer);

    // Most glyphs hold still; a few keep flickering through the alphabet.
    float rate = hash(cell + seed) > 0.85 ? 9.0 : 0.35;
    float n = floor(hash(cell + floor(uTime * rate + hash(cell.yx) * 9.0) * 0.37 + seed) * 64.0);
    vec3 trail = mix(vec3(0.0, 0.16, 0.14), vec3(0.06, 0.95, 0.32), lit);
    vec3 colour = mix(trail * lit, vec3(0.75, 1.6, 1.0), max(head * (1.0 - word * 0.7), inWord * 0.35));
    return colour * glyph(fract(g), n);
  }
  vec3 paint(vec2 uv, vec2 p) {
    float cycle = mod(uTime, 26.0);
    float word = smoothstep(9.0, 12.0, cycle) * smoothstep(20.0, 17.0, cycle);
    p *= 1.0 + 0.04 * sin(uTime * 0.13);
    vec3 colour = vec3(0.0, 0.0012, 0.001) + vec3(0.0, 0.004, 0.0035) * (1.0 - uv.y);
    colour += rain(p + 7.3, 0.034, 1.0, 0.0) * 0.16;
    colour += rain(p, uAspect < 1.0 ? 0.034 : 0.05, 2.0, word) * 0.85;
    colour += rain(p * 0.94 + 3.1, 0.125, 3.0, 0.0) * 0.28 * (1.0 - 0.8 * word);
    return colour * (1.0 - 0.32 * dot(uv - 0.5, uv - 0.5) * 2.0);
  }`;

class MatrixRain extends ThreeSaver {
  id = 'matrix';
  name = 'Matrix Rain';
  category = 'classic' as const;
  protected glow = { strength: 0.38, radius: 0.45, threshold: 0.3 };
  protected toneMapping = THREE.NoToneMapping;

  protected build() {
    const glyphs = paintTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 50px "Hiragino Kaku Gothic Pro", "Noto Sans JP", "MS Gothic", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < GRID * GRID; i++) {
        ctx.save();
        ctx.translate((i % GRID) * 64 + 32, Math.floor(i / GRID) * 64 + 34);
        ctx.scale(-1, 1); // mirrored, as in the film
        ctx.fillText(GLYPHS[i % GLYPHS.length], 0, 0);
        ctx.restore();
      }
    }, false);
    glyphs.generateMipmaps = false;
    glyphs.minFilter = THREE.LinearFilter;
    const word = (height: number, lines: string[]) =>
      paintTexture(1024, height, (ctx) => {
        const row = height / lines.length;
        ctx.fillStyle = '#fff';
        ctx.font = `900 ${row * 0.92}px "Arial Black", Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        lines.forEach((line, i) => ctx.fillText(line, 512, row * (i + 0.53), 1000));
      }, false);
    this.addBackdrop(RAIN, { uGlyphs: { value: glyphs }, uWord: { value: word(256, ['NOVA 64']) }, uWordTall: { value: word(716, ['NOVA', '64']) } });
  }

  protected frame() {}
}

export const matrixRain = new MatrixRain();
