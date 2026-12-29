// Tests for runtime/title-screen.js — the shared start screen used by the web
// runtime, the Godot shim and the RetroArch core.
// Run: node --test tests/test-title-screen.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTitleScreen } from '../runtime/title-screen.js';
import { uiButtonsModule } from '../runtime/ui/buttons.js';

function block(path) {
  const s = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const a = s.indexOf('// BEGIN title-screen');
  const b = s.indexOf('// END title-screen');
  assert.ok(a >= 0 && b > a, `markers missing in ${path}`);
  return s
    .slice(a, b)
    .split('\n')
    .map(l => l.trim())
    .join('\n');
}

function draw(options, isTouch = false) {
  const texts = [];
  const rects = [];
  const screen = createTitleScreen({
    cls() {},
    rgba8: (r, g, b, a = 255) => {
      for (const v of [r, g, b, a]) assert.ok(v >= 0 && v <= 255, `channel ${v} out of range`);
      return [r, g, b, a];
    },
    rect: (x, y, w, h) => rects.push([x, y, w, h]),
    print: (text, x, y, _c, scale = 1) => texts.push({ text, x, y, scale }),
    isTouch: () => isTouch,
  }).drawTitleScreen({ title: 'NOVA', time: 5, ...options });
  return { screen, texts, rects, find: s => texts.find(t => t.text === s) };
}

const hints = [
  ['WASD', 'MOVE'],
  ['SPACE', 'FIRE'],
  ['Q / E', 'ROLL'],
];

test('Godot shim carries an identical copy (fix: node scripts/sync-core-compat.mjs)', () => {
  assert.equal(
    block('../nova64-godot/godot_project/shim/nova64-compat.js'),
    block('../runtime/title-screen.js')
  );
});

test('every line of text stays on the 640x360 screen, even for a long title', () => {
  for (const align of ['left', 'center'])
    for (const touch of [false, true]) {
      const { texts, rects } = draw(
        { title: ['WING COMMANDER', 'CYBERPUNK CITY'], kicker: 'K', tag: 'A TAG', hints, align },
        touch
      );
      for (const t of texts) {
        const right = t.x + t.text.length * 6 * t.scale;
        assert.ok(t.x >= 0 && right <= 640 && t.y >= 0 && t.y < 352, JSON.stringify(t));
      }
      assert.ok(rects.every(r => r.every(Number.isFinite)));
    }
});

test('a phone is told to tap and sees only buttons it has', () => {
  const desktop = draw({ hints });
  assert.ok(desktop.find('PRESS SPACE') && desktop.find('WASD') && desktop.find('Q / E'));
  const phone = draw({ hints }, true);
  assert.ok(phone.find('TAP TO START') && phone.find('PAD') && phone.find('A'));
  assert.ok(!phone.find('WASD') && !phone.find('Q / E') && !phone.find('PRESS SPACE'));
});

test('a menu replaces the prompt', () => {
  const { find } = draw({ items: ['NEW GAME', 'CONTINUE'], selected: 1 });
  assert.ok(find('NEW GAME') && find('CONTINUE') && !find('PRESS SPACE'));
});

test('a click or tap finds the menu entry under it', () => {
  for (const touch of [false, true]) {
    const { screen, find } = draw({ items: ['NEW GAME', 'CONTINUE'], selected: 0 }, touch);
    ['NEW GAME', 'CONTINUE'].forEach((label, i) => {
      const { x, y } = find(label);
      assert.equal(screen.itemAt(x + 4, y + 4), i);
    });
    assert.equal(screen.itemAt(2, 2), -1);
  }
  assert.equal(draw({}).screen.itemAt(320, 180), -1);
});

test('a click from the previous cart does not press the next start button', () => {
  const mouse = { x: 0, y: 0, down: false, pressed: true };
  const ui = uiButtonsModule({
    g: { rgba8: () => 0 },
    colors: {},
    buttons: [],
    mouse,
    state: {},
  });
  let starts = 0;
  ui.clearButtons();
  ui.createButton(0, 0, 640, 360, '', () => starts++);
  ui.updateAllButtons();
  assert.equal(starts, 0);

  mouse.pressed = true;
  ui.updateAllButtons();
  assert.equal(starts, 1);
});
