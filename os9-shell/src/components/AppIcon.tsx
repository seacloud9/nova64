import type { CSSProperties, ReactNode } from 'react';
import { useStyleStore, type IconStyle } from '../os/stores';

interface Glyph {
  /** Tile gradient, light to deep. */
  from: string;
  to: string;
  art: ReactNode;
}

const dot = (cx: number, cy: number, r = 1.1) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

// 24x24 line drawings, 1.7 stroke. Ids match the app registry and desktop items.
const GLYPHS: Record<string, Glyph> = {
  hd: { from: '#8fa3c4', to: '#46587c', art: <><rect x="3.5" y="6" width="17" height="12" rx="2.5" /><path d="M3.5 14h17" />{dot(17, 16)}<path d="M6.5 16h5" /></> },
  'game-launcher': { from: '#ff7a8a', to: '#c22f6d', art: <><path d="M7.5 7.5h9a4.5 4.5 0 0 1 4.4 3.6l.9 4.3a2.4 2.4 0 0 1-4.2 2L15.5 15h-7l-2.1 2.4a2.4 2.4 0 0 1-4.2-2l.9-4.3a4.5 4.5 0 0 1 4.4-3.6Z" /><path d="M8 9.8v3M6.5 11.3h3" />{dot(15.2, 12.4)}{dot(17.4, 10.6)}</> },
  'sprite-editor': { from: '#ffb35c', to: '#e2593c', art: <><path d="M4 20l1-4.2L15.8 5a2.1 2.1 0 0 1 3 0l.2.2a2.1 2.1 0 0 1 0 3L8.2 19Z" /><path d="M13.8 7l3.2 3.2" /></> },
  studio: { from: '#5b8cff', to: '#3040b8', art: <><path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4M13.3 6l-2.6 12" /></> },
  docs: { from: '#4fc3d9', to: '#1b6f9c', art: <><path d="M12 7c-1.8-1.5-4.2-2-8-2v13c3.8 0 6.2.5 8 2 1.8-1.5 4.2-2 8-2V5c-3.8 0-6.2.5-8 2ZM12 7v13" /></> },
  hypernova: { from: '#b07cff', to: '#5b2bc0', art: <><rect x="7.5" y="4" width="12" height="13" rx="2" /><path d="M4.5 8v10a2 2 0 0 0 2 2h9" /><path d="M13.5 7.2l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1Z" /></> },
  'model-viewer': { from: '#4fd6a0', to: '#12806f', art: <><path d="M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7Z" /><path d="M4.5 7.7 12 12l7.5-4.3M12 12v8.5" /></> },
  trash: { from: '#98a0ad', to: '#565e6d', art: <><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.5h6.2a1.5 1.5 0 0 0 1.5-1.5l.9-12M10.3 11v5.5M13.7 11v5.5" /></> },
  paint: { from: '#ff8fc0', to: '#c0399a', art: <><path d="M12 4a8 8 0 1 0 0 16c1.5 0 2-.9 2-1.8 0-1.3-.9-1.6-.9-2.6 0-.9.8-1.5 1.8-1.5H17a3 3 0 0 0 3-3C20 7 16.4 4 12 4Z" />{dot(8, 11)}{dot(11, 7.7)}{dot(15.3, 8.7)}</> },
  notes: { from: '#ffd666', to: '#e09a1f', art: <><path d="M6 4h12a1.5 1.5 0 0 1 1.5 1.5V15L15 19.5H6A1.5 1.5 0 0 1 4.5 18V5.5A1.5 1.5 0 0 1 6 4Z" /><path d="M8 9h8M8 12.5h5M15 19.5V15h4.5" /></> },
  'cart-runner': { from: '#6f7bff', to: '#3a2f9e', art: <><path d="M6 3.5h12A1.5 1.5 0 0 1 19.5 5v14l-2 1.5h-11l-2-1.5V5A1.5 1.5 0 0 1 6 3.5Z" /><path d="M8 7h8v6H8ZM9.5 17v3.5M12 17v3.5M14.5 17v3.5" /></> },
  demoscene: { from: '#3fe0e0', to: '#255fbf', art: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /><path d="M12 6.8A5.2 5.2 0 0 1 17.2 12" /></> },
  emu: { from: '#ff9166', to: '#c4343c', art: <><circle cx="12" cy="6.5" r="2.8" /><path d="M12 9.3V15" /><path d="M6 15h12a2 2 0 0 1 2 2v1.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V17a2 2 0 0 1 2-2Z" />{dot(16.5, 17.2, 0.9)}</> },
  'retroarch-web': { from: '#9be564', to: '#2f8a4e', art: <><path d="M8 5l1.5 2.5M16 5l-1.5 2.5M7 7.5h10V10h2.5v5H17v-2H7v2H4.5v-5H7ZM8.5 13v3.5H11M15.5 13v3.5H13" />{dot(10, 10.2)}{dot(14, 10.2)}</> },
  'com.nova64.profiler': { from: '#7ad0ff', to: '#2f6fd0', art: <><path d="M3.5 12.5h4l2.5-7 4 13 2.5-6h4" /></> },
  music: { from: '#5fe3d0', to: '#1479b8', art: <><path d="M9 17.5V6.2l10-2v11.3" /><path d="M9 9.4l10-2" /><ellipse cx="6.6" cy="17.5" rx="2.4" ry="2" /><ellipse cx="16.6" cy="15.5" rx="2.4" ry="2" /></> },
  appearance: { from: '#ff9ad5', to: '#7a5cff', art: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" fillOpacity="0.35" /><path d="M12 4v16" /></> },
  finder: { from: '#6fb6ff', to: '#2b62c9', art: <><path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4.5l2 2.5H19A1.5 1.5 0 0 1 20.5 9.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z" /></> },
};
// Same app under another id: the switcher's desktop entry and the mobile emulator.
const ALIASES: Record<string, string> = { _finder: 'finder', 'com.nova64.finder': 'finder', emui: 'emu' };

const pixelCache = new Map<string, string>();

/** Rasterises an emoji at 20px so CSS can scale it back up with hard pixels. */
function pixelate(emoji: string): string {
  const cached = pixelCache.get(emoji);
  if (cached) return cached;
  const size = 20;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = `${size - 5}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, size / 2, size / 2 + 1.5);
  // Hard edges and a reduced palette, like a 16-bit sprite.
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    for (let c = 0; c < 3; c++) image.data[i + c] = Math.min(255, Math.round(image.data[i + c] / 36) * 36);
    image.data[i + 3] = image.data[i + 3] > 110 ? 255 : 0;
  }
  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  pixelCache.set(emoji, url);
  return url;
}

interface AppIconProps {
  id: string;
  /** Used by the Emoji and Pixel treatments, and for apps without a drawing. */
  emoji: string;
  size: number;
  /** Overrides the user's setting, for previews. */
  treatment?: IconStyle;
}

export function AppIcon({ id, emoji, size, treatment }: AppIconProps) {
  const preferred = useStyleStore((s) => s.iconStyle);
  const style = treatment ?? preferred;
  const glyph = GLYPHS[ALIASES[id] ?? id];

  if (style === 'pixel') {
    return <img className="app-icon app-icon--pixel" src={pixelate(emoji)} width={size} height={size} alt="" draggable={false} />;
  }
  if (style === 'emoji' || !glyph) {
    return (
      <span className="app-icon app-icon--emoji" style={{ width: size, height: size, fontSize: size * 0.86 }} aria-hidden="true">
        {emoji}
      </span>
    );
  }
  return (
    <span
      className={`app-icon app-icon--${style}`}
      style={{ width: size, height: size, '--icon-from': glyph.from, '--icon-to': glyph.to } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        {glyph.art}
      </svg>
    </span>
  );
}
