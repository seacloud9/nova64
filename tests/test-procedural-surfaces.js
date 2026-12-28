// Tests for runtime/procedural-surfaces.js — the noise texture generator behind
// setSurface(). Run: node --test tests/test-procedural-surfaces.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProceduralSurfaces } from '../runtime/procedural-surfaces.js';

const surfaces = createProceduralSurfaces();
const SIZE = 64;

function block(path) {
  const s = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const a = s.indexOf('// BEGIN procedural-surfaces');
  const b = s.indexOf('// END procedural-surfaces');
  assert.ok(a >= 0 && b > a, `markers missing in ${path}`);
  return s
    .slice(a, b)
    .split('\n')
    .map(l => l.trim())
    .join('\n');
}

// Mean absolute RGB difference between two columns (or rows) of a map.
function lineDiff(buf, S, a, b, vertical) {
  let sum = 0;
  for (let i = 0; i < S; i++) {
    const ja = (vertical ? i * S + a : a * S + i) * 4;
    const jb = (vertical ? i * S + b : b * S + i) * 4;
    for (let c = 0; c < 3; c++) sum += Math.abs(buf[ja + c] - buf[jb + c]);
  }
  return sum / (S * 3);
}

test('Godot shim carries an identical copy of createProceduralSurfaces (fix: node scripts/sync-core-compat.mjs)', () => {
  assert.equal(
    block('../nova64-godot/godot_project/shim/nova64-compat.js'),
    block('../runtime/procedural-surfaces.js')
  );
});

test('every preset produces full RGBA maps with real variation', () => {
  const names = surfaces.presetNames();
  assert.ok(names.length >= 20, `expected a broad preset library, got ${names.length}`);
  for (const name of names) {
    const g = surfaces.generate(name, { size: SIZE });
    for (const key of ['albedo', 'normal', 'orm']) {
      assert.equal(g[key].length, SIZE * SIZE * 4, `${name}.${key} size`);
    }
    const lum = new Set();
    for (let i = 0; i < g.albedo.length; i += 4 * 7)
      lum.add(g.albedo[i] + g.albedo[i + 1] + g.albedo[i + 2]);
    assert.ok(lum.size > 8, `${name} albedo is nearly flat`);
    // Tangent-space normals point out of the surface.
    for (let i = 2; i < g.normal.length; i += 4)
      assert.ok(g.normal[i] >= 128, `${name} normal z < 0`);
  }
});

test('maps tile without a seam at the wrap edges', () => {
  for (const name of surfaces.presetNames()) {
    const g = surfaces.generate(name, { size: SIZE });
    for (const vertical of [true, false]) {
      // Patterns with hard edges (panels, bricks) have real steps inside the
      // tile too, so the wrap edge only has to look like the worst of those.
      let interior = 0;
      for (let k = 0; k < SIZE - 1; k++) {
        interior = Math.max(interior, lineDiff(g.albedo, SIZE, k, k + 1, vertical));
      }
      const wrap = lineDiff(g.albedo, SIZE, SIZE - 1, 0, vertical);
      assert.ok(
        wrap <= interior * 1.25 + 2,
        `${name} ${vertical ? 'u' : 'v'} seam: wrap ${wrap.toFixed(1)} vs worst interior ${interior.toFixed(1)}`
      );
    }
  }
});

test('same seed is deterministic, a new seed changes the pattern', () => {
  const a = surfaces.generate('stone', { size: 32, seed: 3 });
  const b = surfaces.generate('stone', { size: 32, seed: 3 });
  const c = surfaces.generate('stone', { size: 32, seed: 4 });
  assert.deepEqual(a.albedo, b.albedo);
  assert.notDeepEqual(a.albedo, c.albedo);
});

test('describe resolves preset defaults, overrides and rgba8 BigInt colours', () => {
  const d = surfaces.describe('metal');
  assert.equal(d.metalness, 1);
  assert.equal(surfaces.describe('stone', { roughness: 0.2 }).roughness, 0.2);
  assert.equal(surfaces.describe('nope'), null);
  // rgba8(255, 0, 0, 255) packs 16 bits per channel.
  const red = (0xffffn << 48n) | 0xffffn;
  const g = surfaces.generate('plastic', { size: 16, color: red });
  assert.ok(
    g.albedo[0] > 200 && g.albedo[1] < 40 && g.albedo[2] < 40,
    'BigInt colour should tint red'
  );
});

test('glowing presets carry an emissive mask, unlit ones do not', () => {
  assert.ok(surfaces.generate('lava', { size: 16 }).emissive);
  assert.equal(surfaces.generate('stone', { size: 16 }).emissive, null);
  assert.ok(surfaces.generate('hex', { size: 16, emissive: 0x00ffff }).emissive);
});

test('noise3 stays in range and varies smoothly', () => {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < 2000; i++) {
    const v = surfaces.noise3(i * 0.137, i * 0.071, i * 0.053, 7, 5);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  assert.ok(min > -1.2 && max < 1.2, `noise3 out of range: ${min}..${max}`);
  assert.ok(max - min > 0.5, 'noise3 should vary');
  const a = surfaces.noise3(1, 2, 3);
  const b = surfaces.noise3(1.001, 2, 3);
  assert.ok(Math.abs(a - b) < 0.02, 'noise3 should be continuous');
});
