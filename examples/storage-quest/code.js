// examples/storage-quest/code.js
// Demonstrates Nova64's persistent storage API.
// Collect gems to earn points, upgrade your ship, and watch everything
// persist across full page reloads via saveData/loadData.

const { print, rect, rgba8 } = nova64.draw;
const {
  createCube,
  createPlane,
  createSphere,
  getPosition,
  removeMesh,
  rotateMesh,
  setPosition,
  setSurface,
} = nova64.scene;
const { setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setAmbientLight, setFog, setLightDirection } =
  nova64.light;
const { enableBloom, enableFXAA, enableVignette, setToneMapping } = nova64.fx;
const { key, keyp } = nova64.input;
const { sfx } = nova64.audio;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { deleteData, loadData, saveData } = nova64.data;
const SAVE_KEY = 'storagequest';
const GEM_COLORS = [0xffdd00, 0x00ffaa, 0xff4488, 0x44aaff];
const UPGRADE_COST = [0, 50, 150, 400]; // cumulative cost per level (level 0 = start)

let state; // the persistent game state
let ship;
let gems = [];
let particles = [];
let upgradeFlash = 0;
let saveFlash = 0;

function defaultState() {
  return { score: 0, highScore: 0, level: 1, shipLevel: 0, totalGems: 0, runs: 0 };
}

function spawnGems(count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 3 + Math.random() * 6;
    const color = GEM_COLORS[(gems.length + i) % GEM_COLORS.length];
    gems.push({
      mesh: createSphere(0.25, color, [Math.cos(angle) * r, 0.5, Math.sin(angle) * r], 16, {
        material: 'holographic',
        emissive: color,
      }),
      x: Math.cos(angle) * r,
      z: Math.sin(angle) * r,
      spin: Math.random() * Math.PI * 2,
      color,
    });
  }
}

// The ship grows and changes colour with each upgrade
function buildShip(at) {
  if (ship) removeMesh(ship);
  const color = [0x2f9dff, 0x2fe0a8, 0xffb02e, 0xff5ab0][state.shipLevel % 4];
  const size = 1 + state.shipLevel * 0.3;
  ship = createCube(size, color, at || [0, 0.6, 0], { material: 'metallic', emissive: 0x002244 });
  setSurface?.(ship, 'hull', { color });
}

export function init() {
  ship = null;
  gems = [];
  particles = [];
  // Load persistent state or create fresh
  state = loadData(SAVE_KEY, defaultState());
  state.runs = (state.runs || 0) + 1;

  setCameraPosition(0, 12, 16);
  setCameraTarget(0, 0, 0);
  setAmbientLight(0x334466, 0.5);
  setLightDirection(0.4, 1, 0.6);
  const sky = createHDRSkybox?.('/assets/sky/hdr/qwantani_dusk_2_puresky_1k.hdr', {
    sunLight: true,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x1a1a40, 0xd08a6a));
  else createGradientSkybox?.(0x1a1a40, 0xd08a6a);
  setFog(0x8a7a8a, 25, 70);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.5, 0.4, 1.5);
  enableFXAA?.();
  enableVignette?.(0.5, 0.9);

  // Ground: an old sandstone courtyard
  const ground = createPlane(30, 30, 0x8a7a64, [0, 0, 0]);
  rotateMesh(ground, -Math.PI / 2, 0, 0);
  setSurface?.(ground, 'cobblestone', { color: 0x8a7a64, scale: 6 });

  buildShip([0, 0.6, 0]);
  clearButtons();
  createButton(196, 324, 156, 26, '', upgradeShip);
  createButton(360, 324, 90, 26, '', saveNow);

  spawnGems(5 + state.level * 2);
}

export function update(dt) {
  const speed = 4 + state.shipLevel * 0.8;
  let mx = 0,
    mz = 0;
  if (key('KeyW') || key('ArrowUp')) mz -= speed * dt;
  if (key('KeyS') || key('ArrowDown')) mz += speed * dt;
  if (key('KeyA') || key('ArrowLeft')) mx -= speed * dt;
  if (key('KeyD') || key('ArrowRight')) mx += speed * dt;

  // Move ship — read position, apply delta, write back
  const [posX, posY, posZ] = getPosition(ship) || [0, 0, 0];
  const nx = Math.max(-13, Math.min(13, posX + mx));
  const nz = Math.max(-13, Math.min(13, posZ + mz));
  setPosition(ship, nx, posY, nz);
  rotateMesh(ship, 0, dt * 0.5, 0);

  // Gem spin and collection
  gems = gems.filter(g => {
    g.spin += dt * 1.2;
    rotateMesh(g.mesh, dt * 0.5, dt, 0);
    const dist = Math.hypot(nx - g.x, nz - g.z);
    if (dist < 1.0) {
      // Collect!
      removeMesh(g.mesh);
      state.score += 10 * state.level;
      state.totalGems++;
      if (state.score > state.highScore) state.highScore = state.score;
      sfx('coin');
      // Spawn particle burst
      for (let p = 0; p < 6; p++) {
        particles.push({
          x: g.x,
          y: 0.5,
          z: g.z,
          vx: (Math.random() - 0.5) * 4,
          vy: 1 + Math.random() * 2,
          vz: (Math.random() - 0.5) * 4,
          life: 0.6,
          color: g.color,
          mesh: createSphere(0.1, g.color, [g.x, 0.5, g.z], 4),
        });
      }
      return false;
    }
    return true;
  });

  // Auto-save and level up when all gems collected
  if (gems.length === 0) {
    state.level++;
    saveData(SAVE_KEY, state);
    saveFlash = 1.5;
    sfx('powerup');
    spawnGems(5 + state.level * 2);
  }

  // Particles
  particles = particles.filter(p => {
    p.vy -= 3 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= dt;
    setPosition(p.mesh, p.x, p.y, p.z);
    if (p.life <= 0) {
      removeMesh(p.mesh);
      return false;
    }
    return true;
  });

  if (keyp('KeyU')) upgradeShip();
  if (keyp('Enter')) saveNow();
  updateAllButtons();

  // Reset save (press R + Shift together)
  if (key('ShiftLeft') && keyp('KeyR')) {
    deleteData(SAVE_KEY);
    state = defaultState();
    buildShip(getPosition(ship));
    saveFlash = 1.5;
    sfx('error');
  }

  upgradeFlash = Math.max(0, upgradeFlash - dt);
  saveFlash = Math.max(0, saveFlash - dt);
}

const PANEL = rgba8(14, 10, 32, 215);

function upgradeShip() {
  if (state.shipLevel >= 3) return;
  const cost = UPGRADE_COST[state.shipLevel + 1];
  if (state.score < cost) return;
  state.score -= cost;
  state.shipLevel++;
  saveData(SAVE_KEY, state);
  buildShip(getPosition(ship));
  saveFlash = 1.5;
  upgradeFlash = 2;
  sfx('powerup');
}

function saveNow() {
  saveData(SAVE_KEY, state);
  saveFlash = 1.5;
  sfx('confirm');
}

export function draw() {
  // Score, level and what is left to collect
  rect(12, 12, 176, 78, PANEL, true);
  rect(12, 12, 3, 78, 0xffc24a, true);
  print('SCORE', 26, 22, 0xffc24a);
  print(`${state.score}`, 26, 34, 0xffffff, 3);
  print(`BEST ${state.highScore}`, 26, 64, 0xb9b2d4);
  print(`LEVEL ${state.level}`, 26, 76, 0xb9b2d4);
  for (let i = 0; i < gems.length; i++) {
    rect(100 + (i % 9) * 9, 64 + Math.floor(i / 9) * 9, 6, 6, gems[i].color, true);
  }

  // What storage remembers between visits
  rect(452, 12, 176, 78, PANEL, true);
  rect(452, 12, 3, 78, 0x54c8ff, true);
  print('KEPT IN STORAGE', 466, 22, 0x54c8ff);
  print(`Visits      ${state.runs}`, 466, 38, 0xe6e2f4);
  print(`Gems found  ${state.totalGems}`, 466, 52, 0xe6e2f4);
  print(`Ship level  ${state.shipLevel + 1} of 4`, 466, 66, 0xe6e2f4);

  // Upgrade and save: keys, click or tap
  const maxed = state.shipLevel >= 3;
  const cost = maxed ? 0 : UPGRADE_COST[state.shipLevel + 1];
  const ready = !maxed && state.score >= cost;
  rect(196, 324, 156, 26, ready ? 0xffc24a : PANEL, true);
  print(
    maxed ? 'SHIP AT FULL POWER' : `U  UPGRADE FOR ${cost}`,
    206,
    333,
    ready ? 0x281a00 : 0xb9b2d4
  );
  rect(360, 324, 90, 26, saveFlash > 0 ? 0x4ce08c : PANEL, true);
  print(saveFlash > 0 ? 'SAVED' : 'ENTER  SAVE', 372, 333, saveFlash > 0 ? 0x06200f : 0xe6e2f4);

  if (upgradeFlash > 0) {
    rect(210, 104, 220, 28, 0xffc24a, true);
    print('SHIP UPGRADED', 242, 111, 0x281a00, 2);
  }
  print('WASD or arrows to fly', 12, 344, 0xffffff);
  print('Shift+R clears the save', 490, 344, 0xffffff);
}
