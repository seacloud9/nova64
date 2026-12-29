// The cart a new Game Studio project starts from. tests: gameStudioStarter.test.ts
// and tests/playwright/game-studio.spec.js.

// Carts only see the grouped nova64.* API, so every function has to be pulled
// out of its group before use.
const API = `const { createCube, rotateMesh } = nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { setAmbientLight, createPointLight } = nova64.light;
const { key } = nova64.input;
const { print } = nova64.draw;

`;

export const STARTER_CODE = `// 🎮 Nova64 Cart
// ─────────────────────────────────────
// init()   → runs once on startup
// update() → runs every frame (dt = seconds)
// draw()   → runs every frame after update

${API}let cube;

export function init() {
  cube = createCube(2, 0x0088ff, [0, 0, -5]);
  setCameraPosition(0, 3, 8);
  setCameraTarget(0, 0, 0);
  setAmbientLight(0xffffff, 0.5);
  createPointLight(0xffffff, 1.5, [3, 5, 3]);
}

export function update(dt) {
  rotateMesh(cube, 0, dt * 0.8, 0);
  if (key('ArrowLeft'))  rotateMesh(cube, 0, -dt * 2, 0);
  if (key('ArrowRight')) rotateMesh(cube, 0,  dt * 2, 0);
}

export function draw() {
  print('Hello, Nova64! \uD83C\uDFAE', 10, 10, 0xffffff);
  print('\u2190 \u2192 to spin', 10, 26, 0x888888);
}
`;

/**
 * Studio autosaves, so people who opened it before v0.5.0 still have the old
 * starter stored. It called functions that no longer exist as globals. Swap an
 * unedited copy for the current one; anything the user changed is left alone.
 */
export function upgradeSavedCart(saved: string): string {
  return saved === STARTER_CODE.replace(API, '') ? STARTER_CODE : saved;
}
