#!/usr/bin/env node
// Generate the procedural space HDR panoramas in public/assets/sky/hdr/.
//
// Poly Haven has no outer-space HDRIs, so these are built from the same noise
// as setSurface (runtime/procedural-surfaces.js): domain-warped 3D fBm nebulae
// sampled on the sphere (no seam), ridged dust lanes, a galactic band, and stars
// with real HDR intensities so the bright ones bloom and light ships through
// PBR reflections. Output is Radiance RGBE with scanline RLE, the format
// nova64.light.createHDRSkybox() loads.
//
//   node scripts/gen-space-hdr.mjs            # all panoramas
//   node scripts/gen-space-hdr.mjs violet     # just one
import { writeFileSync } from 'node:fs';
import { createProceduralSurfaces } from '../runtime/procedural-surfaces.js';

const OUT = 'public/assets/sky/hdr';
const W = 2048;
const H = 1024;

const SKIES = {
  violet: {
    seed: 11,
    base: [0.004, 0.003, 0.012],
    nebulaA: [0.55, 0.16, 0.9], // violet
    nebulaB: [0.1, 0.45, 0.95], // electric blue
    nebulaGain: 1.4,
    band: [0.35, 0.3, 0.6],
    bandNormal: [0.3, 0.9, 0.3],
    stars: 9000,
    sun: { dir: [0.6, 0.25, -0.75], color: [1, 0.92, 0.85], power: 60 },
  },
  ember: {
    seed: 23,
    base: [0.006, 0.003, 0.004],
    nebulaA: [0.95, 0.32, 0.08], // ember orange
    nebulaB: [0.75, 0.08, 0.22], // crimson
    nebulaGain: 1.2,
    band: [0.5, 0.32, 0.2],
    bandNormal: [-0.4, 0.8, 0.45],
    stars: 8000,
    sun: { dir: [-0.5, 0.2, -0.85], color: [1, 0.78, 0.55], power: 70 },
  },
  deep: {
    seed: 37,
    base: [0.002, 0.003, 0.007],
    nebulaA: [0.12, 0.3, 0.6], // cold teal-blue
    nebulaB: [0.3, 0.6, 0.65],
    nebulaGain: 0.55,
    band: [0.42, 0.42, 0.55],
    bandNormal: [0.1, 0.95, -0.3],
    stars: 14000,
    sun: { dir: [0.2, 0.35, -0.9], color: [0.85, 0.92, 1], power: 45 },
  },
};

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const norm = v => {
  const l = Math.hypot(...v);
  return v.map(c => c / l);
};

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function render(name, s) {
  const noise = createProceduralSurfaces().makeNoise(s.seed);
  const img = new Float32Array(W * H * 3);
  const bandN = norm(s.bandNormal);
  // Nebula, dust and galactic glow.
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cl = Math.cos(lat);
    const dy = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const dx = cl * Math.cos(lon);
      const dz = cl * Math.sin(lon);
      const wx = noise.fbm3(dx * 1.4 + 5, dy * 1.4, dz * 1.4, 3);
      const wy = noise.fbm3(dx * 1.4, dy * 1.4 + 9, dz * 1.4, 3);
      const n = noise.fbm3(dx * 2.1 + wx * 0.9, dy * 2.1 + wy * 0.9, dz * 2.1, 6);
      const neb = Math.pow(smooth(-0.12, 0.42, n), 1.7);
      const hue = smooth(-0.35, 0.35, noise.fbm3(dx * 1.1 + 3, dy * 1.1, dz * 1.1 - 4, 3));
      const dust = smooth(0.35, 0.75, noise.fbm3(dx * 3 + 1, dy * 3, dz * 3, 5, true));
      const bd = dx * bandN[0] + dy * bandN[1] + dz * bandN[2];
      const band = Math.exp(-(bd * bd) / 0.012) * (0.5 + 0.5 * (noise.fbm3(dx * 6, dy * 6, dz * 6, 4) + 0.5));
      const glow = neb * s.nebulaGain * (1 - dust * 0.75);
      const j = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        const nebC = s.nebulaA[c] + (s.nebulaB[c] - s.nebulaA[c]) * hue;
        img[j + c] = s.base[c] + glow * nebC * 0.6 + band * s.band[c] * 0.12 * (1 - dust * 0.7);
      }
    }
  }
  // Stars: gaussian splats, round on the sphere (wider near the poles).
  const rnd = mulberry32(s.seed * 97 + 1);
  const splat = (dir, color, peak, radiusPx) => {
    const [dx, dy, dz] = norm(dir);
    const lat = Math.asin(dy);
    let lon = Math.atan2(dz, dx);
    if (lon < 0) lon += Math.PI * 2;
    const cx = (lon / (Math.PI * 2)) * W;
    const cy = (0.5 - lat / Math.PI) * H;
    const sx = radiusPx / Math.max(0.05, Math.cos(lat));
    const r = Math.ceil(Math.max(sx, radiusPx) * 3);
    for (let oy = -r; oy <= r; oy++) {
      const py = Math.floor(cy) + oy;
      if (py < 0 || py >= H) continue;
      for (let ox = -Math.ceil(sx * 3); ox <= Math.ceil(sx * 3); ox++) {
        const px = (((Math.floor(cx) + ox) % W) + W) % W;
        const ddx = (Math.floor(cx) + ox + 0.5 - cx) / sx;
        const ddy = (py + 0.5 - cy) / radiusPx;
        const f = Math.exp(-(ddx * ddx + ddy * ddy) * 0.5) * peak;
        if (f < 1e-4) continue;
        const j = (py * W + px) * 3;
        img[j] += color[0] * f;
        img[j + 1] += color[1] * f;
        img[j + 2] += color[2] * f;
      }
    }
  };
  const tint = t =>
    t < 0.33 ? [0.7, 0.8, 1] : t < 0.8 ? [1, 0.97, 0.92] : t < 0.95 ? [1, 0.85, 0.6] : [1, 0.6, 0.45];
  for (let i = 0; i < s.stars; i++) {
    // Denser near the galactic band.
    let d;
    let keep = false;
    while (!keep) {
      d = norm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      const bd = d[0] * bandN[0] + d[1] * bandN[1] + d[2] * bandN[2];
      keep = rnd() < 0.35 + 0.65 * Math.exp(-(bd * bd) / 0.03);
    }
    // Magnitude: a steep power law, so most stars are faint pinpricks and only
    // ~3% rise above 1.0 (those are the ones bloom picks out).
    const m = Math.pow(rnd(), 30);
    splat(d, tint(rnd()), 0.015 + rnd() * 0.05 + m * 3, 0.45 + m * 0.2);
  }
  // A key star: bright enough to act as the sun in reflections.
  splat(s.sun.dir, s.sun.color, s.sun.power * 40, 1.4);
  splat(s.sun.dir, s.sun.color, s.sun.power * 0.04, 6); // corona
  splat(s.sun.dir, s.sun.color, s.sun.power * 0.004, 22); // faint halo
  return img;
}

// Radiance RGBE, new-style per-scanline run-length encoding.
function encodeHDR(img) {
  const header = Buffer.from(
    `#?RADIANCE\n# nova64 scripts/gen-space-hdr.mjs\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`,
    'ascii'
  );
  const chunks = [header];
  const rgbe = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const j = (y * W + x) * 3;
      const r = img[j];
      const g = img[j + 1];
      const b = img[j + 2];
      const m = Math.max(r, g, b);
      if (m < 1e-32) {
        rgbe[x * 4] = rgbe[x * 4 + 1] = rgbe[x * 4 + 2] = rgbe[x * 4 + 3] = 0;
        continue;
      }
      const e = Math.ceil(Math.log2(m) + 1e-9);
      const sc = 256 / 2 ** e;
      rgbe[x * 4] = Math.min(255, Math.floor(r * sc));
      rgbe[x * 4 + 1] = Math.min(255, Math.floor(g * sc));
      rgbe[x * 4 + 2] = Math.min(255, Math.floor(b * sc));
      rgbe[x * 4 + 3] = e + 128;
    }
    const line = [2, 2, (W >> 8) & 255, W & 255];
    for (let c = 0; c < 4; c++) {
      let x = 0;
      while (x < W) {
        // Run of identical bytes?
        let run = 1;
        while (x + run < W && run < 127 && rgbe[(x + run) * 4 + c] === rgbe[x * 4 + c]) run++;
        if (run >= 4) {
          line.push(128 + run, rgbe[x * 4 + c]);
          x += run;
          continue;
        }
        // Literal span up to the next run of 4+.
        let n = 0;
        while (x + n < W && n < 128) {
          let r2 = 1;
          while (x + n + r2 < W && r2 < 4 && rgbe[(x + n + r2) * 4 + c] === rgbe[(x + n) * 4 + c]) r2++;
          if (r2 >= 4) break;
          n++;
        }
        line.push(n);
        for (let k = 0; k < n; k++) line.push(rgbe[(x + k) * 4 + c]);
        x += n;
      }
    }
    chunks.push(Buffer.from(line));
  }
  return Buffer.concat(chunks);
}

// --preview writes a tone-mapped PNG next to each HDR (not shipped) for a quick look.
const preview = process.argv.includes('--preview');
const only = process.argv.slice(2).find(a => !a.startsWith('--'));

async function writePreview(img, file) {
  const { PNG } = await import('pngjs');
  const png = new PNG({ width: W / 2, height: H / 2 });
  const aces = x => Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
  for (let y = 0; y < H / 2; y++) {
    for (let x = 0; x < W / 2; x++) {
      const j = (y * 2 * W + x * 2) * 3;
      const k = (y * (W / 2) + x) * 4;
      for (let c = 0; c < 3; c++) png.data[k + c] = Math.round(Math.pow(aces(img[j + c]), 1 / 2.2) * 255);
      png.data[k + 3] = 255;
    }
  }
  writeFileSync(file, PNG.sync.write(png));
}

for (const [name, sky] of Object.entries(SKIES)) {
  if (only && only !== name) continue;
  const t = Date.now();
  const file = `${OUT}/nova64_space_${name}_2k.hdr`;
  const img = render(name, sky);
  const buf = encodeHDR(img);
  writeFileSync(file, buf);
  if (preview) await writePreview(img, `tmp/space-${name}.png`);
  console.log(`${file}  ${(buf.length / 1048576).toFixed(2)} MB  ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
