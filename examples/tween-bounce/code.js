// tween-bounce — bouncing balls demo using the unified Tween engine
// Shows: createTween (hype-style value tween), Ease.outBounce, Stage

const { print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { engine } = nova64.scene;
const { Ease, createTween } = nova64.tween;
const { ellipsefill } = nova64.util;

const BALLS = [];
let W = 640,
  H = 360;
const COLORS = [0xff4466, 0x44aaff, 0xffcc00, 0x44ff88, 0xff8844, 0xaa44ff];
const BALL_COUNT = 6;
const FLOOR = 300;

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  BALLS.length = 0;
  for (let i = 0; i < BALL_COUNT; i++) {
    const x = 70 + (i / (BALL_COUNT - 1)) * (W - 140);
    const radius = 26 + Math.random() * 12;
    const dur = 1.1 + Math.random() * 0.5;
    const delay = i * 0.12;
    const color = COLORS[i % COLORS.length];

    // Hype-style scalar tween — produces a y-value we drive manually
    const tw = createTween({
      from: 70 - radius,
      to: FLOOR - radius * 2,
      duration: dur,
      ease: 'easeOutBounce',
      loop: 'pingpong',
    });
    // Stagger entry: pause, then play after delay
    tw.pause();
    setTimeout(() => tw.play(), delay * 1000);

    BALLS.push({ x, radius, color, tw });
  }
}

export function update(dt) {
  for (const b of BALLS) b.tw.tick(dt);
}

// Mix two 0xRRGGBB colours
function mix(a, b, t) {
  const ch = sh => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function draw() {
  // Studio backdrop and a glossy floor
  for (let y = 0; y < FLOOR; y += 6) rectfill(0, y, W, 6, mix(0x14122e, 0x40306a, y / FLOOR));
  for (let y = FLOOR; y < H; y += 4) {
    rectfill(0, y, W, 4, mix(0x2a2150, 0x100d22, (y - FLOOR) / (H - FLOOR)));
  }

  for (const b of BALLS) {
    const r = b.radius;
    const top = b.tw.value ?? -r * 2;
    const near = Math.max(0, Math.min(1, top / (FLOOR - r * 2))); // 1 on the floor
    const squash = Math.max(0, (near - 0.94) / 0.06) * 0.16;
    const rx = r * (1 + squash);
    const ry = r * (1 - squash);
    const cy = top + r * 2 - ry;

    // Reflection and contact shadow
    ellipsefill(
      b.x,
      FLOOR + 10 + (1 - near) * 30,
      rx * 0.8,
      ry * 0.4,
      mix(0x201a40, b.color, near * 0.35)
    );
    ellipsefill(b.x, FLOOR + 5, rx * (0.4 + near * 0.6), 4, 0x0b0918);

    // Three shades and a highlight make it round
    ellipsefill(b.x, cy, rx, ry, mix(b.color, 0x100828, 0.45));
    ellipsefill(b.x - r * 0.08, cy - r * 0.08, rx * 0.88, ry * 0.88, b.color);
    ellipsefill(b.x - r * 0.2, cy - r * 0.24, rx * 0.55, ry * 0.52, mix(b.color, 0xffffff, 0.28));
    ellipsefill(b.x - r * 0.32, cy - r * 0.42, rx * 0.18, ry * 0.14, 0xffffff);
  }

  print('TWEEN BOUNCE', 16, 16, 0xffffff, 2);
  print('easeOutBounce, played forwards then back', 16, 38, 0xb4a8dc);
}
