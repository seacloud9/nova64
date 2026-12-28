// touch-controls.js — on-screen gamepad for phones and tablets.
//
// Every control here drives `input.setKeyState(code, down)`, the exact same
// entry point the real keyboard listeners use. That is deliberate: it means a
// touch press is indistinguishable from a key press to cart code, so holding a
// button, pressing several at once, and `keyp()` edge detection all behave
// identically without any cart needing to know touch exists.
//
// ── Configuration ────────────────────────────────────────────────────────────
// One global switch, readable and writable at any time:
//
//   globalThis.NOVA64_TOUCH_CONTROLS = 'auto' | true | false
//
//   'auto'  (default) show on devices with a coarse pointer and touch support
//   true              always show, on every device
//   false             never create them at all
//
// Set it before the runtime boots (an inline <script> above the module script
// in your HTML) to decide the initial state, or call
// nova64.touch.setEnabled(...) later to change it at runtime.

import { input } from './input.js';

/** Name of the global configuration flag. */
export const TOUCH_CONFIG_GLOBAL = 'NOVA64_TOUCH_CONTROLS';

/** Remembers the player's show/hide choice between sessions. */
const VISIBILITY_KEY = 'nova64.touchControls.visible';
const SETTINGS_KEY = 'nova64.touchControls.settings';
const DEFAULT_SETTINGS = {
  size: 1,
  opacity: 0.8,
  leftHanded: false,
  autoHide: true,
  haptics: true,
};

const STYLE_ID = 'nova64-touch-controls-style';
const ROOT_ID = 'nova64-touch-controls';
/** Set on <body> while mounted, so the fullscreen button can join the bar. */
const BODY_CLASS = 'n64t-mounted';
/** The top bar dims after this long without a tap. */
const BAR_IDLE_MS = 3500;

// ── Button map ───────────────────────────────────────────────────────────────
// Each control sends one or more key codes. Directions send BOTH the arrow and
// the WASD equivalent because carts read whichever they prefer — wad-demo tests
// `key('KeyW') || key('ArrowUp')`, minecraft-demo reads WASD only, and the
// built-in virtual gamepad maps buttons 0-3 to the arrows. Sending both means
// one thumb works everywhere; carts OR them together, so nothing double-counts.
const DIRECTION_KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

// Right-hand cluster. `keys` follow runtime/input.js KEYMAP so the on-screen
// buttons line up with the virtual gamepad indices carts read via btn().
const ACTION_BUTTONS = [
  { id: 'a', label: 'A', keys: ['Space', 'KeyZ', 'Enter'], hint: 'Primary — fire / confirm' },
  { id: 'b', label: 'B', keys: ['KeyX', 'Escape'], hint: 'Secondary — back' },
  { id: 'run', label: 'RUN', keys: ['ShiftLeft'], hint: 'Sprint / modifier', small: true },
  { id: 'start', label: 'START', keys: ['Enter'], hint: 'Start / pause', small: true },
];

// ── Device detection ─────────────────────────────────────────────────────────

/**
 * Is this a touch-first device (phone or tablet)?
 *
 * A coarse primary pointer plus real touch points is the reliable signal.
 * iPadOS reports a desktop user-agent but still answers both of these, and a
 * desktop with a touchscreen reports a *fine* primary pointer, so a mouse user
 * does not get a gamepad pasted over their game.
 */
export function isTouchDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const touchPoints = navigator.maxTouchPoints || 0;
  return coarse && touchPoints > 0;
}

/** Resolve the global flag into a yes/no for this device. */
export function shouldEnableTouchControls() {
  const setting = typeof globalThis !== 'undefined' ? globalThis[TOUCH_CONFIG_GLOBAL] : undefined;
  if (setting === true) return true;
  if (setting === false) return false;
  // undefined or 'auto'
  return isTouchDevice();
}

// ── Icons ────────────────────────────────────────────────────────────────────
const icon = body =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const GAMEPAD =
  '<path d="M7.5 7h9a5 5 0 0 1 4.9 4l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-2.1 2.4a2.6 2.6 0 0 1-4.5-2.2L2.6 11a5 5 0 0 1 4.9-4Z"/><path d="M8.5 9.6v3M7 11.1h3M15.4 12.3h.01M17.3 10.2h.01"/>';
const ICONS = {
  on: icon(GAMEPAD),
  off: icon(`${GAMEPAD}<path d="M4 3.5 20.5 20.5"/>`),
  setup: icon(
    '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/>'
  ),
  chevron: icon('<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>'),
};

// ── Styles ───────────────────────────────────────────────────────────────────
// Sized in vmin so the pad scales with the screen, clamped so it stays usable
// on a small phone and does not become comical on a tablet. Every interactive
// surface is well past the 44px minimum touch target.
function styles() {
  return `
#${ROOT_ID} {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  pointer-events: none;
  /* Never let a drag scroll, zoom, select text, or pop the iOS callout. */
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
}
#${ROOT_ID} * { touch-action: none; -webkit-user-select: none; user-select: none; }
#${ROOT_ID} [hidden] { display: none !important; }

/* Respect notches and home indicators on every edge. */
#${ROOT_ID} .n64t-pad,
#${ROOT_ID} .n64t-actions {
  position: absolute;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 18px);
  pointer-events: auto;
}
#${ROOT_ID} .n64t-pad { left: calc(env(safe-area-inset-left, 0px) + 18px); }
#${ROOT_ID} .n64t-actions { right: calc(env(safe-area-inset-right, 0px) + 18px); }

/* ── Directional pad ─────────────────────────────────────────────────────── */
/* One element rather than four buttons: a thumb resting between two arms
   activates both, so diagonals work the way they do on a real d-pad. No
   backdrop-filter anywhere here: blurring a live 3D canvas costs phones frames. */
#${ROOT_ID} .n64t-pad {
  width: clamp(138px, 36vmin, 208px);
  height: clamp(138px, 36vmin, 208px);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(8, 12, 24, 0.5) 58%, rgba(8, 12, 24, 0.22));
  box-shadow: inset 0 0 0 1.5px rgba(148, 197, 255, 0.2);
  display: grid;
  place-items: center;
}
/* The cross leans towards the thumb, like the rocker it is. */
#${ROOT_ID} .n64t-cross {
  width: 82%;
  height: 82%;
  display: grid;
  grid-template: repeat(3, 1fr) / repeat(3, 1fr);
  filter: drop-shadow(0 0 1px rgba(186, 220, 255, 0.75)) drop-shadow(0 3px 5px rgba(0, 0, 0, 0.5));
  transform: perspective(420px) rotateX(calc(var(--lean-y, 0) * -11deg))
    rotateY(calc(var(--lean-x, 0) * 11deg));
  transition: transform 90ms ease-out;
}
#${ROOT_ID} .n64t-dir,
#${ROOT_ID} .n64t-pad-hub { background: #26324b; }
#${ROOT_ID} .n64t-dir {
  display: grid;
  place-items: center;
  color: rgba(214, 232, 255, 0.8);
  transition: background 90ms linear, color 90ms linear;
}
#${ROOT_ID} .n64t-dir svg { width: 62%; height: 62%; stroke-width: 2.6; }
#${ROOT_ID} .n64t-dir.up { grid-area: 1 / 2; border-radius: 12px 12px 0 0; }
#${ROOT_ID} .n64t-dir.left { grid-area: 2 / 1; border-radius: 12px 0 0 12px; }
#${ROOT_ID} .n64t-dir.right { grid-area: 2 / 3; border-radius: 0 12px 12px 0; }
#${ROOT_ID} .n64t-dir.down { grid-area: 3 / 2; border-radius: 0 0 12px 12px; }
#${ROOT_ID} .n64t-dir.left svg { transform: rotate(-90deg); }
#${ROOT_ID} .n64t-dir.right svg { transform: rotate(90deg); }
#${ROOT_ID} .n64t-dir.down svg { transform: rotate(180deg); }
#${ROOT_ID} .n64t-dir.is-active { background: #2f8fe0; color: #fff; }
#${ROOT_ID} .n64t-pad-hub {
  grid-area: 2 / 2;
  background: radial-gradient(circle, #18213a 42%, #26324b 45%);
}

/* ── Action buttons ──────────────────────────────────────────────────────── */
/* A sits high on the outside and B low on the inside, along the thumb's arc. */
#${ROOT_ID} .n64t-actions {
  display: grid;
  grid-template-columns: auto auto;
  gap: clamp(8px, 2.2vmin, 14px) clamp(10px, 2.8vmin, 18px);
  align-items: start;
  justify-items: center;
}
#${ROOT_ID} .n64t-btn {
  --hue: 190, 205, 230;
  -webkit-appearance: none;
  appearance: none;
  margin: 0;
  padding: 0;
  display: grid;
  place-items: center;
  width: clamp(66px, 17vmin, 96px);
  height: clamp(66px, 17vmin, 96px);
  border-radius: 50%;
  border: 0;
  background: radial-gradient(circle at 50% 28%, rgba(var(--hue), 0.42), rgba(var(--hue), 0.16) 70%),
    rgba(8, 12, 24, 0.55);
  box-shadow: inset 0 0 0 2px rgba(var(--hue), 0.85), 0 3px 8px rgba(0, 0, 0, 0.45);
  color: #fff;
  font: 800 clamp(22px, 6vmin, 32px)/1 'Inter', system-ui, sans-serif;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  transition: transform 90ms ease-out, background 90ms linear, box-shadow 90ms linear;
}
#${ROOT_ID} .n64t-btn[data-control='a'] { --hue: 70, 214, 160; order: 4; }
#${ROOT_ID} .n64t-btn[data-control='b'] { --hue: 255, 120, 120; order: 3; margin-top: clamp(16px, 5vmin, 30px); }
#${ROOT_ID} .n64t-btn.is-small {
  width: clamp(62px, 16vmin, 88px);
  height: 44px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
}
#${ROOT_ID} .n64t-btn.is-active {
  background: rgba(var(--hue), 0.85);
  box-shadow: inset 0 0 0 2px #fff, 0 0 22px rgba(var(--hue), 0.75);
  transform: scale(0.93);
}
/* A tap leaves the button focused, and Chromium's default square focus ring on
   a round control reads as a rendering bug. Drop it for pointer input but keep
   a proper ring for keyboard users, matched to the button's own shape. */
#${ROOT_ID} .n64t-btn:focus { outline: none; }
#${ROOT_ID} .n64t-btn:focus-visible {
  outline: 2px solid rgba(125, 211, 252, 0.95);
  outline-offset: 3px;
}

/* ── Top bar: fullscreen, settings, show / hide ──────────────────────────── */
/* Lives outside the controls so it stays reachable once they are hidden. It
   dims when left alone so the game's own HUD shows through. */
#${ROOT_ID} .n64t-bar {
  position: absolute;
  right: calc(env(safe-area-inset-right, 0px) + 10px);
  top: calc(env(safe-area-inset-top, 0px) + 10px);
  display: flex;
  gap: 8px;
  transition: opacity 400ms ease;
}
#${ROOT_ID} .n64t-bar.is-idle { opacity: 0.42; }
#${ROOT_ID} .n64t-bar button,
.${BODY_CLASS} #nova64-fullscreen-btn {
  -webkit-appearance: none;
  appearance: none;
  box-sizing: border-box !important;
  width: 46px !important;
  height: 46px !important;
  margin: 0;
  padding: 0 !important;
  display: grid;
  place-items: center;
  pointer-events: auto;
  border: 0 !important;
  border-radius: 14px !important;
  background: rgba(10, 15, 30, 0.72) !important;
  box-shadow: inset 0 0 0 1.5px rgba(148, 197, 255, 0.32) !important;
  color: #c7dcf7 !important;
}
#${ROOT_ID} .n64t-bar button[aria-pressed='true'] {
  color: #6fe3c0 !important;
  box-shadow: inset 0 0 0 1.5px rgba(111, 227, 192, 0.6) !important;
}
#${ROOT_ID} .n64t-bar button:active { background: rgba(60, 130, 210, 0.7) !important; }
#${ROOT_ID} .n64t-bar button:focus { outline: none; }
#${ROOT_ID} .n64t-bar button:focus-visible {
  outline: 2px solid rgba(125, 211, 252, 0.95);
  outline-offset: 3px;
}
/* The fullscreen button is created elsewhere and normally sits bottom-right,
   which is under the B button here. Give it the bar's first slot instead. */
.${BODY_CLASS} #nova64-fullscreen-btn {
  bottom: auto !important;
  top: calc(env(safe-area-inset-top, 0px) + 10px) !important;
  right: calc(env(safe-area-inset-right, 0px) + 118px) !important;
  backdrop-filter: none !important;
  transform: none !important;
}
.${BODY_CLASS}.n64t-bar-idle #nova64-fullscreen-btn { opacity: 0.42; }
#${ROOT_ID} .n64t-note {
  position: absolute;
  right: calc(env(safe-area-inset-right, 0px) + 10px);
  top: calc(env(safe-area-inset-top, 0px) + 64px);
  padding: 9px 13px;
  border-radius: 10px;
  background: rgba(10, 15, 30, 0.88);
  color: #dcebff;
  font-size: 13px;
  font-weight: 600;
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity 180ms ease, transform 180ms ease;
}
#${ROOT_ID} .n64t-note.is-on { opacity: 1; transform: none; }

#${ROOT_ID} .n64t-pad, #${ROOT_ID} .n64t-actions {
  opacity: var(--pad-opacity, .8);
  scale: var(--pad-size, 1);
  transition: opacity 200ms ease, translate 220ms cubic-bezier(0.2, 0.8, 0.3, 1), visibility 0s;
}
#${ROOT_ID} :is(.n64t-pad, .n64t-actions).is-hidden {
  visibility: hidden;
  opacity: 0;
  translate: 0 40px;
  pointer-events: none;
  transition: opacity 160ms ease, translate 200ms ease-in, visibility 0s 200ms;
}
#${ROOT_ID} .n64t-pad { transform-origin: bottom left; }
#${ROOT_ID} .n64t-actions { transform-origin: bottom right; }
#${ROOT_ID}.left-handed .n64t-pad {
  left: auto; right: calc(env(safe-area-inset-right, 0px) + 18px);
  transform-origin: bottom right;
}
#${ROOT_ID}.left-handed .n64t-actions {
  right: auto; left: calc(env(safe-area-inset-left, 0px) + 18px);
  transform-origin: bottom left;
}

/* ── Settings ────────────────────────────────────────────────────────────── */
#${ROOT_ID} dialog {
  pointer-events: auto; color: #e6eefb; background: #131c30;
  border: 0; border-radius: 20px; padding: 20px;
  box-shadow: inset 0 0 0 1.5px rgba(148, 197, 255, 0.25), 0 24px 70px rgba(0, 0, 0, 0.6);
  width: min(360px, calc(100vw - 32px)); max-height: calc(100dvh - 32px);
  box-sizing: border-box; overflow: auto; touch-action: pan-y; font-size: 15px;
}
#${ROOT_ID} dialog * { touch-action: pan-y; }
#${ROOT_ID} dialog::backdrop { background: rgba(3, 6, 14, 0.66); }
#${ROOT_ID} dialog h2 { margin: 0 0 10px; font-size: 19px; color: #fff; }
#${ROOT_ID} dialog label {
  display: flex; align-items: center; gap: 12px; min-height: 48px;
}
#${ROOT_ID} dialog label > span { flex: 1; }
#${ROOT_ID} dialog output { min-width: 3.2em; text-align: right; color: #9fb4d1; font-variant-numeric: tabular-nums; }
#${ROOT_ID} dialog input { accent-color: #46d6a0; margin: 0; }
#${ROOT_ID} dialog input[type=range] { touch-action: none; flex: 2; min-width: 90px; height: 32px; }
#${ROOT_ID} dialog input[type=checkbox] {
  -webkit-appearance: none; appearance: none; position: relative; flex: none;
  width: 50px; height: 30px; border-radius: 999px; background: #33415e; transition: background 140ms ease;
}
#${ROOT_ID} dialog input[type=checkbox]::after {
  content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px;
  border-radius: 50%; background: #fff; transition: translate 140ms ease;
}
#${ROOT_ID} dialog input[type=checkbox]:checked { background: #2fb386; }
#${ROOT_ID} dialog input[type=checkbox]:checked::after { translate: 20px 0; }
#${ROOT_ID} dialog :is(input, button):focus-visible { outline: 2px solid #7dd3fc; outline-offset: 2px; }
#${ROOT_ID} dialog footer {
  display: flex; gap: 10px; margin: 6px -20px -20px; padding: 10px 20px 20px;
  position: sticky; bottom: -20px; background: #131c30;
}
#${ROOT_ID} dialog button {
  flex: 1; min-height: 48px; background: #26324b; color: #e6eefb;
  border: 0; border-radius: 12px; font: 600 15px/1 inherit; font-family: inherit;
}
#${ROOT_ID} dialog button[data-done] { background: #46d6a0; color: #06251a; }

/* ── Landscape ───────────────────────────────────────────────────────────── */
/* Short viewports: shrink and hug the bottom corners so the pad never covers
   the middle of the screen where the game is. */
@media (orientation: landscape) and (max-height: 520px) {
  #${ROOT_ID} .n64t-pad,
  #${ROOT_ID} .n64t-actions { bottom: calc(env(safe-area-inset-bottom, 0px) + 10px); }
  #${ROOT_ID} .n64t-pad { width: clamp(124px, 38vmin, 168px); height: clamp(124px, 38vmin, 168px); }
  #${ROOT_ID} .n64t-btn { width: clamp(58px, 17vmin, 78px); height: clamp(58px, 17vmin, 78px); }
  #${ROOT_ID} .n64t-btn.is-small { width: clamp(58px, 16vmin, 74px); height: 40px; font-size: 11px; }
  /* A column fits the black strip beside a 16:9 picture on a tall phone. */
  #${ROOT_ID} .n64t-bar { flex-direction: column-reverse; }
  .${BODY_CLASS} #nova64-fullscreen-btn {
    top: calc(env(safe-area-inset-top, 0px) + 118px) !important;
    right: calc(env(safe-area-inset-right, 0px) + 10px) !important;
  }
  #${ROOT_ID} .n64t-note { top: calc(env(safe-area-inset-top, 0px) + 16px); right: calc(env(safe-area-inset-right, 0px) + 66px); }
}

/* Portrait phones: the picture sits up top, so the thumbs can have more room. */
@media (orientation: portrait) and (max-width: 600px) {
  #${ROOT_ID} .n64t-pad { width: 42vw; height: 42vw; }
  #${ROOT_ID} .n64t-btn:not(.is-small) { width: 18.5vw; height: 18.5vw; }
  #${ROOT_ID} .n64t-pad,
  #${ROOT_ID} .n64t-actions { bottom: calc(env(safe-area-inset-bottom, 0px) + 5vh); }
}

/* Tablets: the thumbs are further apart, so pull the clusters in from the
   extreme corners to keep them in a comfortable arc. */
@media (min-width: 820px) and (pointer: coarse) {
  #${ROOT_ID} .n64t-pad { left: calc(env(safe-area-inset-left, 0px) + 44px); }
  #${ROOT_ID} .n64t-actions { right: calc(env(safe-area-inset-right, 0px) + 44px); }
}

@media (prefers-reduced-motion: reduce) {
  #${ROOT_ID} .n64t-btn,
  #${ROOT_ID} .n64t-dir,
  #${ROOT_ID} .n64t-cross,
  #${ROOT_ID} .n64t-note,
  #${ROOT_ID} :is(.n64t-pad, .n64t-actions),
  #${ROOT_ID} :is(.n64t-pad, .n64t-actions).is-hidden { transition: none; }
  #${ROOT_ID} .n64t-cross { transform: none; }
  #${ROOT_ID} .n64t-btn.is-active { transform: none; }
}
`;
}

// ── Implementation ───────────────────────────────────────────────────────────

function ensureStyles(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = STYLE_ID;
  el.textContent = styles();
  doc.head.appendChild(el);
}

/**
 * Build and mount the on-screen controls.
 *
 * @param {object} [opts]
 * @param {Document} [opts.document] document to mount into
 * @param {boolean}  [opts.visible]  initial visibility (defaults to the stored choice)
 * @returns {object} handle with show/hide/toggle/destroy/isVisible/element
 */
export function createTouchControls(opts = {}) {
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  if (!doc || !doc.body) return null;

  const existing = doc.getElementById(ROOT_ID);
  if (existing && existing.__nova64TouchControls) return existing.__nova64TouchControls;

  ensureStyles(doc);

  const root = doc.createElement('div');
  root.id = ROOT_ID;

  // Every key this overlay is currently holding down, so nothing can be left
  // stuck if a pointer is lost, the overlay is hidden, or the tab is blurred.
  const resets = [];
  const held = new Map(); // key code -> number of controls holding it

  const press = code => {
    const n = (held.get(code) || 0) + 1;
    held.set(code, n);
    if (n === 1) input.setKeyState(code, true);
  };
  const release = code => {
    const n = (held.get(code) || 0) - 1;
    if (n > 0) {
      held.set(code, n);
      return;
    }
    held.delete(code);
    input.setKeyState(code, false);
  };
  const releaseAll = () => {
    for (const code of [...held.keys()]) input.setKeyState(code, false);
    held.clear();
    padPointer = null;
    resets.forEach(reset => reset());
  };

  // Pointer capture keeps events coming to the control when a finger slides off
  // it, but it throws if the browser has no active pointer with that id. It is
  // an enhancement, never a prerequisite — a failure here must not stop the
  // button from registering.
  const capture = (el, id) => {
    try {
      el.setPointerCapture?.(id);
    } catch {
      /* no active pointer — carry on uncaptured */
    }
  };
  const uncapture = (el, id) => {
    try {
      el.releasePointerCapture?.(id);
    } catch {
      /* already released */
    }
  };

  // A short tick under the thumb. Browsers refuse it before the first tap.
  const tick = () => {
    if (!settings.haptics || !globalThis.navigator?.userActivation?.hasBeenActive) return;
    globalThis.navigator.vibrate?.(8);
  };

  // ── D-pad ──
  const pad = doc.createElement('div');
  pad.className = 'n64t-pad';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Directional pad');
  pad.dataset.control = 'pad';
  const cross = doc.createElement('div');
  cross.className = 'n64t-cross';
  pad.appendChild(cross);
  const dirEls = {};
  for (const dir of ['up', 'left', 'right', 'down']) {
    const el = doc.createElement('span');
    el.className = `n64t-dir ${dir}`;
    el.innerHTML = ICONS.chevron;
    el.setAttribute('aria-hidden', 'true');
    dirEls[dir] = el;
    cross.appendChild(el);
  }
  const hub = doc.createElement('span');
  hub.className = 'n64t-pad-hub';
  hub.setAttribute('aria-hidden', 'true');
  cross.appendChild(hub);

  // Directions currently held by the pad, so movement updates send only the
  // difference rather than thrashing setKeyState every pointermove.
  let padDirs = new Set();
  let padPointer = null;

  const setPadDirections = next => {
    for (const dir of padDirs) {
      if (!next.has(dir)) {
        DIRECTION_KEYS[dir].forEach(release);
        dirEls[dir].classList.remove('is-active');
      }
    }
    for (const dir of next) {
      if (!padDirs.has(dir)) {
        DIRECTION_KEYS[dir].forEach(press);
        dirEls[dir].classList.add('is-active');
        tick();
      }
    }
    padDirs = next;
    cross.style.setProperty('--lean-x', Number(next.has('right')) - Number(next.has('left')));
    cross.style.setProperty('--lean-y', Number(next.has('down')) - Number(next.has('up')));
  };

  const directionsAt = (clientX, clientY) => {
    const r = pad.getBoundingClientRect();
    const dx = (clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (clientY - (r.top + r.height / 2)) / (r.height / 2);
    const next = new Set();
    // Dead zone keeps a thumb resting dead-centre from drifting.
    if (Math.hypot(dx, dy) < 0.22) return next;
    // A generous threshold on each axis means the diagonal band is wide enough
    // to hit on purpose but not so wide that straight presses go diagonal.
    if (dy < -0.32) next.add('up');
    if (dy > 0.32) next.add('down');
    if (dx < -0.32) next.add('left');
    if (dx > 0.32) next.add('right');
    return next;
  };

  const onPadDown = e => {
    e.preventDefault();
    padPointer = e.pointerId;
    capture(pad, e.pointerId);
    setPadDirections(directionsAt(e.clientX, e.clientY));
  };
  const onPadMove = e => {
    if (e.pointerId !== padPointer) return;
    e.preventDefault();
    setPadDirections(directionsAt(e.clientX, e.clientY));
  };
  const onPadUp = e => {
    if (e.pointerId !== padPointer) return;
    e.preventDefault();
    padPointer = null;
    uncapture(pad, e.pointerId);
    setPadDirections(new Set());
  };
  pad.addEventListener('pointerdown', onPadDown);
  pad.addEventListener('pointermove', onPadMove);
  pad.addEventListener('pointerup', onPadUp);
  pad.addEventListener('pointercancel', onPadUp);

  // ── Action buttons ──
  const actions = doc.createElement('div');
  actions.className = 'n64t-actions';
  actions.setAttribute('role', 'group');
  actions.setAttribute('aria-label', 'Action buttons');
  // Lay the small modifier buttons out on the left of the cluster so the big
  // primary buttons sit under the thumb's natural arc.
  const order = [...ACTION_BUTTONS].sort((a, b) => Number(!!b.small) - Number(!!a.small));
  for (const spec of order) {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = `n64t-btn${spec.small ? ' is-small' : ''}`;
    // Stable hook for styling and tests — labels are not unique enough
    // ("START" contains an "A").
    btn.dataset.control = spec.id;
    btn.textContent = spec.label;
    btn.setAttribute('aria-label', `${spec.label} — ${spec.hint}`);
    // One Set per button, so two fingers on the same button still release once.
    const pointers = new Set();
    resets.push(() => {
      pointers.clear();
      btn.classList.remove('is-active');
    });
    const down = e => {
      e.preventDefault();
      if (pointers.has(e.pointerId)) return;
      if (pointers.size === 0) {
        spec.keys.forEach(press);
        btn.classList.add('is-active');
        tick();
      }
      pointers.add(e.pointerId);
      capture(btn, e.pointerId);
    };
    const up = e => {
      if (!pointers.delete(e.pointerId)) return;
      e.preventDefault();
      uncapture(btn, e.pointerId);
      if (pointers.size === 0) {
        spec.keys.forEach(release);
        btn.classList.remove('is-active');
      }
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    // Keyboard/screen-reader users get the button too, without double-firing.
    btn.addEventListener('click', e => e.preventDefault());
    actions.appendChild(btn);
  }

  // ── Top bar ──
  const bar = doc.createElement('div');
  bar.className = 'n64t-bar';
  let barTimer;
  const wakeBar = () => {
    clearTimeout(barTimer);
    bar.classList.remove('is-idle');
    doc.body.classList.remove('n64t-bar-idle');
    barTimer = setTimeout(() => {
      bar.classList.add('is-idle');
      doc.body.classList.add('n64t-bar-idle');
    }, BAR_IDLE_MS);
  };
  bar.addEventListener('pointerdown', wakeBar);

  const note = doc.createElement('div');
  note.className = 'n64t-note';
  note.setAttribute('role', 'status');
  let noteTimer;
  const announce = text => {
    clearTimeout(noteTimer);
    note.textContent = text;
    note.classList.add('is-on');
    noteTimer = setTimeout(() => note.classList.remove('is-on'), 1600);
  };

  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'n64t-toggle';

  let visible = true;
  if (typeof opts.visible === 'boolean') {
    visible = opts.visible;
  } else {
    try {
      const stored = globalThis.localStorage?.getItem(VISIBILITY_KEY);
      if (stored !== null && stored !== undefined) visible = stored === '1';
    } catch {
      /* private mode / blocked storage — fall back to visible */
    }
  }

  let manualVisibility = !visible;
  let autoHidden = false;
  let settings = { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(SETTINGS_KEY) || '{}');
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof saved[key] === typeof DEFAULT_SETTINGS[key]) settings[key] = saved[key];
    }
  } catch {
    /* blocked or invalid storage */
  }
  const persistSettings = () => {
    try {
      globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* blocked storage */
    }
  };
  const applySettings = () => {
    settings.size = Number.isFinite(settings.size)
      ? Math.max(0.75, Math.min(1.25, settings.size))
      : 1;
    settings.opacity = Number.isFinite(settings.opacity)
      ? Math.max(0.3, Math.min(1, settings.opacity))
      : 0.8;
    root.style.setProperty('--pad-size', settings.size);
    root.style.setProperty('--pad-opacity', settings.opacity);
    root.classList.toggle('left-handed', settings.leftHanded);
    setPadDirections(new Set());
    releaseAll();
    persistSettings();
  };
  const applyVisibility = () => {
    pad.classList.toggle('is-hidden', !visible || autoHidden);
    actions.classList.toggle('is-hidden', !visible || autoHidden);
    toggle.innerHTML = visible && !autoHidden ? ICONS.on : ICONS.off;
    toggle.setAttribute('aria-pressed', String(visible && !autoHidden));
    toggle.setAttribute(
      'aria-label',
      visible && !autoHidden ? 'Hide on-screen touch controls' : 'Show on-screen touch controls'
    );
    // Anything held when the pad disappears would otherwise stay down forever.
    if (!visible || autoHidden) {
      setPadDirections(new Set());
      releaseAll();
      for (const el of actions.querySelectorAll('.n64t-btn')) el.classList.remove('is-active');
    }
    try {
      globalThis.localStorage?.setItem(VISIBILITY_KEY, visible ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  toggle.addEventListener('pointerdown', e => e.preventDefault());
  toggle.addEventListener('click', e => {
    e.preventDefault();
    visible = !visible || autoHidden;
    autoHidden = false;
    manualVisibility = true;
    applyVisibility();
    announce(visible ? 'Controls on' : 'Controls hidden');
  });

  const setup = doc.createElement('button');
  setup.type = 'button';
  setup.className = 'n64t-setup';
  setup.innerHTML = ICONS.setup;
  setup.setAttribute('aria-label', 'Configure touch controls');
  const dialog = doc.createElement('dialog');
  dialog.setAttribute('aria-label', 'Touch control settings');
  dialog.innerHTML = `<h2>Touch controls</h2>
    <label><span>Size</span><input aria-label="Gamepad size" name="size" type="range" min=".75" max="1.25" step=".05"><output data-value="size"></output></label>
    <label><span>Opacity</span><input aria-label="Gamepad opacity" name="opacity" type="range" min=".3" max="1" step=".05"><output data-value="opacity"></output></label>
    <label><span>Swap left / right controls</span><input name="leftHanded" type="checkbox"></label>
    <label><span>Hide when a controller is used</span><input name="autoHide" type="checkbox"></label>
    ${globalThis.navigator?.vibrate ? '<label><span>Vibrate on press</span><input name="haptics" type="checkbox"></label>' : ''}
    <footer><button type="button" data-reset>Reset</button><button type="button" data-done>Done</button></footer>`;
  const syncSettings = () => {
    for (const el of dialog.querySelectorAll('input')) {
      if (el.type === 'checkbox') el.checked = settings[el.name];
      else {
        el.value = settings[el.name];
        dialog.querySelector(`[data-value="${el.name}"]`).textContent =
          `${Math.round(settings[el.name] * 100)}%`;
      }
    }
  };
  dialog.addEventListener('input', e => {
    const el = e.target;
    if (!el.name) return;
    settings[el.name] = el.type === 'checkbox' ? el.checked : Number(el.value);
    if (el.name === 'autoHide') {
      autoHidden = false;
      manualVisibility = false;
      applyVisibility();
    }
    applySettings();
    syncSettings();
  });
  dialog.querySelector('[data-reset]').addEventListener('click', () => {
    settings = { ...DEFAULT_SETTINGS };
    visible = true;
    autoHidden = false;
    manualVisibility = false;
    applySettings();
    applyVisibility();
    syncSettings();
  });
  dialog.querySelector('[data-done]').addEventListener('click', () => dialog.close());
  setup.addEventListener('click', () => {
    setPadDirections(new Set());
    releaseAll();
    syncSettings();
    dialog.showModal();
  });
  // Modal events must not also reach cart keyboard/pointer listeners.
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup']) {
    dialog.addEventListener(type, e => e.stopPropagation());
  }
  bar.append(setup, toggle);
  root.append(bar, note, pad, actions, dialog);
  doc.body.appendChild(root);
  doc.body.classList.add(BODY_CLASS);
  wakeBar();
  applyVisibility();
  applySettings();

  // A lost focus or a hidden tab must not leave keys stuck down.
  const onBlur = () => {
    setPadDirections(new Set());
    releaseAll();
  };
  globalThis.addEventListener?.('blur', onBlur);
  const onVisibilityChange = () => {
    if (doc.hidden) onBlur();
  };
  doc.addEventListener('visibilitychange', onVisibilityChange);

  let pollId;
  const pollController = () => {
    const controllers = [...(globalThis.navigator?.getGamepads?.() || [])].filter(Boolean);
    if (autoHidden && controllers.length === 0) {
      autoHidden = false;
      applyVisibility();
    }
    if (
      settings.autoHide &&
      !manualVisibility &&
      !dialog.open &&
      !autoHidden &&
      controllers.some(p => p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.2))
    ) {
      autoHidden = true;
      applyVisibility();
    }
    pollId = globalThis.requestAnimationFrame?.(pollController);
  };
  pollController();
  const handle = {
    element: root,
    isVisible: () => visible && !autoHidden,
    show() {
      visible = true;
      autoHidden = false;
      manualVisibility = true;
      applyVisibility();
    },
    hide() {
      visible = false;
      autoHidden = false;
      manualVisibility = true;
      applyVisibility();
    },
    toggle() {
      visible = !visible || autoHidden;
      autoHidden = false;
      manualVisibility = true;
      applyVisibility();
      return visible;
    },
    destroy() {
      onBlur();
      globalThis.cancelAnimationFrame?.(pollId);
      clearTimeout(barTimer);
      clearTimeout(noteTimer);
      doc.body.classList.remove(BODY_CLASS, 'n64t-bar-idle');
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      globalThis.removeEventListener?.('blur', onBlur);
      root.remove();
      delete root.__nova64TouchControls;
    },
  };
  root.__nova64TouchControls = handle;
  return handle;
}

// ── Lifecycle used by the console ────────────────────────────────────────────

let active = null;

/**
 * Create the controls if this device and the global flag call for them.
 * Safe to call more than once.
 */
export function initTouchControls(opts = {}) {
  if (active) return active;
  if (!shouldEnableTouchControls()) return null;
  active = createTouchControls(opts);
  return active;
}

/** Turn the overlay on or off at runtime, updating the global flag to match. */
export function setTouchControlsEnabled(enabled) {
  globalThis[TOUCH_CONFIG_GLOBAL] = enabled;
  if (enabled) {
    if (!active) active = createTouchControls();
    else active.show();
  } else if (active) {
    active.destroy();
    active = null;
  }
  return !!active;
}

/** The live overlay, or null when it is not mounted. */
export function getTouchControls() {
  return active;
}

/** nova64.touch.* namespace surface. */
export function touchApi() {
  return {
    exposeTo(target) {
      Object.assign(target, {
        isTouchDevice,
        shouldEnableTouchControls,
        initTouchControls,
        setTouchControlsEnabled,
        getTouchControls,
        createTouchControls,
        TOUCH_CONFIG_GLOBAL,
      });
    },
  };
}
