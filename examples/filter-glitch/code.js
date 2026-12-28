// filter-glitch — CRT / VHS glitch effect showcase using api-filters.js
// Shows: CM colour matrix presets, band-displacement glitch, pixelate,
//        scanlines and noise, auto-cycling every 3 seconds

const { cls, print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { CM } = nova64.fx;
const { keyp } = nova64.input;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { t } = nova64.data;
const { noise } = nova64.util;

let W = 640,
  H = 360;
let time = 0;
let glitchTimer = 0;
let glitchNext = 0.6;
let mode = 0; // 0=normal 1=glitch 2=vhs 3=saturate 4=sepia 5=pixelate
const MODES = ['NORMAL', 'CRT GLITCH', 'VHS SCANLINES', 'HYPER-SAT', 'SEPIA', 'PIXELATE'];
let modeTime = 0;
let held = false; // stays on an effect once one is picked

// 4x5 colour matrix that scales saturation by s (luma-preserving).
function _saturation(s) {
  const lr = 0.2126 * (1 - s);
  const lg = 0.7152 * (1 - s);
  const lb = 0.0722 * (1 - s);
  // prettier-ignore
  return [
    lr + s, lg, lb, 0, 0,
    lr, lg + s, lb, 0, 0,
    lr, lg, lb + s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

const _channel = v => (v < 0 ? 0 : v > 255 ? 255 : v);

// 4x5 colour matrix used by each mode, if it has one
const GRADES = [null, null, _saturation(0.25), _saturation(4), CM.sepia, null];

// Simple plasma background. `step` is the block size (larger = pixelated);
// y0/rows/dx draw a horizontally shifted band, used for the glitch effect.
function _drawPlasma(t, step = 2, y0 = 0, rows = H, dx = 0, scan = 0, m = null) {
  for (let y = y0; y < Math.min(H, y0 + rows); y += step) {
    // `scan` darkens every other row, like the gaps between lines on a tube TV
    const lit = scan && (y / step) % 2 ? 1 - scan : 1;
    for (let x = 0; x < W; x += step) {
      const v =
        Math.sin(x * 0.03 + t) +
        Math.sin(y * 0.04 + t * 0.7) +
        Math.sin((x + y) * 0.025 + t * 1.3) +
        Math.sin(Math.sqrt(x * x + y * y) * 0.02 + t);
      let r = Math.floor(((v + 4) / 8) * 180 + 30);
      let g = Math.floor(((Math.sin(v * 1.2 + 1) + 1) / 2) * 120 + 10);
      let b = Math.floor(((Math.cos(v * 0.8 - 0.5) + 1) / 2) * 200 + 55);
      if (m) {
        [r, g, b] = [
          _channel(m[0] * r + m[1] * g + m[2] * b + m[4]),
          _channel(m[5] * r + m[6] * g + m[7] * b + m[9]),
          _channel(m[10] * r + m[11] * g + m[12] * b + m[14]),
        ];
      }
      rectfill(x + dx, y, step, step, ((r * lit) << 16) | ((g * lit) << 8) | (b * lit));
    }
  }
}

function pick(i) {
  mode = i;
  modeTime = 0;
  held = true;
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  clearButtons();
  const tabW = W / MODES.length;
  MODES.forEach((_, i) => createButton(i * tabW, H - 40, tabW, 40, '', () => pick(i)));
}

export function update(dt) {
  time += dt;
  modeTime += dt;

  // Auto-cycle modes every 3 seconds
  if (modeTime > 3) {
    modeTime = held ? 3 : 0;
    if (!held) mode = (mode + 1) % MODES.length;
  }
  const step = (keyp('ArrowRight') ? 1 : 0) - (keyp('ArrowLeft') ? 1 : 0);
  if (step) pick((mode + step + MODES.length) % MODES.length);
  updateAllButtons();

  // Random glitch spikes in CRT mode
  if (mode === 1) {
    glitchTimer += dt;
    if (glitchTimer >= glitchNext) {
      glitchTimer = 0;
      glitchNext = 0.1 + Math.random() * 0.7;
    }
  }
}

export function draw() {
  cls(0x000000);

  // 1. Draw plasma scene into framebuffer
  const scan = [0, 0.4, 0.55][mode] || 0;
  _drawPlasma(time, mode === 5 ? 16 : 2, 0, H, 0, scan, GRADES[mode]);

  // 2. Add what each effect needs on top. Colour grading already happened while
  //    the plasma was drawn.
  if (mode === 1) {
    // CRT glitch — horizontal band displacement, stronger during spikes
    const intensity = 0.15 + 0.25 * Math.abs(Math.sin(time * 20));
    const bands = glitchTimer < 0.08 ? 6 : 2;
    for (let i = 0; i < bands; i++) {
      const by = (Math.random() * H) | 0;
      const bh = 4 + ((Math.random() * 18) | 0);
      _drawPlasma(time + 0.6, 2, by & ~1, bh, ((Math.random() - 0.5) * 200 * intensity) | 0, scan);
    }
    // A bright tracking line rolls down the picture
    const roll = ((time * 90) % (H + 40)) - 20;
    rectfill(0, roll, W, 2, 0xd8f4ff);
    // Red and blue fringes where the tube loses convergence
    for (let i = 0; i < 7; i++) {
      const y = (Math.random() * H) | 0;
      rectfill(0, y, 10 + Math.random() * 60, 1, 0xff2040);
      rectfill(W - 10 - Math.random() * 60, y + 2, 70, 1, 0x2060ff);
    }
  } else if (mode === 2) {
    // VHS — desaturate + scanlines + noise
    // Tape dropouts: short white streaks, thickest in a band that drifts up
    const band = H - ((time * 70) % H);
    for (let i = 0; i < 90; i++) {
      const near = i < 60;
      const ny = near ? band + Math.random() * 26 : Math.random() * H;
      rectfill(Math.random() * W, ny, 4 + Math.random() * (near ? 40 : 10), 1, 0xe8e4f0);
    }
  }

  // 3. HUD: one tab per effect
  const tabW = W / MODES.length;
  MODES.forEach((name, i) => {
    const on = i === mode;
    const x = Math.round(i * tabW);
    rectfill(x, H - 30, Math.ceil(tabW), 30, on ? 0x2b3560 : 0x0c1020);
    if (on) rectfill(x, H - 30, (modeTime / 3) * tabW, 3, 0x54c8ff);
    print(name, x + Math.round((tabW - name.length * 6) / 2), H - 18, on ? 0xffffff : 0x8c98c0);
  });
}
