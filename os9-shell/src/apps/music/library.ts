// Where tracks come from: built-in songs, added files, and folders or drives.
import { createStore, del, entries, get, set } from 'idb-keyval';
import { SONGS, renderSong, songSeconds } from './songs';

export interface Track {
  id: string;
  title: string;
  artist: string;
  /** Known for built-in songs, and for others once they have been opened. */
  seconds?: number;
  sourceId: string;
  load(): Promise<Blob>;
}

export interface Source {
  id: string;
  name: string;
  kind: 'builtin' | 'files' | 'folder';
  /** A folder from an earlier visit: the browser needs a click before it may be read again. */
  locked?: boolean;
}

// Folder access is still missing from TypeScript's DOM types.
interface FileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
}
export interface FolderHandle {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<FileHandle | FolderHandle>;
  isSameEntry(other: FolderHandle): Promise<boolean>;
  queryPermission(options: { mode: 'read' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'read' }): Promise<PermissionState>;
}
declare global {
  interface Window {
    showDirectoryPicker?(options?: { id?: string; mode?: 'read'; startIn?: string }): Promise<FolderHandle>;
  }
  interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileHandle | FolderHandle | null>;
  }
}

export const MAX_TRACKS_PER_FOLDER = 5000;
const MAX_DEPTH = 10;

export const BUILTIN: Source = { id: 'builtin', name: 'Nova64 originals', kind: 'builtin' };
export const ADDED: Source = { id: 'files', name: 'Added files', kind: 'files' };

export const builtinTracks: Track[] = SONGS.map((song) => ({
  id: `builtin:${song.id}`,
  title: song.title,
  artist: song.artist,
  seconds: songSeconds(song),
  sourceId: BUILTIN.id,
  load: () => renderSong(song),
}));

export const isAudioFile = (name: string, type = '') =>
  !name.startsWith('.') && (type.startsWith('audio/') || /\.(mp3|m4a|m4b|aac|flac|wav|ogg|oga|opus|weba|aif|aiff)$/i.test(name));

/** "03 - Artist - Title.mp3" → title and artist. A plain name is just a title. */
export function describeFile(fileName: string, folder = ''): { title: string; artist: string } {
  const name = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/_/g, ' ')
    .replace(/^\d{1,3}\s*[-.)]\s*/, '')
    .trim();
  const split = name.indexOf(' - ');
  if (split > 0) return { artist: name.slice(0, split).trim(), title: name.slice(split + 3).trim() };
  return { title: name || fileName, artist: folder };
}

const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Every audio file under a folder, album by album. */
export async function scanFolder(folder: FolderHandle, sourceId: string, onProgress: (count: number) => void) {
  const found: { path: string; track: Track }[] = [];
  const walk = async (dir: FolderHandle, path: string, depth: number) => {
    try {
      for await (const entry of dir.values()) {
        if (found.length >= MAX_TRACKS_PER_FOLDER) return;
        if (entry.kind === 'directory') {
          if (depth < MAX_DEPTH && !/^[.$]/.test(entry.name)) await walk(entry, `${path}/${entry.name}`, depth + 1);
        } else if (isAudioFile(entry.name)) {
          const full = `${path}/${entry.name}`;
          found.push({
            path: full,
            track: { id: `${sourceId}:${full}`, ...describeFile(entry.name, dir.name), sourceId, load: () => entry.getFile() },
          });
          if (found.length % 50 === 0) onProgress(found.length);
        }
      }
    } catch (error) {
      // Drives hold folders nobody may read. Skip those, but not the drive itself.
      if (depth === 0) throw error;
    }
  };
  await walk(folder, '', 0);
  return found.sort((a, b) => natural.compare(a.path, b.path)).map(({ track }) => track);
}

/** The same, from an <input webkitdirectory>, for browsers without folder access. */
export function tracksFromFolderInput(files: File[], sourceId: string): Track[] {
  return files
    .filter((file) => isAudioFile(file.name, file.type))
    .slice(0, MAX_TRACKS_PER_FOLDER)
    .sort((a, b) => natural.compare(a.webkitRelativePath, b.webkitRelativePath))
    .map((file) => ({
      id: `${sourceId}:${file.webkitRelativePath}`,
      ...describeFile(file.name, file.webkitRelativePath.split('/').slice(-2, -1)[0]),
      sourceId,
      load: async () => file,
    }));
}

export const trackFromFile = (file: File): Track => ({
  // The same file added twice is one track.
  id: `files:${file.name}:${file.size}:${file.lastModified}`,
  ...describeFile(file.name),
  sourceId: ADDED.id,
  load: async () => file,
});

// ── Remembering the library between visits ────────────────────────────────────

const store = typeof indexedDB === 'undefined' ? undefined : createStore('nova64-music', 'library');
const FOLDERS = 'folders';

export interface SavedFolder {
  id: string;
  handle: FolderHandle;
}

export const loadFolders = async (): Promise<SavedFolder[]> => (await get<SavedFolder[]>(FOLDERS, store)) ?? [];
export const saveFolders = (folders: SavedFolder[]) => set(FOLDERS, folders, store);

export const saveFile = (id: string, file: File) => set(id, file, store);
export const forgetFile = (id: string) => del(id, store);
export async function loadFiles(): Promise<File[]> {
  const saved = await entries<string, unknown>(store);
  return saved.filter(([key]) => key !== FOLDERS).map(([, value]) => value as File);
}
