// stage-cards — playing card flip animation using Stage display list
// Shows: createContainer, createGraphicsNode, tweenTo, easeInOutBack, BM.ADD

const { BM, print, screenHeight, screenWidth, rectfill } = nova64.draw;
const {
  addChild,
  createContainer,
  createGraphicsNode,
  drawStage,
  clearButtons,
  createButton,
  updateAllButtons,
} = nova64.ui;
const { keyp } = nova64.input;
const { updateTweens } = nova64.tween;

let W = 640,
  H = 360;
const CARD_W = 62,
  CARD_H = 88;
const GAP = 10;
const SUITS = ['♠', '♥', '♦', '♣'];
const SUIT_COLORS = [0x1a2036, 0xd8263c, 0xd8263c, 0x1a2036]; // spades and clubs are dark
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

let root;
let cards;

function _makeCard(value, suit, suitColor, cx, cy) {
  // Each card: a graphics node that draws itself based on node.flip (0=face-down, 1=face-up)
  const node = createGraphicsNode((ctx, n) => {
    const w = CARD_W * Math.abs(n.flip || 0);
    if (w < 2) return;

    // The stage has already moved to the node's x and y
    ctx.save();

    // Card shadow
    ctx.shadowColor = '#0008';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;

    // Card face or back depending on flip direction
    const faceUp = (n.flip || 0) >= 0;
    const h = CARD_H;

    ctx.fillStyle = faceUp ? '#fffdf2' : '#223f9a';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 6);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Everything printed on the card narrows with it as it turns
    ctx.scale(w / CARD_W, 1);
    if (faceUp) {
      const ink = `#${suitColor.toString(16).padStart(6, '0')}`;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '38px serif';
      ctx.fillText(suit, 0, 3);
      for (const turn of [0, Math.PI]) {
        ctx.save();
        ctx.rotate(turn);
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(value, -CARD_W / 2 + 13, -h / 2 + 14);
        ctx.restore();
      }
    } else {
      ctx.strokeStyle = '#f4d58a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-CARD_W / 2 + 5, -h / 2 + 5, CARD_W - 10, h - 10, 3);
      ctx.stroke();
      ctx.clip();
      ctx.strokeStyle = '#6f8fe6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let d = -80; d <= 80; d += 10) {
        ctx.moveTo(d - 50, -50);
        ctx.lineTo(d + 50, 50);
        ctx.moveTo(d + 50, -50);
        ctx.lineTo(d - 50, 50);
      }
      ctx.stroke();
    }
    ctx.restore();
  });
  node.x = cx;
  node.y = cy;
  node.flip = -1; // start face-down
  return node;
}

const COLS = 8;
const ROWS = 2;
const ROUND = 6; // seconds before the cards turn over and are dealt again
let round = 0;

function deal() {
  round = 0;
  root = createContainer();
  cards = [];
  const deck = SUITS.flatMap((suit, s) => VALUES.map(value => [value, suit, SUIT_COLORS[s]]));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const startX = W / 2 - ((COLS - 1) * (CARD_W + GAP)) / 2;
  const startY = H / 2 - ((ROWS - 1) * (CARD_H + GAP)) / 2 + 12;
  for (let i = 0; i < COLS * ROWS; i++) {
    // Cards fly out of the deck, then turn over one after another
    const node = _makeCard(...deck[i], W / 2, H + CARD_H);
    const x = startX + (i % COLS) * (CARD_W + GAP);
    const y = startY + Math.floor(i / COLS) * (CARD_H + GAP);
    addChild(root, node);
    cards.push(node);
    node.tweenTo({ x, y }, 0.5, { ease: 'easeOutCubic', delay: i * 0.05 });
    node.tweenTo({ flip: 1 }, 0.6, { ease: 'inOutBack', delay: 0.7 + i * 0.09 });
  }
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  clearButtons();
  createButton(0, 0, W, H, '', deal);
  deal();
}

export function update(dt) {
  round += dt;
  if (round > ROUND || keyp('Space')) deal();
  updateAllButtons();
  updateTweens(dt);
}

export function draw() {
  // Felt, lit from above
  for (let y = 0; y < H; y += 6) {
    const t = Math.abs(y - H * 0.45) / (H * 0.6);
    const k = 1 - t * 0.55;
    rectfill(0, y, W, 6, ((18 * k) << 16) | ((104 * k) << 8) | (74 * k));
  }

  drawStage(root);

  print('STAGE CARDS', 16, 14, 0xffffff, 2);
  print('SPACE or tap to deal again', 16, H - 22, 0xc8e8d4);
}
