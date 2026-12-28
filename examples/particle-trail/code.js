// particle-trail — Mouse-following particle trail using createEmitter2D
// Shows: createEmitter2D, following pointer/touch, color gradients, BM.ADD

const { BM, line, print, screenHeight, screenWidth, rectfill } = nova64.draw;
const { burstEmitter2D, createEmitter2D, drawEmitter2D, updateEmitter2D } = nova64.fx;
const { color } = nova64.util;

let W = 640,
  H = 360;

let trails = [];
let idle = 9; // seconds since the pointer last moved
let sparkEmitter;
let mouseX = W / 2;
let mouseY = H / 2;
let prevX = W / 2;
let prevY = H / 2;
let time = 0;

// Track mouse / touch in the page canvas
function _setupPointer() {
  const canvas = document.querySelector('canvas');
  if (!canvas) return;
  const rect = () => canvas.getBoundingClientRect();
  const scaleX = () => W / canvas.clientWidth;
  const scaleY = () => H / canvas.clientHeight;

  canvas.addEventListener(
    'mousemove',
    e => {
      idle = 0;
      const r = rect();
      mouseX = (e.clientX - r.left) * scaleX();
      mouseY = (e.clientY - r.top) * scaleY();
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    e => {
      idle = 0;
      const r = rect();
      const t = e.touches[0];
      mouseX = (t.clientX - r.left) * scaleX();
      mouseY = (t.clientY - r.top) * scaleY();
    },
    { passive: true }
  );
}

// One soft trail in three colours plus hot sparks. The emitters draw light on
// light, so where the colours overlap they burn towards white.
function makeTrail(tint, speed, scale) {
  return createEmitter2D({
    blendMode: 'lighter',
    x: mouseX,
    y: mouseY,
    emitRate: 0,
    maxParticles: 260,
    life: [0.5, 1.4],
    speed: [4, speed],
    angle: [-Math.PI, Math.PI],
    gravity: -18,
    friction: 0.5,
    scale,
    scaleDown: true,
    alpha: 0.2,
    tint,
  });
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  _setupPointer();

  trails = [
    makeTrail(0x6a3cff, 46, [2.2, 4.4]),
    makeTrail(0x18a0ff, 28, [1.6, 3.4]),
    makeTrail(0xff4fa0, 18, [0.8, 2]),
  ];
  sparkEmitter = createEmitter2D({
    blendMode: 'lighter',
    x: mouseX,
    y: mouseY,
    emitRate: 0,
    maxParticles: 120,
    life: [0.3, 0.8],
    speed: [60, 190],
    angle: [-Math.PI, Math.PI],
    gravity: 160,
    scale: [0.3, 0.7],
    scaleDown: true,
    tint: 0xffd070,
  });
}

export function update(dt) {
  time += dt;
  idle += dt;

  // Nobody at the pointer: trace a looping figure so the screen is never empty
  if (idle > 1.5) {
    const follow = Math.min(1, dt * 6);
    mouseX += (W / 2 + Math.sin(time * 1.1) * W * 0.36 - mouseX) * follow;
    mouseY += (H / 2 + Math.sin(time * 2.2 + 0.6) * H * 0.3 - mouseY) * follow;
  }

  const dx = mouseX - prevX;
  const dy = mouseY - prevY;
  const spd = Math.hypot(dx, dy) / Math.max(dt, 0.001);

  // Spread new particles along the path just travelled, so fast moves leave a line
  const steps = Math.max(1, Math.min(8, Math.ceil(Math.hypot(dx, dy) / 6)));
  for (let i = 1; i <= steps; i++) {
    for (const e of trails) {
      e.x = prevX + (dx * i) / steps;
      e.y = prevY + (dy * i) / steps;
      burstEmitter2D(e, 1);
    }
  }
  sparkEmitter.x = mouseX;
  sparkEmitter.y = mouseY;
  if (spd > 100 && Math.random() < 0.3) burstEmitter2D(sparkEmitter, 3);
  if (spd > 900) burstEmitter2D(sparkEmitter, 4);
  prevX = mouseX;
  prevY = mouseY;

  for (const e of trails) updateEmitter2D(e, dt);
  updateEmitter2D(sparkEmitter, dt);
}

export function draw() {
  // Night gradient with a faint grid
  for (let y = 0; y < H; y += 6) {
    const t = y / H;
    rectfill(0, y, W, 6, ((6 + t * 12) << 16) | ((6 + t * 6) << 8) | (20 + t * 22));
  }
  for (let x = 0; x < W; x += 40) line(x, 0, x, H, 0x141a34);
  for (let y = 0; y < H; y += 40) line(0, y, W, y, 0x141a34);

  for (const e of trails) drawEmitter2D(e);
  drawEmitter2D(sparkEmitter);

  print('PARTICLE TRAIL', 16, 14, 0xffffff, 2);
  print('Move the mouse or drag a finger', 16, H - 22, 0xa8b4d8);
}
