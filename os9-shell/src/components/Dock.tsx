// The dock of the GNOME and Glass desktops: favourites first, then whatever else is open.
import { useState } from 'react';
import { useAppStore, useWindowStore } from '../os/stores';
import { useWorkspaceStore } from '../os/workspaceStore';
import { novaContext } from '../os/context';
import type { WindowState } from '../types';
import { AppIcon } from './AppIcon';
import { ApplicationLauncher } from './ApplicationLauncher';

const FAVOURITES = ['com.nova64.finder', 'game-launcher', 'music', 'studio', 'sprite-editor', 'model-viewer', 'docs', 'appearance'];

/** Shows a window wherever it is: another desktop, minimised, or underneath. */
export function revealWindow(win: WindowState) {
  const { activeWorkspace, switchWorkspace } = useWorkspaceStore.getState();
  if (win.workspaceId !== activeWorkspace) switchWorkspace(win.workspaceId);
  if (win.isMinimized) useWindowStore.getState().restoreWindow(win.id);
  else useWindowStore.getState().focusWindow(win.id);
}

export function Dock() {
  const apps = useAppStore((s) => s.apps);
  const windows = useWindowStore((s) => s.windows);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const [showApps, setShowApps] = useState(false);

  const open = new Set(windows.map((w) => w.appId));
  const ids = [...FAVOURITES, ...[...open].filter((id) => !FAVOURITES.includes(id))].filter((id) => apps.has(id));
  // Gets out of the way of a full-size window, and comes back at the screen edge.
  const covered = windows.some((w) => w.isMaximized && !w.isMinimized && w.workspaceId === activeWorkspace);

  const activate = (id: string) => {
    const own = windows.filter((w) => w.appId === id).sort((a, b) => b.zIndex - a.zIndex);
    const target = own.find((w) => w.isMinimized) ?? own[0];
    if (target) revealWindow(target);
    else void novaContext.launchApp(id);
  };

  return (
    <>
      <nav className={`dock ${covered ? 'dock--tucked' : ''}`} aria-label="Dock">
        <div className="dock-shelf">
          {ids.map((id) => {
            const app = apps.get(id)!;
            return (
              <button key={id} type="button" className="dock-item" aria-label={open.has(id) ? `${app.name}, open` : app.name} onClick={() => activate(id)}>
                <AppIcon id={id} emoji={app.icon} size={46} />
                {open.has(id) && <span className="dock-dot" />}
                <span className="dock-name" aria-hidden="true">{app.name}</span>
              </button>
            );
          })}
          <span className="dock-rule" />
          <button type="button" className="dock-item" aria-label="All applications" onClick={() => setShowApps(true)}>
            <span className="dock-grid" aria-hidden="true">
              {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
            </span>
            <span className="dock-name" aria-hidden="true">All applications</span>
          </button>
        </div>
      </nav>
      {showApps && <ApplicationLauncher onClose={() => setShowApps(false)} />}
    </>
  );
}
