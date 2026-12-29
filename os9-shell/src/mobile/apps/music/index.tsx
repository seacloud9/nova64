// Nova Music — the same player as on the desktop, laid out for a phone.
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import type { TVApp } from '../../types';
import { MusicApp } from '../../../apps/music/MusicApp';

let reactRoot: Root | null = null;

export const musicApp: TVApp = {
  id: 'music',
  name: 'Nova Music',
  icon: '🎵',
  category: 'Media',
  description: 'Music player with a visualizer',

  mount(el) {
    reactRoot = createRoot(el);
    reactRoot.render(<MusicApp />);
  },

  unmount() {
    reactRoot?.unmount();
    reactRoot = null;
  },
};
