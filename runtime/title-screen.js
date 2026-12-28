// runtime/title-screen.js
// nova64.ui.drawTitleScreen(): a start screen that keeps the cart's 3D scene in
// view behind large display lettering, a start prompt and control hints.
//
// Everything here is plain JS built on host primitives, so the same factory runs
// on every host. The Godot shim carries a copy between the BEGIN/END markers
// (node scripts/sync-core-compat.mjs) and the RetroArch core bundles it through
// retroarch/skybox-compat.js (node scripts/gen-retroarch-sky.mjs).
//
// 2D drawing replaces pixels instead of blending them, so nothing translucent
// is ever drawn over lettering: each layer is laid down once, back to front.

// BEGIN title-screen
function createTitleScreen(h) {
  // Letterforms: polylines on a 4 x 6 grid, "xy" per point.
  const STROKES = {
    A: '06 01 10 30 41 46|04 44',
    B: '03 33 42 41 30 00 06 36 45 44 33',
    C: '41 30 10 01 05 16 36 45',
    D: '00 30 41 45 36 06 00',
    E: '40 00 06 46|03 33',
    F: '40 00 06|03 33',
    G: '41 30 10 01 05 16 36 45 43 23',
    H: '00 06|40 46|03 43',
    I: '00 06',
    J: '40 45 36 16 05 04',
    K: '00 06|40 13 03|13 46',
    L: '00 06 46',
    M: '06 00 23 40 46',
    N: '06 00 46 40',
    O: '10 30 41 45 36 16 05 01 10',
    P: '06 00 30 41 42 33 03',
    Q: '10 30 41 45 36 16 05 01 10|24 46',
    R: '06 00 30 41 42 33 03|23 46',
    S: '41 30 10 01 02 13 33 44 45 36 16 05',
    T: '00 40|20 26',
    U: '00 05 16 36 45 40',
    V: '00 03 26 43 40',
    W: '00 06 23 46 40',
    X: '00 46|40 06',
    Y: '00 23 40|23 26',
    Z: '00 40 06 46',
    0: '10 30 41 45 36 16 05 01 10',
    1: '01 10 16',
    2: '01 10 30 41 42 06 46',
    3: '01 10 30 41 42 33 44 45 36 16 05|13 33',
    4: '36 30 04 44',
    5: '40 00 03 33 44 45 36 16 05',
    6: '41 30 10 01 05 16 36 45 44 33 03',
    7: '00 40 16',
    8: '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33',
    9: '05 16 36 45 41 30 10 01 02 13 43',
    '-': '03 23',
    ':': '01 01|05 05',
    '.': '06 06',
    '!': '00 04|06 06',
    "'": '00 01',
    '/': '40 06',
  };
  const THICK = 1.3;
  const cache = new Map();

  function glyph(ch) {
    const lines = (STROKES[ch] || '').split('|').map(l =>
      l
        .split(' ')
        .filter(Boolean)
        .map(p => [Number(p[0]), Number(p[1])])
    );
    const segs = [];
    let w = 0;
    for (const line of lines) {
      for (const p of line) w = Math.max(w, p[0]);
      for (let i = 0; i + 1 < line.length; i++) segs.push([...line[i], ...line[i + 1]]);
    }
    return { segs, w };
  }

  // Rows of [start, end) pixel spans, the form every host can draw as rects.
  function spansOf(mask, w, hgt) {
    const rows = [];
    for (let y = 0; y < hgt; y++) {
      const row = [];
      let start = -1;
      for (let x = 0; x <= w; x++) {
        const on = x < w && mask[y * w + x];
        if (on && start < 0) start = x;
        if (!on && start >= 0) {
          row.push([start, x]);
          start = -1;
        }
      }
      rows.push(row);
    }
    return rows;
  }

  // Lettering `size` pixels tall as three nested layers: face, side, outline.
  function lettering(text, size, slant, depth) {
    const key = text + '|' + size + '|' + slant + '|' + depth;
    if (cache.has(key)) return cache.get(key);
    const uy = size / (6 + THICK);
    const ux = uy * 0.92;
    const half = (THICK * uy) / 2;
    const pad = depth + 3;
    const letters = [];
    let pen = pad + half;
    for (const ch of text) {
      if (ch === ' ') {
        pen += ux * 3;
        continue;
      }
      const g = glyph(ch);
      letters.push({ g, x: pen });
      pen += g.w * ux + half * 2 + uy * 0.62;
    }
    const w = Math.ceil(pen - uy * 0.62 + size * slant + pad);
    const hgt = size + pad * 2;
    const face = new Uint8Array(w * hgt);
    for (const { g, x: ox } of letters) {
      for (let y = 0; y < size; y++) {
        const shift = (size - y) * slant;
        const x0 = Math.floor(ox - half + shift);
        const x1 = Math.ceil(ox + g.w * ux + half + shift);
        for (let x = x0; x < x1; x++) {
          const px = x + 0.5 - shift - ox;
          const py = y + 0.5 - half;
          for (const s of g.segs) {
            const ax = s[0] * ux,
              ay = s[1] * uy,
              dx = s[2] * ux - ax,
              dy = s[3] * uy - ay;
            const len = dx * dx + dy * dy;
            const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
            const ex = Math.abs(px - ax - dx * t),
              ey = Math.abs(py - ay - dy * t);
            // Straight strokes end square; diagonals keep an even thickness.
            const d = dx && dy ? Math.hypot(ex, ey) : Math.max(ex, ey);
            if (d <= half) {
              face[(y + pad) * w + x] = 1;
              break;
            }
          }
        }
      }
    }
    const side = new Uint8Array(w * hgt);
    const outline = new Uint8Array(w * hgt);
    for (let y = 0; y < hgt; y++)
      for (let x = 0; x < w; x++) {
        if (!face[y * w + x]) continue;
        for (let k = 0; k <= depth; k++) side[(y + k) * w + x + (k >> 1)] = 1;
      }
    for (let y = 2; y < hgt - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        if (!side[y * w + x]) continue;
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) outline[(y + j) * w + x + i] = 1;
      }
    const made = {
      w,
      h: hgt,
      pad,
      size,
      face: spansOf(face, w, hgt),
      side: spansOf(side, w, hgt),
      outline: spansOf(outline, w, hgt),
    };
    if (cache.size > 24) cache.clear();
    cache.set(key, made);
    return made;
  }

  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeOut = t => 1 - Math.pow(1 - clamp01(t), 3);
  const mix = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const col = (c, a) => h.rgba8(c[0] | 0, c[1] | 0, c[2] | 0, a == null ? 255 : a | 0);
  const WHITE = [255, 255, 255];
  const BLACK = [0, 0, 0];

  function drawRows(rows, x, y, colorAt) {
    for (let r = 0; r < rows.length; r++) {
      if (!rows[r].length) continue;
      const c = colorAt(r);
      for (const s of rows[r]) h.rect(x + s[0], y + r, s[1] - s[0], 1, c, true);
    }
  }

  function drawLettering(L, x, y, top, bottom, shineX) {
    drawRows(L.outline, x, y, () => col(mix(bottom, BLACK, 0.88)));
    drawRows(L.side, x, y, () => col(mix(bottom, BLACK, 0.55)));
    // Chrome: bright sky fading down, a dark horizon, then the ground colour.
    const faceAt = r => {
      const t = clamp01((r - L.pad) / L.size);
      if (t < 0.5) return mix(mix(top, WHITE, 0.75), top, t * 2);
      return mix(mix(bottom, BLACK, 0.3), mix(bottom, WHITE, 0.25), (t - 0.5) * 2);
    };
    drawRows(L.face, x, y, r => col(faceAt(r)));
    // A highlight travels across the lettering.
    for (let r = 0; r < L.face.length; r++) {
      const a = shineX - r * 0.6;
      for (const s of L.face[r]) {
        const from = Math.max(s[0], a | 0),
          to = Math.min(s[1], (a + 16) | 0);
        if (to > from) h.rect(x + from, y + r, to - from, 1, col(mix(faceAt(r), WHITE, 0.7)), true);
      }
    }
  }

  const textW = (text, scale) => text.length * 6 * scale - scale;

  // Which on-screen button stands in for each key on phones.
  const TOUCH_KEYS = {
    WASD: 'PAD',
    ARROWS: 'PAD',
    'LEFT/RIGHT': 'PAD',
    'UP/DOWN': 'PAD',
    SPACE: 'A',
    Z: 'A',
    X: 'B',
    SHIFT: 'RUN',
    ENTER: 'START',
  };

  /**
   * Draw a complete start screen. Call it from draw() while the cart waits to
   * start; clear with cls3D() semantics is included. Colours are [r, g, b].
   *
   * @param {object} o
   * @param {string|string[]} o.title  one or two lines, A-Z 0-9
   * @param {number} o.time            seconds since the screen appeared
   * @param {string} [o.kicker]        small line above the title
   * @param {string} [o.tag]           one sentence under the title
   * @param {string} [o.prompt]        defaults to PRESS SPACE, or TAP TO START on touch
   * @param {Array<[string, string]>} [o.hints]  [key, action] pairs
   * @param {string[]} [o.items]       menu entries; replaces the prompt
   * @param {number} [o.selected]      index of the highlighted entry
   * @param {string} [o.stat]          e.g. "BEST 12000"
   * @param {number[]} [o.top] @param {number[]} [o.bottom]  lettering colours
   * @param {number[]} [o.accent]      prompt, rules and key caps
   * @param {number[]} [o.shade]       tint of the darkened area behind the text
   * @param {'left'|'center'} [o.align]
   * @param {number} [o.slant]         0 upright, 0.2 for speed
   * @param {number} [o.size]          lettering height in pixels
   * @returns {{ itemAt: (x: number, y: number) => number }}  which menu entry sits
   *   under a point (mouseX(), mouseY()), or -1; lets a click or tap pick it directly
   */
  function drawTitleScreen(o) {
    const W = 640,
      H = 360;
    const t = o.time || 0;
    const touch = !!(h.isTouch && h.isTouch());
    const center = o.align === 'center';
    const top = o.top || [120, 220, 255],
      bottom = o.bottom || [40, 90, 255],
      accent = o.accent || top,
      shade = o.shade || mix(bottom, BLACK, 0.92);
    const slant = o.slant || 0;
    const appear = easeOut(t / 0.6);

    h.cls(h.rgba8(0, 0, 0, 0));
    // Darken only what sits behind the words, so the scene stays on show.
    if (center) {
      for (let y = 0; y < H; y += 3) {
        const d = Math.abs(y - 150) / 190;
        const a = 165 * appear * clamp01(1.05 - d * d);
        h.rect(0, y, W, 3, col(shade, Math.max(a, y > 306 ? 190 * appear : 0)), true);
      }
    } else {
      for (let x = 0; x < W; x += 4) {
        const k = clamp01(1 - x / 470);
        const a = 225 * appear * k * (2 - k);
        if (a > 1) h.rect(x, 0, 4, touch ? H : 312, col(shade, a), true);
      }
    }
    if (!touch) {
      h.rect(0, 312, W, 48, col(shade, 215 * appear), true);
      h.rect(0, 312, (W * appear) | 0, 1, col(accent), true);
    }

    // Title block, vertically centred in the space above the hints.
    const lines = Array.isArray(o.title) ? o.title : [o.title];
    const room = center ? 560 : 430;
    let size = o.size || (lines.length > 1 ? 54 : 64);
    const depth = 5;
    let drawn = lines.map(l => lettering(l.toUpperCase(), size, slant, depth));
    const widest = Math.max(...drawn.map(l => l.w));
    if (widest > room) {
      size = Math.floor((size * room) / widest);
      drawn = lines.map(l => lettering(l.toUpperCase(), size, slant, depth));
    }
    const lineH = size + 14;
    const items = o.items || null;
    const rows = [];
    const blockH =
      (o.kicker ? 20 : 0) +
      drawn.length * lineH +
      (o.tag ? 24 : 0) +
      (items ? items.length * 24 : 34) +
      (o.stat ? 16 : 0);
    let y = Math.max(16, Math.round((touch ? 118 : 156) - blockH / 2));
    const left = 36;
    const at = w => (center ? Math.round((W - w) / 2) : left);
    // On touch the prompt sits between the pads, clear of both thumbs.
    const atPrompt = w => (touch ? Math.round((W - w) / 2) : at(w));

    if (o.kicker) {
      const w = textW(o.kicker, 1);
      const x = at(w + 26);
      h.rect(x, y + 2, (18 * appear) | 0, 3, col(accent), true);
      h.print(o.kicker, x + 26, y, col(mix(accent, WHITE, 0.45)), 1);
      y += 20;
    }
    drawn.forEach((L, i) => {
      const slide = Math.round((1 - easeOut((t - i * 0.12) / 0.55)) * (i % 2 ? 1 : -1) * W);
      const x = at(L.w - L.pad * 2) - L.pad + slide;
      const cycle = ((t * 260) % (W + 700)) - 80;
      drawLettering(L, x, y - L.pad, top, bottom, cycle);
      y += lineH;
    });
    if (o.tag) {
      h.print(o.tag, at(textW(o.tag, 1)), y, col([226, 232, 245]), 1);
      y += 24;
    }
    if (items) {
      items.forEach((label, i) => {
        const on = i === (o.selected || 0);
        const w = Math.max(190, textW(label, 2) + 34);
        const x = atPrompt(w);
        rows.push([x, y, w, 24]);
        if (on) h.rect(x, y, w, 21, col(accent), true);
        else h.rect(x, y, 3, 21, col(mix(accent, BLACK, 0.5)), true);
        h.print(label, x + 14, y + 4, col(on ? mix(accent, BLACK, 0.88) : [205, 212, 228]), 2);
        y += 24;
      });
      y += 4;
    } else {
      const label = o.prompt || (touch ? 'TAP TO START' : 'PRESS SPACE');
      const w = textW(label, 2) + 28;
      const x = atPrompt(w);
      const glow = Math.sin(t * 4) * 0.5 + 0.5;
      h.rect(x, y, w, 24, col(mix(accent, WHITE, glow * 0.35)), true);
      h.rect(x, y + 21, w, 3, col(mix(accent, BLACK, 0.4)), true);
      h.print(label, x + 14, y + 4, col(mix(accent, BLACK, 0.88)), 2);
      y += 34;
    }
    if (o.stat) h.print(o.stat, at(textW(o.stat, 1)), y, col(mix(accent, WHITE, 0.3)), 1);

    // Control hints as key caps. Phones show the matching on-screen buttons.
    const hints = (o.hints || [])
      .map(p => [touch ? TOUCH_KEYS[p[0]] : p[0], p[1]])
      .filter((p, i, all) => p[0] && all.findIndex(q => q[0] === p[0]) === i);
    if (hints.length) {
      const widths = hints.map(p => textW(p[0], 1) + 10 + 6 + textW(p[1], 1));
      const gap = 18;
      const total = widths.reduce((a, b) => a + b, 0) + gap * (hints.length - 1);
      // On touch the pads own both bottom corners, so stay between them.
      let x = center || touch ? Math.round((W - total) / 2) : left;
      const hy = touch ? 338 : 329;
      hints.forEach((p, i) => {
        const kw = textW(p[0], 1) + 10;
        h.rect(x, hy, kw, 15, col(mix(accent, BLACK, 0.45)), true);
        h.rect(x, hy, kw, 13, col(mix(accent, BLACK, 0.78)), true);
        h.print(p[0], x + 5, hy + 3, col(mix(accent, WHITE, 0.5)), 1);
        h.print(p[1], x + kw + 6, hy + 3, col([214, 220, 234]), 1);
        x += widths[i] + gap;
      });
    }
    return {
      itemAt: (px, py) =>
        rows.findIndex(r => px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py < r[1] + r[3]),
    };
  }

  return { drawTitleScreen };
}
// END title-screen

export { createTitleScreen };
