// Hello World — Nova64 showcase
// Orbiting PBR geometry under HDR space skies with post-processing.
// Z · Space = next preset.

const { printCentered, rgba8 } = nova64.draw;
const {
  createCube,
  createSphere,
  createTorus,
  rotateMesh,
  setPosition,
  setScale,
  removeMesh,
  setMeshEmissive,
  setSurface,
} = nova64.scene;
const { setCameraPosition, setCameraTarget, setCameraFOV } = nova64.camera;
const {
  setAmbientLight,
  setLightDirection,
  setFog,
  clearSkybox,
  createHDRSkybox,
  createSpaceSkybox,
  enableSkyboxAutoAnimate,
} = nova64.light;
const { enableBloom, enableChromaticAberration, enableVignette, setToneMapping } = nova64.fx;
const { btnp, keyp } = nova64.input;

const PRESETS = [
  {
    nebula: 0x2244ff,
    core: rgba8(0, 170, 255, 255),
    ring: rgba8(80, 60, 220, 255),
    orb: rgba8(255, 220, 80, 255),
    fog: rgba8(0, 2, 18, 255),
    hdr: 'nova64_space_deep_2k.hdr',
    name: 'COSMIC BLUE',
  },
  {
    nebula: 0xff2244,
    core: rgba8(255, 80, 40, 255),
    ring: rgba8(220, 60, 120, 255),
    orb: rgba8(255, 200, 40, 255),
    fog: rgba8(12, 2, 6, 255),
    hdr: 'nova64_space_ember_2k.hdr',
    name: 'NEBULA RED',
  },
  {
    nebula: 0xaa44ff,
    core: rgba8(190, 90, 255, 255),
    ring: rgba8(255, 120, 200, 255),
    orb: rgba8(140, 255, 220, 255),
    fog: rgba8(6, 2, 14, 255),
    hdr: 'nova64_space_violet_2k.hdr',
    name: 'VIOLET DRIFT',
  },
];

let preset = 0,
  t = 0;
let core,
  ring1,
  ring2,
  orbs = [];
const ORB_COUNT = 6;
const ORBIT_R = 2.8;

function buildScene() {
  clearSkybox();
  if (core) {
    removeMesh(core);
    removeMesh(ring1);
    removeMesh(ring2);
  }
  for (const o of orbs) removeMesh(o);
  orbs = [];

  const P = PRESETS[preset];
  // An HDR nebula panorama lights the scene and reflects in the metal; its key
  // star becomes the sun. Hosts without HDR keep the procedural star field.
  const sky = createHDRSkybox?.('/assets/sky/hdr/' + P.hdr, { sunLight: true });
  const fallback = () => {
    createSpaceSkybox({ starCount: 1200, nebulae: true, nebulaColor: P.nebula });
    enableSkyboxAutoAnimate(0.4);
  };
  if (sky?.catch) sky.catch(fallback);
  else fallback();
  setFog(P.fog, 25, 90);

  // Core: a hex-plated cube with glowing seams
  core = createCube(1.1, P.core, [0, 0, 0]);
  if (setSurface) setSurface(core, 'hex', { color: 0x2a2a34, emissive: P.core, scale: 1.5 });
  else setMeshEmissive(core, P.core, 1.4);

  // Rings: polished gold and brushed steel
  ring1 = createTorus(2.0, 0.09, 0xd9b45f, [0, 0, 0], { radialSegments: 16, tubularSegments: 96 });
  if (setSurface) setSurface(ring1, 'metal', { color: 0xd9b45f, roughness: 0.18 });
  else setMeshEmissive(ring1, P.ring, 1.8);

  ring2 = createTorus(2.8, 0.07, 0xc8ccd8, [0, 0, 0], { radialSegments: 16, tubularSegments: 96 });
  if (setSurface) setSurface(ring2, 'scratched', { color: 0xc8ccd8, roughness: 0.3 });
  else setMeshEmissive(ring2, rgba8(180, 140, 255, 255), 1.4);

  // Orbs: glowing crystal
  for (let i = 0; i < ORB_COUNT; i++) {
    const a = (i / ORB_COUNT) * Math.PI * 2;
    const orb = createSphere(0.22, P.orb, [Math.cos(a) * ORBIT_R, 0, Math.sin(a) * ORBIT_R], 32);
    setMeshEmissive(orb, P.orb, 2.0);
    orbs.push(orb);
  }
}

export function init() {
  preset = 0;
  t = 0;
  setCameraFOV(60);
  setAmbientLight(0x112233, 0.4);
  setLightDirection(-0.5, 1, -0.3);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom(1.2, 0.5, 0.9);
  enableChromaticAberration(0.003);
  enableVignette(0.15, 0.82);
  buildScene();
}

export function update(dt) {
  t += dt;
  if (btnp('z') || btnp('x') || keyp('Space')) {
    preset = (preset + 1) % PRESETS.length;
    buildScene();
  }
  rotateMesh(core, dt * 0.7, dt * 1.1, dt * 0.4);
  rotateMesh(ring1, dt * 0.5, 0, dt * 0.6);
  rotateMesh(ring2, 0, dt * 0.7, dt * 0.3);
  for (let i = 0; i < ORB_COUNT; i++) {
    const a = (i / ORB_COUNT) * Math.PI * 2 + t * 0.8;
    const bob = Math.sin(t * 1.4 + i) * 0.45;
    const s = 0.22 + Math.sin(t * 2.2 + i) * 0.06;
    setPosition(orbs[i], Math.cos(a) * ORBIT_R, bob, Math.sin(a) * ORBIT_R);
    setScale(orbs[i], s, s, s);
  }
  const ca = t * 0.18,
    cy = 3.5 + Math.sin(t * 0.25) * 1.5;
  setCameraPosition(Math.cos(ca) * 8, cy, Math.sin(ca) * 8);
  setCameraTarget(0, 0, 0);
}

export function draw() {
  printCentered('Hello, Nova64!', 16, rgba8(255, 255, 255, 230));
  printCentered(PRESETS[preset].name, 336, rgba8(200, 220, 255, 200));
  printCentered('Z \xB7 SPACE — next preset', 350, rgba8(140, 160, 220, 160));
}
