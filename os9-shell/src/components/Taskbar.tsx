// The Windows XP desktop: taskbar, Start menu and a button for every window.
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { novaContext } from '../os/context';
import { useScreensaverStore } from '../os/screensaverStore';
import { UISounds } from '../os/sounds';
import { useAppStore, useWindowStore } from '../os/stores';
import { AppIcon } from './AppIcon';
import { APPS, ApplicationLauncher } from './ApplicationLauncher';
import { revealWindow } from './Dock';
import { AboutModal } from './MenuBar';
import { Clock, TrayControls } from './Tray';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';

const PINNED = ['game-launcher', 'music', 'studio', 'hypernova', 'sprite-editor', 'emu'];

export function Taskbar() {
  const { t } = useI18n();
  const apps = useAppStore((s) => s.apps);
  const { windows, activeWindowId, minimizeWindow } = useWindowStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showApps, setShowApps] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPress = (e: MouseEvent) => !barRef.current?.contains(e.target as Node) && setMenuOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    // Clicking into a game takes the keyboard to its frame without a press we can see.
    const onBlur = () => setMenuOpen(false);
    document.addEventListener('mousedown', onPress);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('mousedown', onPress);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [menuOpen]);

  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    UISounds.click();
    action();
  };
  const launch = (id: string) => choose(() => void novaContext.launchApp(id));

  const places = [
    { id: 'com.nova64.finder', emoji: '💾', label: 'Nova HD', run: launch('com.nova64.finder') },
    { id: 'docs', emoji: '📚', label: t('start.docs'), run: launch('docs') },
    { id: 'appearance', emoji: '🎨', label: t('menu.appearance'), run: launch('appearance') },
    { id: 'com.nova64.profiler', emoji: '💻', label: t('menu.profiler'), run: launch('com.nova64.profiler') },
  ];

  return (
    <>
      <div className="taskbar" ref={barRef}>
        <button
          type="button"
          className="start-button"
          aria-expanded={menuOpen}
          onClick={() => {
            UISounds.menuOpen();
            setMenuOpen((open) => !open);
          }}
        >
          <img src="/os9-shell/nova-icon.svg" alt="" width={20} height={20} />
          {t('start.button')}
        </button>

        <div className="taskbar-windows">
          {windows.map((win) => {
            const active = win.id === activeWindowId && !win.isMinimized;
            return (
              <button
                key={win.id}
                type="button"
                className="taskbar-window"
                aria-pressed={active}
                title={win.title}
                onClick={() => (active ? minimizeWindow(win.id) : revealWindow(win))}
              >
                <AppIcon id={win.appId} emoji={apps.get(win.appId)?.icon ?? '🪟'} size={18} />
                <span>{win.title}</span>
              </button>
            );
          })}
        </div>

        <div className="taskbar-tray">
          <WorkspaceSwitcher />
          <TrayControls />
          <Clock />
        </div>

        {menuOpen && (
          <div className="start-menu">
            <div className="start-head">
              <img src="/os9-shell/nova-icon.svg" alt="" width={42} height={42} />
              Player
            </div>
            <div className="start-body">
              <div className="start-apps">
                {PINNED.map((id) => APPS.find((app) => app.id === id)!).map((app) => (
                  <button key={app.id} type="button" onClick={launch(app.id)}>
                    <AppIcon id={app.id} emoji={app.icon} size={32} />
                    <span>
                      <strong>{app.name}</strong>
                      <small>{app.category}</small>
                    </span>
                  </button>
                ))}
                <button type="button" className="start-all" onClick={choose(() => setShowApps(true))}>
                  {t('start.all')}
                </button>
              </div>
              <div className="start-places">
                {places.map((place) => (
                  <button key={place.id} type="button" onClick={place.run}>
                    <AppIcon id={place.id} emoji={place.emoji} size={24} />
                    {place.label}
                  </button>
                ))}
                <hr />
                <button type="button" onClick={choose(() => setShowAbout(true))}>{t('menu.about')}</button>
              </div>
            </div>
            <div className="start-foot">
              <button type="button" onClick={choose(() => useScreensaverStore.getState().activate())}>{t('menu.special.startScreensaver')}</button>
              <button type="button" onClick={() => window.location.reload()}>{t('menu.restart').replace('…', '')}</button>
            </div>
          </div>
        )}
      </div>
      {showApps && <ApplicationLauncher onClose={() => setShowApps(false)} />}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </>
  );
}
