#!/usr/bin/env node
// Tests that rgba8() BigInt colors survive the 3D material pipeline boundary.
// The BigInt color type can't pass through JSON.stringify or THREE.Color —
// normalizeColorToHex must convert it before those calls.

import assert from 'assert';
import { GpuThreeJS } from '../runtime/backends/threejs/gpu-threejs.js';
import { normalizeColorToHex, materialsModule } from '../runtime/backends/threejs/materials.js';
import { stdApi, rgba8 as runtimeRgba8, unpackRGBA64 } from '../runtime/api.js';
import { Framebuffer64 } from '../runtime/framebuffer.js';

// Inline rgba8 / packRGBA64 so we can test the full roundtrip without loading
// the GPU layer (which depends on Three.js and browser globals).
const s = 257; // 255 * 257 = 65535 = max uint16
function packRGBA64(r, g, b, a) {
  return (BigInt(r) << 48n) | (BigInt(g) << 32n) | (BigInt(b) << 16n) | BigInt(a);
}
function rgba8(r, g, b, a = 255) {
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return packRGBA64(clamp(r) * s, clamp(g) * s, clamp(b) * s, clamp(a) * s);
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${e.message}`);
    failed++;
  }
}

console.log('\nColor Compatibility Tests\n');

test('rgba8 returns BigInt', () => {
  assert.strictEqual(typeof rgba8(255, 255, 255), 'bigint');
});

test('normalizeColorToHex converts white BigInt to 0xffffff', () => {
  const c = rgba8(255, 255, 255, 255);
  assert.strictEqual(normalizeColorToHex(c), 0xffffff);
});

test('normalizeColorToHex converts black BigInt to 0x000000', () => {
  const c = rgba8(0, 0, 0, 255);
  assert.strictEqual(normalizeColorToHex(c), 0x000000);
});

test('normalizeColorToHex converts rgba8(0, 170, 255) to correct hex', () => {
  const c = rgba8(0, 170, 255, 255);
  const hex = normalizeColorToHex(c);
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  // Allow ±1 rounding tolerance from uint16→uint8 conversion
  assert.ok(Math.abs(r - 0) <= 1, `r expected 0 got ${r}`);
  assert.ok(Math.abs(g - 170) <= 1, `g expected 170 got ${g}`);
  assert.ok(Math.abs(b - 255) <= 1, `b expected 255 got ${b}`);
});

test('normalizeColorToHex passes regular hex numbers through unchanged', () => {
  assert.strictEqual(normalizeColorToHex(0xff8800), 0xff8800);
  assert.strictEqual(normalizeColorToHex(0x000000), 0x000000);
  assert.strictEqual(normalizeColorToHex(0xffffff), 0xffffff);
});

test('normalizeColorToHex returns 0xffffff for null/undefined', () => {
  assert.strictEqual(normalizeColorToHex(undefined), 0xffffff);
  assert.strictEqual(normalizeColorToHex(null), 0xffffff);
});

test('normalizeColorToHex result can be JSON.stringify-ed without throwing', () => {
  const c = rgba8(255, 220, 80, 255);
  const hex = normalizeColorToHex(c);
  assert.doesNotThrow(() => JSON.stringify({ color: hex }));
});

test('normalizeColorToHex result is a Number (not BigInt)', () => {
  const c = rgba8(100, 200, 50, 255);
  assert.strictEqual(typeof normalizeColorToHex(c), 'number');
});

test('2D colours: 0xRRGGBB is opaque and matches rgba8()', () => {
  assert.deepEqual(unpackRGBA64(0x1a80ff), unpackRGBA64(runtimeRgba8(0x1a, 0x80, 0xff)));
  assert.deepEqual(unpackRGBA64(0x000000), unpackRGBA64(runtimeRgba8(0, 0, 0)));
});

test('2D colours: a longer hex literal is 0xRRGGBBAA', () => {
  assert.deepEqual(unpackRGBA64(0xff800040), unpackRGBA64(runtimeRgba8(255, 128, 0, 0x40)));
});

test('cls(), rect() and print() all accept hex colours', () => {
  const fb = new Framebuffer64(16, 16);
  const api = {};
  stdApi({ getFramebuffer: () => fb }).exposeTo(api);
  const px = (x, y) =>
    [...fb.pixels.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 4)].map(v => v / 257);
  api.cls(0x102030);
  assert.deepEqual(px(15, 15), [0x10, 0x20, 0x30, 255]);
  api.rect(0, 0, 2, 2, 0xff0000, true);
  assert.deepEqual(px(0, 0), [255, 0, 0, 255]);
  api.print('|', 8, 0, 0xffffff);
  assert.ok([...fb.pixels].filter(v => v === 65535).length > 16 * 16 + 12);
});

const makeMaterial = options => GpuThreeJS.prototype.createN64Material(options);

test('explicit glow intensity is honored without changing the shading model', () => {
  const material = makeMaterial({ color: 0x00aaff, emissive: 0x00aaff, intensity: 2 });
  assert.equal(material.emissiveIntensity, 2);
  assert.equal(material.type, 'MeshLambertMaterial');
  assert.equal(material.transparent, false);
});

test('emissive true uses the mesh color through the cache', () => {
  const cache = materialsModule({
    gpu: { createN64Material: makeMaterial },
    materialCache: new Map(),
  });
  const material = cache.getCachedMaterial({
    color: rgba8(0, 170, 255),
    emissive: true,
    intensity: 1.5,
  });
  assert.equal(material.emissive.getHex(), 0x00aaff);
  assert.equal(material.emissiveIntensity, 1.5);
});

test('emissive material without an emission color uses its authored palette', () => {
  const material = makeMaterial({ color: 0x00ff75, material: 'emissive', intensity: 2 });
  assert.equal(material.emissive.getHex(), 0x00ff75);
  assert.equal(material.emissiveIntensity, 2);
});

test('canonical emissiveIntensity takes precedence over intensity', () => {
  const material = makeMaterial({ emissive: 0x00aaff, emissiveIntensity: 0.4, intensity: 2 });
  assert.equal(material.emissiveIntensity, 0.4);
});

test('explicit alias zero disables glow and unspecified glow preserves legacy defaults', () => {
  assert.equal(makeMaterial({ emissive: 0x00aaff, intensity: 0 }).emissiveIntensity, 0);
  assert.equal(makeMaterial({ emissive: 0x00aaff }).emissiveIntensity, 0.3);
  assert.equal(makeMaterial({ color: 0x00aaff }).emissiveIntensity, 0);
});

test('material cache separates both intensity spellings and still reuses identical options', () => {
  const cache = materialsModule({
    gpu: { createN64Material: makeMaterial },
    materialCache: new Map(),
  });
  for (const field of ['intensity', 'emissiveIntensity']) {
    const low = { color: 0x00aaff, emissive: 0x00aaff, [field]: 0.4 };
    const high = { ...low, [field]: 2 };
    assert.notEqual(cache.getCachedMaterial(low), cache.getCachedMaterial(high));
    assert.equal(cache.getCachedMaterial(low), cache.getCachedMaterial(low));
  }
});

const status = failed === 0 ? 'PASS' : 'FAIL';
console.log(`\n${status} — ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
