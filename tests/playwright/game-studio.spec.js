// Drives Game Studio in the shipped shell (public/os9-shell) as a person would,
// so a broken starter, runtime or stale shell build fails here first.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Room for slow software rendering on CI.
test.describe.configure({ timeout: 90_000 });

const FLAT_API_CART = `let mine;
export function init() { mine = createCube(2, 0xff0000, [0, 0, -5]); }
export function draw() {}`;

const studio = readFileSync(
  new URL('../../os9-shell/src/apps/GameStudio.tsx', import.meta.url),
  'utf8'
);
const demos = [...studio.matchAll(/name: '([^']+)',\s*path: '([^']+)'/g)].map(m => ({
  name: m[1],
  path: m[2],
}));

async function open(page, saved) {
  await page.route(/googletagmanager|google-analytics/, route => route.abort());
  if (saved !== undefined) {
    await page.addInitScript(code => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('nova64_cart_my-game.js', code);
      localStorage.setItem('nova64_cart_list', '["my-game.js"]');
    }, saved);
  }
  await page.goto('/os9-shell/index.html?app=studio');
  await expect(page.locator('.cm-content')).toBeVisible({ timeout: 30_000 });
}

const run = page => page.locator('button', { hasText: 'RUN' }).click();
const running = page =>
  expect(page.getByText('Game is running!')).toBeAttached({ timeout: 45_000 });

test('a new game runs and draws', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) errors.push(m.text());
  });
  await open(page);
  await run(page);
  await running(page);
  const runtime = page.frames().find(f => f.url().includes('studio=1'));
  // The cart's own update() has to keep running, not just load.
  await runtime.waitForFunction(() => globalThis.nova64 && globalThis.getFPS?.() > 0);
  await expect(page.getByTitle('Nova64 Preview')).toBeVisible();
  expect(await runtime.evaluate(() => globalThis.__nova64CartErrors())).toEqual([]);
  expect(errors).toEqual([]);

  // Run has to work every time, not only the first.
  await run(page);
  await expect(page.getByText('Game is running!')).toHaveCount(2, { timeout: 45_000 });
});

test('a cart saved with the old API explains itself, and New recovers without losing it', async ({
  page,
}) => {
  await open(page, FLAT_API_CART);
  await run(page);
  await expect(page.getByText(/Runtime error: .*nova64\.scene\.createCube/)).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.getByText(/Click .* New/)).toBeVisible();

  page.on('dialog', d => d.accept());
  await page.locator('button', { hasText: 'New' }).click();
  await expect(page.locator('.cm-content')).toContainText('nova64.scene');
  await run(page);
  await running(page);
  expect(await page.evaluate(() => localStorage.getItem('nova64_cart_my-game-2.js'))).toBe(
    FLAT_API_CART
  );
});

test('a runtime that never starts is reported instead of loading forever', async ({ page }) => {
  await page.route('**/console.html?studio=1', route =>
    route.fulfill({ status: 504, contentType: 'text/html', body: '' })
  );
  await page.clock.install();
  await open(page);
  await run(page);
  await expect(page.getByTitle('Nova64 Preview')).toBeAttached();
  await page.clock.fastForward(20_000);
  await expect(page.getByText(/runtime at .* did not start/)).toBeVisible();
});

test('every demo in the menu exists', async ({ request }) => {
  expect(demos.length).toBeGreaterThan(20);
  const missing = [];
  await Promise.all(
    demos.map(async d => {
      const res = await request.get(d.path);
      if (!res.ok() || !(await res.text()).includes('init')) missing.push(d.path);
    })
  );
  expect(missing).toEqual([]);
});

test('a demo loads and runs from the menu', async ({ page }) => {
  await open(page);
  await page.locator('button', { hasText: 'Demos' }).click();
  await page.getByText('Space Harrier').last().click();
  await running(page);
});
