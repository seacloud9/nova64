import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', { location: { hostname: 'nova64.test', origin: 'https://nova64.test' } });
const { GAMES, coverUrl, featuredGame } = await import('../games');
const { nearestInDirection } = await import('../os/spatialNav');

const carts = Object.keys(import.meta.glob('../../../../examples/*/code.js'));
const covers = Object.keys(import.meta.glob('../../../../public/assets/cart-thumbs/*.png'));

describe('mobile game catalog', () => {
  it.each(GAMES.map((g) => [g.name, g] as const))('%s has a cart and a cover', (_name, game) => {
    expect(carts).toContain(`../../../..${game.path}`);
    expect(covers).toContain(`../../../../public${new URL(coverUrl(game)).pathname}`);
  });

  it('has unique ids', () => {
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  });

  it('features a different game on consecutive days', () => {
    expect(featuredGame(new Date('2026-12-28')).id).not.toBe(featuredGame(new Date('2026-12-29')).id);
  });
});

describe('D-pad navigation', () => {
  const box = (left: number, top: number) => ({ left, top, width: 100, height: 100 });
  const grid = [box(120, 0), box(0, 120), box(120, 120), box(500, 0)];

  it('moves to the closest box in the pressed direction', () => {
    expect(nearestInDirection(box(0, 0), grid, [1, 0])).toBe(0);
    expect(nearestInDirection(box(0, 0), grid, [0, 1])).toBe(1);
  });

  it('stays put when nothing lies that way', () => {
    expect(nearestInDirection(box(0, 0), grid, [-1, 0])).toBe(-1);
  });
});
