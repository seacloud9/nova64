// The music player itself: one audio element, its queue, and the library.
// It lives outside React, so minimising or resizing the window never interrupts it.
import { create } from 'zustand';
import { seededRandom } from '../../wallpapers/currents';
import {
  ADDED,
  BUILTIN,
  MAX_TRACKS_PER_FOLDER,
  builtinTracks,
  forgetFile,
  isAudioFile,
  loadFiles,
  loadFolders,
  saveFile,
  saveFolders,
  scanFolder,
  trackFromFile,
  tracksFromFolderInput,
  type FolderHandle,
  type SavedFolder,
  type Source,
  type Track,
} from './library';

export type Repeat = 'off' | 'all' | 'one';

interface MusicState {
  sources: Source[];
  tracks: Track[];
  currentId: string;
  playing: boolean;
  /** Fetching or rendering the current track. */
  loading: boolean;
  position: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: Repeat;
  /** One line about the last problem or the scan in progress. */
  notice: string;
}

const VOLUME_KEY = 'nova64-music-volume';
const savedVolume = (() => {
  try {
    const saved = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '');
    return saved >= 0 && saved <= 1 ? saved : 0.8;
  } catch {
    return 0.8;
  }
})();

export const useMusicStore = create<MusicState>(() => ({
  sources: [BUILTIN],
  tracks: builtinTracks,
  currentId: builtinTracks[0].id,
  playing: false,
  loading: false,
  position: 0,
  duration: builtinTracks[0].seconds ?? 0,
  volume: savedVolume,
  shuffle: false,
  repeat: 'all',
  notice: '',
}));

const { getState, setState } = useMusicStore;
export const currentTrack = (state: MusicState) => state.tracks.find((t) => t.id === state.currentId) ?? state.tracks[0];

// ── Queue ─────────────────────────────────────────────────────────────────────

/** The list in a shuffled order that stays put for one seed, so Previous works. */
export function playOrder(ids: string[], seed: number | null): string[] {
  if (seed === null) return ids;
  const random = seededRandom(seed);
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** The track `step` places along, or null at the end of the list. */
export function neighbour(order: string[], id: string, step: 1 | -1, wrap: boolean): string | null {
  const next = order.indexOf(id) + step;
  if (next >= 0 && next < order.length) return order[next];
  return wrap && order.length ? order[(next + order.length) % order.length] : null;
}

let shuffleSeed = 1;
const order = () => playOrder(getState().tracks.map((t) => t.id), getState().shuffle ? shuffleSeed : null);

// ── Audio ─────────────────────────────────────────────────────────────────────

interface Engine {
  audio: HTMLAudioElement;
  ctx: AudioContext;
  analyser: AnalyserNode;
  volume: GainNode;
}
let engine: Engine | null = null;
let objectUrl = '';
let request = 0;
let failures = 0;
/** The track whose sound is in the audio element. */
let loadedId = '';

export const getAnalyser = () => engine?.analyser ?? null;

function getEngine(): Engine {
  if (engine) return engine;
  const audio = new Audio();
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.75;
  analyser.minDecibels = -85;
  analyser.maxDecibels = -18;
  // Volume comes after the analyser, so quiet listening keeps a lively picture.
  const volume = ctx.createGain();
  volume.gain.value = getState().volume;
  ctx.createMediaElementSource(audio).connect(analyser).connect(volume).connect(ctx.destination);

  audio.addEventListener('timeupdate', () => setState({ position: audio.currentTime }));
  audio.addEventListener('durationchange', () => {
    if (!Number.isFinite(audio.duration)) return;
    const { currentId, tracks } = getState();
    setState({
      duration: audio.duration,
      tracks: tracks.map((t) => (t.id === currentId && !t.seconds ? { ...t, seconds: audio.duration } : t)),
    });
  });
  audio.addEventListener('playing', () => {
    failures = 0;
    setState({ playing: true, loading: false });
  });
  // Headphones unplugged, or another app took over. Not the pause between tracks.
  audio.addEventListener('pause', () => {
    if (!audio.ended && !getState().loading) setState({ playing: false });
  });
  audio.addEventListener('ended', () => {
    if (getState().repeat === 'one') void playTrack(getState().currentId);
    else skip(1, true);
  });
  audio.addEventListener('error', () => {
    if (audio.getAttribute('src')) handleFailure('its format is not supported here');
  });
  engine = { audio, ctx, analyser, volume };
  return engine;
}

function handleFailure(reason: string) {
  const { title } = currentTrack(getState());
  loadedId = '';
  failures++;
  setState({ notice: `Could not play “${title}”: ${reason}.`, loading: false, playing: false });
  // Move on past a bad file, but stop if the whole folder is like that.
  if (failures < Math.min(4, getState().tracks.length)) skip(1, true);
}

export async function playTrack(id: string) {
  const track = getState().tracks.find((t) => t.id === id);
  if (!track) return;
  const { audio, ctx } = getEngine();
  const turn = ++request;
  void ctx.resume();
  setState({ currentId: id, loading: true, playing: true, position: 0, duration: track.seconds ?? 0, ...(failures ? {} : { notice: '' }) });
  announce(track);
  try {
    if (loadedId !== id) {
      const blob = await track.load();
      if (turn !== request) return;
      const previous = objectUrl;
      objectUrl = URL.createObjectURL(blob);
      audio.src = objectUrl;
      URL.revokeObjectURL(previous);
      loadedId = id;
    } else {
      audio.currentTime = 0;
    }
    await audio.play();
  } catch (error) {
    if (turn !== request) return;
    const { name } = error as DOMException;
    // The browser wants another click first. Everything is ready for it.
    if (name === 'NotAllowedError' && loadedId === id) setState({ playing: false, loading: false });
    else if (name === 'NotFoundError' || name === 'NotAllowedError') handleFailure('the file has moved or its drive is not connected');
    // A bad format also fires the element's error event, which reports it.
    else if (!audio.error) handleFailure('it could not be read');
    return;
  }
  const next = neighbour(order(), id, 1, true);
  if (next?.startsWith('builtin:')) void getState().tracks.find((t) => t.id === next)?.load().catch(() => {});
}

export function togglePlay() {
  const { playing, currentId } = getState();
  if (playing) {
    request++;
    setState({ playing: false, loading: false });
    engine?.audio.pause();
  } else if (engine && loadedId === currentId && !engine.audio.ended) {
    void engine.ctx.resume();
    setState({ playing: true });
    engine.audio.play().catch(() => setState({ playing: false }));
  } else {
    failures = 0;
    void playTrack(currentId);
  }
}

export function skip(step: 1 | -1, automatic = false) {
  const { currentId, repeat, position } = getState();
  if (!automatic) failures = 0;
  // Like every player: Previous first goes back to the start of the song.
  if (step === -1 && position > 3) {
    seek(0);
    return;
  }
  const next = neighbour(order(), currentId, step, !automatic || repeat !== 'off');
  if (next) void playTrack(next);
  else setState({ playing: false, loading: false });
}

export function seek(seconds: number) {
  if (!engine || loadedId !== getState().currentId) return;
  engine.audio.currentTime = seconds;
  setState({ position: seconds });
}

export function setVolume(volume: number) {
  setState({ volume });
  engine?.volume.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.015);
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch { /* ignore */ }
}

export function toggleShuffle() {
  shuffleSeed = 1 + Math.floor(Math.random() * 99999);
  setState((s) => ({ shuffle: !s.shuffle }));
}

export const cycleRepeat = () =>
  setState((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' }));

function announce(track: Track) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: 'Nova Music' });
  navigator.mediaSession.setActionHandler('play', togglePlay);
  navigator.mediaSession.setActionHandler('pause', togglePlay);
  navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
  navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
}

// ── Library ───────────────────────────────────────────────────────────────────

let folders: SavedFolder[] = [];

/** Puts a source's tracks in the list, replacing any it had. */
function putSource(source: Source, tracks: Track[]) {
  setState((s) => ({
    sources: s.sources.some((x) => x.id === source.id)
      ? s.sources.map((x) => (x.id === source.id ? source : x))
      : [...s.sources, source],
    tracks: [...s.tracks.filter((t) => t.sourceId !== source.id), ...tracks],
  }));
}

async function readFolder({ id, handle }: SavedFolder) {
  setState({ notice: `Looking for music in ${handle.name}…` });
  try {
    const tracks = await scanFolder(handle, id, (n) => setState({ notice: `Looking for music in ${handle.name}… ${n} found` }));
    // Removed while it was being read.
    if (!folders.some((f) => f.id === id)) return;
    putSource({ id, name: handle.name, kind: 'folder' }, tracks);
    setState({
      notice: !tracks.length
        ? `No music found in ${handle.name}.`
        : tracks.length >= MAX_TRACKS_PER_FOLDER
          ? `Added the first ${MAX_TRACKS_PER_FOLDER} tracks from ${handle.name}. Choose a folder inside it for the rest.`
          : '',
    });
  } catch {
    putSource({ id, name: handle.name, kind: 'folder', locked: true }, []);
    setState({ notice: `Could not read ${handle.name}. Is the drive connected?` });
  }
}

export async function addFolder(handle: FolderHandle) {
  for (const known of folders) {
    if (await known.handle.isSameEntry(handle)) return readFolder(known);
  }
  const folder = { id: `folder-${Date.now()}`, handle };
  folders = [...folders, folder];
  // Private windows can't store it. The folder still works for this visit.
  await saveFolders(folders).catch(() => {});
  await readFolder(folder);
}

/** Opens the system folder dialog. Any drive can be chosen there too. */
export async function pickFolder() {
  let handle: FolderHandle;
  try {
    handle = await window.showDirectoryPicker!({ id: 'nova64-music', mode: 'read', startIn: 'music' });
  } catch (error) {
    if ((error as DOMException).name !== 'AbortError') setState({ notice: 'The browser would not open that folder.' });
    return;
  }
  await addFolder(handle);
}

export function addFolderFiles(files: File[]) {
  if (!files.length) return;
  const name = files[0].webkitRelativePath.split('/')[0] || 'Folder';
  const id = `folder-${name}`;
  const tracks = tracksFromFolderInput(files, id);
  if (tracks.length) putSource({ id, name, kind: 'folder' }, tracks);
  setState({ notice: tracks.length ? 'This browser cannot reopen folders, so add this one again next time.' : `No music found in ${name}.` });
}

export async function unlockFolder(id: string) {
  const folder = folders.find((f) => f.id === id);
  if (!folder) return;
  if ((await folder.handle.requestPermission({ mode: 'read' })) === 'granted') await readFolder(folder);
}

export async function addFiles(files: File[]) {
  const audio = files.filter((file) => isAudioFile(file.name, file.type));
  if (!audio.length) {
    if (files.length) setState({ notice: 'Those are not audio files.' });
    return;
  }
  const existing = getState().tracks.filter((t) => t.sourceId === ADDED.id);
  const known = new Set(existing.map((t) => t.id));
  const added = audio.map(trackFromFile).filter((t) => !known.has(t.id) && known.add(t.id));
  putSource(ADDED, [...existing, ...added]);
  setState({ notice: '' });
  try {
    for (const file of audio) await saveFile(trackFromFile(file).id, file);
  } catch {
    setState({ notice: 'There is no room to keep these files, so they will be gone after you close this page.' });
  }
}

export async function addDropped(data: DataTransfer) {
  // Read everything before the first await: the browser clears it afterwards.
  const files = Array.from(data.files);
  const handles = Array.from(data.items, (item) => (item.kind === 'file' ? item.getAsFileSystemHandle?.() : undefined));
  const loose = [];
  for (const [i, pending] of handles.entries()) {
    const handle = await pending;
    if (handle?.kind === 'directory') await addFolder(handle);
    else if (files[i]) loose.push(files[i]);
  }
  await addFiles(loose);
}

export async function removeSource(id: string) {
  const removed = getState().tracks.filter((t) => t.sourceId === id);
  if (removed.some((t) => t.id === getState().currentId)) {
    stop();
    setState({ currentId: builtinTracks[0].id, duration: builtinTracks[0].seconds });
  }
  setState((s) => ({
    sources: s.sources.filter((x) => x.id !== id),
    tracks: s.tracks.filter((t) => t.sourceId !== id),
    notice: '',
  }));
  if (id === ADDED.id) {
    await Promise.all(removed.map((t) => forgetFile(t.id))).catch(() => {});
  } else {
    folders = folders.filter((f) => f.id !== id);
    await saveFolders(folders).catch(() => {});
  }
}

let restored = false;
async function restoreLibrary() {
  if (restored) return;
  restored = true;
  try {
    const files = await loadFiles();
    if (files.length) putSource(ADDED, files.map(trackFromFile));
    folders = await loadFolders();
    for (const folder of folders) {
      if ((await folder.handle.queryPermission({ mode: 'read' })) === 'granted') await readFolder(folder);
      else putSource({ id: folder.id, name: folder.handle.name, kind: 'folder', locked: true }, []);
    }
  } catch {
    // Storage is off, as in some private windows. The built-in songs still play.
  }
}

// ── Lifetime ──────────────────────────────────────────────────────────────────

function stop() {
  request++;
  loadedId = '';
  if (engine) {
    engine.audio.pause();
    engine.audio.removeAttribute('src');
    engine.audio.load();
    void engine.ctx.suspend();
  }
  URL.revokeObjectURL(objectUrl);
  objectUrl = '';
  setState({ playing: false, loading: false, position: 0 });
}

let windows = 0;

/** Call when a Music window opens. The returned function stops the music with the last one. */
export function openPlayer(): () => void {
  windows++;
  void restoreLibrary();
  // Ready before the first click, so it starts at once.
  void builtinTracks[0].load().catch(() => {});
  return () => {
    if (--windows === 0) stop();
  };
}
