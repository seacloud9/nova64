import { useCallback, useEffect, useState } from 'react';
import { useDesktopBackgroundStore } from '../os/stores';
import { LiveWallpaper, type WallpaperSource } from '../wallpapers/LiveWallpaper';
import { useThemeStore, useWindowStore } from './os/stores';
import { tvContext } from './os/context';
import { handleSpatialNav } from './os/spatialNav';
import { ArcadeView } from './components/ArcadeView';
import { Dock, type Tab } from './components/Dock';
import { HomeView } from './components/HomeView';
import { StatusBar } from './components/StatusBar';
import { StyleView } from './components/StyleView';
import { Toasts } from './components/Toasts';
import { TVWindow } from './components/TVWindow';

export function TVShell() {
  const { theme } = useThemeStore();
  const windowOpen = useWindowStore((s) => s.window !== null);
  const { backgroundType, artId, artSeed, saverId, getBackgroundStyle } = useDesktopBackgroundStore();
  const [tab, setTab] = useState<Tab>('home');
  // An HTML page is too heavy to run behind a phone UI, so it falls back to art.
  const live = ['art', 'saver', 'iframe'].includes(backgroundType);
  const source: WallpaperSource =
    backgroundType === 'saver'
      ? { kind: 'saver', id: saverId }
      : { kind: 'art', id: artId, seed: artSeed, light: theme === 'light' };

  // Sync theme to html attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Deep links: ?app=<id>&cart=/examples/<cart>/code.js opens an app on a cart,
  // the same links the desktop shell takes. Desktop app ids that differ on
  // mobile are mapped (eMU is "emu" on desktop, "emui" here).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('app');
    if (!requested) return;
    const appId = ({ emu: 'emui' } as Record<string, string>)[requested] || requested;
    const cart = params.get('cart') || params.get('path');
    const timer = setTimeout(() => {
      try {
        tvContext.launchApp(appId, cart ? { path: cart } : undefined);
      } catch (err) {
        console.error('[TVShell] deep link failed:', err);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      handleSpatialNav(e, document.querySelector(windowOpen ? '.m-window' : '.m-shell') ?? document);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [windowOpen]);

  const changeTab = useCallback((next: Tab) => setTab(next), []);

  return (
    <>
      {live ? (
        <LiveWallpaper source={source} animate={!windowOpen} />
      ) : (
        <div className="m-backdrop" style={{ background: getBackgroundStyle() }} />
      )}

      {/* Hidden, not unmounted, while an app is open: scroll position survives. */}
      <div className="m-shell" style={windowOpen ? { visibility: 'hidden' } : undefined}>
        <StatusBar />
        <main key={tab} className="m-main">
          {tab === 'home' && <HomeView key={String(windowOpen)} />}
          {tab === 'arcade' && <ArcadeView />}
          {tab === 'style' && <StyleView />}
        </main>
        <Dock tab={tab} onChange={changeTab} />
      </div>

      <TVWindow />
      <Toasts />
    </>
  );
}
