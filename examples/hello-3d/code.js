// HELLO 3D WORLD - spinning cubes, bouncing glass, physically based light
// Demonstrates basic 3D rendering: every cube wears a procedural surface
// (setSurface: noise-generated albedo, normal and roughness maps), the spheres
// are refractive glass, and the sky doubles as the reflection map.
//
// 💡 TIP: All globals also live under the `nova64` namespace:
//   const { createCube, setPosition, rotateMesh } = nova64.scene;
//   const { setCameraPosition, setCameraTarget } = nova64.camera;
//   const { print, rgba8, cls } = nova64.draw;
//   const { key, isKeyPressed } = nova64.input;

const { setCameraFOV, setCameraPosition, setCameraTarget } = nova64.camera;
const { cls, drawPanel, line, print, rgba8 } = nova64.draw;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { isKeyPressed, mouseX, mouseY } = nova64.input;
const {
  createGradientSkybox,
  createHDRSkybox,
  setAmbientLight,
  setFog,
  setLightColor,
  setLightDirection,
} = nova64.light;
const {
  createCube,
  createCylinder,
  createPlane,
  createSphere,
  get3DStats,
  rotateMesh,
  setPBRProperties,
  setPosition,
  setRotation,
  setSurface,
} = nova64.scene;
const {
  centerX,
  createButton,
  createPanel,
  drawAllButtons,
  drawGradientRect,
  drawText,
  drawTextOutline,
  drawTextShadow,
  setFont,
  setTextAlign,
  uiColors,
  updateAllButtons,
} = nova64.ui;

let cubes = [];
let spheres = [];
let time = 0;
let cameraAngle = 0;
let initialized = false; // Prevents update() from running during scene transitions

// Screen management
let gameState = 'start'; // 'start', 'playing'
let startScreenTime = 0;
let uiButtons = [];

export async function init() {
  // Clear arrays immediately to prevent update() from accessing deleted meshes
  initialized = false; // Mark as not ready during initialization
  cubes = [];
  spheres = [];

  cls();

  // Setup 3D scene
  setCameraPosition(0, 5, 15);
  setCameraTarget(0, 0, 0);
  setCameraFOV(60);

  // Golden-hour HDR sky (CC0, Poly Haven). It is also the reflection map, and
  // sunLight aims the shadow-casting sun at the panorama's real sun.
  // setLightDirection takes where the light sits (y > 0 is above); it is the
  // fallback for hosts without HDR skies, which get a gradient instead.
  setLightDirection(0.15, 0.45, -1);
  setLightColor?.(0xffd9a8);
  setAmbientLight?.(0x6a5a78, 0.4);
  const sky = createHDRSkybox?.('/assets/sky/hdr/belfast_sunset_puresky_1k.hdr', {
    sunLight: true,
  });
  if (!sky) createGradientSkybox?.(0x1a1050, 0xff6a2a);
  setFog(0xd8b8a0, 45, 150); // the sky's horizon colour, so distance melts into it

  // Filmic tone mapping, bloom only on the hottest highlights (a daytime sky
  // is bright everywhere; a low threshold would haze the whole frame)
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.4, 0.4, 2);
  enableFXAA?.();
  enableVignette?.(0.3, 0.92);

  // Create some basic 3D objects
  createScene();

  // Initialize start screen
  initStartScreen();

  initialized = true; // Now safe to update
  console.log('🎮 Hello 3D World - Nintendo 64/PlayStation style demo loaded!');
}

function initStartScreen() {
  uiButtons = [];

  // Start button - positioned higher for easier clicking
  uiButtons.push(
    createButton(
      centerX(220),
      150,
      220,
      55,
      '▶ START DEMO',
      () => {
        console.log('🎯 START BUTTON CLICKED! Changing gameState to playing...');
        gameState = 'playing';
        console.log('✅ gameState is now:', gameState);
      },
      {
        normalColor: rgba8(50, 180, 255, 255),
        hoverColor: rgba8(80, 200, 255, 255),
        pressedColor: rgba8(20, 140, 220, 255),
      }
    )
  );

  // Info button
  uiButtons.push(
    createButton(
      centerX(200),
      350,
      200,
      45,
      'ℹ INFO',
      () => {
        console.log('Hello 3D World - Basic 3D demo with GPU acceleration');
      },
      {
        normalColor: rgba8(100, 100, 255, 255),
        hoverColor: rgba8(130, 130, 255, 255),
        pressedColor: rgba8(70, 70, 220, 255),
      }
    )
  );
}

// One procedural surface per cube. The colour is passed to createCube too, so
// hosts without setSurface still show the right palette.
const CUBE_LOOKS = [
  { surface: 'plastic', color: 0xe0433a },
  { surface: 'metal', color: 0xd9b45f, roughness: 0.22 }, // brushed gold
  { surface: 'carbon', color: 0x22252b },
  { surface: 'crystal', color: 0x62c6ff, emissive: 0x2a7cff, emissiveIntensity: 0.6 },
  { surface: 'marble', color: 0xece7df },
  { surface: 'hull', color: 0x9aa4b0 },
];

function createScene() {
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.cos(angle) * 8;
    const z = Math.sin(angle) * 8;

    const look = CUBE_LOOKS[i];
    const cube = createCube(2, look.color, [x, 0, z]);
    setSurface?.(cube, look.surface, { ...look, scale: 2 });

    cubes.push({
      mesh: cube,
      x: x,
      y: 0,
      z: z,
      rotationSpeed: 1 + Math.random() * 2,
      bobPhase: Math.random() * Math.PI * 2,
      glowPhase: Math.random() * Math.PI * 2,
    });
  }

  // Glass marbles: refraction bends the scene behind them, thin-film
  // iridescence adds a soap-bubble sheen.
  for (let i = 0; i < 4; i++) {
    const sphere = createSphere(
      1,
      0x88ddff,
      [(Math.random() - 0.5) * 12, 2 + Math.random() * 4, (Math.random() - 0.5) * 12],
      48
    );
    setPBRProperties?.(sphere, {
      color: 0xe8f7ff,
      transmission: 1,
      ior: 1.5,
      thickness: 1.2,
      roughness: 0.04,
      iridescence: 0.5,
      attenuationColor: 0x88ddff,
      attenuationDistance: 3,
    });

    spheres.push({
      mesh: sphere,
      x: (Math.random() - 0.5) * 12,
      y: 2 + Math.random() * 4,
      z: (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * 4,
      vy: Math.random() * 2,
      vz: (Math.random() - 0.5) * 4,
      trail: [],
    });
  }

  // Stone plaza on a wider sandy beach
  const plaza = createCylinder(13, 13.4, 0.6, 0xa89c88, [0, -2.3, 0]);
  setSurface?.(plaza, 'stone', { color: 0xa89c88, scale: 5 });
  const ground = createPlane(160, 160, 0xd6b88a, [0, -2.6, 0]);
  setRotation(ground, -Math.PI / 2, 0, 0);
  setSurface?.(ground, 'sand', { scale: 6 });
}

export function update(dt) {
  // Safety check: Don't update if not initialized OR if arrays are empty (prevents errors during scene transitions)
  // When scene is cleared, arrays are emptied on next init() call
  if (!initialized || cubes.length === 0) {
    return;
  }

  time += dt;

  if (gameState === 'start') {
    startScreenTime += dt;
    updateAllButtons();

    // KEYBOARD FALLBACK: Press ENTER or SPACE to start
    if (isKeyPressed('Enter') || isKeyPressed(' ') || isKeyPressed('Space')) {
      console.log('🎮 Keyboard start pressed!');
      gameState = 'playing';
      return;
    }

    // Still animate 3D scene in background
    cubes.forEach(cube => {
      cube.bobPhase += dt * 2;
      const bobY = Math.sin(cube.bobPhase) * 2;
      setPosition(cube.mesh, cube.x, bobY, cube.z);
      rotateMesh(cube.mesh, dt * cube.rotationSpeed, dt * cube.rotationSpeed * 0.7, 0);
    });

    cameraAngle += dt * 0.2;
    const camX = Math.cos(cameraAngle) * 15;
    const camZ = Math.sin(cameraAngle) * 15;
    setCameraPosition(camX, 8, camZ);
    setCameraTarget(0, 0, 0);
    return;
  }

  // Playing state
  // Rotate cubes
  cubes.forEach(cube => {
    cube.bobPhase += dt * 2;
    const bobY = Math.sin(cube.bobPhase) * 2;

    setPosition(cube.mesh, cube.x, bobY, cube.z);
    rotateMesh(cube.mesh, dt * cube.rotationSpeed, dt * cube.rotationSpeed * 0.7, 0);
  });

  // Bounce spheres
  spheres.forEach(sphere => {
    sphere.x += sphere.vx * dt;
    sphere.y += sphere.vy * dt;
    sphere.z += sphere.vz * dt;

    // Simple physics
    sphere.vy -= 9.8 * dt; // gravity

    // Ground bounce (plaza top is y = -2)
    if (sphere.y < -1) {
      sphere.y = -1;
      sphere.vy *= -0.8;
    }

    // Wall bounds
    if (Math.abs(sphere.x) > 10) {
      sphere.vx *= -1;
      sphere.x = Math.sign(sphere.x) * 10;
    }
    if (Math.abs(sphere.z) > 10) {
      sphere.vz *= -1;
      sphere.z = Math.sign(sphere.z) * 10;
    }

    setPosition(sphere.mesh, sphere.x, sphere.y, sphere.z);
  });

  // Rotate camera
  cameraAngle += dt * 0.3;
  const camX = Math.cos(cameraAngle) * 15;
  const camZ = Math.sin(cameraAngle) * 15;

  setCameraPosition(camX, 8, camZ);
  setCameraTarget(0, 0, 0);
}

export function draw() {
  if (gameState === 'start') {
    drawStartScreen();
    return;
  }

  // Playing - Simple HUD
  print('🎮 HELLO 3D WORLD', 8, 8, rgba8(0, 255, 255, 255));
  print('PBR + procedural surfaces', 8, 24, rgba8(255, 200, 0, 255));
  print(`Time: ${time.toFixed(1)}s`, 8, 40, rgba8(255, 255, 255, 255));
  print(`Objects: ${cubes.length + spheres.length + 1}`, 8, 56, rgba8(100, 255, 100, 255));

  // 3D Stats
  const stats = get3DStats();
  if (stats && stats.render) {
    print(`3D Meshes: ${stats.meshes || 0}`, 8, 72, rgba8(150, 150, 255, 255));
    print(`GPU: ${stats.renderer || 'Three.js'}`, 8, 88, rgba8(150, 150, 255, 255));
  }

  print('WASD: Move camera manually', 8, 320, rgba8(200, 200, 200, 200));
  print('Full GPU 3D acceleration with Three.js!', 8, 340, rgba8(100, 255, 100, 180));
}

function drawStartScreen() {
  // Bright gradient background
  drawGradientRect(0, 0, 640, 360, rgba8(30, 60, 120, 230), rgba8(10, 30, 80, 240), true);

  // Animated title with rainbow glow
  const rainbow = [
    rgba8(255, 0, 0, 255),
    rgba8(255, 127, 0, 255),
    rgba8(255, 255, 0, 255),
    rgba8(0, 255, 0, 255),
    rgba8(0, 0, 255, 255),
    rgba8(148, 0, 211, 255),
  ];
  const colorIndex = Math.floor(startScreenTime * 2) % rainbow.length;

  setFont('huge');
  setTextAlign('center');
  const bounce = Math.sin(startScreenTime * 3) * 8;
  drawTextShadow('HELLO', 320, 60 + bounce, rainbow[colorIndex], rgba8(0, 0, 0, 255), 5, 1);
  drawTextShadow('3D WORLD', 320, 110 + bounce, rgba8(0, 255, 255, 255), rgba8(0, 0, 0, 255), 5, 1);

  // Subtitle
  setFont('large');
  const pulse = Math.sin(startScreenTime * 4) * 0.3 + 0.7;
  drawTextOutline(
    'PBR + Procedural Surfaces',
    320,
    160,
    rgba8(255, 200, 0, Math.floor(pulse * 255)),
    rgba8(0, 0, 0, 255),
    1
  );

  // Info panel
  const panel = createPanel(centerX(450), 200, 450, 180, {
    bgColor: rgba8(20, 40, 80, 200),
    borderColor: rgba8(50, 180, 255, 255),
    borderWidth: 3,
    shadow: true,
    gradient: true,
    gradientColor: rgba8(30, 50, 100, 200),
  });
  drawPanel(panel);

  setFont('normal');
  setTextAlign('center');
  drawText('BASIC 3D RENDERING DEMO', 320, 220, rgba8(0, 255, 255, 255), 1);

  setFont('small');
  drawText('Experience GPU-accelerated 3D graphics with Three.js', 320, 245, uiColors.light, 1);
  drawText('Watch spinning cubes and bouncing spheres', 320, 260, uiColors.light, 1);
  drawText('Noise-generated stone, gold, carbon, crystal and glass', 320, 275, uiColors.light, 1);

  setFont('tiny');
  drawText('Camera rotates automatically around the scene', 320, 300, uiColors.secondary, 1);

  // Draw buttons
  drawAllButtons();

  // DEBUG: Show mouse position and button bounds
  const mx = mouseX();
  const my = mouseY();
  if (mx >= 0 && my >= 0) {
    setFont('tiny');
    setTextAlign('left');
    drawText(`Mouse: ${mx}, ${my}`, 10, 10, rgba8(255, 255, 0, 255), 1);
    // Draw crosshair at mouse position
    line(mx - 10, my, mx + 10, my, rgba8(0, 255, 0, 255));
    line(mx, my - 10, mx, my + 10, rgba8(0, 255, 0, 255));
  }

  // Pulsing start prompt
  const alpha = Math.floor((Math.sin(startScreenTime * 6) * 0.5 + 0.5) * 255);
  setFont('normal');
  setTextAlign('center');
  drawText('▶ PRESS START DEMO ◀', 320, 425, rgba8(50, 200, 255, alpha), 1);

  // Nova64 branding
  setFont('tiny');
  drawText('Nova64 v0.2.0 - Fantasy Console', 320, 345, rgba8(150, 150, 200, 150), 1);
}
