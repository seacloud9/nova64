// runtime/input.js
// Gamepad button mapping (standard gamepad layout)
const GAMEPAD_BUTTONS = {
  0: 4,
  1: 5,
  2: 6,
  3: 7, // A, B, X, Y
  4: 10,
  5: 11, // shoulders
  6: 8,
  7: 9, // triggers
  8: 13,
  9: 12, // Select, Start
  12: 2,
  13: 3,
  14: 0,
  15: 1, // Up, Down, Left, Right
};
const GAMEPAD_KEYS = {
  0: ['KeyZ', 'Enter', 'Space'],
  1: ['KeyX', 'Escape'],
  2: ['KeyC'],
  3: ['KeyV'],
  4: ['KeyQ'],
  5: ['KeyE'],
  8: ['Space'],
  9: ['Enter'],
  12: ['ArrowUp'],
  13: ['ArrowDown'],
  14: ['ArrowLeft'],
  15: ['ArrowRight'],
};

const KEYMAP = {
  // arrows + Z X C V
  0: 'ArrowLeft', // left
  1: 'ArrowRight', // right
  2: 'ArrowUp', // up
  3: 'ArrowDown', // down
  4: 'KeyZ',
  5: 'KeyX',
  6: 'KeyC',
  7: 'KeyV',
  8: 'KeyA',
  9: 'KeyS',
  10: 'KeyQ',
  11: 'KeyW',
  12: 'Enter', // Start
  13: 'Space', // Select/Action
};

class Input {
  constructor() {
    this.keys = new Map();
    this.prev = new Map();
    this.justPressedKeys = new Set();
    this.mouse = { x: 0, y: 0, down: false, prevDown: false, pressed: false };
    this.uiCallbacks = { setMousePosition: null, setMouseButton: null };

    // Multi-touch points in 640x360 design space, keyed by touch identifier.
    // Additive to the single-touch→mouse mapping (which stays for back-compat);
    // carts that need dual-stick mobile read input.touches(). { id, x, y }.
    this.touchPoints = new Map();

    // Gamepad state
    this.gamepadButtons = new Map();
    this.gamepadPrev = new Map();
    this.gamepadKeys = new Map();
    this.gamepadKeysPrev = new Map();
    this.gamepadAxes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
    this.gamepadDeadzone = 0.15;

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', e => {
        this.setKeyState(e.code, true);
      });
      window.addEventListener('keyup', e => {
        this.setKeyState(e.code, false);
      });
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.justPressedKeys.clear();
        this.mouse.down = false;
        this.mouse.pressed = false;
      });

      if (typeof window.PointerEvent === 'function') {
        // Capture pointer events before renderer-level handlers can swallow them.
        window.addEventListener(
          'pointermove',
          e => {
            if (e.pointerType === 'touch') return;
            this.updateMousePosition(e.clientX, e.clientY);
          },
          true
        );

        window.addEventListener(
          'pointerdown',
          e => {
            if (e.pointerType === 'touch') return;
            this.updateMousePosition(e.clientX, e.clientY);
            this.setMouseDown(true);
          },
          true
        );

        window.addEventListener(
          'pointerup',
          e => {
            if (e.pointerType === 'touch') return;
            this.updateMousePosition(e.clientX, e.clientY);
            this.setMouseDown(false);
          },
          true
        );

        window.addEventListener(
          'pointercancel',
          e => {
            if (e.pointerType === 'touch') return;
            this.setMouseDown(false);
          },
          true
        );
      } else {
        // Mouse event listeners for older browsers without PointerEvent support.
        window.addEventListener('mousemove', e => {
          this.updateMousePosition(e.clientX, e.clientY);
        });

        window.addEventListener('mousedown', e => {
          this.updateMousePosition(e.clientX, e.clientY);
          this.setMouseDown(true);
        });

        window.addEventListener('mouseup', e => {
          this.updateMousePosition(e.clientX, e.clientY);
          this.setMouseDown(false);
        });
      }

      // Touch event listeners — map touch to mouse state + Space key for canvas taps
      this._touchActive = false;

      const handleTouchStart = e => {
        const canvas = document.querySelector('canvas');
        if (!canvas) return;
        // Only handle touches on the canvas element itself
        if (e.target !== canvas) return;
        e.preventDefault();

        const touch = e.changedTouches[0];
        this.updateMousePosition(touch.clientX, touch.clientY);
        this.setMouseDown(true);
        this._touchActive = true;

        // Track every changed touch for multi-touch carts (dual-stick mobile).
        for (const t of e.changedTouches) {
          const p = this.clientToDesign(t.clientX, t.clientY);
          this.touchPoints.set(t.identifier, { id: t.identifier, x: p.x, y: p.y });
        }

        // Tap on canvas also triggers Space key so "press space to start" works on mobile
        this.setKeyState('Space', true);
      };

      const handleTouchMove = e => {
        if (!this._touchActive) return;
        const canvas = document.querySelector('canvas');
        if (!canvas) return;
        e.preventDefault();

        const touch = e.changedTouches[0];
        this.updateMousePosition(touch.clientX, touch.clientY);

        for (const t of e.changedTouches) {
          const p = this.clientToDesign(t.clientX, t.clientY);
          const tp = this.touchPoints.get(t.identifier);
          if (tp) {
            tp.x = p.x;
            tp.y = p.y;
          } else {
            this.touchPoints.set(t.identifier, { id: t.identifier, x: p.x, y: p.y });
          }
        }
      };

      const handleTouchEnd = e => {
        for (const t of e.changedTouches) this.touchPoints.delete(t.identifier);
        if (!this._touchActive) return;
        e.preventDefault();
        // Only release the synthetic pointer/Space once no touches remain.
        if (this.touchPoints.size === 0) {
          this.setMouseDown(false);
          this._touchActive = false;
          this.setKeyState('Space', false);
        }
      };

      window.addEventListener('touchstart', handleTouchStart, { passive: false });
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd, { passive: false });
      window.addEventListener('touchcancel', handleTouchEnd, { passive: false });

      // Gamepad connection events
      window.addEventListener('gamepadconnected', _e => {
        // Gamepad connected
      });

      window.addEventListener('gamepaddisconnected', _e => {
        this.gamepadButtons.clear();
        this.gamepadPrev.clear();
        this.gamepadKeys.clear();
        this.gamepadKeysPrev.clear();
        this.gamepadAxes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
      });
    }
  }

  setKeyState(code, down) {
    if (down && !this.keys.get(code)) {
      this.justPressedKeys.add(code);
    }
    this.keys.set(code, down);
  }

  // Convert client (CSS px) coords to the 640x360 design space carts draw in.
  clientToDesign(clientX, clientY) {
    const canvas = document.querySelector('canvas');
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - rect.left) / rect.width) * 640),
      y: Math.floor(((clientY - rect.top) / rect.height) * 360),
    };
  }

  updateMousePosition(clientX, clientY) {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.mouse.x = Math.floor(((clientX - rect.left) / rect.width) * 640);
    this.mouse.y = Math.floor(((clientY - rect.top) / rect.height) * 360);

    if (this.uiCallbacks.setMousePosition) {
      this.uiCallbacks.setMousePosition(this.mouse.x, this.mouse.y);
    }
  }

  setMouseDown(down) {
    if (down && !this.mouse.down) {
      this.mouse.pressed = true;
    }
    this.mouse.down = down;

    if (this.uiCallbacks.setMouseButton) {
      this.uiCallbacks.setMouseButton(down);
    }
  }

  pollGamepad() {
    const gamepads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gamepad = Array.from(gamepads).find(pad => pad && pad.connected !== false);
    this.gamepadButtons.clear();
    this.gamepadKeys.clear();
    this.gamepadAxes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };

    if (gamepad) {
      // Keep the legacy A→Start / B→Select aliases as well as standard faces.
      gamepad.buttons.forEach((button, index) => {
        if (button.pressed) {
          for (const code of GAMEPAD_KEYS[index] || []) this.gamepadKeys.set(code, true);
          if (index === 0) this.gamepadButtons.set(12, true);
          if (index === 1) this.gamepadButtons.set(13, true);
        }
        const mappedButton = GAMEPAD_BUTTONS[index];
        if (mappedButton !== undefined) {
          this.gamepadButtons.set(
            mappedButton,
            !!this.gamepadButtons.get(mappedButton) || button.pressed
          );
        }
      });

      // Read axes with deadzone
      if (gamepad.axes.length >= 4) {
        this.gamepadAxes.leftX =
          Math.abs(gamepad.axes[0]) > this.gamepadDeadzone ? gamepad.axes[0] : 0;
        this.gamepadAxes.leftY =
          Math.abs(gamepad.axes[1]) > this.gamepadDeadzone ? gamepad.axes[1] : 0;
        this.gamepadAxes.rightX =
          Math.abs(gamepad.axes[2]) > this.gamepadDeadzone ? gamepad.axes[2] : 0;
        this.gamepadAxes.rightY =
          Math.abs(gamepad.axes[3]) > this.gamepadDeadzone ? gamepad.axes[3] : 0;
      }
      for (const [code, axis, sign] of [
        ['ArrowLeft', 'leftX', -1],
        ['ArrowRight', 'leftX', 1],
        ['ArrowUp', 'leftY', -1],
        ['ArrowDown', 'leftY', 1],
      ]) {
        if (this.gamepadAxes[axis] * sign > 0.35) this.gamepadKeys.set(code, true);
      }
    }
  }

  // Connect UI system callbacks
  connectUI(setMousePosition, setMouseButton) {
    this.uiCallbacks.setMousePosition = setMousePosition;
    this.uiCallbacks.setMouseButton = setMouseButton;
  }
  reset() {
    this.keys.clear();
    this.prev.clear();
    this.justPressedKeys.clear();
    this.touchPoints.clear();
    this.mouse.x = 0;
    this.mouse.y = 0;
    this.mouse.down = false;
    this.mouse.prevDown = false;
    this.mouse.pressed = false;
    this.gamepadButtons.clear();
    this.gamepadPrev.clear();
    this.gamepadKeys.clear();
    this.gamepadKeysPrev.clear();
    this.gamepadAxes.leftX = 0;
    this.gamepadAxes.leftY = 0;
    this.gamepadAxes.rightX = 0;
    this.gamepadAxes.rightY = 0;
    this._touchActive = false;

    if (this.uiCallbacks.setMousePosition) {
      this.uiCallbacks.setMousePosition(0, 0);
    }
    if (this.uiCallbacks.setMouseButton) {
      this.uiCallbacks.setMouseButton(false);
    }
  }
  step() {
    this.prev = new Map(this.keys);
    this.mouse.prevDown = this.mouse.down;
    this.mouse.pressed = false;
    this.justPressedKeys.clear();
    this.gamepadPrev = new Map(this.gamepadButtons);
    this.gamepadKeysPrev = new Map(this.gamepadKeys);
    this.pollGamepad(); // Poll gamepad state every frame
  }
  btn(i) {
    // Check keyboard OR gamepad
    return this.key(KEYMAP[i | 0] || '') || !!this.gamepadButtons.get(i | 0);
  }
  btnp(i) {
    const code = KEYMAP[i | 0] || '';
    const keyPressed = this.keyp(code);
    const gamepadPressed = !!this.gamepadButtons.get(i | 0) && !this.gamepadPrev.get(i | 0);
    return keyPressed || gamepadPressed;
  }
  key(code) {
    return !!this.keys.get(code) || !!this.gamepadKeys.get(code);
  } // Direct key code checking — is currently held
  keyp(code) {
    return (
      this.justPressedKeys.has(code) ||
      (this.key(code) && !this.prev.get(code) && !this.gamepadKeysPrev.get(code))
    );
  } // just-pressed this frame

  // Gamepad-specific functions
  getGamepadAxis(axisName) {
    return this.gamepadAxes[axisName] || 0;
  }

  isGamepadConnected() {
    const gamepads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    return Array.from(gamepads).some(pad => pad && pad.connected !== false);
  }

  // Helper functions for easier key checking
  isKeyDown(keyCode) {
    // Space must be checked before single-char conversion (' ' → 'Key ' is wrong)
    if (keyCode === ' ') keyCode = 'Space';
    // Handle single character keys by converting to KeyCode format
    if (keyCode.length === 1) {
      keyCode = 'Key' + keyCode.toUpperCase();
    }
    return this.key(keyCode);
  }

  isKeyPressed(keyCode) {
    // Space must be checked before single-char conversion (' ' → 'Key ' is wrong)
    if (keyCode === ' ') keyCode = 'Space';
    // Handle single character keys by converting to KeyCode format
    if (keyCode.length === 1) {
      keyCode = 'Key' + keyCode.toUpperCase();
    }
    return this.keyp(keyCode);
  }
}

export const input = new Input();

export function inputApi() {
  return {
    exposeTo(target) {
      Object.assign(target, {
        btn: i => input.btn(i),
        btnp: i => input.btnp(i),
        key: code => input.key(code),
        keyp: code => input.keyp(code),
        isKeyDown: code => input.isKeyDown(code),
        isKeyPressed: code => input.isKeyPressed(code),
        // Mouse functions
        mouseX: () => input.mouse.x,
        mouseY: () => input.mouse.y,
        mouseDown: () => input.mouse.down,
        mousePressed: () => input.mouse.pressed || (input.mouse.down && !input.mouse.prevDown),
        // Multi-touch (mobile): array of active { id, x, y } in 640x360 space.
        // Empty on desktop / no touch. Lets carts build dual-stick controls.
        touches: () =>
          Array.from(input.touchPoints.values()).map(t => ({ id: t.id, x: t.x, y: t.y })),
        touchCount: () => input.touchPoints.size,
        // Gamepad functions
        gamepadAxis: axisName => input.getGamepadAxis(axisName),
        gamepadConnected: () => input.isGamepadConnected(),
        // Axis aliases for convenience
        leftStickX: () => input.getGamepadAxis('leftX'),
        leftStickY: () => input.getGamepadAxis('leftY'),
        rightStickX: () => input.getGamepadAxis('rightX'),
        rightStickY: () => input.getGamepadAxis('rightY'),
      });
    },
    step() {
      input.step();
    },
    connectUI(setMousePosition, setMouseButton) {
      input.connectUI(setMousePosition, setMouseButton);
    },
    reset() {
      input.reset();
    },
  };
}
