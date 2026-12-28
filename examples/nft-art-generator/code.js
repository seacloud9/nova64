// ─── NFT Art Generator — Seed-Deterministic Generative Art ─────────────
// Each seed produces a unique artwork. Same seed = same art, always.
// Styles: Flow Field, Geometric Tiling, Organic Growth, Abstract Composition

const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const STYLES = ['Flow Field', 'Geometric Tiling', 'Organic Growth', 'Abstract Composition'];
const W = 640,
  H = 360;

let rng, traits, palette;
let background = 0x0a0a1e; // a near-black tint of the palette, so the art stands out
let currentSeed = 42;
let styleIdx = 0;
let time = 0;
let seedHistory = [];
let historyIdx = -1;

// Style-specific state
let flowField, flowStrokes;
let geoShapes;
let growthPoints;
let abstractShapes;

const ART_SCHEMA = {
  style: { values: [0, 1, 2, 3] },
  complexity: { type: 'float', min: 0.3, max: 1.0 },
  speed: { type: 'float', min: 0.3, max: 2.0 },
  symmetry: { type: 'int', min: 1, max: 8 },
  layers: { type: 'int', min: 2, max: 6 },
  curvature: { type: 'float', min: 0.5, max: 3.0 },
  density: { type: 'float', min: 0.4, max: 1.0 },
};

// Every key on the bottom bar can also be tapped
const ACTIONS = [
  {
    key: 'N',
    label: 'New seed',
    run() {
      currentSeed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
      pushSeed(currentSeed);
      generateArt(currentSeed);
    },
  },
  {
    key: 'P',
    label: 'Previous',
    run() {
      if (historyIdx <= 0) return;
      historyIdx--;
      currentSeed = seedHistory[historyIdx];
      generateArt(currentSeed);
    },
  },
  {
    key: 'S',
    label: 'Style',
    run() {
      styleIdx = (styleIdx + 1) % STYLES.length;
      generateArt(currentSeed);
    },
  },
  {
    key: 'M',
    label: 'Metadata',
    run() {
      const meta = nova64.data.exportSeedMetadata(
        currentSeed,
        {
          style: STYLES[styleIdx],
          ...traits,
        },
        {
          name: `Nova64 Art #${currentSeed}`,
          description: `Generative art from seed ${currentSeed}, style: ${STYLES[styleIdx]}`,
          collection: 'Nova64 NFT Art',
        }
      );
      console.log('📋 NFT Art Metadata:\n' + meta);
    },
  },
];

export function init() {
  currentSeed = 42;
  seedHistory = [];
  historyIdx = -1;
  pushSeed(currentSeed);
  clearButtons();
  ACTIONS.forEach(({ run }, i) => createButton(8 + i * 92, H - 36, 88, 36, '', run));
  generateArt(currentSeed);
}

export function update(dt) {
  time += dt;

  for (const { key: k, run } of ACTIONS) {
    if (nova64.input.keyp('Key' + k)) run();
  }
  updateAllButtons();
  // Number keys 1-4 to pick style
  for (let i = 0; i < 4; i++) {
    if (nova64.input.keyp('Digit' + (i + 1))) {
      styleIdx = i;
      generateArt(currentSeed);
    }
  }

  // Update animation
  updateStyle(dt);
}

function pushSeed(seed) {
  historyIdx++;
  seedHistory.length = historyIdx;
  seedHistory.push(seed);
}

function generateArt(seed) {
  rng = nova64.data.createSeedRNG(
    typeof seed === 'string' ? nova64.data.createSeedFromHash(seed) : seed
  );
  traits = nova64.data.seedToTraits(
    typeof seed === 'string' ? nova64.data.createSeedFromHash(seed) : seed,
    ART_SCHEMA
  );
  palette = rng.palette(6);
  background = _local_lerpColor(0x07070f, palette[palette.length - 1], 0.14);
  time = 0;

  switch (styleIdx) {
    case 0:
      initFlowField();
      break;
    case 1:
      initGeometric();
      break;
    case 2:
      initOrganic();
      break;
    case 3:
      initAbstract();
      break;
  }
}

function updateStyle(dt) {
  switch (styleIdx) {
    case 1:
      updateGeometric(dt);
      break;
    case 2:
      updateOrganic(dt);
      break;
    case 3:
      updateAbstract(dt);
      break;
  }
}

// ─── Flow Field ────────────────────────────────────────────────────────
function initFlowField() {
  const cols = 40,
    rows = 22;
  flowField = new Float32Array(cols * rows);
  // Smooth swirls: a few seeded waves added together
  const bend = traits.curvature * 0.12;
  const phase = [0, 1, 2, 3].map(() => rng.float(0, Math.PI * 2));
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      flowField[y * cols + x] =
        Math.sin(x * bend + phase[0]) * 1.6 +
        Math.cos(y * bend * 1.4 + phase[1]) * 1.6 +
        Math.sin((x + y) * bend * 0.7 + phase[2]) * 1.2 +
        phase[3];
    }
  }
  flowField._cols = cols;
  flowField._rows = rows;

  // Trace each stroke through the field now; update() only reveals it
  const count = Math.floor(170 + 170 * traits.density);
  flowStrokes = [];
  for (let i = 0; i < count; i++) {
    let x = rng.float(-40, W + 40);
    let y = rng.float(0, H);
    const points = [[x, y]];
    const length = rng.range(20, 64);
    for (let k = 0; k < length; k++) {
      const cx = Math.max(0, Math.min(cols - 1, Math.floor((x / W) * cols)));
      const cy = Math.max(0, Math.min(rows - 1, Math.floor((y / H) * rows)));
      const angle = flowField[cy * cols + cx];
      x += Math.cos(angle) * 6;
      y += Math.sin(angle) * 6;
      points.push([x, y]);
    }
    flowStrokes.push({
      points,
      color: palette[i % palette.length],
      width: rng.range(1, 4),
      delay: rng.float(0, 1.5),
      phase: rng.float(0, 1),
    });
  }
}

// ─── Geometric Tiling ──────────────────────────────────────────────────
function initGeometric() {
  const count = Math.floor(30 * traits.density + 10);
  geoShapes = [];
  const sym = traits.symmetry;
  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2;
    for (let s = 0; s < sym; s++) {
      const angle = baseAngle + (s * Math.PI * 2) / sym;
      const dist = rng.float(30, 150);
      geoShapes.push({
        cx: W / 2 + Math.cos(angle) * dist,
        cy: H / 2 + Math.sin(angle) * dist,
        size: rng.float(10, 40),
        type: rng.range(0, 3), // 0=circle, 1=rect, 2=triangle, 3=diamond
        color: palette[rng.range(0, palette.length - 1)],
        rotation: angle,
        rotSpeed: rng.float(-1, 1) * traits.speed,
        pulsePhase: rng.float(0, Math.PI * 2),
      });
    }
  }
}

function updateGeometric(dt) {
  for (const s of geoShapes) {
    s.rotation += s.rotSpeed * dt;
  }
}

// ─── Organic Growth ────────────────────────────────────────────────────
function initOrganic() {
  const numSeeds = Math.floor(5 * traits.density + 2);
  growthPoints = [];
  for (let i = 0; i < numSeeds; i++) {
    const branches = [];
    const cx = rng.float(100, W - 100);
    const cy = rng.float(80, H - 80);
    const numBranches = rng.range(3, 8);
    for (let b = 0; b < numBranches; b++) {
      const angle = (b / numBranches) * Math.PI * 2 + rng.float(-0.3, 0.3);
      branches.push({
        points: [{ x: cx, y: cy }],
        angle,
        speed: rng.float(110, 260) * (0.7 + traits.speed * 0.4),
        curvature: rng.float(-1.2, 1.2) * traits.curvature,
        thickness: rng.float(1, 4),
        color: palette[b % palette.length],
        maxLen: rng.range(30, 80),
        growing: true,
      });
    }
    growthPoints.push({ cx, cy, branches, color: palette[i % palette.length] });
  }
}

function updateOrganic(dt) {
  for (const seed of growthPoints) {
    for (const branch of seed.branches) {
      if (!branch.growing) continue;
      if (branch.points.length >= branch.maxLen) {
        branch.growing = false;
        continue;
      }
      const last = branch.points[branch.points.length - 1];
      branch.angle += branch.curvature * dt;
      const nx = last.x + Math.cos(branch.angle) * branch.speed * dt;
      const ny = last.y + Math.sin(branch.angle) * branch.speed * dt;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
        branch.points.push({ x: nx, y: ny });
      } else {
        branch.growing = false;
      }
    }
  }
}

// ─── Abstract Composition ──────────────────────────────────────────────
function initAbstract() {
  const count = Math.floor(traits.layers * 8 + 5);
  abstractShapes = [];
  for (let i = 0; i < count; i++) {
    abstractShapes.push({
      x: rng.float(0, W),
      y: rng.float(0, H),
      w: rng.float(20, 200),
      h: rng.float(20, 150),
      color: palette[i % palette.length],
      type: rng.range(0, 4),
      drift: { x: rng.float(-20, 20), y: rng.float(-10, 10) },
      phase: rng.float(0, Math.PI * 2),
      opacity: rng.float(0.3, 1.0),
    });
  }
}

function updateAbstract(dt) {
  for (const s of abstractShapes) {
    s.x += s.drift.x * dt * 0.3;
    s.y += s.drift.y * dt * 0.3;
    // Gentle wrap
    if (s.x > W + s.w) s.x = -s.w;
    if (s.x < -s.w) s.x = W + s.w;
    if (s.y > H + s.h) s.y = -s.h;
    if (s.y < -s.h) s.y = H + s.h;
  }
}

// ─── Drawing ───────────────────────────────────────────────────────────
export function draw() {
  // Background
  nova64.draw.cls(background);

  switch (styleIdx) {
    case 0:
      drawFlowField();
      break;
    case 1:
      drawGeometric();
      break;
    case 2:
      drawOrganic();
      break;
    case 3:
      drawAbstract();
      break;
  }

  drawHUD();
}

const shade = (c, t) => _local_lerpColor(background, c, t);

function drawFlowField() {
  for (const s of flowStrokes) {
    const last = Math.min(s.points.length - 1, (time - s.delay) * 40 * traits.speed);
    // A glint runs along every finished stroke
    const glint = ((time * 0.12 * traits.speed + s.phase) % 1) * (s.points.length + 20);
    for (let i = 1; i <= last; i++) {
      const [ax, ay] = s.points[i - 1];
      const [bx, by] = s.points[i];
      const t = i / s.points.length;
      const body = shade(s.color, 0.25 + t * 0.75);
      const near = Math.max(0, 1 - Math.abs(i - glint) / 7);
      const c = near ? _local_lerpColor(body, 0xffffff, near * 0.65) : body;
      for (let w = 0; w < s.width; w++) nova64.draw.line(ax, ay + w, bx, by + w, c);
    }
  }
}

function drawGeometric() {
  // Largest first, so small shapes are never hidden
  const shapes = [...geoShapes].sort((a, b) => b.size - a.size);
  for (const s of shapes) {
    const sz = s.size * (1 + Math.sin(time * 2 + s.pulsePhase) * 0.12);
    const sides = [0, 4, 3, 6][s.type];
    if (!sides) {
      nova64.draw.circle(s.cx, s.cy, sz * 0.7, shade(s.color, 0.45), true);
      nova64.draw.circle(s.cx, s.cy, sz * 0.7, s.color);
      nova64.draw.circle(s.cx, s.cy, sz * 0.3, s.color, true);
    } else {
      drawPolygon(s.cx, s.cy, sz * 0.8, sides, s.rotation, shade(s.color, 0.45), s.color);
    }
  }
  // Rosette in the middle
  for (let r = 5; r > 0; r--) {
    const c = palette[r % palette.length];
    const size = r * 13 * (1 + Math.sin(time * 1.5 + r) * 0.06);
    drawPolygon(
      W / 2,
      H / 2,
      size,
      3 + traits.symmetry,
      time * 0.2 * (r % 2 ? 1 : -1),
      shade(c, 0.6),
      c
    );
  }
}

// A regular polygon, filled by scanlines and then outlined
function drawPolygon(cx, cy, radius, sides, turn, fill, edge) {
  const pts = Array.from({ length: sides }, (_, i) => {
    const a = turn + (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  });
  for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
    let x0 = Infinity;
    let x1 = -Infinity;
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % sides];
      if (ay > y === by > y) return;
      const x = ax + ((y - ay) / (by - ay)) * (bx - ax);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    });
    if (x1 > x0) nova64.draw.rect(x0 | 0, y, Math.ceil(x1 - x0), 1, fill, true);
  }
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % sides];
    nova64.draw.line(ax, ay, bx, by, edge);
  });
}

function drawOrganic() {
  for (const seed of growthPoints) {
    for (const branch of seed.branches) {
      const pts = branch.points;
      for (let i = 1; i < pts.length; i++) {
        const t = i / branch.maxLen;
        const c = shade(branch.color, 0.35 + t * 0.65);
        // Stems start thick and taper
        const w = Math.max(1, branch.thickness * 2 * (1 - t));
        nova64.draw.line(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, c);
        nova64.draw.circle(pts[i].x, pts[i].y, w, c, true);
        // Buds along the stem
        if (i % 9 === 0) {
          const side = branch.angle + (i % 18 ? 1.4 : -1.4);
          const bx = pts[i].x + Math.cos(side) * 11;
          const by = pts[i].y + Math.sin(side) * 11;
          nova64.draw.line(pts[i].x, pts[i].y, bx, by, c);
          nova64.draw.circle(bx, by, 3, palette[((i / 9) % palette.length) | 0], true);
        }
      }
      // A flower opens at the tip
      const tip = pts[pts.length - 1];
      const bloom = (pts.length / branch.maxLen) * 9 + Math.sin(time * 2 + tip.x) * 0.8;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + branch.angle;
        nova64.draw.circle(
          tip.x + Math.cos(a) * bloom,
          tip.y + Math.sin(a) * bloom,
          bloom * 0.55,
          branch.color,
          true
        );
      }
      nova64.draw.circle(tip.x, tip.y, bloom * 0.5, 0xfff0c0, true);
    }
    nova64.draw.circle(seed.cx, seed.cy, 7, seed.color, true);
  }
}

function drawAbstract() {
  for (const s of abstractShapes) {
    const wave = Math.sin(time + s.phase) * 10;
    const x = s.x - s.w / 2;
    const y = s.y - s.h / 2 + wave;
    const fill = shade(s.color, 0.35 + s.opacity * 0.65);
    switch (s.type) {
      case 0: // bar with a lit edge
        nova64.draw.rect(x, y, s.w, s.h * 0.3, fill, true);
        nova64.draw.rect(x, y, s.w, 3, s.color, true);
        break;
      case 1: // disc
        nova64.draw.circle(s.x, s.y + wave, s.w / 3, fill, true);
        nova64.draw.circle(s.x, s.y + wave, s.w / 3 + 5, s.color);
        break;
      case 2: // hatching
        for (let i = 0; i <= 8; i++) {
          nova64.draw.line(x + (i / 8) * s.w, y, x + s.w * (i / 8) - s.h * 0.4, y + s.h, fill);
        }
        break;
      case 3: // frame
        for (let i = 0; i < 5; i++) {
          nova64.draw.rect(x + i, y + i, s.w - i * 2, s.h - i * 2, fill, false);
        }
        break;
      case 4: // rings
        for (let r = 5; r > 0; r--) {
          nova64.draw.circle(s.x, s.y + wave, (r * s.w) / 14, r % 2 ? s.color : background, true);
        }
        break;
    }
  }
}

function drawHUD() {
  const { rect, print } = nova64.draw;
  const bar = _local_lerpColor(background, 0x000000, 0.55);
  rect(0, 0, W, 28, bar, true);
  print(STYLES[styleIdx].toUpperCase(), 12, 8, 0xffffff, 2);
  print(`SEED ${currentSeed}`, 300, 11, 0xc4cee4);
  palette.forEach((c, i) => rect(W - 110 + i * 17, 8, 14, 12, c, true));

  rect(0, H - 28, W, 28, bar, true);
  ACTIONS.forEach(({ key: k, label }, i) => {
    const x = 12 + i * 92;
    rect(x, H - 23, 16, 17, 0xe6ecfa, true);
    print(k, x + 5, H - 18, 0x101626);
    print(label, x + 22, H - 18, 0xe6ecfa);
  });
  print(
    `complexity ${(traits.complexity * 100).toFixed(0)}%   symmetry ${traits.symmetry}   layers ${traits.layers}`,
    396,
    H - 18,
    0x9aa8c8
  );
}

function _local_lerpColor(a, b, t) {
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}
