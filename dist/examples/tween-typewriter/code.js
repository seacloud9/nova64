// tween-typewriter — Text reveal typewriter effect with cursor blink
// Shows: hype-style createTween (scalar), easeLinear, onUpdate callback,
//        createContainer, createTextNode, tweenTo, cursor animation

const { line, print, rectfill, screenHeight, screenWidth } = nova64.draw;
const { addChild, createContainer, createTextNode, drawStage } = nova64.ui;
const { createTween } = nova64.tween;
const { t } = nova64.data;

let W = 640,
  H = 360;

const LINES = [
  { text: 'NOVA64 CONSOLE ONLINE', color: 0x44ff88, delay: 0.2 },
  { text: '> LOADING KERNEL v3.14...', color: 0xaaddff, delay: 0.5 },
  { text: '> INITIALIZING GPU BACKEND', color: 0xaaddff, delay: 1.2 },
  { text: '> MOUNTING CART FILESYSTEM', color: 0xaaddff, delay: 1.9 },
  { text: '', color: 0, delay: 2.4 },
  { text: 'ALL SYSTEMS NOMINAL.', color: 0xffcc44, delay: 2.8 },
  { text: 'INSERT CARTRIDGE OR', color: 0xffffff, delay: 3.4 },
  { text: 'PRESS START', color: 0xff4466, delay: 4.0 },
];
const CHAR_SPEED = 22; // chars/sec

let root;
let lineNodes = [];
let lineTweens = [];
let displayTexts = [];
let time = 0;
let cursorBlink = 0;
let showCursor = true;

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  root = createContainer();
  lineNodes = [];
  lineTweens = [];
  displayTexts = LINES.map(() => '');

  LINES.forEach((line, i) => {
    // Text node starts empty
    const tn = createTextNode('', {
      font: 'bold 20px monospace',
      fill: `#${line.color.toString(16).padStart(6, '0')}`,
      align: 'left',
    });
    tn.x = 40;
    tn.y = 74 + i * 30;
    tn.alpha = 0;
    addChild(root, tn);
    lineNodes.push(tn);
  });

  // Schedule each line's typewriter tween
  LINES.forEach((line, i) => {
    if (!line.text) {
      lineNodes[i].alpha = 1; // blank line, instantly visible (empty)
      return;
    }
    const chars = line.text.length;
    const dur = chars / CHAR_SPEED;

    // After delay, reveal text progressively
    setTimeout(() => {
      lineNodes[i].alpha = 1;
      const tw = createTween({
        from: 0,
        to: chars,
        duration: dur,
        ease: 'linear',
        loop: 'none',
        onUpdate(v) {
          lineNodes[i].text = line.text.slice(0, Math.ceil(v));
        },
        onComplete() {
          lineNodes[i].text = line.text;
        },
      });
      tw.play();
      lineTweens.push(tw);
    }, line.delay * 1000);
  });
}

export function update(dt) {
  time += dt;

  // Advance hype-style tweens manually
  for (const tw of lineTweens) {
    if (!tw.done) tw.tick(dt);
  }

  // Cursor blink
  cursorBlink += dt;
  if (cursorBlink > 0.5) {
    cursorBlink = 0;
    showCursor = !showCursor;
  }
}

export function draw() {
  // A phosphor tube: brighter in the middle, with dark gaps between the lines
  for (let y = 0; y < H; y += 3) {
    const v = 1 - Math.abs(y - H / 2) / H;
    rectfill(0, y, W, 2, ((6 * v) << 16) | ((34 * v) << 8) | (24 * v));
    rectfill(0, y + 2, W, 1, 0x020806);
  }

  // Title bar
  rectfill(0, 0, W, 36, 0x0f3a22);
  print('NOVA64 BOOT TERMINAL', 16, 11, 0x9dffc0, 2);

  drawStage(root);

  // Blinking cursor on last active line
  let lastActive = -1;
  for (let i = 0; i < LINES.length; i++) {
    if (lineNodes[i].alpha > 0 && LINES[i].text) lastActive = i;
  }
  if (showCursor && lastActive >= 0) {
    const ln = lineNodes[lastActive];
    const txt = ln.text ?? '';
    const cx = ln.x + txt.length * 12.04; // monospace: about 12 px per letter at 20 px
    rectfill(cx + 2, ln.y - 1, 11, 20, 0x44ff88);
  }

  // Bottom prompt
  const allDone =
    lineTweens.length >= LINES.filter(l => l.text).length && lineTweens.every(t => t.done);
  if (allDone) {
    const g = Math.floor(150 + 100 * Math.sin(time * 4));
    print('READY', W - 76, 11, (g << 8) | 0x40, 2);
  }
}
