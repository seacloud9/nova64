// examples/babylon-demo/code.js
// Babylon.js backend demo for Nova64 — Phase 2
//
// This cart demonstrates the GpuBabylon runtime, which provides the same
// cart-facing API as the default Three.js backend but implemented entirely
// in Babylon.js.
//
// REQUIREMENTS:
//   To run this cart, the host console must use GpuBabylon instead of
//   GpuThreeJS. Full console integration is planned for Phase 3. For now
//   the cart can be exercised via:
//
//     import { GpuBabylon } from 'nova64/runtime';
//     const gpu = new GpuBabylon(canvas, 640, 480);
//     gpu.exposeTo(globalThis);
//     import('./code.js').then(m => { m.init(); ... });
//
// PHASE 2 FEATURE COVERAGE (available via this backend):
//   createCube, createSphere, createPlane, createCylinder, createCone
//   setPosition, setScale, setRotation, getPosition, rotateMesh
//   setCameraPosition, setCameraTarget, setCameraFOV
//   setAmbientLight, setLightDirection, setLightColor, createPointLight
//   setFog, clearFog, get3DStats
//   cls, print

// ─── State ───────────────────────────────────────────────────────────────────

const { setCameraFOV, setCameraPosition, setCameraTarget } = nova64.camera;
const { print } = nova64.draw;
const {
  createGradientSkybox,
  createHDRSkybox,
  createPointLight,
  setAmbientLight,
  setFog,
  setLightColor,
  setLightDirection,
} = nova64.light;
const { enableBloom, enableFXAA, setToneMapping } = nova64.fx;
const {
  createCone,
  createCube,
  createCylinder,
  createPlane,
  createSphere,
  get3DStats,
  rotateMesh,
  setPosition,
  setRotation,
  setSurface,
} = nova64.scene;

let cube;
let sphere;
let platform;
let pillar;
let cone;
let orbitLight;

let time = 0;
let score = 0;
let fps = 0;
let frameCount = 0;
let fpsTimer = 0;

// ─── Lifecycle ───────────────────────────────────────────────────────────────

export function init() {
  console.log('[babylon-demo] init() called - creating 3D objects...');
  // Scene setup
  setCameraPosition(0, 6, 12);
  setCameraTarget(0, 0, 0);
  setCameraFOV(70);

  setAmbientLight(0x334466, 0.4);
  setLightDirection(-1, 2, -1);
  setLightColor(0xffeedd);

  // Golden-hour HDR: backdrop, reflections and sun (both backends load it)
  const sky = createHDRSkybox?.('/assets/sky/hdr/industrial_sunset_puresky_1k.hdr', {
    sunLight: true,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x2a3a6a, 0xf0a060));
  else createGradientSkybox?.(0x2a3a6a, 0xf0a060);
  setFog(0xc89a78, 25, 90);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.4, 0.4, 2.5);
  enableFXAA?.();

  // Ground platform: stone tiles
  platform = createPlane(20, 20, 0x8a8070, [0, -0.01, 0]);
  setRotation(platform, -Math.PI / 2, 0, 0); // planes are created upright
  setSurface?.(platform, 'tiles', { color: 0x8a8070, scale: 4 });

  // Central rotating cube (N64 blue), clearcoated plastic
  console.log('[babylon-demo] Created cube:', cube);
  cube = createCube(2, 0x0055ff, [0, 1, 0]);
  setSurface?.(cube, 'plastic', { color: 0x0055ff, clearcoat: 1 });

  // Orbiting sphere (warm orange), polished copper
  sphere = createSphere(0.7, 0xff8800, [4, 1, 0], 32);
  setSurface?.(sphere, 'metal', { color: 0xe08a4a, roughness: 0.2 });

  // Tall pillar
  pillar = createCylinder(0.3, 0.3, 3, 0x888888, [-3, 1.5, -3]);
  setSurface?.(pillar, 'marble', { color: 0xe8e4dc });

  // Decorative cone on top of pillar
  cone = createCone(0.5, 1, 0xff2266, [-3, 3.5, -3]);
  setSurface?.(cone, 'crystal', { color: 0xff2266, emissive: 0xff2266 });

  // A dynamic point light attached to the orbiting sphere
  orbitLight = createPointLight(0xff8800, 1.5, 4, 1, 0);
}

export function update(dt) {
  time += dt;

  // FPS counter
  frameCount++;
  fpsTimer += dt;
  if (fpsTimer >= 1) {
    fps = frameCount;
    frameCount = 0;
    fpsTimer -= 1;
    score += 10;
  }

  // Rotate the central cube on all axes
  rotateMesh(cube, dt * 0.5, dt * 0.8, dt * 0.3);

  // Orbit the sphere around the cube
  const orbitRadius = 4;
  const orbitSpeed = 1.2;
  const sx = Math.cos(time * orbitSpeed) * orbitRadius;
  const sz = Math.sin(time * orbitSpeed) * orbitRadius;
  const sy = Math.sin(time * 2) * 0.5 + 1;
  setPosition(sphere, sx, sy, sz);

  // Move point light with the sphere
  setPosition(orbitLight, sx, sy, sz);

  // Slowly spin the cone
  rotateMesh(cone, 0, dt * 0.6, 0);

  // Gentle camera bob
  setCameraPosition(0, 6 + Math.sin(time * 0.3) * 0.4, 12);
}

export function draw() {
  // HUD overlay (2D, drawn via Canvas2D)
  print('NOVA64 BABYLON DEMO', 12, 12, 0x88aaff);
  print(`FPS: ${fps}`, 12, 36, 0x44dd88);
  print(`Score: ${score}`, 12, 54, 0xffdd44);
  print(`Time: ${time.toFixed(1)}s`, 12, 72, 0xaaaaaa);

  // Stats
  const stats = get3DStats();
  print(`Meshes: ${stats.meshes}`, 12, 96, 0x666688);
  print(`Backend: ${stats.backend}`, 12, 112, 0x666688);

  // Credit
  print('Babylon.js Phase 2', 12, 460, 0x444466);
}
