// movie-clock — analogue clock animated with createMovieClip
// Shows: createMovieClip, gotoAndStop, drawGraphicsNode, print, clean 60fps draw

const { line, print, screenHeight, screenWidth, rect } = nova64.draw;
const { createMovieClip, gotoAndStop } = nova64.ui;
const { color } = nova64.util;
const { ellipsefill } = nova64.util;

let W = 640,
  H = 360;
let CX = W / 2,
  CY = H / 2;
const RADIUS = 136;

let time = 0; // accumulated real seconds (used as wall-clock starting from now)

// We'll use a MovieClip of 60 frames (one per second of the clock face)
// Each frame label maps to the second number — we jump to the current second.
let secondClip;
let minuteClip;
let hourClip;

// A clock hand: a tapered blade from just behind the centre out to `length`.
function _hand(angle, length, width, color) {
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  for (let o = -width; o <= width; o += 0.5) {
    line(
      Math.round(CX - dx * 16 - dy * o),
      Math.round(CY - dy * 16 + dx * o),
      Math.round(CX + dx * length - dy * o * 0.35),
      Math.round(CY + dy * length + dx * o * 0.35),
      color
    );
  }
}

function _disc(r, color) {
  ellipsefill(CX, CY, r, r, color);
}

export function init() {
  W = typeof screenWidth === 'function' ? screenWidth() : 640;
  H = typeof screenHeight === 'function' ? screenHeight() : 360;
  CX = W / 2;
  CY = H / 2;
  // Build a 60-frame clip for seconds/minutes and 12-frame for hours,
  // using a simple "label" per frame.
  const secLabels = {};
  const minLabels = {};
  const hrLabels = {};

  for (let i = 0; i < 60; i++) secLabels[String(i)] = i;
  for (let i = 0; i < 60; i++) minLabels[String(i)] = i;
  for (let i = 0; i < 12; i++) hrLabels[String(i)] = i;

  // Frames are placeholder strings (we draw the hands procedurally in draw())
  secondClip = createMovieClip(
    Array.from({ length: 60 }, (_, i) => String(i)),
    1, // 1 fps — we advance manually
    { loop: false, autoPlay: false, labels: secLabels }
  );
  minuteClip = createMovieClip(
    Array.from({ length: 60 }, (_, i) => String(i)),
    1,
    { loop: false, autoPlay: false, labels: minLabels }
  );
  hourClip = createMovieClip(
    Array.from({ length: 12 }, (_, i) => String(i)),
    1,
    { loop: false, autoPlay: false, labels: hrLabels }
  );

  // Seed with current browser time
  const now = new Date();
  time = now.getSeconds() + now.getMinutes() * 60 + now.getHours() * 3600;
}

export function update(dt) {
  time += dt;

  const totalSec = Math.floor(time);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hr = Math.floor(totalSec / 3600) % 12;

  gotoAndStop(secondClip, String(sec));
  gotoAndStop(minuteClip, String(min));
  gotoAndStop(hourClip, String(hr));
}

export function draw() {
  // Evening gradient behind the clock
  for (let y = 0; y < H; y += 4) {
    const t = y / H;
    const r = Math.round(14 + t * 34);
    const g = Math.round(18 + t * 16);
    const b = Math.round(44 + t * 34);
    rect(0, y, W, 4, (r << 16) | (g << 8) | b, true);
  }

  // Brass rim, then the face
  for (let i = 0; i < 12; i++) {
    const shine = 1 - Math.abs(i - 4) / 9;
    const c = v => Math.round(v * (0.35 + shine * 0.65));
    _disc(RADIUS + 20 - i, (c(236) << 16) | (c(180) << 8) | c(96));
  }
  _disc(RADIUS + 8, 0x0c1220);
  _disc(RADIUS + 4, 0x18233c);
  _disc(RADIUS * 0.62, 0x1d2a48);

  // Seconds sweep around the edge as a lit arc of ticks
  const smoothSec = time % 60;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const isMajor = i % 5 === 0;
    const lit = i <= smoothSec;
    const r1 = RADIUS - (isMajor ? 12 : 6);
    const col = isMajor ? 0xfff2d8 : lit ? 0xff8a5c : 0x4a5c84;
    for (const o of isMajor ? [-0.012, 0, 0.012] : [0]) {
      line(
        Math.round(CX + Math.sin(a + o) * r1),
        Math.round(CY - Math.cos(a + o) * r1),
        Math.round(CX + Math.sin(a + o) * RADIUS),
        Math.round(CY - Math.cos(a + o) * RADIUS),
        col
      );
    }
  }
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const text = String(h);
    print(
      text,
      Math.round(CX + Math.sin(a) * (RADIUS - 27) - text.length * 6 + 1),
      Math.round(CY - Math.cos(a) * (RADIUS - 27) - 7),
      0xfff2d8,
      2
    );
  }

  // Smooth angles come from the running time, not the clip frames
  const smoothMin = (time / 60) % 60;
  const smoothHr = (time / 3600) % 12;
  _hand((smoothHr / 12) * Math.PI * 2, RADIUS * 0.5, 4, 0xfff2d8);
  _hand((smoothMin / 60) * Math.PI * 2, RADIUS * 0.78, 3, 0xa8d8ff);
  _hand((smoothSec / 60) * Math.PI * 2, RADIUS * 0.9, 1, 0xff5a4c);
  _disc(8, 0xff5a4c);
  _disc(3, 0xfff2d8);

  // The movie clips hold the same time as whole frames
  const two = clip => String(clip.frame).padStart(2, '0');
  print('MOVIE CLOCK', 16, 16, 0xffffff, 2);
  print('Three movie clips keep time', 16, 38, 0xa8b4d8);
  const clips = [
    ['HOUR', hourClip, 12, 0xfff2d8],
    ['MINUTE', minuteClip, 60, 0xa8d8ff],
    ['SECOND', secondClip, 60, 0xff5a4c],
  ];
  clips.forEach(([label, clip, frames, col], i) => {
    const y = 266 + i * 28;
    print(label, 16, y, 0xa8b4d8);
    print(two(clip), 64, y - 4, col, 2);
    rect(16, y + 12, 72, 3, 0x26304e, true);
    rect(16, y + 12, Math.max(2, (72 * clip.frame) / (frames - 1)), 3, col, true);
  });
}
