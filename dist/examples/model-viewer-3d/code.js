// 🎮 GLB Model Showcase for Nova64
// Demonstrates loading 3D models with animations and N64 PBR materials

const { print, rect, rgba8 } = nova64.draw;
const {
  clearScene,
  createCylinder,
  destroyMesh,
  loadModel,
  playAnimation,
  setRotation,
  setSurface,
} = nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setAmbientLight, setFog, setLightDirection } =
  nova64.light;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { btnp, keyp } = nova64.input;

let rotatingMesh = null;
let currentModelIndex = 0;
let models = [
  {
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Fox/glTF-Binary/Fox.glb',
    scale: 0.05,
    yOffset: -2,
    name: 'Animated Fox',
  },
  {
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/CesiumMan/glTF-Binary/CesiumMan.glb',
    scale: 2.5,
    yOffset: -2,
    name: 'Cesium Man',
  },
  {
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Duck/glTF-Binary/Duck.glb',
    scale: 2.0,
    yOffset: -1.5,
    name: 'Duck',
  },
];

let angle = 0;
let loadedModels = {};
let currentAnimName = 'Run';
let isLoading = true;

export async function init() {
  clearScene();

  // Studio lighting: a softbox HDR is both the backdrop and the reflections
  // on every model, so glTF PBR materials read the way their authors meant.
  const sky = createHDRSkybox?.('/assets/sky/hdr/studio_small_09_1k.hdr', { blur: 0.35 });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x2a2a30, 0x8a8a90));
  else createGradientSkybox?.(0x2a2a30, 0x8a8a90);
  setFog?.(0x6a6a70, 18, 60);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.2, 0.4, 4); // linear-HDR threshold: only the softboxes glow
  enableFXAA?.();
  enableVignette?.(0.6, 0.88);

  // Turntable: a brushed-metal disc on a dark wooden base
  const disc = createCylinder(3.2, 3.2, 0.12, 0xb8bcc4, [0, -2.06, 0]);
  setSurface?.(disc, 'metal', { color: 0xb8bcc4, roughness: 0.3, scale: 2 });
  const base = createCylinder(3.5, 3.7, 0.5, 0x3a2418, [0, -2.38, 0]);
  setSurface?.(base, 'wood', { color: 0x4a2c1a, roughness: 0.4 });

  setCameraPosition(0, 1.5, 8);
  setCameraTarget(0, 0, 0);

  // Set dramatic lighting
  setAmbientLight(0xffffff, 0.4);
  setLightDirection(2, 5, 2);

  await switchModel(currentModelIndex);
}

async function switchModel(index) {
  isLoading = true;
  if (rotatingMesh !== null) {
    destroyMesh(rotatingMesh);
    rotatingMesh = null;
  }

  const m = models[index];
  try {
    const meshId = await loadModel(m.url, [0, m.yOffset, 0], m.scale);
    rotatingMesh = meshId;

    // After loading, it starts the first animation automatically.
    // We can just increase the speed playfully
    if (index === 0) playAnimation(meshId, 2, true, 1.5); // Fox Run
  } catch (e) {
    console.error('Failed to load model', e);
  }

  isLoading = false;
}

export function update(dt) {
  // Rotate smoothly
  if (rotatingMesh && !isLoading) {
    angle += dt * 0.5;
    setRotation(rotatingMesh, 0, angle, 0);
  }

  // Press Space or Next/Z to cycle models
  if (keyp('Space') || keyp('KeyZ') || btnp(13)) {
    currentModelIndex = (currentModelIndex + 1) % models.length;
    switchModel(currentModelIndex);
  }
}

export function draw() {
  if (isLoading) {
    rect(0, 156, 640, 40, rgba8(8, 10, 24, 225), true);
    print('LOADING MODEL', 242, 168, 0xffffff, 2);
    return;
  }

  rect(0, 0, 640, 32, rgba8(8, 10, 24, 205), true);
  print('MODEL VIEWER', 12, 9, 0xffffff, 2);
  print(models[currentModelIndex].name, 176, 13, 0x8fe3ff);
  print('SPACE for the next model', 484, 13, 0xffd27a);
}
