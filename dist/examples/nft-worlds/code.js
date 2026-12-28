// ─── NFT Worlds — Seed-Generated Voxel Worlds ─────────────────────────
// Enter any token ID, hash, or text to generate a unique deterministic world.
// Same seed = same world, always.

const { print, rect } = nova64.draw;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { key } = nova64.input;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { updateVoxelWorld } = nova64.voxel;
const WORLD_SCHEMA = {
  biome: {
    values: ['forest', 'desert', 'tundra', 'ocean', 'mushroom', 'crystal', 'volcanic', 'floating'],
    weights: [3, 2, 2, 2, 1, 1, 1, 1],
  },
  density: { type: 'float', min: 0.3, max: 1.0 },
  treeFrequency: { type: 'float', min: 0.01, max: 0.08 },
  hillScale: { type: 'float', min: 8, max: 40 },
  hillHeight: { type: 'float', min: 5, max: 25 },
  caveDepth: { type: 'float', min: 0.3, max: 0.7 },
  oreRichness: { type: 'float', min: 0.005, max: 0.04 },
  waterLevel: { type: 'int', min: 25, max: 45 },
  palette: { values: ['warm', 'cool', 'neon', 'earth', 'mono', 'pastel', 'dark', 'vivid'] },
  timeOfDay: { values: ['dawn', 'noon', 'dusk', 'night'], weights: [2, 3, 2, 1] },
  features: { type: 'int', min: 1, max: 5 },
};

const BIOME_COLORS = {
  forest: { grass: 0x3a8c3f, dirt: 0x8b5e3c, stone: 0x808080, accent: 0x2d6a2d },
  desert: { grass: 0xd4a844, dirt: 0xc4943c, stone: 0xb8a080, accent: 0xe8c060 },
  tundra: { grass: 0xc8d8d8, dirt: 0x9aaa9a, stone: 0xa0a8b0, accent: 0xe0f0ff },
  ocean: { grass: 0x408060, dirt: 0x6a8a6a, stone: 0x607070, accent: 0x4488cc },
  mushroom: { grass: 0x6a3a6a, dirt: 0x8b4a6a, stone: 0x705878, accent: 0xcc44cc },
  crystal: { grass: 0x40a0b0, dirt: 0x508090, stone: 0x607888, accent: 0x44ddff },
  volcanic: { grass: 0x4a3a3a, dirt: 0x3a2a2a, stone: 0x5a4848, accent: 0xff4400 },
  floating: { grass: 0x60b060, dirt: 0x7a6a50, stone: 0x888888, accent: 0xaaddff },
};

// Each time of day gets a matching HDR sky; fog colours sit on its horizon.
const TIME_LIGHT = {
  dawn: {
    ambient: 0x443355,
    fog: 0xc8a890,
    dayTime: 0.25,
    hdr: ['kloofendal_misty_morning_puresky_1k', 0.9],
  },
  noon: {
    ambient: 0x8899aa,
    fog: 0xb4c8da,
    dayTime: 0.5,
    hdr: ['kloofendal_48d_partly_cloudy_puresky_1k', 1],
  },
  dusk: {
    ambient: 0x553344,
    fog: 0xc08a62,
    dayTime: 0.75,
    hdr: ['belfast_sunset_puresky_1k', 0.8],
  },
  night: {
    ambient: 0x111122,
    fog: 0x1a2232,
    dayTime: 0.0,
    hdr: ['qwantani_night_puresky_1k', 0.2],
  },
};

let currentSeed = '';
let currentTraits = null;
let currentRNG = null;
let seedInput = '';
let inputActive = true;
let showMetadata = false;
let metadataJSON = '';
let worldGenerated = false;
let cursorBlink = 0;
let orbit = 0.8;
let lift = 26;
let groundY = 40;

// Preset seeds for quick browsing
const PRESETS = [
  '0xd3adb33f1234567890abcdef',
  '42',
  'nova64',
  '0xBAADF00DCAFE',
  'hello world',
  '0x7777777777777777',
  'ethereum',
  '1337',
];
let presetIdx = 0;

export function init() {
  seedInput = PRESETS[0];
  inputActive = true;
  worldGenerated = false;
  showMetadata = false;
  setupButtons();
}

export function update(dt) {
  cursorBlink += dt;

  if (!showMetadata && updateAllButtons()) return;

  if (showMetadata) {
    if (nova64.input.keyp('Escape') || nova64.input.keyp('KeyM')) {
      showMetadata = false;
    }
    return;
  }

  if (inputActive) {
    // Handle typing
    for (let i = 48; i <= 57; i++) {
      if (nova64.input.keyp('Digit' + String.fromCharCode(i))) seedInput += String.fromCharCode(i);
    }
    for (let i = 65; i <= 90; i++) {
      const code = 'Key' + String.fromCharCode(i);
      if (nova64.input.keyp(code)) {
        seedInput +=
          nova64.input.key('ShiftLeft') || nova64.input.key('ShiftRight')
            ? String.fromCharCode(i)
            : String.fromCharCode(i + 32);
      }
    }
    if (nova64.input.keyp('Space')) seedInput += ' ';
    if (nova64.input.keyp('Minus')) seedInput += '-';
    if (nova64.input.keyp('Equal')) seedInput += '=';
    if (nova64.input.keyp('Period')) seedInput += '.';
    if (nova64.input.keyp('Slash')) seedInput += '/';
    if (nova64.input.keyp('Backspace') && seedInput.length > 0) {
      seedInput = seedInput.slice(0, -1);
    }

    // Enter to generate
    if (nova64.input.keyp('Enter')) enterWorld();

    // Tab to cycle presets
    if (nova64.input.keyp('Tab')) {
      presetIdx = (presetIdx + 1) % PRESETS.length;
      seedInput = PRESETS[presetIdx];
    }

    return;
  }

  // World navigation
  if (nova64.input.keyp('Escape')) {
    leaveWorld();
    return;
  }
  if (nova64.input.keyp('KeyM')) {
    metadataJSON = nova64.data.exportSeedMetadata(currentSeed, currentTraits, {
      name: `Nova64 World #${nova64.data.createSeedFromHash(currentSeed)}`,
      description: `Procedurally generated voxel world from seed "${currentSeed}"`,
      collection: 'Nova64 NFT Worlds',
    });
    showMetadata = true;
    console.log('📋 NFT Metadata:\n' + metadataJSON);
  }

  // Brackets step through the presets
  if (nova64.input.keyp('BracketRight')) browse(1);
  if (nova64.input.keyp('BracketLeft')) browse(-1);

  // Circle the island; left and right steer, up and down climb
  const turn = (key('ArrowRight') ? 1 : 0) - (key('ArrowLeft') ? 1 : 0);
  const climb = (key('ArrowUp') ? 1 : 0) - (key('ArrowDown') ? 1 : 0);
  orbit += dt * (turn ? turn * 0.9 : 0.12);
  lift = Math.max(8, Math.min(60, lift + climb * dt * 20));
  const x = Math.cos(orbit) * 44;
  const z = Math.sin(orbit) * 44;
  setCameraPosition(x, groundY + lift, z);
  setCameraTarget(0, groundY + 2, 0);
  updateVoxelWorld(0, groundY, 0);
}

function generateWorld(seed) {
  currentSeed = seed;
  const numericSeed = typeof seed === 'number' ? seed : nova64.data.createSeedFromHash(seed);
  currentRNG = nova64.data.createSeedRNG(numericSeed);
  currentTraits = nova64.data.seedToTraits(numericSeed, WORLD_SCHEMA);

  // Reset and configure world
  nova64.voxel.resetVoxelWorld();
  nova64.scene.clearScene();

  const traits = currentTraits;
  const biomeColors = BIOME_COLORS[traits.biome] || BIOME_COLORS.forest;
  const timeLight = TIME_LIGHT[traits.timeOfDay] || TIME_LIGHT.noon;

  nova64.voxel.configureVoxelWorld({
    seed: numericSeed,
    renderDistance: 4,
    chunkSize: 16,
    worldHeight: 128,
  });

  // Apply time of day
  nova64.voxel.setVoxelDayTime(timeLight.dayTime);
  nova64.light.setAmbientLight(timeLight.ambient);
  nova64.light.setFog(timeLight.fog, 60, 130);
  nova64.fx.setToneMapping?.('aces', 1.1);
  const [hdr, intensity] = timeLight.hdr;
  const sky = nova64.light.createHDRSkybox?.(`/assets/sky/hdr/${hdr}.hdr`, { intensity });
  if (sky?.catch)
    sky.catch(() => nova64.light.createGradientSkybox?.(timeLight.fog, timeLight.ambient));

  // The camera circles above the middle of the world
  nova64.voxel.updateVoxelWorld(0, 40, 0);
  groundY = Math.max(traits.waterLevel, nova64.voxel.getVoxelHighestBlock?.(0, 0) || 40);
  lift = 26;

  worldGenerated = true;
  seedInput = String(seed);
}

export function draw() {
  if (showMetadata) {
    drawMetadataOverlay();
    return;
  }

  if (inputActive) {
    drawSeedInput();
    return;
  }

  drawWorldHUD();
}

// Everything on the seed screen can be tapped as well as typed
const GO = [430, 110, 120, 30];
const presetBox = i => [90 + (i % 2) * 232, 184 + Math.floor(i / 2) * 32, 224, 26];

function setupButtons() {
  clearButtons();
  if (inputActive) {
    createButton(...GO, '', enterWorld);
    PRESETS.forEach((seed, i) =>
      createButton(...presetBox(i), '', () => {
        presetIdx = i;
        seedInput = seed;
        enterWorld();
      })
    );
  } else {
    createButton(8, 326, 110, 34, '', leaveWorld);
    createButton(124, 326, 110, 34, '', () => browse(1));
  }
}

function enterWorld() {
  if (!seedInput) return;
  generateWorld(seedInput);
  inputActive = false;
  setupButtons();
}

function leaveWorld() {
  inputActive = true;
  worldGenerated = false;
  nova64.voxel.resetVoxelWorld();
  nova64.scene.clearScene();
  setupButtons();
}

function browse(step) {
  presetIdx = (presetIdx + step + PRESETS.length) % PRESETS.length;
  generateWorld(PRESETS[presetIdx]);
}

function drawSeedInput() {
  // Night gradient with a skyline of blocks that changes with the seed
  for (let y = 0; y < 360; y += 6) {
    const t = y / 360;
    rect(0, y, 640, 6, ((10 + t * 20) << 16) | ((14 + t * 34) << 8) | (38 + t * 50), true);
  }
  const rng = nova64.data.createSeedRNG(nova64.data.createSeedFromHash(seedInput || '0'));
  const hue = [0x2c7a68, 0x7a4a8c, 0x9a6a34, 0x34689a][rng.range(0, 3)];
  let height = 2;
  for (let x = 0; x < 640; x += 16) {
    height = Math.max(1, Math.min(6, height + rng.range(-1, 1)));
    for (let k = 0; k < height; k++) {
      const top = k === height - 1;
      rect(x, 344 - k * 16, 15, 15, top ? hue : (hue >> 1) & 0x7f7f7f, true);
    }
  }

  print('NFT WORLDS', 90, 34, 0xffffff, 4);
  print('Type any word or number. The same seed always builds the same world.', 90, 76, 0xb4c6e8);

  rect(90, 110, 334, 30, 0x0a1020, true);
  rect(90, 138, 334, 2, 0x54e0c0, true);
  print(seedInput.slice(-25), 100, 118, 0x9dffe0, 2);
  if (Math.floor(cursorBlink * 2) % 2 === 0) {
    rect(100 + Math.min(25, seedInput.length) * 12, 116, 9, 18, 0x54e0c0, true);
  }
  rect(...GO, 0x54e0c0, true);
  print('ENTER  BUILD', GO[0] + 24, GO[1] + 12, 0x04201a);

  print('OR START FROM ONE OF THESE (TAB)', 90, 166, 0xb4c6e8);
  PRESETS.forEach((seed, i) => {
    const [x, y, w, h] = presetBox(i);
    const on = i === presetIdx;
    rect(x, y, w, h, on ? 0x25507a : 0x141f3a, true);
    if (on) rect(x, y, 3, h, 0x54e0c0, true);
    print(seed, x + 14, y + 9, on ? 0xffffff : 0xb4c6e8);
  });
}

function drawWorldHUD() {
  if (!currentTraits) return;
  const t = currentTraits;
  const panel = nova64.draw.rgba8(10, 16, 32, 205);

  rect(0, 0, 640, 32, panel, true);
  print(t.biome.toUpperCase(), 12, 9, 0xffffff, 2);
  print(`SEED ${String(currentSeed).slice(0, 26)}`, 150, 13, 0x9dffe0);
  print(
    `${t.timeOfDay}   hills ${t.hillHeight.toFixed(0)}m   water ${t.waterLevel}   caves ${(t.caveDepth * 100).toFixed(0)}%`,
    372,
    13,
    0xd4e0f6
  );

  rect(8, 330, 110, 22, panel, true);
  print('ESC  NEW SEED', 20, 337, 0xffffff);
  rect(124, 330, 110, 22, panel, true);
  print(']  NEXT WORLD', 138, 337, 0xffffff);
  rect(476, 330, 156, 22, panel, true);
  print('ARROWS FLY   M METADATA', 484, 337, 0xd4e0f6);
}

function drawMetadataOverlay() {
  // Dark overlay
  nova64.draw.drawRect(30, 20, 580, 320, 0x0a0a1e);
  nova64.draw.drawRect(32, 22, 576, 316, 0x1a1a3e);

  nova64.draw.printCentered('NFT METADATA (ERC-721)', 32, 0x44ddff);
  nova64.draw.print('Press M or ESC to close', 40, 50, 0x555566);

  // Show JSON lines
  const lines = metadataJSON.split('\n');
  const maxLines = Math.min(lines.length, 18);
  for (let i = 0; i < maxLines; i++) {
    const line = lines[i];
    let color = 0xaaaaaa;
    if (line.includes('"name"') || line.includes('"trait_type"')) color = 0x44ddff;
    else if (line.includes('"value"')) color = 0x44ff44;
    else if (line.includes('"seed"')) color = 0xffaa44;
    nova64.draw.print(line.slice(0, 72), 44, 70 + i * 14, color);
  }
  if (lines.length > maxLines) {
    nova64.draw.print(
      '... (' + (lines.length - maxLines) + ' more lines — see console)',
      44,
      70 + maxLines * 14,
      0x555566
    );
  }
}
