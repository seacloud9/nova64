// Nova Music: player, visualizer and library. Used by the desktop and mobile shells.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  addDropped,
  addFiles,
  addFolderFiles,
  currentTrack,
  cycleRepeat,
  getAnalyser,
  openPlayer,
  pickFolder,
  playTrack,
  removeSource,
  seek,
  setVolume,
  skip,
  togglePlay,
  toggleShuffle,
  unlockFolder,
  useMusicStore,
} from './player';
import type { Track } from './library';
import { VISUALS, createVisualizer, type VisualId } from './visualizer';
import './music.css';

const VISUAL_KEY = 'nova64-music-visual';
const FILTER_FROM = 12;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const ICONS = {
  play: <path d="M8 5.5v13l10.5-6.5Z" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" strokeWidth={3.4} />,
  next: <><path d="M6 6.5v11l8.5-5.5Z" fill="currentColor" /><path d="M18 6.5v11" /></>,
  previous: <><path d="M18 6.5v11L9.5 12Z" fill="currentColor" /><path d="M6 6.5v11" /></>,
  shuffle: <path d="M4 7h3.500l9 10H20M4 17h3.500l2.7-3M13.8 10l2.7-3H20M17.5 4.5 20 7l-2.5 2.500M17.5 14.5 20 17l-2.5 2.5" />,
  repeat: <path d="M7 4 4.5 6.5 7 9M4.5 6.500H16a3.5 3.5 0 0 1 3.5 3.500v1.500M17 20l2.5-2.500L17 15M19.5 17.500H8A3.5 3.5 0 0 1 4.5 14v-1.5" />,
  volume: <path d="M4.5 9.500v5h3l4.5 4v-13l-4.5 4ZM15.5 9a4 4 0 0 1 0 6M18 6.500a7.5 7.5 0 0 1 0 11" />,
  expand: <path d="M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15" />,
  remove: <path d="M7 7l10 10M17 7 7 17" />,
};

const Icon = ({ name, children }: { name: keyof typeof ICONS; children?: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
    {children}
  </svg>
);

/** The picture. Redraws only while there is something to see. */
function Visualizer({ visual }: { visual: VisualId }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef(visual);
  const wakeRef = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);
  const [generation, setGeneration] = useState(0);
  const playing = useMusicStore((s) => s.playing);

  useEffect(() => {
    visualRef.current = visual;
    wakeRef.current();
  }, [visual, playing]);

  useEffect(() => {
    const host = hostRef.current!;
    // A fresh canvas each time: one can't get a second context after losing its first.
    const canvas = document.createElement('canvas');
    const renderer = createVisualizer(canvas);
    if (!renderer) {
      setFailed(true);
      return;
    }
    host.append(canvas);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let last = 0;
    let seen = true;
    const loop = (now: number) => {
      raf = 0;
      if (!seen || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (renderer.draw(visualRef.current, getAnalyser(), useMusicStore.getState().playing, dt, calm.matches)) {
        raf = requestAnimationFrame(loop);
      }
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 1.5);
      canvas.width = Math.max(1, Math.round(host.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(host.clientHeight * ratio));
      wake();
    });
    // Minimised windows are parked off screen.
    const visibility = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      wake();
    });
    const onLost = () => setGeneration((g) => g + 1);
    resize.observe(host);
    visibility.observe(host);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('webglcontextlost', onLost);
    wakeRef.current = wake;
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('webglcontextlost', onLost);
      wakeRef.current = () => {};
      renderer.dispose();
      canvas.remove();
    };
  }, [generation]);

  return (
    <div ref={hostRef} className="music-canvas" aria-hidden="true">
      {failed && <span>Visuals need WebGL 2, which is off in this browser.</span>}
    </div>
  );
}

function Transport() {
  const { playing, loading, position, duration, volume, shuffle, repeat } = useMusicStore();
  const progress = duration ? Math.min(position / duration, 1) : 0;
  return (
    <div className="music-transport">
      <div className="music-seek">
        <span>{clock(position)}</span>
        <input
          type="range"
          aria-label="Position in song"
          aria-valuetext={`${clock(position)} of ${clock(duration)}`}
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(position, duration || 1)}
          style={{ '--fill': `${progress * 100}%` } as React.CSSProperties}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span>{duration ? clock(duration) : '–:––'}</span>
      </div>
      <div className="music-buttons">
        <button type="button" className="music-toggle" aria-pressed={shuffle} aria-label="Shuffle" title="Shuffle" onClick={toggleShuffle}>
          <Icon name="shuffle" />
        </button>
        <button type="button" aria-label="Previous" title="Previous" onClick={() => skip(-1)}>
          <Icon name="previous" />
        </button>
        <button type="button" className={`music-play ${loading ? 'is-loading' : ''}`} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <button type="button" aria-label="Next" title="Next" onClick={() => skip(1)}>
          <Icon name="next" />
        </button>
        <button
          type="button"
          className="music-toggle"
          aria-pressed={repeat !== 'off'}
          aria-label={`Repeat: ${repeat}`}
          title={{ off: 'Repeat is off', all: 'Repeating all', one: 'Repeating this song' }[repeat]}
          onClick={cycleRepeat}
        >
          <Icon name="repeat">
            {repeat === 'one' && <text x="12" y="15.2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor" stroke="none">1</text>}
          </Icon>
        </button>
        <label className="music-volume" title="Volume">
          <Icon name="volume" />
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            style={{ '--fill': `${volume * 100}%` } as React.CSSProperties}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  );
}

function TrackRow({ track, current, playing }: { track: Track; current: boolean; playing: boolean }) {
  return (
    <button
      type="button"
      className="music-track"
      aria-current={current || undefined}
      onClick={() => (current ? togglePlay() : void playTrack(track.id))}
    >
      <span className={`music-now ${current && playing ? 'is-playing' : ''}`} aria-hidden="true"><i /><i /><i /></span>
      <span className="music-track-text">
        <span className="music-track-title">{track.title}</span>
        {track.artist && <span className="music-track-artist">{track.artist}</span>}
      </span>
      {track.seconds && <span className="music-track-time">{clock(track.seconds)}</span>}
    </button>
  );
}

function Library() {
  const { sources, tracks, currentId, playing, notice } = useMusicStore();
  const [query, setQuery] = useState('');
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  const words = query.trim().toLowerCase();
  const shown = useMemo(
    () => (words ? tracks.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(words)) : tracks),
    [tracks, words]
  );

  const hasPicker = 'showDirectoryPicker' in window;
  // Phones offer the fallback input but have no folders to give it.
  const canAddFolder = hasPicker || ('webkitdirectory' in HTMLInputElement.prototype && !matchMedia('(pointer: coarse)').matches);
  const take = (input: HTMLInputElement, add: (files: File[]) => unknown) => {
    void add(Array.from(input.files ?? []));
    input.value = '';
  };

  return (
    <aside className="music-library" aria-label="Library">
      <div className="music-add">
        <button type="button" onClick={() => filesRef.current?.click()}>Add files</button>
        {canAddFolder && (
          <button type="button" onClick={() => (hasPicker ? void pickFolder() : folderRef.current?.click())}>
            Add folder or drive
          </button>
        )}
        <input ref={filesRef} type="file" accept="audio/*" multiple hidden onChange={(e) => take(e.target, addFiles)} />
        <input ref={folderRef} type="file" hidden {...{ webkitdirectory: '' }} onChange={(e) => take(e.target, addFolderFiles)} />
      </div>
      {tracks.length > FILTER_FROM && (
        <input className="music-filter" type="search" aria-label="Filter songs" placeholder="Filter songs" value={query} onChange={(e) => setQuery(e.target.value)} />
      )}
      <p className="music-notice" role="status">{notice}</p>
      <div className="music-list">
        {sources.map((source) => {
          const own = shown.filter((t) => t.sourceId === source.id);
          if (words && !own.length) return null;
          return (
            <section key={source.id}>
              <header>
                <h3>{source.name}</h3>
                {source.kind !== 'builtin' && (
                  <button type="button" aria-label={`Remove ${source.name} from the library`} title="Remove from library" onClick={() => void removeSource(source.id)}>
                    <Icon name="remove" />
                  </button>
                )}
              </header>
              {source.locked && (
                <button type="button" className="music-unlock" onClick={() => void unlockFolder(source.id)}>Open again</button>
              )}
              {own.map((track) => (
                <TrackRow key={track.id} track={track} current={track.id === currentId} playing={playing} />
              ))}
            </section>
          );
        })}
        {words && !shown.length && <p className="music-empty">No songs match “{query.trim()}”.</p>}
      </div>
    </aside>
  );
}

export function MusicApp() {
  const track = useMusicStore(currentTrack);
  const playerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [visual, setVisual] = useState<VisualId>(() => {
    try {
      const saved = localStorage.getItem(VISUAL_KEY);
      return VISUALS.find((v) => v.id === saved)?.id ?? 'lagoon';
    } catch {
      return 'lagoon';
    }
  });
  useEffect(openPlayer, []);

  const chooseVisual = (id: VisualId) => {
    setVisual(id);
    try { localStorage.setItem(VISUAL_KEY, id); } catch { /* ignore */ }
  };
  const toggleFullscreen = () =>
    void (document.fullscreenElement ? document.exitFullscreen() : playerRef.current?.requestFullscreen())?.catch(() => {});

  return (
    <div
      className={`music ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void addDropped(e.dataTransfer);
      }}
      onKeyDown={(e) => {
        // Space presses a focused button already, and types in the filter.
        if (e.key === ' ' && !(e.target as HTMLElement).closest('button, input')) {
          e.preventDefault();
          togglePlay();
        }
      }}
      tabIndex={-1}
    >
      <div className="music-layout">
      <div ref={playerRef} className="music-player">
        <div className="music-stage" onDoubleClick={toggleFullscreen}>
          <Visualizer visual={visual} />
          <div className="music-visuals" role="radiogroup" aria-label="Visualizer" onDoubleClick={(e) => e.stopPropagation()}>
            {VISUALS.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={visual === v.id} onClick={() => chooseVisual(v.id)}>{v.name}</button>
            ))}
            {document.fullscreenEnabled && (
              <button type="button" className="music-full" aria-label="Full screen" title="Full screen" onClick={toggleFullscreen}>
                <Icon name="expand" />
              </button>
            )}
          </div>
          <div className="music-title">
            <h2>{track.title}</h2>
            {track.artist && <p>{track.artist}</p>}
          </div>
        </div>
        <Transport />
      </div>
      <Library />
      </div>
    </div>
  );
}
