// NOVA64 INSTANCING SHOWCASE
// Demonstrates GPU instancing, LOD, and PBR/normal-map features
// added in the Phase 2/4 performance and feature updates.
//
// Controls:
//   WASD / Arrow keys  — move camera
//   Q / E             — zoom out / in
//   1 / 2 / 3         — switch showcase scene
//   F                 — toggle wireframe HUD overlay

// ── State ───────────────────────────────────────────────────────────────────
const { poly, print, rgba8, rect } = nova64.draw;
const {
  clearScene,
  createInstancedMesh,
  createLODMesh,
  createPlane,
  finalizeInstances,
  setRotation,
  setInstanceColor,
  setInstanceTransform,
  setSurface,
  updateLODs,
} = nova64.scene;
const { setCameraFOV, setCameraPosition, setCameraTarget } = nova64.camera;
const { createPointLight, setAmbientLight, setDirectionalLight, setFog, setPointLightPosition } =
  nova64.light;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { createGradientSkybox, createHDRSkybox } = nova64.light;

// Each scene gets its own HDR sky (backdrop + image-based light), falling
// back to a gradient on hosts without HDR support.
function sceneSky(file, top, bottom, intensity = 1) {
  const sky = createHDRSkybox?.('/assets/sky/hdr/' + file, { intensity });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(top, bottom));
  else createGradientSkybox?.(top, bottom);
}
const { key, keyp } = nova64.input;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { pulse } = nova64.util;

let scene = 1;
let prevScene = 0;
let time = 0;
let showHUD = true;

// Instanced mesh handles (crystalId/dustId checked in update)
let crystalId = null;
let dustId = null;
let crystalLightId = null;
let groundId = null;

// Camera orbit
let camAngle = 0;
let camRadius = 30;
let camHeight = 12;
let rngSeed = 1;

function reseed(value) {
  rngSeed = value >>> 0 || 1;
}

function rand() {
  rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
  return rngSeed / 0x100000000;
}

// ── Init ─────────────────────────────────────────────────────────────────────
export async function init() {
  setCameraFOV(60);
  setAmbientLight(0x223344, 0.4);
  setDirectionalLight([-1, 2, -1], 0xffffff, 1.2); // the light's position: above
  setFog(0x0a0a1a, 30, 120);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom(0.6, 0.3, 1.2);
  enableFXAA?.();
  enableVignette(1.0, 0.85);

  clearButtons();
  SCENES.forEach((_, i) => createButton(tabX(i), 10, TAB_W, 26, '', () => (scene = i + 1)));

  prevScene = scene;
  await loadScene(scene);
}

// ── Scene loader ─────────────────────────────────────────────────────────────
async function loadScene(id) {
  clearScene();
  crystalId = dustId = crystalLightId = null;
  reseed(0x1a57a11c + id * 0x10001);

  // Ground plane — shared across scenes (each scene picks its surface)
  groundId = createPlane(200, 200, 0x1a2a1a, [0, 0, 0]);
  setRotation(groundId, -Math.PI / 2, 0, 0);

  if (id === 1) await buildForestScene();
  else if (id === 2) await buildCrystalScene();
  else if (id === 3) await buildLODScene();
}

// ── Scene 1: Forest — 500 instanced trees ────────────────────────────────
async function buildForestScene() {
  sceneSky('kloofendal_misty_morning_puresky_1k.hdr', 0x8aa0b8, 0xd8dcd4, 0.8);
  setFog(0x9aa49a, 20, 110);
  setAmbientLight(0x204020, 0.3);
  setSurface?.(groundId, 'grass', { color: 0x3a5a24, scale: 60 });

  // Trunks: 500 instanced cylinders
  const trunkId = createInstancedMesh('cylinder', 500, 0x4a2e10, {
    size: 0.25,
    height: 3,
    roughness: 1,
    metalness: 0,
  });

  // Canopies: 500 instanced spheres, per-instance colour
  const canopyId = createInstancedMesh('sphere', 500, 0x226622, {
    size: 0.9,
    segments: 5,
    roughness: 0.9,
    metalness: 0,
  });

  const RANGE = 40;
  for (let i = 0; i < 500; i++) {
    const x = (rand() - 0.5) * RANGE;
    const z = (rand() - 0.5) * RANGE;
    const h = 2 + rand() * 3;

    setInstanceTransform(trunkId, i, x, h * 0.5, z, 0, 0, 0, 1, h / 3, 1); // the cylinder is 3 tall
    setInstanceTransform(
      canopyId,
      i,
      x,
      h + 0.3,
      z,
      0,
      0,
      0,
      1 + rand() * 0.5,
      1 + rand() * 0.3,
      1 + rand() * 0.5
    );

    // Vary canopy green shade
    const g = 0x33 + Math.floor(rand() * 0x55);
    setInstanceColor(canopyId, i, (0x10 << 16) | (g << 8) | 0x10);
  }

  finalizeInstances(trunkId);
  finalizeInstances(canopyId);
  // Bark and leafy canopies; the per-instance colours tint the canopy maps
  setSurface?.(trunkId, 'wood', { color: 0x5a3a1e, instanced: true });
  setSurface?.(canopyId, 'grass', { color: 0xd0e0c8, roughness: 0.8, instanced: true });

  // Floating dust particles (animated in update)
  dustId = createInstancedMesh('sphere', 200, 0xaaffaa, {
    size: 0.05,
    segments: 3,
    emissive: 0x224422,
    emissiveIntensity: 0.8,
  });
  for (let i = 0; i < 200; i++) {
    setInstanceTransform(dustId, i, (rand() - 0.5) * 35, 0.5 + rand() * 8, (rand() - 0.5) * 35);
  }
  finalizeInstances(dustId);
}

// ── Scene 2: Crystal Field — instanced prisms with per-instance colour ─────
async function buildCrystalScene() {
  sceneSky('nova64_space_violet_2k.hdr', 0x05040e, 0x1a1030);
  setFog(0x0a0020, 30, 100);
  setAmbientLight(0x100030, 0.3);
  setSurface?.(groundId, 'ice', { color: 0x1a1a2e, roughness: 0.2, scale: 30 });
  crystalLightId = createPointLight(0x6644ff, 4, 20, 0, 8, 0);
  createPointLight(0xff44aa, 3, 20, 10, 5, -10);

  const CRYSTAL_COUNT = 300;
  crystalId = createInstancedMesh('cone', CRYSTAL_COUNT, 0x8855ff, {
    size: 0.6,
    height: 3,
    roughness: 0.1,
    metalness: 0.8,
    emissive: 0x220044,
    emissiveIntensity: 0.5,
  });

  const hues = [0x8855ff, 0xff44cc, 0x44aaff, 0xffaa00, 0x44ffaa];
  for (let i = 0; i < CRYSTAL_COUNT; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 3 + rand() * 22;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const h = 0.8 + rand() * 3.5;
    const tiltX = (rand() - 0.5) * 0.4;
    const tiltZ = (rand() - 0.5) * 0.4;

    setInstanceTransform(
      crystalId,
      i,
      x,
      h * 0.9,
      z,
      tiltX,
      0,
      tiltZ,
      0.5 + rand() * 0.8,
      h * 0.6,
      0.5 + rand() * 0.8
    );
    setInstanceColor(crystalId, i, hues[i % hues.length]);
  }
  finalizeInstances(crystalId);
  setSurface?.(crystalId, 'crystal', {
    color: 0xffffff,
    emissive: 0x6a22cc,
    emissiveIntensity: 0.6,
    instanced: true,
  });
}

// ── Scene 3: LOD Rock Field ──────────────────────────────────────────────────
async function buildLODScene() {
  sceneSky('wasteland_clouds_puresky_1k.hdr', 0x5a6a80, 0xd8b890);
  setFog(0xb0a090, 40, 140);
  setAmbientLight(0x302010, 0.3);
  setDirectionalLight([-1, 2, 0.5], 0xffd090, 1.4);
  setSurface?.(groundId, 'dirt', { color: 0x6a5238, scale: 50 });

  // One LOD rock model: high-poly close, low-poly far
  createLODMesh(
    [
      {
        shape: 'sphere',
        size: 2,
        color: 0x887766,
        distance: 0,
        options: { segments: 8, roughness: 1, metalness: 0 },
      },
      {
        shape: 'sphere',
        size: 2,
        color: 0x887766,
        distance: 15,
        options: { segments: 5, roughness: 1, metalness: 0 },
      },
      {
        shape: 'cube',
        size: 2,
        color: 0x776655,
        distance: 35,
        options: { roughness: 1, metalness: 0 },
      },
    ],
    [0, 1, 0]
  );

  // Scatter 80 individual rocks using instancing
  const ROCK_COUNT = 80;
  const rocksId = createInstancedMesh('sphere', ROCK_COUNT, 0x887766, {
    size: 1,
    segments: 5,
    roughness: 1,
    metalness: 0,
  });

  const RANGE = 45;
  for (let i = 0; i < ROCK_COUNT; i++) {
    const x = (rand() - 0.5) * RANGE;
    const z = (rand() - 0.5) * RANGE;
    const s = 0.4 + rand() * 1.8;
    setInstanceTransform(rocksId, i, x, s * 0.5, z, 0, rand() * Math.PI, 0, s, s * 0.7, s);
    const shade = 0x66 + Math.floor(rand() * 0x44);
    setInstanceColor(rocksId, i, (shade << 16) | ((shade - 0x10) << 8) | (shade - 0x20));
  }
  finalizeInstances(rocksId);
  setSurface?.(rocksId, 'rock', { color: 0xd8d0c8, instanced: true });
}

// ── Update ───────────────────────────────────────────────────────────────────
export function update(dt) {
  time += dt;

  // Switch scene on 1/2/3 or by tapping a tab
  SCENES.forEach((_, i) => {
    if (keyp('Digit' + (i + 1))) scene = i + 1;
  });
  updateAllButtons();
  if (keyp('KeyF')) showHUD = !showHUD;

  if (scene !== prevScene) {
    loadScene(scene);
    prevScene = scene;
  }

  // Camera orbit
  if (key('KeyA') || key('ArrowLeft')) camAngle -= dt * 0.8;
  if (key('KeyD') || key('ArrowRight')) camAngle += dt * 0.8;
  if (key('KeyW') || key('ArrowUp')) camHeight = Math.min(40, camHeight + dt * 6);
  if (key('KeyS') || key('ArrowDown')) camHeight = Math.max(3, camHeight - dt * 6);
  if (key('KeyQ')) camRadius = Math.min(55, camRadius + dt * 8);
  if (key('KeyE')) camRadius = Math.max(8, camRadius - dt * 8);

  const cx = Math.cos(camAngle) * camRadius;
  const cz = Math.sin(camAngle) * camRadius;
  setCameraPosition(cx, camHeight, cz);
  setCameraTarget(0, 3, 0);

  // Animate dust in forest scene
  if (scene === 1 && dustId !== null) {
    for (let i = 0; i < 200; i++) {
      const offset = i * 1.37;
      const x = Math.sin(time * 0.3 + offset) * 17;
      const y = 0.5 + ((time * 0.2 + offset * 0.5) % 8);
      const z = Math.cos(time * 0.2 + offset * 0.7) * 17;
      setInstanceTransform(dustId, i, x, y, z);
    }
    finalizeInstances(dustId);
  }

  // Animate crystals — subtle pulse
  if (scene === 2 && crystalId !== null && crystalLightId !== null) {
    // Update point light position to orbit
    setPointLightPosition(
      crystalLightId,
      Math.cos(time * 0.5) * 8,
      6 + Math.sin(time * 0.7) * 2,
      Math.sin(time * 0.5) * 8
    );
  }

  // Update LOD (required each frame)
  updateLODs();
}

// ── Draw ─────────────────────────────────────────────────────────────────────
const SCENES = [
  { tab: 'Forest', name: '500 INSTANCED TREES', stats: '3 draw calls, 700 instances' },
  { tab: 'Crystals', name: 'CRYSTAL FIELD', stats: '1 draw call, 300 instances' },
  {
    tab: 'LOD rocks',
    name: 'LEVEL OF DETAIL',
    stats: '2 draw calls, 80 instances, 3 detail levels',
  },
];

// Scene tabs across the top: number keys, click or tap
const TAB_W = 100;
const tabX = i => 10 + i * (TAB_W + 6);

function drawTabs(labels, current) {
  labels.forEach((label, i) => {
    const on = i === current;
    rect(tabX(i), 10, TAB_W, 26, on ? 0x8ee06a : rgba8(8, 10, 24, 205), true);
    print(`${i + 1}`, tabX(i) + 9, 19, on ? 0x081018 : 0x8ee06a);
    print(label, tabX(i) + 24, 19, on ? 0x081018 : 0xdfe6f5);
  });
}

export function draw() {
  if (!showHUD) return;
  drawTabs(
    SCENES.map(s => s.tab),
    scene - 1
  );

  const { name, stats } = SCENES[scene - 1];
  rect(0, 302, 640, 58, rgba8(8, 10, 24, 190), true);
  print(name, 14, 312, 0xffffff, 2);
  print(stats, 14, 336, 0x8ee06a);
  print('WASD orbit   Q/E zoom   F hide this panel', 380, 336, 0xc4cee4);
}
