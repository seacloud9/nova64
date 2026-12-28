// runtime/procedural-surfaces.js
// Procedural PBR surfaces: seamless noise turned into albedo, normal,
// roughness/metalness and emissive maps, plus 3D noise for displacing meshes.
//
// Plain JS with no host dependencies (no THREE, no DOM), so the same generator
// can run in the web runtime and inside QuickJS hosts. A backend turns the
// pixel buffers into its own textures; see backends/threejs/pbr.js setSurface.
//
// Every pattern is periodic on the unit square, so the maps tile without seams.

// BEGIN procedural-surfaces
function createProceduralSurfaces() {
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const fract = x => x - Math.floor(x);
  const TAU = Math.PI * 2;

  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ── Noise ──────────────────────────────────────────────────────────────────
  function makeNoise(seed) {
    const rnd = mulberry32((seed | 0) * 7919 + 17);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const gx = new Float32Array(256);
    const gy = new Float32Array(256);
    const r1 = new Float32Array(256);
    const r2 = new Float32Array(256);
    const r3 = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = rnd() * TAU;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
      r1[i] = rnd();
      r2[i] = rnd();
      r3[i] = rnd();
    }
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const wrap = (i, n) => ((i % n) + n) % n;
    const cell = (i, j) => perm[perm[i & 255] + (j & 255)];

    // Gradient noise that repeats every px × py lattice cells (each ≤ 256).
    function perlin(x, y, px, py) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const fx = x - xi;
      const fy = y - yi;
      const x0 = wrap(xi, px);
      const y0 = wrap(yi, py);
      const x1 = (x0 + 1) % px;
      const y1 = (y0 + 1) % py;
      const h00 = cell(x0, y0);
      const h10 = cell(x1, y0);
      const h01 = cell(x0, y1);
      const h11 = cell(x1, y1);
      const d00 = gx[h00] * fx + gy[h00] * fy;
      const d10 = gx[h10] * (fx - 1) + gy[h10] * fy;
      const d01 = gx[h01] * fx + gy[h01] * (fy - 1);
      const d11 = gx[h11] * (fx - 1) + gy[h11] * (fy - 1);
      const u = fade(fx);
      const a = d00 + u * (d10 - d00);
      const b = d01 + u * (d11 - d01);
      return (a + fade(fy) * (b - a)) * 1.41;
    }

    // Fractal sum over the unit square; fx/fy are whole lattice frequencies, so
    // anisotropic grain (fx ≠ fy) still tiles. Returns roughly -1..1.
    function fbm(u, v, fx, fy, octaves, gain) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      for (let i = 0; i < octaves && fx <= 256 && fy <= 256; i++) {
        sum += amp * perlin(u * fx, v * fy, fx, fy);
        norm += amp;
        amp *= gain;
        fx *= 2;
        fy *= 2;
      }
      return sum / norm;
    }

    // Sharp crests (mountain ridges, rock seams). Returns 0..1.
    function ridged(u, v, f, octaves) {
      let sum = 0;
      let amp = 0.5;
      let norm = 0;
      for (let i = 0; i < octaves && f <= 256; i++) {
        const r = 1 - Math.abs(perlin(u * f, v * f, f, f));
        sum += amp * r * r;
        norm += amp;
        amp *= 0.5;
        f *= 2;
      }
      return sum / norm;
    }

    // Cellular noise on an n × n grid of jittered points (n ≤ 256).
    // f1/f2 are the nearest/second-nearest distances in cell units; id is a
    // stable 0..1 value for the nearest cell; cx/cy its point, for shading.
    const W = { f1: 0, f2: 0, id: 0, id2: 0, dx: 0, dy: 0 };
    function worley(u, v, n, jitter = 0.9) {
      const x = u * n;
      const y = v * n;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let f1 = 9;
      let f2 = 9;
      let id = 0;
      let id2 = 0;
      let dx1 = 0;
      let dy1 = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = xi + ox;
          const cy = yi + oy;
          const h = cell(wrap(cx, n), wrap(cy, n));
          const dx = cx + 0.5 + (r1[h] - 0.5) * jitter - x;
          const dy = cy + 0.5 + (r2[h] - 0.5) * jitter - y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < f1) {
            f2 = f1;
            id2 = id;
            f1 = d;
            id = r3[h];
            dx1 = dx;
            dy1 = dy;
          } else if (d < f2) {
            f2 = d;
            id2 = r3[h];
          }
        }
      }
      W.f1 = f1;
      W.f2 = f2;
      W.id = id;
      W.id2 = id2;
      W.dx = dx1;
      W.dy = dy1;
      return W;
    }

    // Stable 0..1 value per integer cell.
    const hash = (i, j) => r3[cell(i, j)];

    // Non-periodic 3D gradient noise for displacing geometry. Returns ~-1..1.
    function perlin3(x, y, z) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const zi = Math.floor(z);
      const fx = x - xi;
      const fy = y - yi;
      const fz = z - zi;
      const u = fade(fx);
      const v = fade(fy);
      const w = fade(fz);
      const g = (ix, iy, iz, dx, dy, dz) => {
        const h = perm[perm[perm[ix & 255] + (iy & 255)] + (iz & 255)] & 15;
        const a = h < 8 ? dx : dy;
        const b = h < 4 ? dy : h === 12 || h === 14 ? dx : dz;
        return ((h & 1) === 0 ? a : -a) + ((h & 2) === 0 ? b : -b);
      };
      const l = (a, b, t) => a + t * (b - a);
      return (
        l(
          l(
            l(g(xi, yi, zi, fx, fy, fz), g(xi + 1, yi, zi, fx - 1, fy, fz), u),
            l(g(xi, yi + 1, zi, fx, fy - 1, fz), g(xi + 1, yi + 1, zi, fx - 1, fy - 1, fz), u),
            v
          ),
          l(
            l(g(xi, yi, zi + 1, fx, fy, fz - 1), g(xi + 1, yi, zi + 1, fx - 1, fy, fz - 1), u),
            l(
              g(xi, yi + 1, zi + 1, fx, fy - 1, fz - 1),
              g(xi + 1, yi + 1, zi + 1, fx - 1, fy - 1, fz - 1),
              u
            ),
            v
          ),
          w
        ) * 0.95
      );
    }

    function fbm3(x, y, z, octaves, ridge) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      let f = 1;
      for (let i = 0; i < octaves; i++) {
        let n = perlin3(x * f, y * f, z * f);
        if (ridge) n = 1 - Math.abs(n) * 2;
        sum += amp * n;
        norm += amp;
        amp *= 0.5;
        f *= 2;
      }
      return sum / norm;
    }

    return { perlin, fbm, ridged, worley, hash, perlin3, fbm3 };
  }

  // ── Presets ────────────────────────────────────────────────────────────────
  // sample(u, v, n, p, o) writes one texel into o:
  //   h      height 0..1 (becomes the normal map)
  //   r g b  albedo, sRGB 0..1
  //   rough  roughness 0..1        metal  metalness 0..1
  //   e      emission 0..1, multiplied by p.emissive
  // p carries the resolved options: colour c = {r,g,b}, roughness, metalness.
  const hex = c => ({ r: ((c >> 16) & 255) / 255, g: ((c >> 8) & 255) / 255, b: (c & 255) / 255 });
  const setRGB = (o, c, k) => {
    o.r = c.r * k;
    o.g = c.g * k;
    o.b = c.b * k;
  };
  const setMix = (o, a, b, t, k) => {
    o.r = mix(a.r, b.r, t) * k;
    o.g = mix(a.g, b.g, t) * k;
    o.b = mix(a.b, b.b, t) * k;
  };

  const PRESETS = {
    stone: {
      color: 0x8a8580,
      roughness: 0.86,
      bump: 1.1,
      scale: 3,
      sample(u, v, n, p, o) {
        const f = n.fbm(u, v, 4, 4, 6, 0.55) * 0.5 + 0.5;
        const w = n.worley(u, v, 5);
        const crack = 1 - smooth(0, 0.05, w.f2 - w.f1);
        const id = w.id;
        const grain = n.fbm(u, v, 64, 64, 2, 0.5);
        o.h = f * 0.75 + id * 0.15 - crack * 0.4 + grain * 0.05;
        setRGB(o, p.c, 0.62 + 0.55 * (f - 0.5) + (id - 0.5) * 0.22 - crack * 0.3 + grain * 0.06);
        o.rough = p.roughness + (0.5 - f) * 0.15 + crack * 0.1;
        o.metal = p.metalness;
      },
    },
    rock: {
      color: 0x7a6d60,
      roughness: 0.9,
      bump: 1.8,
      scale: 4,
      sample(u, v, n, p, o) {
        const r = n.ridged(u, v, 3, 6);
        const warp = n.fbm(u, v, 2, 2, 3, 0.5);
        const strata = Math.sin(TAU * (v * 5 + warp * 0.8)) * 0.5 + 0.5;
        const fine = n.fbm(u, v, 32, 32, 3, 0.5);
        o.h = r * 0.8 + strata * 0.12 + fine * 0.06;
        const k = 0.5 + r * 0.55 + (strata - 0.5) * 0.16 + fine * 0.08;
        setMix(o, p.c, { r: p.c.r * 1.15, g: p.c.g * 1.05, b: p.c.b * 0.85 }, strata, k);
        o.rough = p.roughness - r * 0.08;
        o.metal = p.metalness;
      },
    },
    cobblestone: {
      color: 0x7d7770,
      roughness: 0.82,
      bump: 2.2,
      scale: 2.5,
      sample(u, v, n, p, o) {
        const w = n.worley(u, v, 6, 0.75);
        const edge = w.f2 - w.f1;
        const dome = smooth(0.0, 0.32, edge);
        const id = w.id;
        const f = n.fbm(u, v, 16, 16, 3, 0.5);
        o.h = dome * 0.85 + f * 0.08;
        const mortar = 1 - smooth(0.02, 0.1, edge);
        const stone = 0.55 + (id - 0.5) * 0.35 + f * 0.12 + dome * 0.18;
        const mortarK = 0.42 + f * 0.05;
        setRGB(o, p.c, mix(stone, mortarK, mortar));
        o.rough = mix(p.roughness - dome * 0.12, 0.95, mortar);
        o.metal = p.metalness;
      },
    },
    concrete: {
      color: 0x9b9893,
      roughness: 0.9,
      bump: 0.55,
      scale: 3,
      sample(u, v, n, p, o) {
        const f = n.fbm(u, v, 6, 6, 6, 0.55) * 0.5 + 0.5;
        const w = n.worley(u, v, 40);
        const pore = w.id > 0.72 ? 1 - smooth(0.05, 0.2, w.f1) : 0;
        const stain = smooth(0.45, 0.8, n.fbm(u, v, 2, 2, 4, 0.5) * 0.5 + 0.5);
        o.h = f * 0.5 - pore * 0.45;
        setRGB(o, p.c, 0.78 + (f - 0.5) * 0.3 - stain * 0.16 - pore * 0.25);
        o.rough = p.roughness + (f - 0.5) * 0.1;
        o.metal = p.metalness;
      },
    },
    brick: {
      color: 0x9c4a30,
      roughness: 0.88,
      bump: 1.6,
      scale: 2,
      sample(u, v, n, p, o) {
        const rows = 8;
        const cols = 4;
        const y = v * rows;
        const row = Math.floor(y);
        const x = u * cols + (row & 1 ? 0.5 : 0);
        const col = Math.floor(x);
        const fx = x - col;
        const fy = y - row;
        const e = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy));
        const mortar = 1 - smooth(0.05, 0.1, e);
        const id = n.hash(((col % cols) + cols) % cols, row);
        const f = n.fbm(u, v, 16, 16, 4, 0.55);
        const chip = n.fbm(u, v, 8, 8, 3, 0.5);
        o.h = (1 - mortar) * (0.75 + f * 0.1 + chip * 0.1) + mortar * 0.15;
        const brick = 0.75 + (id - 0.5) * 0.4 + f * 0.15;
        const mortarCol = { r: 0.7, g: 0.67, b: 0.61 };
        setMix(o, { r: p.c.r * brick, g: p.c.g * brick, b: p.c.b * brick }, mortarCol, mortar, 1);
        o.rough = mix(p.roughness, 0.95, mortar);
        o.metal = p.metalness;
      },
    },
    tiles: {
      color: 0xd9d4ca,
      roughness: 0.22,
      bump: 1.0,
      scale: 2,
      sample(u, v, n, p, o) {
        const count = 4;
        const x = u * count;
        const y = v * count;
        const fx = x - Math.floor(x);
        const fy = y - Math.floor(y);
        const id = n.hash(Math.floor(x), Math.floor(y));
        const e = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy));
        const grout = 1 - smooth(0.025, 0.045, e);
        const bevel = smooth(0.03, 0.08, e);
        const f = n.fbm(u, v, 8, 8, 4, 0.5);
        o.h = bevel * 0.8 + (fx - 0.5) * (id - 0.5) * 0.08 + f * 0.02;
        const tileK = 0.92 + (id - 0.5) * 0.1 + f * 0.05;
        setMix(
          o,
          { r: p.c.r * tileK, g: p.c.g * tileK, b: p.c.b * tileK },
          { r: 0.42, g: 0.4, b: 0.38 },
          grout,
          1
        );
        o.rough = mix(p.roughness + f * 0.08, 0.95, grout);
        o.metal = p.metalness;
      },
    },
    marble: {
      color: 0xebe7e1,
      roughness: 0.12,
      bump: 0.15,
      scale: 3,
      veinColor: 0x3f4149,
      sample(u, v, n, p, o) {
        const t = n.fbm(u, v, 3, 3, 6, 0.55);
        const s = Math.sin(TAU * (u * 2 + v) + t * 7);
        const vein = Math.pow(1 - Math.abs(s), 10);
        const thin = Math.pow(1 - Math.abs(Math.sin(TAU * (u - v * 2) + t * 11)), 28) * 0.6;
        const cloud = n.fbm(u, v, 6, 6, 4, 0.5) * 0.5 + 0.5;
        const veins = clamp01(vein + thin);
        o.h = 0.5 - veins * 0.3;
        const base = 0.88 + cloud * 0.12;
        setMix(o, { r: p.c.r * base, g: p.c.g * base, b: p.c.b * base }, p.vein, veins * 0.85, 1);
        o.rough = p.roughness + veins * 0.15;
        o.metal = p.metalness;
      },
    },
    wood: {
      color: 0x8b5a33,
      roughness: 0.55,
      bump: 0.6,
      scale: 2,
      sample(u, v, n, p, o) {
        const planks = 4;
        const y = v * planks;
        const plank = Math.floor(y);
        const fy = y - plank;
        const id = n.hash(plank, 7);
        const warp = n.fbm(u, v, 2, 4, 4, 0.5);
        const rings = fract(v * 24 + warp * 3 + id * 5);
        const ring = smooth(0.0, 0.6, rings) * (1 - smooth(0.6, 1.0, rings));
        const grain = n.fbm(u, v, 4, 128, 3, 0.6);
        const seam = 1 - smooth(0.0, 0.03, Math.min(fy, 1 - fy));
        o.h = 0.6 + ring * 0.15 + grain * 0.12 - seam * 0.6;
        const k = 0.62 + ring * 0.3 + grain * 0.2 + (id - 0.5) * 0.25 - seam * 0.45;
        setRGB(o, p.c, k);
        o.rough = p.roughness + grain * 0.12 + seam * 0.3;
        o.metal = p.metalness;
      },
    },
    metal: {
      color: 0xb9bdc3,
      roughness: 0.32,
      metalness: 1,
      bump: 0.25,
      scale: 2,
      sample(u, v, n, p, o) {
        const brush = n.fbm(u, v, 2, 128, 3, 0.6);
        const smudge = n.fbm(u, v, 3, 3, 4, 0.5) * 0.5 + 0.5;
        o.h = 0.5 + brush * 0.25;
        setRGB(o, p.c, 0.92 + brush * 0.1 - smudge * 0.06);
        o.rough = p.roughness + brush * 0.08 + (smudge - 0.5) * 0.12;
        o.metal = p.metalness;
      },
    },
    scratched: {
      color: 0xa9adb3,
      roughness: 0.28,
      metalness: 1,
      bump: 0.45,
      scale: 1.5,
      sample(u, v, n, p, o) {
        // 45° grain stays periodic: u±v shift by whole cycles across a tile.
        const a = n.perlin((u + v) * 64, (u - v) * 2, 64, 2);
        const b = n.perlin((u - v) * 48 + 3, (u + v) * 3, 48, 3);
        const s1 =
          (1 - smooth(0.0, 0.05, Math.abs(a))) * smooth(0.1, 0.5, n.fbm(u, v, 4, 4, 2, 0.5) + 0.3);
        const s2 =
          (1 - smooth(0.0, 0.04, Math.abs(b))) * smooth(0.2, 0.6, n.fbm(u, v, 5, 5, 2, 0.5) + 0.3);
        const scratch = clamp01(s1 + s2);
        const smudge = n.fbm(u, v, 4, 4, 4, 0.5) * 0.5 + 0.5;
        o.h = 0.6 - scratch * 0.35;
        setRGB(o, p.c, 0.9 - smudge * 0.12 + scratch * 0.12);
        o.rough = p.roughness + (smudge - 0.5) * 0.25 + scratch * 0.2;
        o.metal = p.metalness;
      },
    },
    rust: {
      color: 0x9da2a8,
      roughness: 0.4,
      metalness: 1,
      bump: 0.9,
      scale: 2,
      sample(u, v, n, p, o) {
        const warp = n.fbm(u, v, 3, 3, 3, 0.5);
        const m = n.fbm(u + warp * 0.15, v, 3, 3, 6, 0.55) * 0.5 + 0.5;
        const rust = smooth(0.46, 0.6, m);
        const grain = n.fbm(u, v, 48, 48, 3, 0.6);
        const dark = n.fbm(u, v, 8, 8, 3, 0.5) * 0.5 + 0.5;
        o.h = 0.5 + rust * (0.25 + grain * 0.25);
        const rustCol = {
          r: mix(0.36, 0.56, dark),
          g: mix(0.17, 0.27, dark),
          b: mix(0.08, 0.12, dark),
        };
        const metalK = 0.85 + grain * 0.05;
        setMix(
          o,
          { r: p.c.r * metalK, g: p.c.g * metalK, b: p.c.b * metalK },
          rustCol,
          rust,
          1 + grain * 0.15
        );
        o.rough = mix(p.roughness, 0.92, rust);
        o.metal = mix(p.metalness, 0.05, rust);
      },
    },
    hull: {
      color: 0x8c939b,
      roughness: 0.42,
      metalness: 0.75,
      bump: 1.3,
      scale: 4,
      sample(u, v, n, p, o) {
        // 4×4 panels, some split into 2×2, grooved seams and corner rivets.
        let x = u * 4;
        let y = v * 4;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        let fx = x - ix;
        let fy = y - iy;
        let id = n.hash(ix, iy);
        let size = 1;
        if (id > 0.5) {
          fx *= 2;
          fy *= 2;
          const sx = Math.floor(fx);
          const sy = Math.floor(fy);
          fx -= sx;
          fy -= sy;
          id = n.hash(ix * 2 + sx + 17, iy * 2 + sy + 31);
          size = 0.5;
        }
        const e = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)) * size;
        const groove = 1 - smooth(0.006, 0.018, e);
        const bevel = smooth(0.012, 0.045, e);
        const inset = 0.08 * size;
        const rx = Math.min(Math.abs(fx * size - inset), Math.abs((1 - fx) * size - inset));
        const ry = Math.min(Math.abs(fy * size - inset), Math.abs((1 - fy) * size - inset));
        const rivet = 1 - smooth(0.012, 0.02, Math.sqrt(rx * rx + ry * ry));
        const f = n.fbm(u, v, 8, 8, 4, 0.5);
        const streak = n.fbm(u, v, 16, 2, 3, 0.5);
        o.h = bevel * 0.7 + rivet * 0.35 + f * 0.03 + (id > 0.8 ? -0.12 : 0);
        const k = 0.8 + (id - 0.5) * 0.22 + f * 0.08 + streak * 0.06 - groove * 0.5 + rivet * 0.1;
        setRGB(o, p.c, k);
        o.rough = p.roughness + (id - 0.5) * 0.2 + f * 0.1 + groove * 0.3 - rivet * 0.15;
        o.metal = p.metalness;
      },
    },
    hex: {
      color: 0x353a44,
      roughness: 0.38,
      metalness: 0.65,
      bump: 1.2,
      scale: 2,
      sample(u, v, n, p, o) {
        // Hex lattice with a 1 × √3 rectangular period: 7 columns by 4 rows
        // tiles the unit square with ~1% stretch.
        const cols = 7;
        const rows = 4;
        const R = 1.7320508;
        const x = u * cols;
        const y = v * rows * R;
        const ax = fract(x) - 0.5;
        const ay = fract(y / R) * R - R / 2;
        const bx = fract(x - 0.5) - 0.5;
        const by = fract((y - R / 2) / R) * R - R / 2;
        const useA = ax * ax + ay * ay < bx * bx + by * by;
        const gx = useA ? ax : bx;
        const gy = useA ? ay : by;
        const ex = Math.abs(gx);
        const ey = Math.abs(gy);
        const edge = 0.5 - Math.max(ex * 0.5 + ey * 0.866, ex);
        const ci = Math.round((x - gx) * 2);
        const cj = Math.round(((y - gy) / R) * 2);
        const id = n.hash(
          ((ci % (cols * 2)) + cols * 2) % (cols * 2),
          ((cj % (rows * 2)) + rows * 2) % (rows * 2)
        );
        const groove = 1 - smooth(0.02, 0.05, edge);
        const bevel = smooth(0.03, 0.12, edge);
        const f = n.fbm(u, v, 8, 8, 3, 0.5);
        o.h = bevel * 0.75 + f * 0.03;
        const k = 0.85 + (id - 0.5) * 0.3 + f * 0.06 - groove * 0.55;
        setRGB(o, p.c, k);
        o.rough = p.roughness + (id - 0.5) * 0.15 + groove * 0.3;
        o.metal = p.metalness;
        o.e = id > 0.94 ? bevel * 0.9 : groove * 0.45;
      },
    },
    circuit: {
      color: 0x1d4d36,
      roughness: 0.5,
      bump: 0.7,
      scale: 1.5,
      sample(u, v, n, p, o) {
        const g = 16;
        const x = u * g;
        const y = v * g;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix - 0.5;
        const fy = y - iy - 0.5;
        const h = n.hash(ix, iy);
        const w = 0.1;
        let trace = 0;
        if (h < 0.35) trace = 1 - smooth(w, w + 0.05, Math.abs(fy));
        else if (h < 0.7) trace = 1 - smooth(w, w + 0.05, Math.abs(fx));
        else if (h < 0.8) trace = 1 - smooth(0.22, 0.27, Math.sqrt(fx * fx + fy * fy));
        else if (h < 0.85) {
          const r = Math.sqrt(fx * fx + fy * fy);
          trace = (1 - smooth(0.3, 0.35, r)) * smooth(0.12, 0.17, r);
        }
        const chip = n.hash(Math.floor(u * 4), Math.floor(v * 4)) > 0.82;
        const f = n.fbm(u, v, 16, 16, 3, 0.5);
        if (chip) {
          o.h = 0.9;
          setRGB(o, { r: 0.06, g: 0.06, b: 0.07 }, 1 + f * 0.2);
          o.rough = 0.35;
          o.metal = 0;
          o.e = 0;
          o.t = 0;
          return;
        }
        o.h = 0.4 + trace * 0.35 + f * 0.04;
        const copper = { r: 0.82, g: 0.64, b: 0.3 };
        setMix(
          o,
          { r: p.c.r * (0.9 + f * 0.2), g: p.c.g * (0.9 + f * 0.2), b: p.c.b * (0.9 + f * 0.2) },
          copper,
          trace,
          1
        );
        o.rough = mix(p.roughness, 0.25, trace);
        o.metal = mix(p.metalness, 1, trace);
        o.e = trace;
        o.t = 1 - trace;
      },
    },
    carbon: {
      color: 0x1e2024,
      roughness: 0.3,
      metalness: 0.1,
      bump: 0.5,
      scale: 0.6,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      sample(u, v, n, p, o) {
        const g = 16;
        const x = u * g;
        const y = v * g;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const horiz = ((ix + iy) & 3) < 2; // 2×2 twill
        const fx = x - ix;
        const fy = y - iy;
        const across = horiz ? fy : fx;
        const along = horiz ? fx : fy;
        const tow = Math.sin(Math.PI * across);
        const fibre = n.perlin(
          horiz ? u * 4 : u * 256,
          horiz ? v * 256 : v * 4,
          horiz ? 4 : 256,
          horiz ? 256 : 4
        );
        o.h = tow * 0.6 + Math.sin(Math.PI * along) * 0.15;
        setRGB(o, p.c, 0.7 + tow * 0.5 + fibre * 0.15 + (horiz ? 0.12 : 0));
        o.rough = p.roughness + fibre * 0.1;
        o.metal = p.metalness;
      },
    },
    plastic: {
      color: 0xd8443c,
      roughness: 0.32,
      bump: 0.12,
      scale: 1,
      sample(u, v, n, p, o) {
        const f = n.fbm(u, v, 32, 32, 2, 0.5);
        const smudge = n.fbm(u, v, 3, 3, 3, 0.5);
        o.h = 0.5 + f * 0.5;
        setRGB(o, p.c, 0.96 + f * 0.04);
        o.rough = p.roughness + smudge * 0.1;
        o.metal = p.metalness;
      },
    },
    fabric: {
      color: 0x3a5b8c,
      roughness: 0.85,
      bump: 0.9,
      scale: 0.5,
      sheen: 0.7,
      sample(u, v, n, p, o) {
        const g = 48;
        const x = u * g;
        const y = v * g;
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const over = ((ix + iy) & 1) === 0;
        const fx = x - ix;
        const fy = y - iy;
        const thread = over ? Math.sin(Math.PI * fy) : Math.sin(Math.PI * fx);
        const fuzz = n.fbm(u, v, 64, 64, 2, 0.5);
        const slub = n.fbm(u, v, over ? 2 : 32, over ? 32 : 2, 2, 0.5);
        o.h = thread * 0.7 + fuzz * 0.1;
        setRGB(o, p.c, 0.65 + thread * 0.35 + slub * 0.15 + fuzz * 0.05);
        o.rough = p.roughness;
        o.metal = p.metalness;
      },
    },
    sand: {
      color: 0xd6b88a,
      roughness: 0.95,
      bump: 0.8,
      scale: 4,
      sample(u, v, n, p, o) {
        const warp = n.fbm(u, v, 2, 2, 3, 0.5);
        const ripple = Math.sin(TAU * (v * 9 + u * 2 + warp * 1.6)) * 0.5 + 0.5;
        const grain = n.fbm(u, v, 128, 128, 2, 0.5);
        const dune = n.fbm(u, v, 2, 2, 4, 0.5) * 0.5 + 0.5;
        o.h = ripple * 0.35 + dune * 0.5 + grain * 0.08;
        setRGB(o, p.c, 0.86 + (ripple - 0.5) * 0.12 + (dune - 0.5) * 0.15 + grain * 0.12);
        o.rough = p.roughness;
        o.metal = p.metalness;
      },
    },
    dirt: {
      color: 0x6d5238,
      roughness: 0.94,
      bump: 1.2,
      scale: 3,
      sample(u, v, n, p, o) {
        const f = n.fbm(u, v, 4, 4, 6, 0.55) * 0.5 + 0.5;
        const w = n.worley(u, v, 18);
        const pebble = w.id > 0.6 ? smooth(0.42, 0.12, w.f1) : 0;
        const damp = smooth(0.5, 0.75, n.fbm(u, v, 2, 2, 4, 0.5) * 0.5 + 0.5);
        o.h = f * 0.6 + pebble * 0.5;
        const soil = 0.7 + (f - 0.5) * 0.45 - damp * 0.2;
        const stone = { r: 0.5 + w.id * 0.15, g: 0.48 + w.id * 0.12, b: 0.44 + w.id * 0.1 };
        setMix(o, { r: p.c.r * soil, g: p.c.g * soil, b: p.c.b * soil }, stone, pebble, 1);
        o.rough = mix(p.roughness - damp * 0.3, 0.7, pebble);
        o.metal = p.metalness;
        o.t = 1 - pebble;
      },
    },
    grass: {
      color: 0x4f7d33,
      roughness: 0.92,
      bump: 0.9,
      scale: 3,
      sample(u, v, n, p, o) {
        const blades = n.fbm(u, v, 96, 24, 2, 0.5);
        const clump = n.fbm(u, v, 6, 6, 4, 0.5) * 0.5 + 0.5;
        const dry = smooth(0.55, 0.75, n.fbm(u, v, 3, 3, 4, 0.5) * 0.5 + 0.5);
        const bare = smooth(0.62, 0.72, n.fbm(u + 0.37, v, 4, 4, 4, 0.5) * 0.5 + 0.5);
        o.h = clump * 0.5 + blades * 0.3 - bare * 0.3;
        const k = 0.62 + clump * 0.45 + blades * 0.25;
        const dryCol = { r: p.c.r * 1.6 + 0.1, g: p.c.g * 1.15, b: p.c.b * 0.6 };
        setMix(o, p.c, dryCol, dry * 0.7, k);
        if (bare > 0) {
          const soil = 0.32 + clump * 0.1;
          o.r = mix(o.r, 0.42 * soil * 2, bare);
          o.g = mix(o.g, 0.32 * soil * 2, bare);
          o.b = mix(o.b, 0.22 * soil * 2, bare);
        }
        o.rough = p.roughness;
        o.metal = p.metalness;
        o.t = 1 - bare;
      },
    },
    snow: {
      color: 0xf1f5fa,
      roughness: 0.62,
      bump: 0.45,
      scale: 4,
      sample(u, v, n, p, o) {
        const f = n.fbm(u, v, 3, 3, 6, 0.5) * 0.5 + 0.5;
        const drift = Math.sin(TAU * (u * 3 + n.fbm(u, v, 2, 2, 2, 0.5))) * 0.5 + 0.5;
        const w = n.worley(u, v, 96);
        const sparkle = w.id > 0.93 ? 1 - smooth(0.0, 0.25, w.f1) : 0;
        o.h = f * 0.7 + drift * 0.2;
        const blue = (1 - f) * 0.08;
        o.r = p.c.r * (0.9 + f * 0.1) - blue;
        o.g = p.c.g * (0.92 + f * 0.08) - blue * 0.5;
        o.b = p.c.b;
        o.rough = mix(p.roughness, 0.08, sparkle);
        o.metal = p.metalness;
      },
    },
    ice: {
      color: 0xbfe2f3,
      roughness: 0.06,
      bump: 0.4,
      scale: 3,
      sample(u, v, n, p, o) {
        const w = n.worley(u, v, 4);
        const crackA = 1 - smooth(0, 0.035, w.f2 - w.f1);
        const w2 = n.worley(u, v, 11);
        const crackB = (1 - smooth(0, 0.03, w2.f2 - w2.f1)) * 0.5;
        const cloud = n.fbm(u, v, 4, 4, 5, 0.55) * 0.5 + 0.5;
        const crack = clamp01(crackA + crackB);
        o.h = 0.6 - crack * 0.4 + cloud * 0.1;
        const k = 0.72 + cloud * 0.3 + crack * 0.25;
        setRGB(o, p.c, k);
        o.rough = p.roughness + crack * 0.3 + (1 - cloud) * 0.08;
        o.metal = p.metalness;
      },
    },
    crystal: {
      color: 0x9cd8ff,
      roughness: 0.05,
      bump: 2.0,
      scale: 1.5,
      sample(u, v, n, p, o) {
        const w = n.worley(u, v, 7, 1);
        const facet = 1 - w.f1;
        const edge = 1 - smooth(0, 0.04, w.f2 - w.f1);
        o.h = facet * 0.8 + w.id * 0.2;
        const k = 0.7 + w.id * 0.45 + edge * 0.35;
        setRGB(o, p.c, k);
        o.rough = p.roughness + edge * 0.1;
        o.metal = p.metalness;
        o.e = edge * 0.4 + w.id * 0.15;
      },
    },
    lava: {
      color: 0x2a211e,
      roughness: 0.85,
      bump: 1.6,
      scale: 3,
      emissive: 0xff5a14,
      emissiveIntensity: 2.4,
      sample(u, v, n, p, o) {
        const warp = n.fbm(u, v, 3, 3, 3, 0.5);
        const w = n.worley(u + warp * 0.04, v, 6);
        const edge = w.f2 - w.f1;
        const crack = 1 - smooth(0.0, 0.14, edge);
        const pool = smooth(0.62, 0.8, n.fbm(u, v, 3, 3, 5, 0.5) * 0.5 + 0.5);
        const crust = n.fbm(u, v, 24, 24, 3, 0.55);
        const hot = clamp01(crack + pool);
        o.h = (1 - hot) * (0.7 + crust * 0.2 + w.id * 0.1);
        setRGB(o, p.c, 0.8 + crust * 0.3 + w.id * 0.2);
        o.rough = p.roughness + crust * 0.1 - hot * 0.3;
        o.metal = p.metalness;
        o.e = Math.pow(hot, 1.5) * (0.7 + 0.3 * (n.fbm(u, v, 8, 8, 2, 0.5) + 0.5));
      },
    },
    asphalt: {
      color: 0x3b3b3e,
      roughness: 0.9,
      bump: 0.7,
      scale: 2,
      sample(u, v, n, p, o) {
        const w = n.worley(u, v, 64);
        const stone = smooth(0.45, 0.2, w.f1);
        const f = n.fbm(u, v, 8, 8, 4, 0.5) * 0.5 + 0.5;
        const wear = smooth(0.55, 0.8, n.fbm(u, v, 2, 2, 3, 0.5) * 0.5 + 0.5);
        o.h = stone * 0.6 + f * 0.2;
        setRGB(o, p.c, 0.75 + stone * (w.id - 0.3) * 0.9 + (f - 0.5) * 0.2 + wear * 0.15);
        o.rough = p.roughness - stone * 0.15;
        o.metal = p.metalness;
      },
    },
  };

  function toRGB(c, fallback) {
    if (typeof c === 'bigint') {
      // rgba8() BigInt: 16 bits per channel. BigInt() calls, not 48n literals,
      // keep this block parseable by every host's JS engine.
      const ch = shift => Number((c >> BigInt(shift)) & BigInt(0xffff)) / 65535;
      return { r: ch(48), g: ch(32), b: ch(16) };
    }
    if (typeof c === 'number' && Number.isFinite(c)) return hex(c);
    return hex(fallback);
  }

  function presetNames() {
    return Object.keys(PRESETS);
  }

  // Resolved scalar material values for a preset — what a backend without
  // texture support should use so the surface still reads correctly.
  function describe(name, opts = {}) {
    const preset = PRESETS[name];
    if (!preset) return null;
    const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    return {
      preset: name,
      color:
        typeof opts.color === 'number' || typeof opts.color === 'bigint'
          ? opts.color
          : preset.color,
      roughness: clamp01(num(opts.roughness, preset.roughness ?? 0.6)),
      metalness: clamp01(num(opts.metalness, preset.metalness ?? 0)),
      bump: Math.max(0, num(opts.bump, preset.bump ?? 1)),
      scale: Math.max(0.01, num(opts.scale, preset.scale ?? 2)),
      seed: num(opts.seed, 1) | 0,
      size: Math.max(16, Math.min(1024, num(opts.size, 256) | 0)),
      emissive: opts.emissive ?? preset.emissive ?? null,
      emissiveIntensity: num(opts.emissiveIntensity, preset.emissiveIntensity ?? 1.5),
      clearcoat: num(opts.clearcoat, preset.clearcoat ?? 0),
      clearcoatRoughness: num(opts.clearcoatRoughness, preset.clearcoatRoughness ?? 0.1),
      sheen: num(opts.sheen, preset.sheen ?? 0),
    };
  }

  // Generate the maps. Returns RGBA Uint8Arrays, row 0 = v 0:
  //   albedo   sRGB colour
  //   normal   tangent-space normal (OpenGL convention, +Y = +v)
  //   orm      R = 1 (no AO), G = roughness, B = metalness — glTF packing
  //   emissive emission mask (white × strength) or null when the preset is unlit
  function generate(name, opts = {}) {
    const preset = PRESETS[name];
    if (!preset)
      throw new Error(`unknown surface preset "${name}" (try: ${presetNames().join(', ')})`);
    const d = describe(name, opts);
    const S = d.size;
    const noise = makeNoise(d.seed);
    const p = {
      c: toRGB(d.color, preset.color),
      vein: toRGB(opts.veinColor, preset.veinColor ?? 0x404040),
      roughness: d.roughness,
      metalness: d.metalness,
    };
    const N = S * S;
    const height = new Float32Array(N);
    const albedo = new Uint8Array(N * 4);
    const orm = new Uint8Array(N * 4);
    let emis = null;
    const o = { h: 0, r: 0, g: 0, b: 0, rough: 0, metal: 0, e: 0, t: 1 };
    const to8 = x => Math.round(clamp01(x) * 255);
    for (let y = 0; y < S; y++) {
      const v = (y + 0.5) / S;
      for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S;
        o.e = 0;
        o.t = 1;
        preset.sample(u, v, noise, p, o);
        const i = y * S + x;
        const j = i * 4;
        height[i] = o.h;
        albedo[j] = to8(o.r);
        albedo[j + 1] = to8(o.g);
        albedo[j + 2] = to8(o.b);
        albedo[j + 3] = 255;
        orm[j] = 255;
        orm[j + 1] = to8(o.rough);
        orm[j + 2] = to8(o.metal);
        orm[j + 3] = 255;
        if (o.e > 0) {
          if (!emis) emis = new Uint8Array(N * 4);
          const e = to8(o.e);
          emis[j] = e;
          emis[j + 1] = e;
          emis[j + 2] = e;
          emis[j + 3] = 255;
        }
      }
    }
    const normal = new Uint8Array(N * 4);
    const k = (d.bump * S) / 16;
    for (let y = 0; y < S; y++) {
      const ym = ((y - 1 + S) % S) * S;
      const yp = ((y + 1) % S) * S;
      const yr = y * S;
      for (let x = 0; x < S; x++) {
        const xm = (x - 1 + S) % S;
        const xp = (x + 1) % S;
        const dx = (height[yr + xp] - height[yr + xm]) * k;
        const dy = (height[yp + x] - height[ym + x]) * k;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const j = (yr + x) * 4;
        normal[j] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        normal[j + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        normal[j + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        normal[j + 3] = 255;
      }
    }
    // Emission needs a colour; presets that glow by default (lava) or callers
    // who pass emissive get the mask, the rest drop it.
    const emissive = d.emissive !== null && d.emissive !== undefined ? emis : null;
    return { size: S, albedo, normal, orm, emissive, material: d };
  }

  // Seamless-ish 3D noise for displacing geometry. Shared per seed.
  const _noiseBySeed = new Map();
  function noise3(x, y, z, seed = 1, octaves = 4, ridged = false) {
    let n = _noiseBySeed.get(seed);
    if (!n) {
      n = makeNoise(seed);
      _noiseBySeed.set(seed, n);
    }
    return n.fbm3(x, y, z, octaves, ridged);
  }

  return { presetNames, describe, generate, noise3, makeNoise };
}
// END procedural-surfaces

export { createProceduralSurfaces };
