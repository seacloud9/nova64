// examples/audio-lab/code.js
// Interactive spatial 3D audio playground.
// Spawn floating sound emitters and walk around them to hear positional audio.
// Press keys 1-5 to trigger different sound effects. Press B to spawn an emitter.

const { print, rect, rgba8 } = nova64.draw;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { createCube, createPlane, createSphere, rotateMesh, setPosition, setScale, setSurface } =
  nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setAmbientLight, setFog, setLightDirection } =
  nova64.light;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { key, keyp } = nova64.input;
const { setVolume, sfx } = nova64.audio;
const { createCooldown, createCooldownSet, pulse, updateCooldown, updateCooldowns, useCooldown } =
  nova64.util;

const PRESETS = [
  { key: 'Digit1', label: '1: Jump', opts: { wave: 'sine', freq: 440, dur: 0.15, sweep: 200 } },
  { key: 'Digit2', label: '2: Coin', opts: { wave: 'square', freq: 880, dur: 0.1, sweep: -200 } },
  {
    key: 'Digit3',
    label: '3: Laser',
    opts: { wave: 'sawtooth', freq: 660, dur: 0.2, sweep: -400 },
  },
  { key: 'Digit4', label: '4: Explosion', opts: { wave: 'noise', freq: 80, dur: 0.4, vol: 0.6 } },
  {
    key: 'Digit5',
    label: '5: Power Up',
    opts: { wave: 'triangle', freq: 220, dur: 0.3, sweep: 660 },
  },
];

const EMITTER_COLORS = [0xff4400, 0x44ff00, 0x0088ff, 0xff00ff, 0xffaa00];

let player = { x: 0, y: 1, z: 0 };
let playerMesh;
let ground;
let emitters = []; // { mesh, x, z, color, pulse }
let sfxCDs; // cooldown set for sound triggers
let volume = 0.5;
let spawnCD;
let padGlow = [0, 0, 0, 0, 0, 0];

export function init() {
  setCameraPosition(0, 6, 10);
  setCameraTarget(0, 0, 0);
  setAmbientLight(0x334466, 0.5);
  setLightDirection(-0.3, 1, 0.4);
  const sky = createHDRSkybox?.('/assets/sky/hdr/satara_night_no_lamps_1k.hdr', { intensity: 1.3 });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x05060f, 0x1a2030));
  else createGradientSkybox?.(0x05060f, 0x1a2030);
  setFog(0x0a0c14, 18, 60);
  setToneMapping?.('aces', 1.1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.9, 0.45, 0.6);
  enableFXAA?.();
  enableVignette?.(1, 0.85);

  // A wet concrete stage: the glowing emitters reflect in it
  ground = createPlane(40, 40, 0x3a3c44, [0, 0, 0]);
  rotateMesh(ground, -Math.PI / 2, 0, 0);
  setSurface?.(ground, 'concrete', { color: 0x3a3c44, roughness: 0.35, scale: 8 });

  playerMesh = createCube(0.6, 0xffffff, [0, 1, 0], { material: 'emissive', emissive: 0xffffff });
  if (typeof setVolume === 'function') setVolume(volume);

  // Initialize cooldowns for sound triggers
  const cdDefs = {};
  PRESETS.forEach(p => {
    cdDefs[p.key] = 0.15;
  });
  sfxCDs = createCooldownSet(cdDefs);
  spawnCD = createCooldown(0.5);

  // Every key also works as a tap target
  clearButtons();
  PRESETS.forEach((_, i) => createButton(padX(i), 40, PAD_W, 36, '', () => playPreset(i)));
  createButton(padX(5), 40, PAD_W, 36, '', spawnEmitter);
  createButton(446, 0, 36, 32, '', () => changeVolume(-0.1));
  createButton(584, 0, 36, 32, '', () => changeVolume(0.1));
}

export function update(dt) {
  const speed = 5;

  // WASD movement
  if (key('KeyW') || key('ArrowUp')) player.z -= speed * dt;
  if (key('KeyS') || key('ArrowDown')) player.z += speed * dt;
  if (key('KeyA') || key('ArrowLeft')) player.x -= speed * dt;
  if (key('KeyD') || key('ArrowRight')) player.x += speed * dt;

  // Clamp to arena
  player.x = Math.max(-18, Math.min(18, player.x));
  player.z = Math.max(-18, Math.min(18, player.z));

  setPosition(playerMesh, player.x, player.y, player.z);
  setCameraPosition(player.x, player.y + 5, player.z + 8);
  setCameraTarget(player.x, player.y, player.z);

  // Volume: Q/E
  if (keyp('KeyQ')) changeVolume(-0.1);
  if (keyp('KeyE')) changeVolume(0.1);

  // Sound trigger keys 1-5
  updateCooldowns(sfxCDs, dt);
  updateCooldown(spawnCD, dt);
  PRESETS.forEach(({ key: k }, i) => {
    if (keyp(k)) playPreset(i);
  });
  padGlow = padGlow.map(g => Math.max(0, g - dt * 3));
  updateAllButtons();

  // B key: spawn emitter at player position
  if (keyp('KeyB')) spawnEmitter();

  // Animate emitter pulse and trigger proximity sfx
  emitters.forEach(e => {
    e.pulse += dt * 2;
    const s = 1 + Math.sin(e.pulse) * 0.15;
    setScale(e.mesh, s, s, s);

    // Proximity sound: if player steps close, play a soft tone
    const dist = Math.hypot(player.x - e.x, player.z - e.z);
    if (dist < 1.5 && typeof sfx === 'function') {
      sfx({ wave: 'sine', freq: 880, dur: 0.05 });
    }
  });
}

function spawnEmitter() {
  if (emitters.length >= 5 || !useCooldown(spawnCD)) return;
  const color = EMITTER_COLORS[emitters.length % EMITTER_COLORS.length];
  const mesh = createSphere(0.5, color, [player.x, 1.5, player.z], 24, {
    material: 'holographic',
    emissive: color,
    emissiveIntensity: 0.6,
  });
  emitters.push({ mesh, x: player.x, z: player.z, color, pulse: Math.random() * Math.PI * 2 });
  padGlow[5] = 1;
  if (typeof sfx === 'function') sfx({ wave: 'sine', freq: 660, dur: 0.2, sweep: 220 });
}

// Pad positions along the top of the 640x360 screen
const PAD_W = 100;
const padX = i => 10 + i * (PAD_W + 4);

function changeVolume(step) {
  volume = Math.max(0, Math.min(1, volume + step));
  if (typeof setVolume === 'function') setVolume(volume);
}

function playPreset(i) {
  const { key: k, opts } = PRESETS[i];
  if (!useCooldown(sfxCDs[k])) return;
  padGlow[i] = 1;
  if (typeof sfx === 'function') sfx(opts);
}

function drawPad(i, cap, label, color, glow) {
  const x = padX(i);
  const [r, g, b] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const lit = 0.16 + glow * 0.6;
  rect(x, 40, PAD_W, 36, rgba8(r * lit + 8, g * lit + 8, b * lit + 14, 235), true);
  rect(x, 40, PAD_W, 2 + ((glow * 4) | 0), rgba8(r, g, b, 255), true);
  print(cap, x + 8, 51, rgba8(255, 255, 255, 255), 2);
  print(label, x + 26, 55, rgba8(226, 232, 245, 255));
}

export function draw() {
  // Title and volume
  rect(0, 0, 640, 32, rgba8(8, 10, 24, 225), true);
  print('AUDIO LAB', 10, 9, 0xffffff, 2);
  print('Walk close to an emitter to hear it', 130, 13, 0x9aa8c8);
  print('VOL', 428, 13, 0x9aa8c8);
  for (let i = 0; i < 10; i++) {
    const on = i < Math.round(volume * 10);
    rect(482 + i * 10, 22 - i, 7, 4 + i, on ? 0x50e08c : 0x26304a, true);
  }
  print('Q', 462, 13, 0xffffff);
  print('E', 592, 13, 0xffffff);

  // Sound pads: number keys, click or tap
  PRESETS.forEach(({ label }, i) =>
    drawPad(i, String(i + 1), label.slice(3), EMITTER_COLORS[i], padGlow[i])
  );
  drawPad(5, 'B', emitters.length < 5 ? 'Add emitter' : 'All placed', 0xc8d4ff, padGlow[5]);

  // Emitters and how far away they are
  if (emitters.length) {
    rect(10, 86, 150, 12 + emitters.length * 16, rgba8(8, 10, 24, 200), true);
    emitters.forEach((e, i) => {
      const dist = Math.hypot(player.x - e.x, player.z - e.z);
      const y = 93 + i * 16;
      rect(18, y, 7, 7, e.color, true);
      print(`${dist.toFixed(1)}m`, 32, y, 0xdfe6f5);
      rect(74, y + 2, 76, 3, 0x26304a, true);
      rect(74, y + 2, Math.max(2, 76 * Math.max(0, 1 - dist / 20)), 3, e.color, true);
    });
  }

  print('WASD or arrows to walk', 10, 344, 0xc4cee4);
}
