// tween-logo — staggered logo reveal sequence using tween.js
// Shows: createTween (nova-style on stage nodes), easeInOutBack stagger,
//        easeOutElastic, chain tweens with onComplete, screen flash

const { print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { addChild, createContainer, createGraphicsNode, drawStage } = nova64.ui;
const { createTween, updateTweens } = nova64.tween;

let W = 640,
  H = 360;

const LETTERS = ['N', 'O', 'V', 'A', '6', '4'];
const LETTER_COLORS = [0xff4466, 0xff8844, 0xffcc44, 0x44ff88, 0x44aaff, 0xaa44ff];

const STEP = 88; // space between letters
let nodes = [];
let flashAlpha = 0;
let root;
let time = 0;
let phase = 0; // 0=in, 1=idle, 2=out
let phaseTimer = 0;

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  root = createContainer();
  nodes = [];

  const totalW = LETTERS.length * STEP;
  const startX = (W - totalW) / 2 + STEP / 2;

  LETTERS.forEach((ch, i) => {
    const node = createGraphicsNode(ctx => {
      ctx.save();
      // Glow
      ctx.shadowColor = `#${LETTER_COLORS[i].toString(16).padStart(6, '0')}`;
      ctx.shadowBlur = 30;
      ctx.font = '900 96px sans-serif';
      ctx.fillStyle = `#${LETTER_COLORS[i].toString(16).padStart(6, '0')}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, 0, 0);

      // Outline
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeText(ch, 0, 0);
      ctx.restore();
    });

    node.x = startX + i * STEP;
    node.y = H / 2 - 24;
    node.alpha = 0;
    node.scaleX = 0.1;
    node.scaleY = 0.1;

    addChild(root, node);
    nodes.push(node);
  });

  // Stagger launch: each letter drops in with easeOutElastic
  nodes.forEach((node, i) => {
    setTimeout(
      () => {
        createTween(node, { alpha: 1, scaleX: 1, scaleY: 1 }, 0.65, {
          ease: 'easeOutElastic',
        });
        if (i === nodes.length - 1) {
          // Flash on last letter
          setTimeout(() => {
            flashAlpha = 1.0;
          }, 650);
        }
      },
      i * 100 + 200
    );
  });
}

export function update(dt) {
  time += dt;
  phaseTimer += dt;
  updateTweens(dt);

  // Decay screen flash
  flashAlpha = Math.max(0, flashAlpha - dt * 3.5);

  // Auto restart sequence every 4 seconds
  if (phaseTimer > 4) {
    phaseTimer = 0;
    // Fly all letters off-screen then reset
    nodes.forEach((node, i) => {
      setTimeout(() => {
        createTween(node, { y: -60, alpha: 0 }, 0.45, { ease: 'easeInBack' });
      }, i * 60);
    });
    setTimeout(
      () => {
        nodes.forEach((node, i) => {
          const totalW = nodes.length * STEP;
          const startX = (W - totalW) / 2 + STEP / 2;
          node.x = startX + i * STEP;
          node.y = H / 2 + 80;
          node.alpha = 0;
          node.scaleX = 0.1;
          node.scaleY = 0.1;
          setTimeout(() => {
            createTween(node, { alpha: 1, y: H / 2 - 24, scaleX: 1, scaleY: 1 }, 0.6, {
              ease: 'easeOutElastic',
            });
          }, i * 100);
        });
      },
      nodes.length * 60 + 500
    );
  }
}

export function draw() {
  // Flash: the backdrop itself brightens, so the letters stay readable
  const glow = Math.round(flashAlpha * 120);
  for (let y = 0; y < H; y += 6) {
    const d = Math.abs(y - H / 2) / (H / 2);
    const v = 1 - d * d;
    rectfill(
      0,
      y,
      W,
      6,
      ((8 + v * 22 + glow) << 16) | ((8 + v * 10 + glow) << 8) | (20 + v * 44 + glow)
    );
  }

  // Drifting stars
  for (let i = 0; i < 90; i++) {
    const sx = (i * 137 + time * (4 + (i % 5) * 4)) % W;
    const sy = (i * 91 + 3) % H;
    const c = Math.floor((0.4 + 0.6 * Math.abs(Math.sin(time * 1.8 + i * 0.7))) * 220);
    const size = i % 9 === 0 ? 2 : 1;
    rectfill(sx, sy, size, size, (c << 16) | (c << 8) | Math.min(255, c + 30));
  }

  // The stripes under the logo spread out as the last letter lands
  const reveal = Math.max(0, Math.min(1, nodes[nodes.length - 1]?.alpha ?? 0));
  LETTER_COLORS.forEach((c, i) => {
    const w = reveal * (420 - i * 36);
    rectfill((W - w) / 2, H / 2 + 44 + i * 4, w, 2, c);
  });

  drawStage(root);

  if (reveal > 0.5) {
    const v = Math.floor((reveal - 0.5) * 2 * 235);
    const tag = 'ULTIMATE 3D FANTASY CONSOLE';
    print(tag, (W - tag.length * 12) / 2, H / 2 + 82, (v << 16) | (v << 8) | v, 2);
  }
  print('Tweened letters: easeOutElastic in, easeInBack out', 16, H - 20, 0x8c98c0);
}
