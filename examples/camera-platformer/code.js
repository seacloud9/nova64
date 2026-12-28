// camera-platformer — side-scrolling platformer using cam2DFollow
// Shows: createCamera2D, cam2DFollow, updateCamera2D, 2D parallax layers

const { print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { cam2DFollow, createCamera2D, updateCamera2D } = nova64.camera;
const { key, keyp } = nova64.input;
const { color } = nova64.util;
const { sfx } = nova64.audio;
const { ellipsefill } = nova64.util;

let W = 640,
  H = 360;
const GRAVITY = 500; // px/s²
const JUMP_VEL = -280;
const RUN_SPD = 130;
const TILE = 20;
const ZOOM = 1.5; // the world is 240 px tall, so this fills the 360 px screen

// World geometry: rows of tile data
const MAP_WIDTH = 60; // tiles
const MAP_HEIGHT = 12;
const MAP = (() => {
  const m = Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill(0));
  // Ground row
  for (let x = 0; x < MAP_WIDTH; x++) m[MAP_HEIGHT - 1][x] = 1;
  // Platforms
  const platforms = [
    [5, 8, 8],
    [15, 6, 10],
    [28, 9, 5],
    [36, 7, 8],
    [44, 8, 6],
    [52, 5, 6],
  ];
  for (const [tx, ty, tw] of platforms) {
    for (let x = tx; x < tx + tw; x++) m[ty][x] = 1;
  }
  // Gaps / pits
  for (let x = 20; x < 25; x++) m[MAP_HEIGHT - 1][x] = 0;
  return m;
})();

let cam;
let player, vx, vy, onGround;
let coins = [];
let time = 0;

// Coins float above the platforms, in world pixels
const COINS = [7, 9, 11, 17, 19, 21, 23, 29, 31, 38, 40, 42, 45, 47, 49, 53, 55].map(tx => {
  const ty = MAP.findIndex(row => row[tx]);
  return [tx * TILE + TILE / 2, ty * TILE - 14];
});

function _tileAt(tx, ty) {
  if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT) return 0;
  return MAP[ty][tx];
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  cam = createCamera2D({ screenW: W, screenH: H });
  cam.zoom = ZOOM;
  cam.x = W / 2 / ZOOM;
  cam.y = H / 2 / ZOOM;

  player = { x: 40, y: 120, w: 12, h: 18, face: 1 };
  coins = COINS.map(([x, y]) => ({ x, y, got: false }));
  vx = 0;
  vy = 0;
  onGround = false;
}

export function update(dt) {
  // Input
  const left = key('ArrowLeft') || key('KeyA');
  const right = key('ArrowRight') || key('KeyD');
  const jump = keyp('ArrowUp') || keyp('KeyW') || keyp('Space');

  vx = 0;
  if (left) vx = -RUN_SPD;
  if (right) vx = RUN_SPD;
  if (vx) player.face = Math.sign(vx);
  time += dt;

  if (jump && onGround) vy = JUMP_VEL;

  vy += GRAVITY * dt;

  // Move + collide
  player.x += vx * dt;
  player.y += vy * dt;

  onGround = false;
  // Tile collision (simple AABB sweep)
  const tx0 = Math.floor(player.x / TILE);
  const tx1 = Math.floor((player.x + player.w - 1) / TILE);
  const ty0 = Math.floor(player.y / TILE);
  const ty1 = Math.floor((player.y + player.h - 1) / TILE);

  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (_tileAt(tx, ty)) {
        // Resolve — push out of the tile
        const tileLeft = tx * TILE;
        const tileRight = tileLeft + TILE;
        const tileTop = ty * TILE;
        const tileBottom = tileTop + TILE;

        const overlapL = player.x + player.w - tileLeft;
        const overlapR = tileRight - player.x;
        const overlapT = player.y + player.h - tileTop;
        const overlapB = tileBottom - player.y;
        const minV = Math.min(overlapL, overlapR, overlapT, overlapB);

        if (minV === overlapT && vy >= 0) {
          player.y = tileTop - player.h;
          vy = 0;
          onGround = true;
        } else if (minV === overlapB && vy < 0) {
          player.y = tileBottom;
          vy = 0;
        } else if (minV === overlapL) {
          player.x = tileLeft - player.w;
        } else if (minV === overlapR) {
          player.x = tileRight;
        }
      }
    }
  }

  // Clamp to world
  player.x = Math.max(0, Math.min(MAP_WIDTH * TILE - player.w, player.x));
  if (player.y > MAP_HEIGHT * TILE) {
    player.y = 0;
    vy = 0;
    player.x = 40;
  }

  for (const c of coins) {
    const near = Math.hypot(player.x + 6 - c.x, player.y + 9 - c.y) < 14;
    if (!c.got && near) {
      c.got = true;
      sfx('coin');
    }
  }

  // Follow the player, stopping at both ends of the world
  const halfW = W / 2 / ZOOM;
  const lookAhead = player.x + player.w / 2 + player.face * 24;
  const targetX = Math.max(halfW, Math.min(MAP_WIDTH * TILE - halfW, lookAhead));
  cam2DFollow(cam, targetX, H / 2 / ZOOM, dt, 0.08);
  updateCamera2D(cam, dt);
}

// The 2D camera transform moves stage nodes, not framebuffer drawing, so world
// rectangles are converted to the screen here.
function world(x, y, w, h, color) {
  const x0 = Math.round((x - cam.x) * ZOOM + W / 2);
  const x1 = Math.round((x + w - cam.x) * ZOOM + W / 2);
  const y0 = Math.round((y - cam.y) * ZOOM + H / 2);
  const y1 = Math.round((y + h - cam.y) * ZOOM + H / 2);
  if (x1 > 0 && x0 < W) rectfill(x0, y0, x1 - x0, y1 - y0, color);
}

// One ridge of hills: `drift` is how fast it slides against the camera
function hills(drift, base, height, wave, color) {
  for (let x = 0; x < W; x += 2) {
    const at = (x + cam.x * ZOOM * drift) * wave;
    const h = height * (0.55 + 0.3 * Math.sin(at) + 0.15 * Math.sin(at * 2.7 + 1));
    rectfill(x, base - h, 2, H - base + h, color);
  }
}

export function draw() {
  // Late afternoon sky, sun and clouds
  for (let y = 0; y < H; y += 4) {
    const t = Math.min(1, y / 260);
    rectfill(0, y, W, 4, ((70 + t * 185) << 16) | ((140 + t * 70) << 8) | (230 - t * 60));
  }
  ellipsefill(486, 120, 40, 40, 0xffe6a8);
  ellipsefill(486, 120, 30, 30, 0xfff8dc);
  for (let i = 0; i < 6; i++) {
    const x = ((((i * 170 - cam.x * ZOOM * 0.12 - time * 6) % 900) + 900) % 900) - 120;
    const y = 50 + ((i * 53) % 80);
    ellipsefill(x, y, 34, 9, 0xfff2e4);
    ellipsefill(x + 18, y - 7, 20, 10, 0xfff8f0);
    ellipsefill(x - 14, y - 5, 16, 7, 0xfff8f0);
  }

  // Three ridges, slower the further away they are
  hills(0.15, 300, 130, 0.011, 0xb08ab4);
  hills(0.3, 318, 100, 0.016, 0x76749c);
  hills(0.5, 336, 70, 0.024, 0x3f6a72);

  // Ground and platforms
  for (let ty = 0; ty < MAP_HEIGHT; ty++) {
    for (let tx = 0; tx < MAP_WIDTH; tx++) {
      if (!MAP[ty][tx]) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      world(x, y, TILE, TILE, 0x7a4c34);
      world(x + ((tx * 7) % 13), y + 9, 4, 3, 0x94613f);
      world(x + ((tx * 11 + 5) % 15), y + 14, 3, 2, 0x5c3626);
      world(x, y, TILE, 5, 0x58b848);
      world(x, y, TILE, 2, 0x9be06a);
      world(x + ((tx * 5) % 14), y + 5, 4, 2, 0x58b848);
      if (!_tileAt(tx - 1, ty)) world(x, y + 5, 2, TILE - 5, 0x94613f);
      if (!_tileAt(tx + 1, ty)) world(x + TILE - 2, y + 5, 2, TILE - 5, 0x5c3626);
    }
  }

  // Coins turn as they float
  for (const c of coins) {
    if (c.got) continue;
    const w = 1.5 + Math.abs(Math.cos(time * 4 + c.x)) * 6;
    const y = c.y + Math.sin(time * 3 + c.x) * 2;
    world(c.x - w / 2, y - 5, w, 10, 0xe09a1c);
    world(c.x - w / 2 + 0.7, y - 4, Math.max(0.7, w - 2), 8, 0xffe066);
  }

  // Goal flag, waving
  const fx = MAP_WIDTH * TILE - 30;
  const fy = (MAP_HEIGHT - 1) * TILE;
  world(fx, fy - 44, 2, 44, 0xf4f0e6);
  for (let i = 0; i < 20; i += 2) {
    world(fx + 2 + i, fy - 43 + Math.sin(time * 6 - i * 0.4) * 1.5, 2, 12, 0xf0483e);
  }

  // Player: a little fox with a scarf
  const { x, y, face } = player;
  const part = (px, py, w, h, c) => world(x + (face > 0 ? px : player.w - px - w), y + py, w, h, c);
  const step = onGround && vx ? Math.sin(time * 18) * 2 : 0;
  part(-6, 9 - step, 6, 4, 0xe8762c); // tail
  part(-8, 8 - step, 3, 4, 0xfff2e0);
  part(1, 6, 10, 9, 0xe8762c); // body
  part(6, 9, 5, 5, 0xfff2e0);
  part(1, -1, 11, 8, 0xf08a3c); // head
  part(1, -4, 3, 4, 0xe8762c); // ears
  part(8, -4, 3, 4, 0xe8762c);
  part(9, 3, 5, 3, 0xfff2e0); // muzzle
  part(13, 3, 1.5, 1.5, 0x201820);
  part(8, 1, 2, 2.5, 0x201820); // eye
  part(0, 6, 11, 2, 0x2f7fe0); // scarf
  part(-5, 6 + step * 0.5, 5, 2, 0x2f7fe0);
  part(2, 15, 3, 3 + Math.min(0, step), 0x5a2c18); // feet
  part(7, 15, 3, 3 - Math.max(0, step), 0x5a2c18);

  // HUD
  const found = coins.filter(c => c.got).length;
  rectfill(12, 12, 96, 24, 0x2c2440);
  ellipsefill(26, 24, 7, 7, 0xffe066);
  print(`${found}/${coins.length}`, 40, 17, 0xffffff, 2);
  print('Run with the arrows, jump with SPACE', 12, H - 16, 0xfff2e0);
}
