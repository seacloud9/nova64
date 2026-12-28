// examples/input-showcase/code.js
// Demonstrates every Nova64 input method: keyboard, gamepad, and mouse.
// All inputs are visualized live so you can see exactly what the engine detects.

const { print, rect, rgba8, circle } = nova64.draw;
const { createCube, engine, rotateMesh, setSurface } = nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setAmbientLight, setFog, setLightDirection } =
  nova64.light;
const { enableBloom, enableFXAA, setToneMapping } = nova64.fx;
const { btn, key, mouseX, mouseY, leftStickX, leftStickY, rightStickX, rightStickY, mouseDown } =
  nova64.input;
const { color } = nova64.util;

const KEY_MAP = [
  ['KeyW', 'W'],
  ['KeyA', 'A'],
  ['KeyS', 'S'],
  ['KeyD', 'D'],
  ['ArrowUp', 'UP'],
  ['ArrowDown', 'DOWN'],
  ['ArrowLeft', 'LEFT'],
  ['ArrowRight', 'RIGHT'],
  ['Space', 'SPACE'],
  ['ShiftLeft', 'SHIFT'],
  ['KeyE', 'E'],
  ['KeyQ', 'Q'],
  ['Enter', 'ENTER'],
  ['Escape', 'ESC'],
];

// [label, button number]: btn() numbers the d-pad 0-3 and the face buttons 4-7
const BUTTONS = [
  ['A', 4],
  ['B', 5],
  ['X', 6],
  ['Y', 7],
  ['LB', 10],
  ['RB', 11],
  ['LT', 8],
  ['RT', 9],
  ['SEL', 13],
  ['START', 12],
];

// Spinning cube changes color based on WASD input
let cube;
let cubeColor = 0x0088ff;
let mouseTrail = [];

export function init() {
  // The cube sits to the right of the input panels
  setCameraPosition(-3.1, 0.9, 4.4);
  setCameraTarget(-3.1, 0, 0);
  setAmbientLight(0xffffff, 0.5);
  setLightDirection(0.5, 1, 0.8);
  const sky = createHDRSkybox?.('/assets/sky/hdr/qwantani_night_puresky_1k.hdr', {
    intensity: 0.2,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x0a1030, 0x2a3050));
  else createGradientSkybox?.(0x0a1030, 0x2a3050);
  setFog(0x0a0a1a, 20, 50);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.5, 0.4, 1);
  enableFXAA?.();

  // A carbon-fibre cube with clearcoat: WASD turns it, so the reflections slide
  cube = createCube(2, cubeColor, [0, 0, 0], { material: 'holographic' });
  setSurface?.(cube, 'carbon', { color: cubeColor, clearcoat: 1 });
}

export function update(dt) {
  // Drive cube rotation with WASD
  const rx = (key('KeyS') ? 1 : 0) - (key('KeyW') ? 1 : 0);
  const ry = (key('KeyD') ? 1 : 0) - (key('KeyA') ? 1 : 0);
  rotateMesh(cube, rx * dt * 2, ry * dt * 2, 0);

  // Record mouse trail (last 20 positions)
  const mx = mouseX();
  const my = mouseY();
  mouseTrail.push({ x: mx, y: my });
  if (mouseTrail.length > 20) mouseTrail.shift();
}

function drawKeycap(label, x, y, w, pressed, on) {
  rect(x, y + (pressed ? 2 : 0), w, 24, pressed ? on : 0x232c4c, true);
  if (!pressed) rect(x, y + 22, w, 4, 0x141a30, true); // the cap's side
  const tx = x + Math.round((w - label.length * 6) / 2);
  print(label, tx, y + (pressed ? 11 : 8), pressed ? 0x081018 : 0xdfe6f5);
}

function drawStick(label, x, y, sx, sy) {
  const moved = Math.hypot(sx, sy) > 0.01;
  circle(x, y, 25, 0x232c4c, true);
  circle(x, y, 25, moved ? 0xffb02e : 0x46558a, false);
  circle(x + sx * 15, y + sy * 15, 9, moved ? 0xffb02e : 0x8c9ac4, true);
  print(label, x - 14, y + 31, 0x9aa8c8);
}

function heading(text, y) {
  rect(16, y + 2, 12, 3, 0x54c8ff, true);
  print(text, 34, y, 0xa8dcff);
}

export function draw() {
  rect(0, 0, 410, 360, rgba8(8, 10, 24, 205), true);
  print('INPUT SHOWCASE', 16, 14, 0xffffff, 2);

  heading('KEYBOARD', 44);
  KEY_MAP.forEach(([code, label], i) => {
    const x = 16 + (i % 7) * 54;
    const y = 60 + Math.floor(i / 7) * 32;
    drawKeycap(label, x, y, 48, key(code), 0x4ce08c);
  });

  heading('GAMEPAD AND TOUCH BUTTONS', 134);
  BUTTONS.forEach(([label, index], i) => {
    drawKeycap(label, 16 + (i % 10) * 38, 150, 33, btn(index), 0xffb02e);
  });

  heading('STICKS', 192);
  drawStick('LEFT', 46, 236, leftStickX(), leftStickY());
  drawStick('RIGHT', 116, 236, rightStickX(), rightStickY());

  print('MOUSE OR TOUCH', 178, 192, 0xa8dcff);
  const at = mouseTrail[mouseTrail.length - 1] || { x: 0, y: 0 };
  rect(178, 210, 104, 59, mouseDown() ? 0x1d4a5c : 0x232c4c, true); // a small map of the screen
  rect(178, 210, 104, 59, 0x46558a, false);
  rect(178 + (at.x / 640) * 100, 210 + (at.y / 360) * 55, 4, 4, 0x54e0ff, true);
  print(`X ${Math.round(at.x)}`, 294, 218, 0xdfe6f5);
  print(`Y ${Math.round(at.y)}`, 294, 234, 0xdfe6f5);
  print(mouseDown() ? 'PRESSED' : 'UP', 294, 250, mouseDown() ? 0x54e0ff : 0x7886ac);

  print('Hold W A S D to turn the cube', 16, 300, 0xc4cee4);
  print('Every input lights up as you press it', 16, 316, 0x7886ac);

  // The pointer leaves a comet tail
  mouseTrail.forEach((p, i) => {
    const t = (i + 1) / mouseTrail.length;
    const s = 1 + t * 5;
    rect(p.x - s / 2, p.y - s / 2, s, s, rgba8(30 + 50 * t, 60 + 170 * t, 90 + 165 * t, 255), true);
  });
}
