// hello-namespaced — first real Nova64 cart ported to the Godot host.
//
// Source: examples/hello-namespaced/code.js (unchanged).
// Runs against the Godot QuickJS bridge via the nova64-compat shim
// (see godot_project/shim/nova64-compat.js).

const { createCube, createSphere, createPlane, setPosition, setRotation, rotateMesh, setSurface } =
  nova64.scene;
const { setCameraPosition, setCameraTarget, setCameraFOV } = nova64.camera;
const { setFog, setLightDirection, createPointLight, createHDRSkybox, createGradientSkybox } =
  nova64.light;
const { setToneMapping, enableBloom, enableFXAA } = nova64.fx;
const { cls, print, rgba8, rect } = nova64.draw;
const { key } = nova64.input;

let cubes = [];
let time = 0;

export function init() {
  cls();

  // Camera & lighting
  setCameraPosition(0, 6, 12);
  setCameraTarget(0, 0, 0);
  setCameraFOV(60);
  setLightDirection(-0.5, 1, -0.3); // the light's position: up and to the side
  createPointLight(0xffffff, 1.5, [0, 8, 0]);

  // HDR sky: it is also the reflection map, and sunLight aims the key light
  // at its sun. Hosts without HDR support fall back to a gradient.
  const sky = createHDRSkybox?.('/assets/sky/hdr/kloofendal_48d_partly_cloudy_puresky_1k.hdr', {
    sunLight: true,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x3a6ea8, 0xc8d8e8));
  else createGradientSkybox?.(0x3a6ea8, 0xc8d8e8);
  setFog(0xb8c8d8, 25, 90);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.3, 0.4, 3); // linear-HDR threshold: only the sun and speculars glow
  enableFXAA?.();

  // Ring of cubes, each wearing a procedural PBR surface
  const looks = [
    ['plastic', 0xff4444],
    ['metal', 0x66dd66],
    ['carbon', 0x4466ff],
    ['scratched', 0xffdd44],
    ['crystal', 0xff44ff],
    ['marble', 0x44ffff],
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [surface, color] = looks[i];
    const cube = createCube(1.5, color, [Math.cos(a) * 5, 0, Math.sin(a) * 5]);
    setSurface?.(cube, surface, { color, seed: i + 1 });
    cubes.push({ mesh: cube, angle: a, speed: 1 + Math.random() });
  }

  // Ground: worn stone tiles
  const ground = createPlane(30, 30, 0x6a6458, [0, -1.5, 0]);
  setRotation(ground, -Math.PI / 2, 0, 0);
  setSurface?.(ground, 'tiles', { color: 0x6a6458, roughness: 0.7, scale: 4 });
}

export function update(dt) {
  time += dt;
  for (const c of cubes) {
    const y = Math.sin(time * 2 + c.angle) * 1.5;
    setPosition(c.mesh, Math.cos(c.angle) * 5, y, Math.sin(c.angle) * 5);
    rotateMesh(c.mesh, dt * c.speed, dt * c.speed * 0.5, 0);
  }

  // Orbit camera
  const cx = Math.cos(time * 0.4) * 12;
  const cz = Math.sin(time * 0.4) * 12;
  setCameraPosition(cx, 6, cz);
  setCameraTarget(0, 0, 0);
}

export function draw() {
  // A dark strip behind the text keeps it readable over the bright scene
  rect(0, 0, 640, 32, rgba8(8, 10, 24, 205), true);
  print('HELLO NAMESPACED', 12, 9, 0xffffff, 2);
  print(`${cubes.length} cubes   ${time.toFixed(1)}s`, 236, 13, 0x8fe3ff);
  print('nova64.scene, nova64.camera ...', 440, 13, 0xffd27a);
}
