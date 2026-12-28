// Nova64 Screen Management System Demo
// Demonstrates the new screen management API for creating multi-screen games

const { cls, line, print, rgba8, rect } = nova64.draw;
const { createCube, destroyMesh, setPosition, setRotation, setSurface } = nova64.scene;
const { setCameraFOV, setCameraPosition, setCameraTarget } = nova64.camera;
const { createGradientSkybox, createHDRSkybox, setFog } = nova64.light;
const { enableBloom, enableFXAA, setToneMapping } = nova64.fx;
const { isKeyPressed, mousePressed, mouseX, mouseY } = nova64.input;
const { Screen, addScreen, centerY, startScreens, switchToScreen, drawTitleScreen } = nova64.ui;
const W = 640,
  H = 360;

export async function init() {
  console.log('🖥️ Nova64 Screen Management Demo');

  // Setup 3D scene
  cls(rgba8(0, 0, 0, 0));
  setCameraPosition(0, 5, 10);
  setCameraTarget(0, 0, 0);
  setCameraFOV(60);

  // HDR sky behind every screen, with fog to match its horizon
  const sky = createHDRSkybox?.('/assets/sky/hdr/belfast_sunset_puresky_1k.hdr', {
    sunLight: true,
  });
  if (sky?.catch) sky.catch(() => createGradientSkybox?.(0x2a3a5a, 0xb0b8c0));
  else createGradientSkybox?.(0x2a3a5a, 0xb0b8c0);
  setFog(0xc89a90, 20, 100);
  setToneMapping?.('aces', 1);
  nova64.scene.setDefaultMaterial?.('standard'); // plain primitives are PBR too
  enableBloom?.(0.3, 0.4, 3); // linear-HDR threshold: only the sun and speculars glow
  enableFXAA?.();

  // Register Menu Screen
  addScreen('menu', {
    enter() {
      console.log('📋 Menu Screen Active');
      this.selectedOption = 0;
      this.options = ['Start Game', 'Settings', 'Credits', 'Quit'];
      this.animTime = 0;
    },

    update(dt) {
      this.animTime += dt;

      if ((isKeyPressed('w') || isKeyPressed('ArrowUp')) && this.selectedOption > 0) {
        this.selectedOption--;
      }
      if (
        (isKeyPressed('s') || isKeyPressed('ArrowDown')) &&
        this.selectedOption < this.options.length - 1
      ) {
        this.selectedOption++;
      }

      // A click or tap picks the entry under it
      const hit = this.menu && mousePressed() ? this.menu.itemAt(mouseX(), mouseY()) : -1;
      if (hit >= 0) this.selectedOption = hit;

      if (hit >= 0 || isKeyPressed(' ') || isKeyPressed('Enter')) {
        switch (this.selectedOption) {
          case 0:
            switchToScreen('game', { level: 1 });
            break;
          case 1:
            switchToScreen('settings');
            break;
          case 2:
            switchToScreen('credits');
            break;
          case 3:
            console.log('Quit selected');
            break;
        }
      }
    },

    draw() {
      this.menu = drawTitleScreen({
        title: 'SCREENS',
        time: this.animTime,
        kicker: 'NOVA64 SCREEN MANAGER',
        tag: 'Each entry is its own screen with enter, update, draw and exit',
        items: this.options.map(option => option.toUpperCase()),
        selected: this.selectedOption,
        hints: [
          ['UP/DOWN', 'CHOOSE'],
          ['SPACE', 'SELECT'],
        ],
        top: [190, 255, 226],
        bottom: [20, 120, 130],
        accent: [110, 240, 190],
      });
    },
  });

  // Register Game Screen
  addScreen('game', {
    enter(data) {
      console.log('🎮 Game Screen Active');
      this.level = data.level || 1;
      this.score = 0;
      this.time = 0;
      this.cube = createCube(2, 0x44aaff, [0, 0, 0]);
      setSurface?.(this.cube, 'circuit', { color: 0x1a3a5a, emissive: 0x44aaff });
      this.rotation = 0;
    },

    update(dt) {
      this.time += dt;
      this.rotation += dt;
      this.score = Math.floor(this.time * 10);

      setRotation(this.cube, this.rotation, this.rotation * 0.7, 0);
      setPosition(this.cube, Math.sin(this.time) * 3, 0, 0);

      if (isKeyPressed('m')) {
        switchToScreen('menu');
      }

      if (this.time > 15) {
        switchToScreen('gameOver', {
          score: this.score,
          level: this.level,
        });
      }
    },

    draw() {
      rect(0, 0, W, 32, rgba8(18, 12, 32, 210), true);
      print(`SCORE ${this.score}`, 12, 9, rgba8(255, 255, 255), 2);
      print(`Level ${this.level}`, 236, 13, rgba8(255, 210, 150));
      print(`${Math.floor(this.time)}s`, 310, 13, rgba8(255, 210, 150));
      print('M for the menu', W - 98, 13, rgba8(214, 206, 230));

      // Crosshair
      const centerX = W / 2,
        centerY = H / 2;
      line(centerX - 8, centerY, centerX + 8, centerY, 0xffffff);
      line(centerX, centerY - 8, centerX, centerY + 8, 0xffffff);
    },

    exit() {
      if (this.cube) destroyMesh(this.cube);
    },
  });

  // Register Settings Screen
  addScreen('settings', {
    enter() {
      console.log('⚙️ Settings Screen Active');
      this.volume = 75;
      this.difficulty = 'Normal';
    },

    update(dt) {
      if (isKeyPressed('a') || isKeyPressed('ArrowLeft'))
        this.volume = Math.max(0, this.volume - 5);
      if (isKeyPressed('d') || isKeyPressed('ArrowRight'))
        this.volume = Math.min(100, this.volume + 5);

      if (isKeyPressed('m') || mousePressed()) {
        switchToScreen('menu');
      }
    },

    draw() {
      drawBackdrop('SETTINGS');
      print('VOLUME', 212, 150, rgba8(190, 255, 226));
      print(`${this.volume}`, 212, 166, rgba8(255, 255, 255), 3);
      rect(286, 174, 142, 8, rgba8(52, 44, 74, 255), true);
      rect(286, 174, Math.round(1.42 * this.volume), 8, rgba8(110, 240, 190, 255), true);
      print('LEFT and RIGHT to change', 212, 206, rgba8(214, 206, 230));
    },
  });

  // Register Credits Screen
  addScreen('credits', {
    enter() {
      console.log('📜 Credits Screen Active');
      this.scrollY = 240;
    },

    update(dt) {
      this.scrollY -= dt * 30;

      if (this.scrollY < -100) {
        this.scrollY = 240;
      }

      if (isKeyPressed('m') || mousePressed()) {
        switchToScreen('menu');
      }
    },

    draw() {
      const centerX = W / 2;
      drawBackdrop('CREDITS');
      const credits = [
        'NOVA64 SCREEN SYSTEM',
        '',
        'Programming: GitHub Copilot',
        'Framework: Nova64 v0.2.0',
        'Graphics: Three.js',
        '',
        'Built for retro gaming!',
      ];

      credits.forEach((line, i) => {
        const y = this.scrollY + i * 25;
        if (y > 92 && y < 300) {
          const color = line === '' ? 0 : rgba8(200, 200, 255);
          if (color !== 0) {
            print(line, centerX - line.length * 3, y, color);
          }
        }
      });
    },
  });

  // Register Game Over Screen
  addScreen('gameOver', {
    enter(data) {
      console.log('💀 Game Over Screen Active');
      this.data = data;
      this.animTime = 0;
    },

    update(dt) {
      this.animTime += dt;

      if (isKeyPressed('m') || isKeyPressed(' ') || mousePressed()) {
        switchToScreen('menu');
      }

      if (isKeyPressed('r')) {
        switchToScreen('game', { level: this.data.level });
      }
    },

    draw() {
      drawBackdrop('GAME OVER');
      print('SCORE', 212, 150, rgba8(190, 255, 226));
      print(`${this.data.score}`, 212, 166, rgba8(255, 255, 255), 4);
      print('R to play again', 212, 216, rgba8(214, 206, 230));
    },
  });

  // Start with menu
  startScreens('menu');
  console.log('✅ Screen System Ready!');
}

export function update(dt) {
  // Screen manager handles updates automatically
}

// The panel behind every page that is mostly text
function drawBackdrop(title) {
  rect(180, 0, 280, H, rgba8(18, 12, 32, 215), true);
  rect(180, 0, 3, H, rgba8(110, 240, 190, 255), true);
  print(title, 212, 56, rgba8(255, 255, 255), 3);
  print('M or tap for the menu', 212, H - 30, rgba8(214, 206, 230));
}

export function draw() {
  cls(rgba8(0, 0, 0, 0)); // transparent: the sky and 3D scene show through each screen
  // Screen manager handles drawing automatically
}
