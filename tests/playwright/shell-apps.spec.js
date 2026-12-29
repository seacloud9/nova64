// The shell's own apps and desktop styles, in the built shell.
import { test, expect } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });

const open = async (page, query, settings = {}) => {
  await page.route(/googletagmanager|google-analytics/, route => route.abort());
  await page.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, settings);
  await page.goto(`/os9-shell/index.html${query}`);
};

/** Half a second of a quiet tone, as a WAV file. */
const wav = () => {
  const frames = 4000;
  const data = Buffer.alloc(44 + frames * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + frames * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(8000, 24);
  data.writeUInt32LE(16000, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) data.writeInt16LE(3000 * Math.sin(i / 5), 44 + i * 2);
  return data;
};

const position = page => page.getByLabel('Position in song').evaluate(input => Number(input.value));

test('Nova Music plays a built-in song and stops when its window closes', async ({ page }) => {
  // The player isn't in the document, so keep hold of what it creates.
  await page.addInitScript(() => {
    const Original = window.Audio;
    window.Audio = function () {
      return (window.__music = new Original());
    };
  });
  await open(page, '?app=music');
  await page.getByRole('button', { name: 'Play', exact: true }).click({ timeout: 30_000 });
  await expect.poll(() => position(page), { timeout: 30_000 }).toBeGreaterThan(0.5);
  expect(await page.evaluate(() => window.__music.paused)).toBe(false);

  await page.locator('.window-close').click();
  await expect.poll(() => page.evaluate(() => window.__music.paused)).toBe(true);
});

test('Nova Music keeps added files, and moves past one it cannot play', async ({ page }) => {
  await open(page, '?app=music');
  const input = page.locator('.music input[type=file][accept]');
  await input.waitFor({ state: 'attached', timeout: 30_000 });
  await input.setInputFiles([
    { name: '01 - Broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not music') },
    { name: '02 - The Testers - Good Tone.wav', mimeType: 'audio/wav', buffer: wav() },
  ]);
  await expect(page.getByRole('button', { name: /Good Tone.*The Testers/ })).toBeVisible();

  await page.getByRole('button', { name: /^Broken/ }).click();
  await expect(page.locator('.music-notice')).toContainText('Could not play “Broken”');
  await expect(page.locator('.music-title h2')).not.toHaveText('Broken');

  await page.reload();
  await expect(page.getByRole('button', { name: /Good Tone/ })).toBeVisible({ timeout: 30_000 });
});

test('Documentation opens on its index and follows links', async ({ page }) => {
  await open(page, '?app=docs');
  const picker = page.getByLabel('Documentation page');
  await expect(picker).toBeVisible({ timeout: 30_000 });
  await expect(picker.locator('option:checked')).toHaveText('Contents');
  const docs = page.frameLocator('iframe[title="Nova64 Documentation"]');
  await expect(docs.locator('h1')).toContainText('NOVA64');

  await docs.locator('a[href$="/docs/audio"]').first().click();
  await expect(picker.locator('option:checked')).toHaveText('Audio');
  await page.getByRole('button', { name: 'Contents' }).click();
  await expect(picker.locator('option:checked')).toHaveText('Contents');
});

for (const theme of ['dark', 'light']) {
  test(`System Profiler is readable in the ${theme} theme, in every window style`, async ({
    page,
  }) => {
    await open(page, '?app=com.nova64.profiler', { 'nova64-desktop-theme': theme });
    await expect(page.locator('.profiler dl').first()).toBeVisible({ timeout: 30_000 });
    for (const style of ['glass', 'minimal', 'platinum', 'nova', 'adwaita', 'luna']) {
      const text = await page.evaluate(style => {
        document.documentElement.setAttribute('data-window-style', style);
        const lightness = el => {
          const canvas = document.createElement('canvas').getContext('2d');
          canvas.fillStyle = getComputedStyle(el).color;
          canvas.fillRect(0, 0, 1, 1);
          const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
          return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        };
        return ['.profiler dt', '.profiler dd', '.profiler h3'].map(s =>
          lightness(document.querySelector(s))
        );
      }, style);
      for (const value of text) {
        if (theme === 'dark') expect(value, style).toBeGreaterThan(0.6);
        else expect(value, style).toBeLessThan(0.45);
      }
    }
  });
}

test('every desktop style can open an app and bring back a minimised window', async ({ page }) => {
  await open(page, '?app=appearance');
  const styles = page.getByRole('radiogroup', { name: 'Desktop style' });
  await expect(styles).toBeVisible({ timeout: 30_000 });
  const win = page.locator('[data-window-id]', { has: styles });
  const back = {
    Nova: page.locator('.minimized-dock-item'),
    GNOME: page.getByRole('button', { name: 'Appearance, open' }),
    'OS 9 Classic': page.locator('.minimized-dock-item'),
    'Windows XP': page.locator('.taskbar-window'),
    Glass: page.getByRole('button', { name: 'Appearance, open' }),
  };
  for (const [name, restore] of Object.entries(back)) {
    await styles.getByRole('radio', { name }).click();
    await win.locator('.window-minimize').click();
    await expect(styles).not.toBeInViewport();
    await restore.click();
    await expect(styles).toBeInViewport();
  }

  await styles.getByRole('radio', { name: 'Windows XP' }).click();
  await page.getByRole('button', { name: 'start', exact: true }).click();
  await page.locator('.start-menu').getByText('Nova Music').click();
  await expect(page.locator('.start-menu')).toHaveCount(0);
  await expect(page.locator('.music-play')).toBeVisible();
});
