// The mobile game catalog, cover art and recently played list.
import { getNovaResourceUrl } from '../utils/cartCode';
import { tvContext } from './os/context';

export interface Game {
  id: string;
  name: string;
  description: string;
  emoji: string;
  path: string;
  category: string;
  color: string;
}

export const GAMES: Game[] = [
  // Racing
  { id: 'breakwater', name: 'Breakwater Circuit', description: 'Midnight antigravity racing', emoji: '🌊', path: '/examples/breakwater-circuit/code.js', category: 'Racing', color: '#00E5FF' },
  { id: 'fzero', name: 'F-ZERO Racing', description: 'Hyper-speed quantum racing', emoji: '🏎️', path: '/examples/f-zero-nova-3d/code.js', category: 'Racing', color: '#FF006E' },
  { id: 'harrier', name: 'Space Harrier', description: 'Retro rail shooter', emoji: '🛸', path: '/examples/space-harrier-3d/code.js', category: 'Racing', color: '#FF6B9D' },
  // Shooter
  { id: 'starfox', name: 'Star Fox Nova', description: 'Epic space combat', emoji: '🚀', path: '/examples/star-fox-nova-3d/code.js', category: 'Shooter', color: '#3A86FF' },
  { id: 'fps', name: 'FPS Demo', description: 'First-person shooter', emoji: '🔫', path: '/examples/fps-demo-3d/code.js', category: 'Shooter', color: '#F43F5E' },
  { id: 'shooter', name: 'Space Shooter', description: 'Intense space combat', emoji: '🎯', path: '/examples/shooter-demo-3d/code.js', category: 'Shooter', color: '#EF4444' },
  { id: 'spacecombat', name: 'Space Combat', description: 'Deep space warfare', emoji: '🛸', path: '/examples/space-combat-3d/code.js', category: 'Shooter', color: '#8B5CF6' },
  { id: 'wingcmd', name: 'Wing Commander', description: 'Legendary space battles', emoji: '✈️', path: '/examples/wing-commander-space/code.js', category: 'Shooter', color: '#EC4899' },
  // Adventure
  { id: 'cyberpunk', name: 'Cyberpunk City', description: 'Neon dystopian adventure', emoji: '🌆', path: '/examples/cyberpunk-city-3d/code.js', category: 'Adventure', color: '#FF6B35' },
  { id: 'verdict', name: 'The Verdict', description: 'Noir adventure comic', emoji: '🕵️', path: '/examples/adventure-comic-3d/code.js', category: 'Adventure', color: '#F59E0B' },
  { id: 'dungeon', name: 'Dungeon Crawler', description: 'Dark dungeon exploration', emoji: '🏰', path: '/examples/dungeon-crawler-3d/code.js', category: 'Adventure', color: '#D97706' },
  { id: 'wizardry', name: 'Wizardry', description: 'Classic RPG dungeon quest', emoji: '🧙', path: '/examples/wizardry-3d/code.js', category: 'Adventure', color: '#7C3AED' },
  // Action
  { id: 'gauntlet', name: 'Gauntlet 64', description: 'Medieval combat realm', emoji: '⚔️', path: '/examples/strider-demo-3d/code.js', category: 'Action', color: '#06FFA5' },
  { id: 'plumber', name: 'Super Plumber 64', description: 'Classic platformer adventure', emoji: '🍄', path: '/examples/super-plumber-64/code.js', category: 'Action', color: '#FFD60A' },
  { id: 'freedoom', name: 'FreeDoom WAD', description: 'Classic FPS shooter', emoji: '💀', path: '/examples/wad-demo/code.js', category: 'Action', color: '#6B7280' },
  // Sandbox
  { id: 'voxelrealm', name: 'Voxel Realm', description: 'Infinite procedural worlds', emoji: '⛏️', path: '/examples/minecraft-demo/code.js', category: 'Sandbox', color: '#10B981' },
  { id: 'voxelterrain', name: 'Voxel Terrain', description: 'Vast voxel landscapes', emoji: '🌍', path: '/examples/voxel-terrain/code.js', category: 'Sandbox', color: '#34D399' },
  { id: 'voxelcreate', name: 'Voxel Creative', description: 'Build your voxel world', emoji: '🏗️', path: '/examples/voxel-creative/code.js', category: 'Sandbox', color: '#6EE7B7' },
  { id: 'voxelcreatures', name: 'Voxel Creatures', description: 'Voxel creature simulation', emoji: '🐄', path: '/examples/voxel-creatures/code.js', category: 'Sandbox', color: '#A7F3D0' },
  // Demo
  { id: 'crystal', name: 'Crystal Cathedral', description: 'Ultimate graphics showcase', emoji: '🏛️', path: '/examples/crystal-cathedral-3d/code.js', category: 'Demo', color: '#A78BFA' },
  { id: 'mystical', name: 'Mystical Realm', description: 'Fantasy world showcase', emoji: '🏰', path: '/examples/mystical-realm-3d/code.js', category: 'Demo', color: '#34D399' },
  { id: 'physics', name: 'Physics Demo', description: 'Realistic physics sandbox', emoji: '⚛️', path: '/examples/physics-demo-3d/code.js', category: 'Demo', color: '#06B6D4' },
  { id: 'demoscene', name: 'Demoscene Tron', description: 'Audiovisual hypnosis', emoji: '✨', path: '/examples/demoscene/code.js', category: 'Demo', color: '#4CC9F0' },
  { id: 'novadrift', name: 'Nova Drift', description: 'Procedural skybox experience', emoji: '🌌', path: '/examples/hello-skybox/code.js', category: 'Demo', color: '#818CF8' },
  { id: 'boids', name: 'Boids Flocking', description: 'Emergent swarm behavior', emoji: '🐦', path: '/examples/boids-flocking/code.js', category: 'Demo', color: '#7DD3FC' },
  { id: 'gol', name: 'Game of Life 3D', description: '3D Conway simulation', emoji: '🧬', path: '/examples/game-of-life-3d/code.js', category: 'Demo', color: '#4ADE80' },
  { id: 'nature', name: 'Nature Explorer', description: 'Lush procedural environments', emoji: '🌿', path: '/examples/nature-explorer-3d/code.js', category: 'Demo', color: '#22C55E' },
  { id: 'genart', name: 'Generative Art', description: 'Procedural visual art', emoji: '🎨', path: '/examples/generative-art/code.js', category: 'Demo', color: '#F472B6' },
  { id: 'tsl', name: 'TSL Showcase', description: 'Three.js Shading Language demo', emoji: '✨', path: '/examples/tsl-showcase/code.js', category: 'Demo', color: '#C084FC' },
  { id: 'advanced3d', name: 'Advanced 3D', description: 'Advanced 3D techniques', emoji: '🎯', path: '/examples/3d-advanced/code.js', category: 'Demo', color: '#FB923C' },
  { id: 'animmodels', name: 'Animated Models', description: 'GLB/GLTF model showcase', emoji: '🦊', path: '/examples/model-viewer-3d/code.js', category: 'Demo', color: '#FBBF24' },
  { id: 'particles', name: 'Particles Demo', description: 'GPU particle systems', emoji: '✨', path: '/examples/particles-demo/code.js', category: 'Demo', color: '#E879F9' },
  { id: 'pbr', name: 'PBR Showcase', description: 'Physically-based rendering', emoji: '🔮', path: '/examples/pbr-showcase/code.js', category: 'Demo', color: '#22D3EE' },
  { id: 'skybox', name: 'Skybox Showcase', description: 'Procedural skybox gallery', emoji: '🌌', path: '/examples/skybox-showcase/code.js', category: 'Demo', color: '#60A5FA' },
  { id: 'instancing', name: 'Instancing Demo', description: 'GPU instancing performance', emoji: '⚡', path: '/examples/instancing-demo/code.js', category: 'Demo', color: '#FDE047' },
  // Misc
  { id: 'helloworld', name: 'Hello World', description: 'Nova64 starter template', emoji: '⭐', path: '/examples/hello-world/code.js', category: 'Misc', color: '#94A3B8' },
  { id: 'hello3d', name: 'Hello 3D', description: '3D starter template', emoji: '👋', path: '/examples/hello-3d/code.js', category: 'Misc', color: '#94A3B8' },
  { id: 'input', name: 'Input Showcase', description: 'Controller & keyboard demo', emoji: '🎮', path: '/examples/input-showcase/code.js', category: 'Misc', color: '#64748B' },
  { id: 'audiolab', name: 'Audio Lab', description: 'Synthesizer playground', emoji: '🎵', path: '/examples/audio-lab/code.js', category: 'Misc', color: '#A855F7' },
  { id: 'storage', name: 'Storage Quest', description: 'LocalStorage demo game', emoji: '💾', path: '/examples/storage-quest/code.js', category: 'Misc', color: '#14B8A6' },
  { id: 'screen', name: 'Screen Demo', description: 'Screen system showcase', emoji: '🖥️', path: '/examples/screen-demo/code.js', category: 'Misc', color: '#0EA5E9' },
  { id: 'uidemo', name: 'UI Demo', description: 'Nova64 UI API showcase', emoji: '🎨', path: '/examples/ui-demo/code.js', category: 'Misc', color: '#F97316' },
  { id: 'nftworlds', name: 'NFT Worlds', description: 'Generative art worlds', emoji: '🌐', path: '/examples/nft-worlds/code.js', category: 'Misc', color: '#06B6D4' },
  { id: 'nftart', name: 'NFT Art Generator', description: 'Algorithmic NFT art', emoji: '🎲', path: '/examples/nft-art-generator/code.js', category: 'Misc', color: '#8B5CF6' },
  { id: 'creative', name: 'Creative Coding', description: 'Creative code experiments', emoji: '🎭', path: '/examples/creative-coding/code.js', category: 'Misc', color: '#EC4899' },
];

export const CATEGORIES = Array.from(new Set(GAMES.map((g) => g.category)));

const FEATURED = ['breakwater', 'fzero', 'crystal', 'wingcmd', 'plumber', 'voxelrealm', 'mystical'];

/** A different highlight each day. */
export function featuredGame(date = new Date()): Game {
  const day = Math.floor(date.getTime() / 86_400_000);
  return GAMES.find((g) => g.id === FEATURED[day % FEATURED.length]) ?? GAMES[0];
}

/** Covers are named after the cart's folder. */
export function coverUrl(game: Game): string {
  return getNovaResourceUrl(`/assets/cart-thumbs/${game.path.split('/')[2]}.png`);
}

const RECENT_KEY = 'nova64-mobile-recent';

export function recentGames(): Game[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(ids) ? ids.flatMap((id) => GAMES.find((g) => g.id === id) ?? []) : [];
  } catch {
    return [];
  }
}

export function playGame(game: Game): void {
  try {
    const ids = [game.id, ...recentGames().map((g) => g.id).filter((id) => id !== game.id)];
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, 8)));
  } catch { /* private mode: just don't remember it */ }
  // A new macrotask lets the calling React root finish its event batch before
  // TVWindow swaps (and may unmount) it; otherwise React throws in removeChild.
  setTimeout(() => tvContext.launchApp('cart', { path: game.path, title: game.name }), 0);
}
