// Pickers for window style, icon treatment and generative wallpaper.
// Used by the desktop Appearance app and the mobile Style tab.
import { useEffect, useState } from 'react';
import { ICON_STYLES, SHELL_STYLES, WINDOW_STYLES, applyMatchingWallpaper, useDesktopBackgroundStore, useStyleStore } from '../os/stores';
import { ARTWORKS, renderPreview, type ArtId } from '../wallpapers';
import { SCREENSAVERS } from '../screensavers/catalog';
import { AppIcon } from './AppIcon';

export function ShellStylePicker() {
  const { shellStyle, setShellStyle } = useStyleStore();
  return (
    <>
      <div className="style-grid" role="radiogroup" aria-label="Desktop style">
        {SHELL_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={shellStyle === s.id}
            className="style-card"
            onClick={() => setShellStyle(s.id)}
          >
            <span className={`shell-swatch shell-swatch--${s.id}`}>
              <i className="shell-swatch-bar" />
              <i className="shell-swatch-window" />
              <i className="shell-swatch-dock" />
            </span>
            <span className="style-card-name">{s.name}</span>
            <span className="style-card-blurb">{s.blurb}</span>
          </button>
        ))}
      </div>
      <div className="art-shuffle">
        <button type="button" onClick={() => applyMatchingWallpaper(shellStyle)}>Use matching wallpaper</button>
        <span>Your wallpaper stays as it is unless you choose this.</span>
      </div>
    </>
  );
}

export function WindowStylePicker() {
  const { windowStyle, setWindowStyle } = useStyleStore();
  return (
    <div className="style-grid" role="radiogroup" aria-label="Window style">
      {WINDOW_STYLES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={windowStyle === s.id}
          className="style-card"
          onClick={() => setWindowStyle(s.id)}
        >
          <span className={`style-swatch style-swatch--${s.id}`}>
            <span className="style-swatch-window">
              <span className="style-swatch-title"><i /><i /><i /></span>
            </span>
          </span>
          <span className="style-card-name">{s.name}</span>
          <span className="style-card-blurb">{s.blurb}</span>
        </button>
      ))}
    </div>
  );
}

const SAMPLE_ICONS = [
  { id: 'game-launcher', emoji: '🎮' },
  { id: 'studio', emoji: '💻' },
  { id: 'model-viewer', emoji: '📦' },
];

export function IconStylePicker() {
  const { iconStyle, setIconStyle } = useStyleStore();
  return (
    <div className="style-grid style-grid--icons" role="radiogroup" aria-label="Icon style">
      {ICON_STYLES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={iconStyle === s.id}
          className="style-card"
          onClick={() => setIconStyle(s.id)}
        >
          <span className="style-icons">
            {SAMPLE_ICONS.map((icon) => (
              <AppIcon key={icon.id} {...icon} size={30} treatment={s.id} />
            ))}
          </span>
          <span className="style-card-name">{s.name}</span>
        </button>
      ))}
    </div>
  );
}

function ArtPreview({ id, seed, light }: { id: ArtId; seed: number; light: boolean }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    // One per task, so opening the gallery never blocks on all of them at once.
    const timer = setTimeout(() => setSrc(renderPreview(id, seed, light)), 0);
    return () => clearTimeout(timer);
  }, [id, seed, light]);
  return <span className="art-preview" style={src ? { backgroundImage: `url(${src})` } : undefined} />;
}

export function ArtPicker({ light }: { light: boolean }) {
  const { backgroundType, artId, artSeed, setArt, shuffleArt } = useDesktopBackgroundStore();
  return (
    <>
      <div className="style-grid style-grid--art" role="radiogroup" aria-label="Generative wallpaper">
        {ARTWORKS.map((art) => (
          <button
            key={art.id}
            type="button"
            role="radio"
            aria-checked={backgroundType === 'art' && artId === art.id}
            className="style-card"
            onClick={() => setArt(art.id)}
          >
            <ArtPreview id={art.id} seed={artSeed} light={light} />
            <span className="style-card-name">{art.name}</span>
            <span className="style-card-blurb">{art.blurb}</span>
          </button>
        ))}
      </div>
      <div className="art-shuffle">
        <button type="button" onClick={shuffleArt}>New variation</button>
        <span>No. {artSeed}. Every number is a different composition.</span>
      </div>
    </>
  );
}

export function SaverPicker() {
  const { backgroundType, saverId, setSaver } = useDesktopBackgroundStore();
  return (
    <div className="style-grid style-grid--savers" role="radiogroup" aria-label="Screensaver wallpaper">
      {SCREENSAVERS.map((hack) => (
        <button
          key={hack.id}
          type="button"
          role="radio"
          aria-checked={backgroundType === 'saver' && saverId === hack.id}
          className="style-card"
          onClick={() => setSaver(hack.id)}
        >
          <span className="art-preview" style={{ backgroundImage: `url(/os9-shell/wallpapers/previews/${hack.id}.jpg)` }} />
          <span className="style-card-name">{hack.name}</span>
        </button>
      ))}
    </div>
  );
}
