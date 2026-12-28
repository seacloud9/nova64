// "Currents": strokes traced through a flow field, spaced so they never touch.
// Drawn once on a 2D canvas and then left alone, so it costs nothing at rest.

const PALETTES = [
  { dark: '#12131c', light: '#f3ecdf', inks: ['#e4572e', '#f3a712', '#a8c686', '#669bbc', '#f1e3c6', '#29335c'] },
  { dark: '#0c1a24', light: '#eef0ea', inks: ['#f25f5c', '#ffe066', '#247ba0', '#70c1b3', '#d7e4d9', '#50514f'] },
  { dark: '#191321', light: '#f6ede9', inks: ['#ff7f6b', '#7f5af0', '#f9c784', '#2cb1a6', '#e8d9f1', '#4b3f72'] },
];

/** Small deterministic PRNG (mulberry32), so a seed always redraws the same piece. */
export function seededRandom(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a function that draws the next `count` strokes and reports whether
 * any remain, so the piece can paint itself in over a few frames.
 */
export function createCurrents(canvas: HTMLCanvasElement, seed: number, light: boolean) {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const random = seededRandom(seed);
  const palette = PALETTES[Math.floor(random() * PALETTES.length)];
  const unit = Math.max(width, height) / 1000;
  const cell = 3 * unit;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const taken = new Uint16Array(cols * rows);

  const phase = [random() * 6.28, random() * 6.28, random() * 6.28];
  const swirl = 0.8 + random() * 0.9;
  const lean = random() * Math.PI;
  const angleAt = (x: number, y: number) => {
    const u = x / unit / 1000;
    const v = y / unit / 1000;
    return (
      lean +
      swirl * (Math.sin(u * 4.1 + phase[0]) + Math.cos(v * 4.7 + phase[1]) + 0.6 * Math.sin((u + v) * 6.3 + phase[2]))
    );
  };

  // True when a disc at (x, y) would touch any stroke other than `id`.
  const blocked = (x: number, y: number, radius: number, id: number) => {
    const reach = Math.ceil(radius / cell);
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const gx = cx + i;
        const gy = cy + j;
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows || i * i + j * j > reach * reach) continue;
        const owner = taken[gy * cols + gx];
        if (owner && owner !== id) return true;
      }
    }
    return false;
  };
  const claim = (x: number, y: number, radius: number, id: number) => {
    const reach = Math.floor(radius / cell);
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const gx = cx + i;
        const gy = cy + j;
        if (gx >= 0 && gy >= 0 && gx < cols && gy < rows) taken[gy * cols + gx] = id;
      }
    }
  };

  ctx.fillStyle = light ? palette.light : palette.dark;
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const TOTAL = 4200;
  let drawn = 0;

  return function drawNext(count: number): boolean {
    for (let n = 0; n < count && drawn < TOTAL; n++) {
      drawn++;
      // Broad strokes first; finer ones fill the gaps they leave.
      const progress = drawn / TOTAL;
      const widths = progress < 0.04 ? 19 : progress < 0.2 ? 10 : progress < 0.55 ? 5.5 : 3;
      const w = widths * unit * (0.7 + random() * 0.6);
      let x = random() * width;
      let y = random() * height;
      const ink = palette.inks[Math.floor(random() ** 1.3 * palette.inks.length)];
      const steps = 30 + Math.floor(random() * 130);
      const radius = w / 2 + 3 * unit;
      const points: [number, number][] = [];
      for (let s = 0; s < steps; s++) {
        if (x < -w || y < -w || x > width + w || y > height + w || blocked(x, y, radius, drawn)) break;
        points.push([x, y]);
        claim(x, y, w / 2, drawn);
        const a = angleAt(x, y);
        x += Math.cos(a) * 4 * unit;
        y += Math.sin(a) * 4 * unit;
      }
      if (points.length < 7) continue;
      ctx.strokeStyle = ink;
      ctx.lineWidth = w;
      ctx.beginPath();
      points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    return drawn < TOTAL;
  };
}
