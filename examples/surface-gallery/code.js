// SURFACE GALLERY — every procedural PBR surface, generated from noise
//
// setSurface(mesh, preset, opts) builds seamless albedo, normal,
// roughness/metalness and glow maps at load time: no image files. Each block
// below is one preset; the HDR sky is the reflection map, so metals mirror it.
//
// displaceMesh() pushes vertices with 3D noise: the boulder on the left is a
// sphere. The land around the gallery is a subdivided plane displaced by our
// own height function (flat in the middle, rolling hills further out).
//
// Controls: WASD / arrows = orbit · Q E = zoom · Space = new seeds

const { print, rgba8 } = nova64.draw;
const {
  createCube,
  createPlane,
  createSphere,
  displaceMesh,
  getSurfacePresets,
  setRotation,
  setSurface,
} = nova64.scene;
const {
  createHDRSkybox,
  createGradientSkybox,
  setFog,
  setLightDirection,
  setLightColor,
  setAmbientLight,
} = nova64.light;
const { setCameraFOV, setCameraPosition, setCameraTarget, project3DToScreen } = nova64.camera;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { key, keyp } = nova64.input;
const { noise } = nova64.util;

const COLS = 7;
const GAP = 2.6;
// A colour per preset where the default would be dull next to its neighbours.
const LOOKS = {
  metal: { color: 0xd8b56a, roughness: 0.25 }, // brushed gold
  plastic: { color: 0x2f7de1 },
  hex: { emissive: 0x29d8ff, emissiveIntensity: 2.2 },
  circuit: { emissive: 0x4dffb0, emissiveIntensity: 1.2 },
  crystal: { color: 0xb58cff, emissive: 0x8a5cff, emissiveIntensity: 0.8 },
  fabric: { color: 0x8c2f4a },
};

let blocks = [];
let yaw = 0.35;
let pitch = 0.62;
let dist = 17;
let t = 0;
let seed = 1;

function build() {
  const names = getSurfacePresets();
  const rows = Math.ceil(names.length / COLS);
  blocks = names.map((name, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = (col - (COLS - 1) / 2) * GAP;
    const z = (row - (rows - 1) / 2) * GAP;
    const mesh = createCube(1.7, 0xffffff, [x, 1.1, z]);
    setSurface(mesh, name, { ...LOOKS[name], scale: 1.7, seed });
    return { name, mesh, x, z, spin: i * 0.7 };
  });

  const floor = createCube(COLS * GAP + 2, 0.2, rows * GAP + 3, 0xffffff, [0, 0, 0]);
  setSurface(floor, 'tiles', { color: 0x9a948a, scale: 2.6, seed });

  const boulder = createSphere(2.2, 0xffffff, [-COLS * GAP * 0.5 - 4, 1.4, 1], 48);
  displaceMesh(boulder, { amount: 0.75, frequency: 0.55, octaves: 5, seed });
  setSurface(boulder, 'rock', { scale: 2.2, seed });

  const land = createPlane(260, 260, 0x4f7d33, [0, -0.1, 0], { segments: 200 });
  setRotation(land, -Math.PI / 2, 0, 0);
  // Plane-local (x, y) is the ground; the offset is height. Flat under the
  // gallery, hills from ~20 units out.
  displaceMesh(land, (x, y) => {
    const r = Math.hypot(x, y);
    const t = Math.min(1, Math.max(0, (r - 20) / 30));
    const ease = t * t * (3 - 2 * t);
    return ease * (noise(x * 0.035 + seed * 7, y * 0.035) * 22 - 4);
  });
  setSurface(land, 'grass', { scale: 6, seed });
}

export async function init() {
  setCameraFOV(50);
  setToneMapping?.('aces', 1.05);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.5, 0.5, 3);
  enableFXAA?.();
  enableVignette?.(0.35, 0.9);
  setLightDirection(-0.6, -1, -0.4);
  setLightColor?.(0xfff1dc);
  setAmbientLight?.(0x404858, 0.4);
  setFog?.(0xb8c8d8, 60, 160);
  // CC0 HDR sky: the background, every reflection, and (sunLight) the shadow direction.
  const sky = createHDRSkybox?.('/assets/sky/hdr/kloofendal_48d_partly_cloudy_puresky_1k.hdr', {
    sunLight: true,
  });
  if (!sky) createGradientSkybox?.(0x4a78b0, 0xd8e4f0);
  build();
}

export function update(dt) {
  t += dt;
  if (key('ArrowLeft') || key('KeyA')) yaw -= dt * 1.2;
  if (key('ArrowRight') || key('KeyD')) yaw += dt * 1.2;
  if (key('ArrowUp') || key('KeyW')) pitch = Math.min(1.2, pitch + dt * 0.8);
  if (key('ArrowDown') || key('KeyS')) pitch = Math.max(0.05, pitch - dt * 0.8);
  if (key('KeyQ')) dist = Math.max(8, dist - dt * 10);
  if (key('KeyE')) dist = Math.min(40, dist + dt * 10);
  if (keyp('Space')) {
    seed++;
    nova64.scene.clearScene?.();
    init();
    return;
  }
  for (const b of blocks) setRotation(b.mesh, 0.25, b.spin + t * 0.3, 0);
  setCameraPosition(
    Math.sin(yaw) * Math.cos(pitch) * dist,
    Math.sin(pitch) * dist + 1,
    Math.cos(yaw) * Math.cos(pitch) * dist
  );
  setCameraTarget(0, 0.6, 0);
}

export function draw() {
  for (const b of blocks) {
    const p = project3DToScreen?.(b.x, 2.4, b.z);
    if (p && p.x > 0 && p.y > 0)
      print(
        b.name,
        Math.round(p.x - b.name.length * 3),
        Math.round(p.y),
        rgba8(255, 255, 255, 230)
      );
  }
  print(
    'SURFACE GALLERY  setSurface(mesh, preset)  -  WASD orbit  Q/E zoom  SPACE new seed',
    8,
    8,
    rgba8(255, 240, 210, 255)
  );
}
