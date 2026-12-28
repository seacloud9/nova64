import { useEffect, useRef, useState } from 'react';
import type { ScreensaverHack } from '../screensavers/types';
import { createCurrents } from './currents';
import { createShaderRenderer, getArtwork, type ArtId } from './index';
import type { Scene } from './scene';

async function createArtScene(canvas: HTMLCanvasElement, artId: ArtId, seed: number, light: boolean): Promise<Scene> {
  if (artId === 'obsidian') {
    return (await import('./obsidian')).createObsidian(canvas, seed, light);
  }
  const resizeCanvas = (width: number, height: number) => {
    canvas.width = width;
    canvas.height = height;
  };
  if (artId === 'currents') {
    let drawNext: ReturnType<typeof createCurrents>;
    return {
      resize(width, height) {
        resizeCanvas(width, height);
        drawNext = createCurrents(canvas, seed, light);
      },
      draw: ({ dt }) => drawNext(dt === Infinity ? Infinity : 90),
      dispose() {},
    };
  }
  const renderer = createShaderRenderer(canvas);
  return {
    resize: resizeCanvas,
    draw: ({ time, mouse }) => renderer?.draw(artId, { time, mouse, seed, light }),
    dispose: () => renderer?.dispose(),
  };
}

async function createSaverScene(canvas: HTMLCanvasElement, id: string): Promise<Scene> {
  const { createHack } = await import('../screensavers');
  let hack: ScreensaverHack | null = null;
  return {
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      if (hack?.resize) {
        hack.resize(width, height);
      } else {
        hack = createHack(id);
        hack.init(canvas, width, height);
      }
    },
    draw({ dt }) {
      // Savers build up trails and motion, so a still needs a few seconds of run-up.
      if (dt === Infinity) {
        for (let i = 0; i < 90; i++) hack?.draw(performance.now() + i * 33, 1 / 30);
      } else {
        hack?.draw(performance.now(), dt);
      }
    },
    dispose: () => hack?.destroy(),
  };
}

export type WallpaperSource =
  | { kind: 'art'; id: ArtId; seed: number; light: boolean }
  | { kind: 'saver'; id: string };

interface LiveWallpaperProps {
  source: WallpaperSource;
  /** False holds the current frame: used when something covers the desktop. */
  animate: boolean;
}

const FRAME_MS = 1000 / 30;

/** Full-bleed animated wallpaper. Costs nothing while paused, hidden or finished. */
export function LiveWallpaper({ source, animate }: LiveWallpaperProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const animateRef = useRef(animate);
  const wakeRef = useRef<() => void>(() => {});
  const [generation, setGeneration] = useState(0);
  const sourceKey = JSON.stringify(source);

  useEffect(() => {
    animateRef.current = animate;
    if (animate) wakeRef.current();
  }, [animate]);

  useEffect(() => {
    const source: WallpaperSource = JSON.parse(sourceKey);
    // A canvas is bound to its first context for life, so every scene gets its own.
    const canvas = document.createElement('canvas');
    canvas.className = 'art-canvas';
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mouse: [number, number] = [0.5, 0.5];
    const target: [number, number] = [0.5, 0.5];
    let scene: Scene | null = null;
    let cancelled = false;
    let finished = false;
    let lost = false;
    let raf = 0;
    let last = 0;
    let resizeTimer = 0;

    const fit = () => {
      const density = source.kind === 'art' ? getArtwork(source.id).density : 1;
      const ratio = Math.min(density, density < 1 ? density : window.devicePixelRatio);
      scene?.resize(Math.max(1, Math.round(window.innerWidth * ratio)), Math.max(1, Math.round(window.innerHeight * ratio)));
      finished = false;
    };
    const paint = (dt: number) => {
      mouse[0] += (target[0] - mouse[0]) * 0.06;
      mouse[1] += (target[1] - mouse[1]) * 0.06;
      if (scene?.draw({ time: 40 + performance.now() / 1000, dt, mouse }) === false) finished = true;
    };
    const loop = (now: number) => {
      raf = 0;
      if (!animateRef.current || still.matches || document.hidden || finished || !scene) return;
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 2) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      paint(dt);
    };
    const wake = () => {
      // The browser reclaims contexts when many games are open: rebuild on return.
      if (lost) setGeneration((g) => g + 1);
      else if (!raf) raf = requestAnimationFrame(loop);
    };
    const onLost = () => {
      lost = true;
      if (animateRef.current) window.setTimeout(() => !cancelled && wake(), 1000);
    };
    const onPointer = (e: PointerEvent) => {
      target[0] = e.clientX / window.innerWidth;
      target[1] = 1 - e.clientY / window.innerHeight;
    };
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        fit();
        paint(still.matches ? Infinity : 1 / 30);
        wake();
      }, 120);
    };

    const creating =
      source.kind === 'art'
        ? createArtScene(canvas, source.id, source.seed, source.light)
        : createSaverScene(canvas, source.id);
    creating
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        scene = created;
        fit();
        paint(still.matches ? Infinity : 1 / 30);
        hostRef.current?.append(canvas);
        wakeRef.current = wake;
        wake();
      })
      .catch((error) => console.error('[wallpaper] could not start:', error));

    canvas.addEventListener('webglcontextlost', onLost);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', wake);
    still.addEventListener('change', wake);

    return () => {
      cancelled = true;
      wakeRef.current = () => {};
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      canvas.removeEventListener('webglcontextlost', onLost);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', wake);
      still.removeEventListener('change', wake);
      scene?.dispose();
      canvas.remove();
    };
  }, [sourceKey, generation]);

  return <div ref={hostRef} className="live-wallpaper" aria-hidden="true" />;
}
