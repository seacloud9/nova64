// Nova Music: file names, folder scans, the queue and the built-in songs' audio.
import { describe, expect, it, vi } from 'vitest';
import { describeFile, isAudioFile, scanFolder, type FolderHandle } from '../apps/music/library';
import { neighbour, playOrder } from '../apps/music/player';
import { SONGS, encodeWav, songSeconds } from '../apps/music/songs';

type Tree = { [name: string]: Tree | 'file' | 'denied' };
function folder(name: string, tree: Tree | 'denied'): FolderHandle {
  return {
    kind: 'directory',
    name,
    async *values() {
      if (tree === 'denied') throw new DOMException('no', 'NotAllowedError');
      for (const [child, value] of Object.entries(tree)) {
        if (value === 'file') yield { kind: 'file', name: child, getFile: async () => new File([], child) };
        else yield folder(child, value);
      }
    },
  } as unknown as FolderHandle;
}

describe('music files', () => {
  it.each([
    ['03 - Miles Davis - So What.mp3', { artist: 'Miles Davis', title: 'So What' }],
    ['12. Blue_in_Green.flac', { artist: 'Kind of Blue', title: 'Blue in Green' }],
    ['99 Luftballons.ogg', { artist: 'Kind of Blue', title: '99 Luftballons' }],
    ['1999.m4a', { artist: 'Kind of Blue', title: '1999' }],
  ])('reads %s', (name, expected) => {
    expect(describeFile(name, 'Kind of Blue')).toEqual(expected);
  });

  it('knows audio by name or type, and skips hidden files', () => {
    expect(['a.MP3', 'b.opus', 'c.wav'].every((n) => isAudioFile(n))).toBe(true);
    expect(isAudioFile('recording', 'audio/webm')).toBe(true);
    expect(['cover.jpg', '._song.mp3', 'mp3'].some((n) => isAudioFile(n))).toBe(false);
  });
});

describe('scanning a drive', () => {
  it('finds music at any depth in natural order, past folders it may not read', async () => {
    const drive = folder('USB', {
      'Track 10.mp3': 'file',
      'Track 2.mp3': 'file',
      'cover.jpg': 'file',
      '.Trashes': { 'old.mp3': 'file' },
      Private: 'denied',
      Albums: { Live: { '01 - Intro.flac': 'file' } },
    });
    const tracks = await scanFolder(drive, 'usb', () => {});
    expect(tracks.map((t) => [t.title, t.artist])).toEqual([['Intro', 'Live'], ['Track 2', 'USB'], ['Track 10', 'USB']]);
    expect(new Set(tracks.map((t) => t.id)).size).toBe(3);
  });

  it('reports a drive that cannot be read at all', async () => {
    await expect(scanFolder(folder('USB', 'denied'), 'usb', vi.fn())).rejects.toThrow();
  });
});

describe('queue', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `t${i}`);

  it('moves both ways, and wraps only when repeating', () => {
    expect(neighbour(ids, 't3', 1, false)).toBe('t4');
    expect(neighbour(ids, 't3', -1, false)).toBe('t2');
    expect(neighbour(ids, 't19', 1, false)).toBeNull();
    expect(neighbour(ids, 't19', 1, true)).toBe('t0');
    expect(neighbour(ids, 't0', -1, true)).toBe('t19');
  });

  it('shuffles without losing or repeating a track, and holds the order', () => {
    const order = playOrder(ids, 5);
    expect(order).not.toEqual(ids);
    expect([...order].sort()).toEqual([...ids].sort());
    expect(playOrder(ids, 5)).toEqual(order);
    expect(playOrder(ids, null)).toEqual(ids);
  });
});

describe('built-in songs', () => {
  it('have unique ids and sensible lengths', () => {
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length);
    for (const song of SONGS) expect(songSeconds(song)).toBeGreaterThan(60);
  });

  it('are written as WAV at a common loudness, without clipping', () => {
    const tone = (level: number) => Float32Array.from({ length: 8000 }, (_, i) => level * Math.sin(i / 9) * (i % 1000 < 20 ? 8 : 1));
    const levels = [0.01, 0.9].map((level) => {
      const wav = encodeWav([tone(level), tone(level)], 8000);
      const view = new DataView(wav);
      expect(String.fromCharCode(...new Uint8Array(wav, 0, 4))).toBe('RIFF');
      expect(view.getUint32(24, true)).toBe(8000);
      expect(view.getUint32(40, true)).toBe(wav.byteLength - 44);
      const samples = new Int16Array(wav, 44);
      const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      expect(peak).toBeLessThan(32767);
      return Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    });
    expect(levels[0] / levels[1]).toBeCloseTo(1, 1);
  });
});
