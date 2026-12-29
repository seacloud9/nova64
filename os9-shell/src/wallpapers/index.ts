// Generative wallpaper catalog, shared by the desktop and mobile shells.
import { buildFragmentShader, VERTEX_SHADER, type SHADERS } from './shaders';
import { createCurrents } from './currents';

export type ArtId = keyof typeof SHADERS | 'currents' | 'obsidian';

export interface Artwork {
  id: ArtId;
  name: string;
  blurb: string;
  /** Canvas pixels per CSS pixel. Soft pieces look the same below 1; above 1 is capped by the display. */
  density: number;
}

export const ARTWORKS: Artwork[] = [
  { id: 'obsidian', name: 'Obsidian 64', blurb: 'Black lacquer, glass and light', density: 1.5 },
  { id: 'silk', name: 'Silk', blurb: 'Folded light, slowly turning', density: 0.6 },
  { id: 'aurora', name: 'Aurora Lake', blurb: 'Northern lights over still water', density: 0.8 },
  { id: 'meadow', name: 'Meadow', blurb: 'Green hills, wide sky', density: 1 },
  { id: 'ridges', name: 'Far Ridges', blurb: 'Seven hills and a low sun', density: 1.5 },
  { id: 'tessera', name: 'Tessera', blurb: 'Stained glass that shifts', density: 1.5 },
  { id: 'contours', name: 'Contours', blurb: 'A map of nowhere', density: 2 },
  { id: 'currents', name: 'Currents', blurb: 'Painted flow field', density: 2 },
];

export const DEFAULT_ART: ArtId = 'silk';

export const getArtwork = (id: string): Artwork => ARTWORKS.find((a) => a.id === id) ?? ARTWORKS.find((a) => a.id === DEFAULT_ART)!;

export const randomSeed = () => 1 + Math.floor(Math.random() * 9999);

export interface Frame {
  time: number;
  seed: number;
  light: boolean;
  mouse: [number, number];
}

/** Compiles artworks on demand and draws them to one canvas. Null when WebGL2 is unavailable. */
export function createShaderRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const programs = new Map<string, WebGLProgram>();
  gl.bindVertexArray(gl.createVertexArray());

  const getProgram = (id: keyof typeof SHADERS): WebGLProgram => {
    const cached = programs.get(id);
    if (cached) return cached;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, buildFragmentShader(id)],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        console.error(`[wallpaper] ${id}:`, gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    programs.set(id, program);
    return program;
  };

  return {
    draw(id: keyof typeof SHADERS, frame: Frame) {
      const program = getProgram(id);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, 'uRes'), canvas.width, canvas.height);
      gl.uniform2f(gl.getUniformLocation(program, 'uMouse'), frame.mouse[0], frame.mouse[1]);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), frame.time);
      gl.uniform1f(gl.getUniformLocation(program, 'uSeed'), frame.seed);
      gl.uniform1f(gl.getUniformLocation(program, 'uLight'), frame.light ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      programs.forEach((program) => gl.deleteProgram(program));
      programs.clear();
    },
  };
}

// ── Still previews ────────────────────────────────────────────────────────────
// One shared canvas draws every thumbnail, so a gallery needs a single context.

let previewCanvas: HTMLCanvasElement | null = null;
let previewRenderer: ReturnType<typeof createShaderRenderer> = null;
const previews = new Map<string, string>();

export function renderPreview(id: ArtId, seed: number, light: boolean, width = 320, height = 200): string {
  // The 3D render is too heavy to run for a thumbnail, so it ships as a picture.
  if (id === 'obsidian') return `/os9-shell/wallpapers/previews/obsidian-${light ? 'light' : 'dark'}.jpg`;

  const key = [id, seed, light, width, height].join();
  const cached = previews.get(key);
  if (cached) return cached;

  let source: HTMLCanvasElement;
  if (id === 'currents') {
    source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    createCurrents(source, seed, light)(Infinity);
  } else {
    if (!previewCanvas) {
      previewCanvas = document.createElement('canvas');
      previewCanvas.addEventListener('webglcontextlost', () => {
        previewCanvas = null;
      });
      previewRenderer = createShaderRenderer(previewCanvas);
    }
    if (!previewRenderer) return '';
    source = previewCanvas;
    source.width = width;
    source.height = height;
    previewRenderer.draw(id, { time: 40, seed, light, mouse: [0.5, 0.5] });
  }
  const url = source.toDataURL('image/jpeg', 0.86);
  if (previews.size > 60) previews.clear();
  previews.set(key, url);
  return url;
}
