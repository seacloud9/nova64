// Games started from the shell's Game Launcher must open in front of it.
import { test, expect } from '@playwright/test';

// Room for slow software rendering on CI.
test.describe.configure({ timeout: 90_000 });

// Title of the window that is really on top at a point, as a click would find it.
const topWindow = (page, x, y) =>
  page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[data-window-id]')?.querySelector('.window-title')
        ?.textContent ?? null,
    [x, y]
  );

test('a game opens above the launcher, every time', async ({ page }) => {
  await page.route(/googletagmanager|google-analytics/, route => route.abort());
  await page.goto('/os9-shell/index.html?app=game-launcher');

  for (const name of ['SPACE HARRIER', 'F-ZERO RACING']) {
    const tile = page.locator('.window-content').getByText(name).first();
    await expect(tile).toBeVisible({ timeout: 30_000 });
    await tile.scrollIntoViewIfNeeded();
    const box = await tile.boundingBox();
    await tile.click();
    await expect(page.getByTitle('Nova64 Cart')).toBeAttached();

    const at = [box.x + box.width / 2, box.y + box.height / 2];
    await expect.poll(() => topWindow(page, ...at)).toContain(name);

    // Closing the game brings the launcher back for the next one.
    await page
      .locator('[data-window-id]', { has: page.getByTitle('Nova64 Cart') })
      .locator('.window-close')
      .click();
    await expect.poll(() => topWindow(page, ...at)).toContain('Game Launcher');
  }
});

test('pressing a window behind another brings it forward', async ({ page }) => {
  await page.route(/googletagmanager|google-analytics/, route => route.abort());
  await page.goto('/os9-shell/index.html?app=game-launcher');
  const [launcher, game] = [0, 1].map(i => page.locator('[data-window-id]').nth(i));
  await expect(launcher).toBeVisible({ timeout: 30_000 });
  await launcher.getByText('SPACE HARRIER').first().click();

  // Out of full screen, the game sits a little lower and to the right.
  await game.locator('.window-zoom').click();
  const box = await launcher.boundingBox();
  const corner = [box.x + 15, box.y + 12];
  await expect.poll(() => topWindow(page, ...corner)).toContain('Game Launcher');
  await page.mouse.click(...corner);
  const z = w => w.evaluate(el => Number(el.style.zIndex));
  expect(await z(launcher)).toBeGreaterThan(await z(game));
});
