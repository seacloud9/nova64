// The Studio's starter cart runs against the real list of runtime functions, so
// renaming or moving one breaks this test instead of every new game.
import { describe, it, expect } from 'vitest';
import { STARTER_CODE, upgradeSavedCart } from '../apps/studioStarter';
// @ts-expect-error plain JS module without type declarations
import { NAMESPACE_MAP } from '../../../runtime/namespace.js';
// @ts-expect-error plain JS module without type declarations
import { createStudioCartFunction } from '../../../runtime/studio-executor.js';

const OLD_STARTER = STARTER_CODE.replace(/const \{[^}]*\} = nova64\.\w+;\n+/g, '');

function play(code: string) {
  const calls: string[] = [];
  const nova64: Record<string, Record<string, unknown>> = {};
  for (const [group, names] of Object.entries(NAMESPACE_MAP as Record<string, string[]>)) {
    nova64[group] = {};
    for (const name of names) nova64[group][name] = () => (calls.push(name), true);
  }
  (globalThis as Record<string, unknown>).nova64 = nova64;
  try {
    const cart = createStudioCartFunction(code)();
    cart.init();
    cart.update(1 / 60);
    cart.draw();
  } finally {
    delete (globalThis as Record<string, unknown>).nova64;
  }
  return calls;
}

describe('Game Studio starter cart', () => {
  it('runs init, update and draw using only functions the runtime has', () => {
    expect(play(STARTER_CODE)).toEqual(
      expect.arrayContaining(['createCube', 'setCameraPosition', 'rotateMesh', 'print'])
    );
  });

  it('replaces an autosaved copy of the old starter, which no longer runs', () => {
    expect(() => play(OLD_STARTER)).toThrow('createCube is not defined');
    expect(upgradeSavedCart(OLD_STARTER)).toBe(STARTER_CODE);
  });

  it('never touches a cart the user edited', () => {
    const edited = OLD_STARTER.replace('0x0088ff', '0xff0000');
    expect(upgradeSavedCart(edited)).toBe(edited);
  });
});
