import { useEffect, useRef } from 'react';
import { useWindowStore, useAppStore } from '../os/stores';
import { tvContext } from '../os/context';
import { getCartRunnerUrl } from '../../utils/cartCode';

export function TVWindow() {
  const win = useWindowStore((s) => s.window);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const apps = useAppStore((s) => s.apps);
  // mountRef is ALWAYS in the DOM — never removed during reconciliation.
  // This prevents the React "removeChild" conflict that occurs when returning
  // null (unmounting the tree) while an inner React root is also being cleaned up.
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!win) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWindow();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [win, closeWindow]);

  useEffect(() => {
    const el = mountRef.current;
    if (!win || !el) return;

    // ── KEY FIX ──────────────────────────────────────────────────────────────
    // Each app render gets its OWN child container.  When this effect re-runs
    // (win changes), the OLD container and its React root are torn down on a
    // dedicated node while the NEW container mounts on a completely separate
    // node.  This eliminates the "removeChild" conflict that occurs when React's
    // async fiber teardown and a new mount share the same parent element.
    const container = document.createElement('div');
    container.style.cssText = 'width:100%;height:100%;position:relative;';
    el.appendChild(container);

    console.groupCollapsed(`[TVWindow] mount  → ${win.appId}`);
    console.log('container:', container);
    console.groupEnd();

    // 'cart' — iframe only, no inner React root
    if (win.appId === 'cart') {
      const path = typeof win.args.path === 'string' ? win.args.path : '';
      const iframe = document.createElement('iframe');
      iframe.src = getCartRunnerUrl(path);
      iframe.style.cssText = 'width:100%;height:100%;border:none;display:block;background:#000;';
      iframe.allow = 'fullscreen; gamepad; autoplay';
      iframe.title = typeof win.args.title === 'string' ? win.args.title : 'Nova64 Game';
      container.appendChild(iframe);
      return () => {
        console.log(`[TVWindow] unmount → ${win.appId} (iframe)`);
        container.remove();
      };
    }

    const app = apps.get(win.appId);
    if (!app) {
      console.warn(`[TVWindow] no app registered for id: ${win.appId}`);
      container.remove();
      return;
    }

    app.mount(container, tvContext, win.args);

    return () => {
      console.log(`[TVWindow] unmount → ${win.appId} (React root)`);
      // Call unmount first — React schedules async fiber teardown.
      app.unmount();
      // Defer DOM removal past React's cleanup microtasks so the fiber tree
      // finishes tearing down before the container node disappears.
      setTimeout(() => container.remove(), 0);
    };
  }, [win, apps]);

  const isGame = win?.appId === 'cart';
  const app = win && !isGame ? apps.get(win.appId) : null;
  const title = isGame && typeof win.args.title === 'string' ? win.args.title : (app?.name ?? 'Game');

  // Always render — stable mountRef. The animate-slide-up replays on each
  // display:none → display:flex transition because browsers restart animations
  // when an element re-enters the rendering context.
  return (
    <div className={`m-window animate-slide-up ${isGame ? 'm-window--game' : ''}`} style={{ display: win ? 'flex' : 'none' }}>
      {/* Top bar — only rendered when a window is active */}
      {win && (
        <div className="m-window-bar">
          <button type="button" className="m-window-close" data-nav onClick={closeWindow} aria-label={`Close ${title}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <span className="m-window-title">{title}</span>
          {isGame && <span className="m-window-hint">Rotate for full screen</span>}
        </div>
      )}

      {/* Stable mount target — always in the DOM */}
      <div ref={mountRef} className="m-window-body" />
    </div>
  );
}
