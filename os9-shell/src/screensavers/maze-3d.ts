// 3D maze: a torch-lit walk over wet flagstones, collecting the crystals that float in the halls.
import * as THREE from 'three';
import { ThreeSaver, between, paintTexture, smooth, softDot } from './stage';

const SIZE = 17; // odd, so walls and halls alternate
const TILE = 4;
const HEIGHT = 4.2;
const EYE = 1.9;
const TORCH_LIGHTS = 5;
const CRYSTAL_COLOURS = ['#35e0ff', '#ff4fa3', '#8dff5a', '#ffc53d', '#a98bff'];

type Cell = [number, number];
const DIRECTIONS: Cell[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Colour and height of a block pattern, painted together so the relief lines up. */
function masonry(rows: number, columns: number, tone: (shade: number) => string, gap: string, stagger: boolean) {
  const size = 512;
  const h = size / rows;
  const w = size / columns;
  const blocks = Array.from({ length: rows * (columns + 1) }, (_, i) => {
    const row = Math.floor(i / (columns + 1));
    return { x: ((i % (columns + 1)) - (stagger && row % 2 ? 0.5 : 0)) * w, y: row * h, shade: Math.random() };
  });
  // The wrapped half-block at each end must match, or the seam shows between tiles.
  if (stagger) blocks.forEach((b, i) => i % (columns + 1) === columns && (b.shade = blocks[i - columns].shade));
  const speckle = (ctx: CanvasRenderingContext2D, count: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * alpha})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, between(1, 5), between(1, 4));
    }
  };
  const paint = (background: string, colour: (shade: number) => string, noise: number, soft: number) => (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
    for (const { x, y, shade } of blocks) {
      ctx.fillStyle = colour(shade);
      ctx.shadowColor = colour(shade);
      ctx.shadowBlur = soft;
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 7);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    speckle(ctx, 5000, noise);
  };
  const map = paintTexture(size, size, paint(gap, tone, 0.12, 0));
  const relief = paintTexture(size, size, paint('#000', (s) => `rgb(${[1, 1, 1].map(() => Math.round(150 + s * 90))})`, 0.2, 5), false);
  for (const texture of [map, relief]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
  }
  return { map, bumpMap: relief };
}

class Maze3D extends ThreeSaver {
  id = 'maze-3d';
  name = '3D Maze';
  category = 'gl' as const;
  protected fov = 72;
  protected glow = { strength: 0.5, radius: 0.7, threshold: 0.85 };

  private open: boolean[][] = [];
  private visits: number[][] = [];
  private torches: { at: THREE.Vector3; flames: THREE.Sprite[]; phase: number }[] = [];
  private crystals: { meshes: THREE.Object3D[]; at: THREE.Vector3; size: number; phase: number }[] = [];
  private lights: THREE.PointLight[] = [];
  private lantern!: THREE.PointLight;
  private cell: Cell = [1, 1];
  private from = 0;
  private to = 0;
  private progress = 0.5;

  protected build() {
    this.torches = [];
    this.crystals = [];
    this.carve();
    this.scene.fog = new THREE.FogExp2('#0b0a1a', 0.062);
    this.scene.background = new THREE.Color('#0b0a1a');
    this.scene.add(new THREE.HemisphereLight('#6f86ff', '#3a2050', 1.5));
    this.lantern = new THREE.PointLight('#ffdcb8', 5.5, 15, 1.6);
    this.scene.add(this.lantern);
    this.lights = Array.from({ length: TORCH_LIGHTS }, () => new THREE.PointLight('#ff9a52', 0, 14, 1.6));
    this.scene.add(...this.lights);

    const middle = (SIZE * TILE) / 2;
    const wall = masonry(6, 3, (s) => `hsl(${8 + s * 16}, ${16 + s * 14}%, ${27 + s * 14}%)`, '#17141b', true);
    const stone = masonry(3, 3, (s) => `hsl(${225 + s * 25}, 12%, ${22 + s * 12}%)`, '#0c0c12', false);
    const beams = masonry(2, 2, (s) => `hsl(${240 + s * 20}, 10%, ${14 + s * 6}%)`, '#07070a', false);
    for (const texture of [stone.map, stone.bumpMap, beams.map, beams.bumpMap]) texture.repeat.set(SIZE, SIZE);

    // Everything standing on the floor exists twice: the copy below is the reflection.
    const real = new THREE.Group();
    const mirrored = new THREE.Group();
    mirrored.scale.y = -1;
    this.scene.add(real, mirrored);

    const cells: Cell[] = [];
    for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) if (!this.open[z][x]) cells.push([x, z]);
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE, HEIGHT, TILE), new THREE.MeshStandardMaterial({ ...wall, bumpScale: 3, roughness: 0.82 }), cells.length);
    cells.forEach(([x, z], i) => walls.setMatrixAt(i, new THREE.Matrix4().setPosition(this.centre(x), HEIGHT / 2, this.centre(z))));
    walls.computeBoundingSphere();
    real.add(walls);

    const plane = new THREE.PlaneGeometry(SIZE * TILE, SIZE * TILE);
    const ceiling = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ ...beams, bumpScale: 2, roughness: 0.95 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(middle, HEIGHT, middle);
    this.scene.add(ceiling);
    // Puddles: where the floor is most see-through, the reflection is clearest.
    const wet = paintTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 34; i++) {
        const [x, y, r] = [Math.random() * 512, Math.random() * 512, between(20, 60)];
        const pool = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
        pool.addColorStop(0, 'rgba(105,105,105,0.9)');
        pool.addColorStop(1, 'rgba(105,105,105,0)');
        ctx.fillStyle = pool;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }, false);
    const floor = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ ...stone, alphaMap: wet, bumpScale: 2, roughness: 0.4, metalness: 0.1, transparent: true }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(middle, 0, middle);
    this.scene.add(floor);

    this.furnish(real, mirrored);

    this.cell = [1, 1];
    this.to = this.choose(this.cell, 0);
    this.from = this.to;
    this.progress = 0.5;
  }

  private centre = (n: number) => (n + 0.5) * TILE;
  private isOpen = (x: number, z: number) => this.open[z]?.[x] ?? false;

  private carve() {
    this.open = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
    this.visits = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
    this.open[1][1] = true;
    const stack: Cell[] = [[1, 1]];
    while (stack.length) {
      const [x, z] = stack[stack.length - 1];
      const ways = DIRECTIONS.filter(([dx, dz]) => this.open[z + dz * 2]?.[x + dx * 2] === false && x + dx * 2 > 0 && z + dz * 2 > 0);
      if (!ways.length) {
        stack.pop();
        continue;
      }
      const [dx, dz] = ways[Math.floor(Math.random() * ways.length)];
      this.open[z + dz][x + dx] = this.open[z + dz * 2][x + dx * 2] = true;
      stack.push([x + dx * 2, z + dz * 2]);
    }
    // A few extra gaps turn dead ends into loops and open up longer views.
    for (let i = 0; i < 22; i++) {
      const x = 1 + Math.floor(Math.random() * (SIZE - 2));
      const z = 1 + Math.floor(Math.random() * (SIZE - 2));
      if ((x + z) % 2) this.open[z][x] = true;
    }
  }

  private furnish(real: THREE.Group, mirrored: THREE.Group) {
    const flame = new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color('#ff7a22').multiplyScalar(2.2), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const core = new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color('#ffe2a0').multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const iron = new THREE.MeshStandardMaterial({ color: '#2b2422', roughness: 0.5, metalness: 0.7 });
    const cup = new THREE.CylinderGeometry(0.17, 0.09, 0.32, 12);
    const arm = new THREE.CylinderGeometry(0.04, 0.05, 0.6, 8);
    const shapes = [new THREE.OctahedronGeometry(0.42), new THREE.IcosahedronGeometry(0.4), new THREE.TetrahedronGeometry(0.5), new THREE.TorusKnotGeometry(0.26, 0.09, 90, 12)];
    const gems = CRYSTAL_COLOURS.map((colour) => new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.2, flatShading: true }));

    for (let z = 1; z < SIZE - 1; z++) {
      for (let x = 1; x < SIZE - 1; x++) {
        if (!this.open[z][x]) continue;
        const sides = DIRECTIONS.filter(([dx, dz]) => !this.isOpen(x + dx, z + dz));
        if ((x * 3 + z * 5) % 7 < 3 && sides.length) {
          const [dx, dz] = sides[(x + z) % sides.length];
          const at = new THREE.Vector3(this.centre(x) + dx * 1.62, 2.5, this.centre(z) + dz * 1.62);
          const flames = [real, mirrored].flatMap((parent) => {
            const holder = new THREE.Mesh(cup, iron);
            holder.position.copy(at);
            const bracket = new THREE.Mesh(arm, iron);
            bracket.position.set(at.x + dx * 0.17, at.y - 0.18, at.z + dz * 0.17);
            bracket.rotation.set(-dz * 1.0, 0, dx * 1.0);
            const pair = [flame, core].map((material) => new THREE.Sprite(material));
            pair.forEach((sprite) => sprite.position.set(at.x, at.y + 0.35, at.z));
            parent.add(holder, bracket, ...pair);
            return pair;
          });
          this.torches.push({ at: at.clone().setY(2.9), flames, phase: Math.random() * 9 });
        } else if ((x * 5 + z * 3) % 8 === 0) {
          const i = this.crystals.length;
          const at = new THREE.Vector3(this.centre(x), 1.55, this.centre(z));
          const meshes = [real, mirrored].map((parent) => {
            const mesh = new THREE.Mesh(shapes[i % shapes.length], gems[i % gems.length]);
            parent.add(mesh);
            return mesh;
          });
          this.crystals.push({ meshes, at, size: 1, phase: Math.random() * 6 });
        }
      }
    }
  }

  /** The least-walked way out of a cell; turning back only at a dead end. */
  private choose([x, z]: Cell, heading: number): number {
    const ways = [0, 1, 2, 3].filter((d) => this.isOpen(x + DIRECTIONS[d][0], z + DIRECTIONS[d][1]));
    const onward = ways.filter((d) => d !== (heading + 2) % 4);
    if (!onward.length) return (heading + 2) % 4;
    const cost = (d: number) => this.visits[z + DIRECTIONS[d][1]][x + DIRECTIONS[d][0]] + Math.random() * 0.5;
    return onward.map((d) => [cost(d), d]).sort((a, b) => a[0] - b[0])[0][1];
  }

  protected layout() {
    // Portrait screens would otherwise see little but the wall ahead.
    this.camera.fov = this.aspect.value < 1 ? 96 : this.fov;
    this.camera.updateProjectionMatrix();
  }

  private walk(dt: number) {
    const turnBack = this.to === (this.from + 2) % 4;
    const straight = this.to === this.from;
    this.progress += (dt * 2.7) / (turnBack ? 6 : straight ? TILE : 3.6);
    if (this.progress >= 1) {
      this.progress -= 1;
      this.cell = [this.cell[0] + DIRECTIONS[this.to][0], this.cell[1] + DIRECTIONS[this.to][1]];
      this.visits[this.cell[1]][this.cell[0]]++;
      this.from = this.to;
      this.to = this.choose(this.cell, this.from);
    }
    // Each cell is crossed on a curve from the edge we came in by to the edge we leave by.
    const t = this.progress;
    const [fx, fz] = DIRECTIONS[this.from];
    const [gx, gz] = DIRECTIONS[this.to];
    const inward = (1 - t) ** 2 * -0.5;
    const outward = t ** 2 * 0.5;
    const x = this.centre(this.cell[0]) + (fx * inward + gx * outward) * TILE;
    const z = this.centre(this.cell[1]) + (fz * inward + gz * outward) * TILE;
    let turn = (this.to - this.from + 4) % 4;
    if (turn === 3) turn = -1;
    const heading = ((this.from + turn * smooth(0, 1, t)) * Math.PI) / 2;
    return { x, z, heading };
  }

  protected frame(dt: number) {
    const time = this.clock.value;
    const { x, z, heading } = this.walk(dt);
    const step = time * 5.2;
    this.camera.position.set(x, EYE + Math.sin(step) * 0.045, z);
    this.camera.lookAt(x + Math.cos(heading), EYE - 0.05 + Math.sin(step) * 0.045 + Math.sin(time * 0.37) * 0.04, z + Math.sin(heading));
    this.camera.rotateZ(Math.sin(step / 2) * 0.006);
    this.lantern.position.set(x + Math.cos(heading) * 0.6, 2.2, z + Math.sin(heading) * 0.6);

    for (const torch of this.torches) {
      const flicker = 1 + 0.14 * Math.sin(time * 11 + torch.phase) + 0.09 * Math.sin(time * 23.7 + torch.phase * 3);
      torch.flames.forEach((sprite, i) => (i % 2 ? sprite.scale.set(0.3, 0.52 * flicker, 1) : sprite.scale.set(0.85, 1.3 * flicker, 1)));
    }
    // The few real lights move to the nearest torches, dimmed with distance so none pops.
    const near = this.torches.map((torch) => ({ torch, d: torch.at.distanceTo(this.camera.position) })).sort((a, b) => a.d - b.d);
    const edge = Math.min(near[TORCH_LIGHTS]?.d ?? 22, 22);
    this.lights.forEach((light, i) => {
      const { torch, d } = near[i];
      const flicker = 1 + 0.12 * Math.sin(time * 9 + torch.phase) + 0.08 * Math.sin(time * 17 + torch.phase);
      light.position.copy(torch.at);
      light.intensity = 26 * flicker * (1 - smooth(edge * 0.7, edge, d));
    });

    for (const crystal of this.crystals) {
      const d = Math.hypot(crystal.at.x - x, crystal.at.z - z);
      // Collected as we pass; it grows back once we are well away.
      const target = d < 2.4 ? 0 : d > 14 ? 1 : crystal.size;
      crystal.size += (target - crystal.size) * (1 - Math.exp(-dt * 7));
      for (const mesh of crystal.meshes) {
        mesh.position.copy(crystal.at);
        mesh.position.y += Math.sin(time * 1.6 + crystal.phase) * 0.14 + (1 - crystal.size) * 1.2;
        mesh.rotation.set(time * 0.7, time * 1.1 + crystal.phase + (1 - crystal.size) * 6, 0);
        mesh.scale.setScalar(Math.max(crystal.size, 0.001));
      }
    }
  }
}

export const maze3d = new Maze3D();
