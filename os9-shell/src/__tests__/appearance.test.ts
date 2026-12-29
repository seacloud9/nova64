// Window styles, icon treatments and live wallpapers: persistence and catalogs.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const saved = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
});

/** Stores read localStorage once, on import. */
async function freshStores() {
  vi.resetModules();
  return import('../os/stores');
}

describe('appearance settings', () => {
  beforeEach(() => saved.clear());

  it('starts with glass windows, Aero icons and generative art', async () => {
    const { useStyleStore, useDesktopBackgroundStore } = await freshStores();
    expect(useStyleStore.getState()).toMatchObject({ windowStyle: 'glass', iconStyle: 'aero' });
    expect(useDesktopBackgroundStore.getState()).toMatchObject({ backgroundType: 'art', artId: 'silk' });
  });

  it('brings matching windows with a desktop style, and lets them be changed after', async () => {
    const first = await freshStores();
    expect(first.useStyleStore.getState().shellStyle).toBe('nova');
    first.useStyleStore.getState().setShellStyle('xp');
    expect(first.useStyleStore.getState()).toMatchObject({ shellStyle: 'xp', windowStyle: 'luna' });
    first.useStyleStore.getState().setWindowStyle('minimal');

    const { useStyleStore, useDesktopBackgroundStore } = await freshStores();
    expect(useStyleStore.getState()).toMatchObject({ shellStyle: 'xp', windowStyle: 'minimal' });
    // The wallpaper only follows when asked to.
    expect(useDesktopBackgroundStore.getState().artId).toBe('silk');
  });

  it('remembers choices across reloads', async () => {
    const first = await freshStores();
    first.useStyleStore.getState().setWindowStyle('platinum');
    first.useStyleStore.getState().setIconStyle('pixel');
    first.useDesktopBackgroundStore.getState().setArt('obsidian', 42);

    const { useStyleStore, useDesktopBackgroundStore } = await freshStores();
    expect(useStyleStore.getState()).toMatchObject({ windowStyle: 'platinum', iconStyle: 'pixel' });
    expect(useDesktopBackgroundStore.getState()).toMatchObject({ backgroundType: 'art', artId: 'obsidian', artSeed: 42 });
  });

  it('keeps a wallpaper saved by an earlier version', async () => {
    saved.set('nova64-desktop-background', JSON.stringify({ type: 'preset', presetId: 'aurora', solidColor: '#123456' }));
    const { useDesktopBackgroundStore } = await freshStores();
    expect(useDesktopBackgroundStore.getState()).toMatchObject({ backgroundType: 'preset', presetId: 'aurora', solidColor: '#123456' });
  });

  it('falls back to defaults on unknown or corrupt values', async () => {
    saved.set('nova64-window-style', 'vista');
    saved.set('nova64-desktop-background', '{oops');
    const { useStyleStore, useDesktopBackgroundStore } = await freshStores();
    expect(useStyleStore.getState().windowStyle).toBe('glass');
    expect(useDesktopBackgroundStore.getState().artId).toBe('silk');
  });

  it('shuffling keeps the artwork and changes the seed', async () => {
    const { useDesktopBackgroundStore } = await freshStores();
    useDesktopBackgroundStore.getState().setArt('ridges', 1);
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.5);
    useDesktopBackgroundStore.getState().shuffleArt();
    expect(useDesktopBackgroundStore.getState()).toMatchObject({ artId: 'ridges', artSeed: 5000 });
  });
});

describe('wallpaper catalogs', () => {
  it('ships a preview for the 3D render and for every screensaver', async () => {
    const { screensaverHacks } = await import('../screensavers');
    const files = Object.keys(import.meta.glob('../../public/wallpapers/previews/*.jpg'));
    for (const name of ['obsidian-dark', 'obsidian-light', ...screensaverHacks.map((h) => h.id)]) {
      expect(files).toContain(`../../public/wallpapers/previews/${name}.jpg`);
    }
  });

  it('lists the same screensavers in the picker as in the registry', async () => {
    const { screensaverHacks } = await import('../screensavers');
    const { SCREENSAVERS } = await import('../screensavers/catalog');
    expect(SCREENSAVERS).toEqual(screensaverHacks.map(({ id, name }) => ({ id, name })));
  });

  it('runs screensaver wallpapers on their own instance', async () => {
    const { createHack, getHackById } = await import('../screensavers');
    expect(createHack('matrix').id).toBe('matrix');
    expect(createHack('matrix')).not.toBe(getHackById('matrix'));
  });

  it('gives the same random sequence for the same seed', async () => {
    const { seededRandom } = await import('../wallpapers/currents');
    const take = (seed: number) => Array.from({ length: 5 }, seededRandom(seed));
    expect(take(17)).toEqual(take(17));
    expect(take(17)).not.toEqual(take(18));
  });
});
