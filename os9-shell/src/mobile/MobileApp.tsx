// Mobile App entry — lazy-loaded chunk for mobile devices.
// Imports Tailwind + Glass CSS (isolated to this chunk via Vite code-splitting).
import React from 'react';

import './mobile.css';
import './theme/glass.css';
import '../theme/style-pickers.css';
import './theme/shell.css';

import { tvContext } from './os/context';
import { gameLauncherApp } from './apps/game-launcher';
import { modelViewerApp } from './apps/model-viewer';
import { emuiApp } from './apps/emu';
import { musicApp } from './apps/music';
import { TVShell } from './TVShell';

// Register mobile apps
tvContext.registerApp(gameLauncherApp);
tvContext.registerApp(musicApp);
tvContext.registerApp(modelViewerApp);
tvContext.registerApp(emuiApp);

export function MobileApp() {
  return (
    <React.Fragment>
      <TVShell />
    </React.Fragment>
  );
}
