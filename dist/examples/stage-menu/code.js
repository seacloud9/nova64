// stage-menu — Animated main menu with Stage display list + tweenTo slide-ins
// Shows: createContainer, createTextNode, createGraphicsNode, tweenTo,
//        easeOutBack stagger, addChild, createButton tap targets

const { print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { clearButtons, createButton, updateAllButtons } = nova64.ui;
const { keyp } = nova64.input;
const { addChild, createContainer, createGraphicsNode, createTextNode, drawStage, hitTest } =
  nova64.ui;
const { updateTweens } = nova64.tween;

let W = 640,
  H = 360;
const ITEMS = ['Start game', 'Options', 'Leaderboard', 'About'];
const COLORS = [0xffcc44, 0x44ffaa, 0xff88cc, 0x88aaff];
const ROW = 44;
const TOP = 142;

// What the panel on the right shows for each item
const PANELS = [
  ['WORLD 1', 'Neon Harbour', '', 'Lives      3', 'Continue   Saved', '', 'SPACE to launch'],
  ['SOUND AND PICTURE', '', 'Music      8 of 10', 'Effects    9 of 10', 'Scanlines  On'],
  [
    'BEST RUNS',
    '',
    '1  NOVA   128,400',
    '2  ORBIT   96,250',
    '3  PIXEL   81,900',
    '4  COMET   64,300',
  ],
  [
    'STAGE MENU',
    '',
    'Every line here is a',
    'node on the stage display',
    'list, moved by tweenTo.',
  ],
];

let root, cursor, panel, menuItems;
let selected = 0;
let launch = 0; // counts down after "Start game"
let time = 0;

const hex = c => `#${c.toString(16).padStart(6, '0')}`;

function select(i) {
  if (i === selected) return;
  selected = i;
  cursor.tweenTo({ y: TOP + i * ROW - 11 }, 0.22, { ease: 'easeOutCubic' });
  // The panel ducks out and comes back with the new page
  panel.alpha = 0;
  panel.x = 380;
  panel.tweenTo({ x: 350, alpha: 1 }, 0.3, { ease: 'easeOutCubic' });
}

function confirm() {
  if (selected === 0) launch = 1.6;
  cursor.scaleX = 1.06;
  cursor.tweenTo({ scaleX: 1 }, 0.3, { ease: 'easeOutBack' });
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  selected = 0;
  launch = 0;
  root = createContainer();

  const title = createTextNode('NOVA 64', {
    font: '900 64px sans-serif',
    fill: '#ffcc44',
    stroke: '#7a3a10',
    strokeWidth: 8,
  });
  title.x = 44;
  title.y = -80; // drops in from above
  addChild(root, title);
  title.tweenTo({ y: 34 }, 0.7, { ease: 'easeOutBack' });

  // The cursor sits behind the menu text
  cursor = createGraphicsNode(ctx => {
    ctx.fillStyle = '#26406e';
    ctx.beginPath();
    ctx.roundRect(0, 0, 264, 40, 6);
    ctx.fill();
    ctx.fillStyle = hex(COLORS[selected]);
    ctx.beginPath();
    ctx.roundRect(0, 0, 6, 40, 3);
    ctx.fill();
  });
  cursor.x = 44;
  cursor.y = TOP - 11;
  addChild(root, cursor);

  menuItems = ITEMS.map((text, i) => {
    const node = createTextNode(text, { font: 'bold 22px sans-serif' });
    node.x = -260;
    node.y = TOP + i * ROW;
    addChild(root, node);
    node.tweenTo({ x: 68 }, 0.55, { ease: 'easeOutBack', delay: 0.3 + i * 0.09 });
    return node;
  });

  panel = createGraphicsNode(ctx => {
    ctx.fillStyle = '#101b34';
    ctx.beginPath();
    ctx.roundRect(0, 0, 250, 172, 8);
    ctx.fill();
    ctx.textBaseline = 'top';
    PANELS[selected].forEach((text, i) => {
      ctx.font = i ? '15px monospace' : 'bold 15px sans-serif';
      ctx.fillStyle = i ? '#d8e2f8' : hex(COLORS[selected]);
      ctx.fillText(text, 18, 16 + i * 22);
    });
  });
  panel.x = 380;
  panel.y = TOP - 11;
  panel.alpha = 0;
  addChild(root, panel);
  panel.tweenTo({ x: 350, alpha: 1 }, 0.5, { ease: 'easeOutCubic', delay: 0.7 });

  clearButtons();
  ITEMS.forEach((_, i) =>
    createButton(44, TOP + i * ROW - 11, 264, 40, '', () => {
      select(i);
      confirm();
    })
  );
}

export function update(dt) {
  time += dt;
  launch = Math.max(0, launch - dt);
  updateTweens(dt);
  updateAllButtons();

  const step =
    (keyp('ArrowDown') || keyp('KeyS') ? 1 : 0) - (keyp('ArrowUp') || keyp('KeyW') ? 1 : 0);
  if (step) select((selected + step + ITEMS.length) % ITEMS.length);
  if (keyp('Space')) confirm();

  menuItems.forEach((node, i) => {
    node.fill = i === selected ? '#ffffff' : '#9db4dc';
  });
}

export function draw() {
  // Dusk gradient; it brightens for a moment when the game launches
  const boost = launch * 60;
  for (let y = 0; y < H; y += 6) {
    const t = y / H;
    const c = v => Math.min(255, v + boost) | 0;
    rectfill(0, y, W, 6, (c(14 + t * 44) << 16) | (c(20 + t * 16) << 8) | c(52 + t * 40));
  }
  // Stars stream past, much faster at launch
  for (let i = 0; i < 70; i++) {
    const depth = 1 + (i % 4);
    const x = W - ((i * 127 + time * depth * 14 + (launch ? (1.6 - launch) * depth * 500 : 0)) % W);
    const v = 60 + depth * 45;
    rectfill(
      x,
      (i * 83) % H,
      launch ? depth * 12 : depth > 3 ? 2 : 1,
      1,
      (v << 16) | (v << 8) | 0xf0
    );
  }

  drawStage(root);
  print('UP and DOWN to move, SPACE to choose, or tap', 44, H - 22, 0xb0bfe0);
}
