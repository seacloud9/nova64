// 🎮 MagicaVoxel .VOX Model Viewer for Nova64
// Demonstrates loading and displaying .vox files as 3D meshes

const { print } = nova64.draw;
const { clearScene, createCylinder, loadVoxModel, rotateMesh, setSurface } = nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setAmbientLight, setFog, setLightDirection } =
  nova64.light;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;

let voxMesh = null;
let angle = 0;
let isLoading = true;
let modelInfo = null;

export async function init() {
  clearScene();

  // HDR sky: also the reflection map; sunLight aims the key light at its sun.
  const sky = createHDRSkybox?.('/assets/sky/hdr/syferfontein_0d_clear_puresky_1k.hdr', {
    sunLight: true,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x3a78c8, 0xd8e4ee));
  else createGradientSkybox?.(0x3a78c8, 0xd8e4ee);
  setFog?.(0xcdd8e2, 40, 140);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.3, 0.4, 3); // linear-HDR threshold: only the sun and speculars glow
  enableFXAA?.();
  enableVignette?.(0.3, 0.92);

  // Camera setup
  setCameraPosition(0, 12, 20);
  setCameraTarget(0, 4, 0);

  // Lighting
  setAmbientLight(0xffffff, 0.5);
  setLightDirection(3, 8, 4);

  // A grassy plinth for the model to sit on, and the meadow around it
  const plinth = createCylinder(13, 13.5, 1, 0x7a7468, [0, -0.55, 0]);
  setSurface?.(plinth, 'cobblestone', { color: 0x8a8478, scale: 4 });
  const meadow = createCylinder(120, 120, 0.2, 0x5a7a3a, [0, -1.1, 0]);
  setSurface?.(meadow, 'grass', { color: 0x587a34, scale: 30 });

  // Load the .vox house model
  try {
    voxMesh = await loadVoxModel('/assets/vox/house.vox', [0, 0, 0], 0.5, {
      material: 'standard',
    });
    isLoading = false;
    modelInfo = 'house.vox';
  } catch (e) {
    console.error('Failed to load .vox model:', e);
    isLoading = false;
    modelInfo = 'Error: ' + e.message;
  }
}

export function update(dt) {
  angle += dt * 0.3;

  // Slowly orbit camera around model
  const radius = 20;
  const camX = Math.sin(angle) * radius;
  const camZ = Math.cos(angle) * radius;
  setCameraPosition(camX, 12, camZ);
  setCameraTarget(0, 4, 0);

  // Rotate model slowly
  if (voxMesh !== null) {
    rotateMesh(voxMesh, 0, dt * 0.2, 0);
  }
}

export function draw() {
  // Title
  print('VOX Model Viewer', 10, 10, 0x00ccff);
  print('MagicaVoxel .vox Format', 10, 24, 0x8888cc);

  if (isLoading) {
    print('Loading...', 10, 50, 0xffff00);
  } else {
    print('Model: ' + modelInfo, 10, 50, 0xffffff);
    print('Format: MagicaVoxel .vox', 10, 64, 0xaaaaaa);
    print('API: loadVoxModel()', 10, 78, 0xaaaaaa);
  }
}
