// Game Launcher — the Arcade tab as an app, so ?app=game-launcher links work.
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import type { TVApp } from '../../types';
import { ArcadeView } from '../../components/ArcadeView';
import { GAMES } from '../../games';

let reactRoot: Root | null = null;

export const gameLauncherApp: TVApp = {
  id: 'game-launcher',
  name: 'Arcade',
  icon: '🎮',
  category: 'Games',
  description: `Browse and launch all ${GAMES.length} Nova64 games`,

  mount(el) {
    reactRoot = createRoot(el);
    reactRoot.render(<ArcadeView />);
  },

  unmount() {
    reactRoot?.unmount();
    reactRoot = null;
  },
};
