// Names only, so pickers can list the screensavers without loading three.js.
// The order and ids must match the registry in ./index.ts (checked by a test).
export const SCREENSAVERS = [
  { id: 'matrix', name: 'Matrix Rain' },
  { id: 'starfield', name: 'Starfield' },
  { id: 'plasma', name: 'Plasma' },
  { id: 'bouncing-logo', name: 'Bouncing Logo' },
  { id: 'flying-toasters', name: 'Flying Toasters 3D' },
  { id: 'maze-3d', name: '3D Maze' },
  { id: 'queens', name: 'Queens 3D' },
  { id: 'aquarium', name: 'Aquarium 3D' },
] as const;
