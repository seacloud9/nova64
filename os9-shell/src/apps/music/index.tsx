import { createRoot } from 'react-dom/client';
import type { Nova64App } from '../../types';
import { novaContext } from '../../os/context';
import { MusicApp } from './MusicApp';

const musicApp: Nova64App = {
  id: 'music',
  name: 'Nova Music',
  icon: '🎵',

  mount(container) {
    const root = createRoot(container);
    root.render(<MusicApp />);
    return () => root.unmount();
  },

  unmount() {
    // Handled by the clean-up that mount returns
  },

  getInfo() {
    return {
      name: 'Nova Music',
      version: '1.0',
      description: 'Music player with a visualizer, for your own files and drives',
      author: 'nova64 OS',
      icon: '🎵',
    };
  },
};

novaContext.registerApp(musicApp);
