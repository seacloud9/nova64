// "Obsidian": NOVA 64 as a studio product render. Black lacquer letters, a
// refracting glass 64, softbox reflections and a mirror floor.
// Loaded on demand, since it brings in three.js.
import * as THREE from 'three';
import { seededRandom } from './currents';
import type { Scene } from './scene';

type Point = [number, number];

const polygon = (points: Point[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const hole = (shape: THREE.Shape, path: THREE.Path) => (shape.holes.push(path), shape);

function roundedRect<T extends THREE.Path>(path: T, x: number, y: number, w: number, h: number, r: number): T {
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return path;
}

function six(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.3, 1).lineTo(0.82, 1).lineTo(0.82, 0.77).lineTo(0.37, 0.77).quadraticCurveTo(0.27, 0.77, 0.27, 0.67);
  s.lineTo(0.27, 0.62).lineTo(0.62, 0.62).quadraticCurveTo(0.9, 0.62, 0.9, 0.34).lineTo(0.9, 0.28);
  s.quadraticCurveTo(0.9, 0, 0.62, 0).lineTo(0.28, 0).quadraticCurveTo(0, 0, 0, 0.28).lineTo(0, 0.7).quadraticCurveTo(0, 1, 0.3, 1);
  return hole(s, roundedRect(new THREE.Path(), 0.27, 0.21, 0.36, 0.2, 0.08));
}

// Letterforms on a grid one unit tall.
const LETTERS: Record<string, { width: number; shape: () => THREE.Shape }> = {
  N: { width: 0.9, shape: () => polygon([[0, 0], [0, 1], [0.27, 1], [0.63, 0.46], [0.63, 1], [0.9, 1], [0.9, 0], [0.63, 0], [0.27, 0.54], [0.27, 0]]) },
  O: { width: 0.95, shape: () => hole(roundedRect(new THREE.Shape(), 0, 0, 0.95, 1, 0.3), roundedRect(new THREE.Path(), 0.27, 0.25, 0.41, 0.5, 0.12)) },
  V: { width: 0.98, shape: () => polygon([[0, 1], [0.29, 1], [0.49, 0.34], [0.69, 1], [0.98, 1], [0.65, 0], [0.33, 0]]) },
  A: { width: 0.98, shape: () => hole(polygon([[0, 0], [0.33, 1], [0.65, 1], [0.98, 0], [0.7, 0], [0.64, 0.18], [0.34, 0.18], [0.28, 0]]), polygon([[0.41, 0.39], [0.49, 0.66], [0.57, 0.39]])) },
  '6': { width: 0.9, shape: six },
  '4': { width: 0.92, shape: () => hole(polygon([[0.52, 0], [0.52, 0.2], [0, 0.2], [0, 0.42], [0.42, 1], [0.78, 1], [0.78, 0.42], [0.92, 0.42], [0.92, 0.2], [0.78, 0.2], [0.78, 0]]), polygon([[0.27, 0.42], [0.52, 0.77], [0.52, 0.42]])) },
};

const ACCENTS: [string, string][] = [
  ['#7c5cff', '#ff5c8a'],
  ['#19c8ff', '#7c5cff'],
  ['#ff8a3c', '#ff3c6f'],
  ['#2fe0a8', '#1f8bff'],
];

/** A dark room hung with softboxes: this is what the lacquer and glass reflect. */
function studio(accents: [string, string], light: boolean): THREE.Scene {
  const room = new THREE.Scene();
  room.background = new THREE.Color(light ? '#8d8f98' : '#050508');
  const box = (color: string, power: number, size: [number, number], at: [number, number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    return mesh;
  };
  box('#ffffff', 9, [7, 2.2], [0, 7, 3]);
  box('#ffffff', 6, [1, 7], [-7, 2, 4]);
  box('#ffffff', 3.5, [0.5, 8], [5, 2, 6]);
  box(accents[0], 9, [2.4, 6], [8, 1, -2]);
  box(accents[1], 9, [2.4, 6], [-8, 1, -4]);
  // Leaning strips behind the camera: these are the streaks that sweep the letter faces.
  // Feathered, because a hard edge shows the environment map's pixels.
  const feather = document.createElement('canvas');
  feather.width = 64;
  feather.height = 1;
  const ctx = feather.getContext('2d')!;
  for (let i = 0; i < 64; i++) {
    const v = Math.round(255 * Math.sin(((i + 0.5) / 64) * Math.PI) ** 2);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(i, 0, 1, 1);
  }
  const falloff = new THREE.CanvasTexture(feather);
  for (const [x, width, power, lean] of [[-6, 1.1, 4.5, 0.5], [-2.9, 0.6, 5, 0.5], [1.6, 1.5, 3.2, 0.45], [3.1, 0.5, 5, 0.45], [5.9, 0.9, 5, 0.55]]) {
    const strip = box('#f4f5ff', power, [width, 12], [x, 1, 9]);
    strip.material.map = falloff;
    strip.material.blending = THREE.AdditiveBlending;
    strip.rotateZ(lean);
  }
  return room;
}

/** Screen-space backdrop. It is opaque, so the glass can refract it. */
function paintBackdrop(canvas: HTMLCanvasElement, base: string, accents: [string, string], light: boolean) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const glow = (color: string, x: number, y: number, radius: number, strength: number) => {
    const { r, g, b } = new THREE.Color(color).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const rgb = [r, g, b].map((v) => Math.round(v * 255)).join();
    const gradient = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, radius * Math.max(w, h));
    for (const [stop, k] of [[0, 1], [0.25, 0.62], [0.5, 0.26], [0.75, 0.07], [1, 0]]) gradient.addColorStop(stop, `rgba(${rgb},${k * strength})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  };
  glow(accents[0], 0.24, 0.46, 0.46, light ? 0.3 : 0.42);
  glow(accents[1], 0.72, 0.48, 0.42, light ? 0.34 : 0.62);
  glow('#ffffff', 0.72, 0.5, 0.16, light ? 0.6 : 0.3);
}

/** Opaque near the logo, clear in the distance, so there is no horizon line. */
function floorFade(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [stop, v] of [[0, 255], [0.3, 235], [0.6, 120], [0.85, 24], [1, 0]]) gradient.addColorStop(stop, `rgb(${v},${v},${v})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export function createObsidian(canvas: HTMLCanvasElement, seed: number, light: boolean): Scene {
  const random = seededRandom(seed);
  const accents = ACCENTS[Math.floor(random() * ACCENTS.length)];
  const base = light ? '#dcdde4' : '#050509';
  const backdropCanvas = document.createElement('canvas');
  const backdrop = new THREE.CanvasTexture(backdropCanvas);
  backdrop.colorSpace = THREE.SRGBColorSpace;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = light ? 1.15 : 1.05;

  const scene = new THREE.Scene();
  scene.background = backdrop;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio(accents, light), 0.004, 0.1, 100, { size: 512 });
  scene.environment = environment.texture;
  pmrem.dispose();

  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#040406', metalness: 0, roughness: 0.4, specularIntensity: 0.25, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.015, transmission: 1, thickness: 0.7, ior: 1.42, dispersion: 6, attenuationColor: new THREE.Color(accents[0]), attenuationDistance: 4, envMapIntensity: 1.7 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#b9bac4', metalness: 1, roughness: 0.05 });
  const neon = [0, 1].map((i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(accents[i]).multiplyScalar(light ? 1.1 : 1.8), toneMapped: false }));

  // Everything that the floor mirrors.
  const set = new THREE.Group();
  const words = [new THREE.Group(), new THREE.Group()];
  const widths = ['NOVA', '64'].map((word, w) => {
    let x = 0;
    for (const char of word) {
      const letter = LETTERS[char];
      const geometry = new THREE.ExtrudeGeometry(letter.shape(), { depth: 0.42, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelOffset: -0.03, bevelSegments: 6, curveSegments: 14 });
      const mesh = new THREE.Mesh(geometry, w === 0 ? lacquer : glass);
      mesh.position.set(x, 0.015, -0.21);
      words[w].add(mesh);
      x += letter.width + 0.1;
    }
    return x - 0.1;
  });
  set.add(...words);

  // Light rings behind the logo give the glass something to bend.
  const rings = [1.55, 1.18].map((radius, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 12, 120), neon[i]);
    set.add(ring);
    return ring;
  });

  const ball = new THREE.SphereGeometry(1, 48, 32);
  const spheres = Array.from({ length: 9 }, (_, i) => {
    const mesh = new THREE.Mesh(ball, [glass, lacquer, chrome][i % 3]);
    // Small ones rest in front of the logo; larger ones hang behind and beside it.
    const front = i < 3;
    const radius = front ? 0.09 + random() * 0.09 : 0.12 + random() ** 2 * 0.3;
    const side = i % 2 ? 1 : -1;
    mesh.scale.setScalar(radius);
    mesh.userData = { x: side * (0.6 + random() * 3), z: front ? 0.7 + random() * 0.8 : -1.2 - random() * 1.6, radius, phase: random() * 6.28, floats: !front, height: 1.25 + random() * 0.9 };
    set.add(mesh);
    return mesh;
  });
  scene.add(set);

  const reflection = set.clone();
  reflection.scale.y = -1;
  scene.add(reflection);
  const pairs = [...set.children].map((child, i) => [child, reflection.children[i]] as const);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({ color: base, alphaMap: floorFade(), transparent: true, opacity: light ? 0.78 : 0.7, toneMapped: false })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  let distance = 12;
  let centre = 0.6;

  return {
    resize(width, height) {
      renderer.setSize(width, height, false);
      const aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const stacked = aspect < 1.05;
      const gap = 0.24;
      const total = stacked ? widths[0] : widths[0] + gap + widths[1];
      words[0].position.set(-total / 2, stacked ? 1.14 : 0, 0);
      words[1].position.set(stacked ? -widths[1] / 2 : total / 2 - widths[1], 0, 0);
      const glassX = stacked ? 0 : total / 2 - widths[1] / 2;
      rings[0].position.set(glassX, 0.75, -1.1);
      rings[1].position.set(glassX - 0.35, 0.62, -0.75);
      centre = stacked ? 1.0 : 0.62;
      const halfView = Math.tan((camera.fov * Math.PI) / 360);
      distance = (total * (stacked ? 0.6 : 0.68)) / (halfView * aspect);
      distance = Math.max(distance, 6.2);
      for (const s of spheres) s.position.set(s.userData.x * (stacked ? 0.55 : 1), 0, s.userData.z);
      backdropCanvas.width = Math.round(width / 4);
      backdropCanvas.height = Math.round(height / 4);
      paintBackdrop(backdropCanvas, base, accents, light);
      // Freed first: a resized source can't reuse the old texture storage.
      backdrop.dispose();
      backdrop.needsUpdate = true;
    },
    draw({ time, mouse }) {
      const sway = -0.2 + Math.sin(time * 0.11) * 0.16 + (mouse[0] - 0.5) * 0.35;
      camera.position.set(Math.sin(sway) * distance, centre + 0.9 + (mouse[1] - 0.5) * 0.5, Math.cos(sway) * distance);
      camera.lookAt(0, centre, 0);
      scene.environmentRotation.y = Math.sin(time * 0.07) * 0.9;
      rings[0].rotation.set(0.25 * Math.sin(time * 0.13), 0.5 * Math.sin(time * 0.17), 0);
      rings[1].rotation.set(0.6 + 0.3 * Math.sin(time * 0.1), -0.4 + 0.4 * Math.cos(time * 0.12), 0);
      for (const s of spheres) {
        const { radius, phase, floats, height } = s.userData;
        s.position.y = floats ? height + 0.14 * Math.sin(time * 0.35 + phase) : radius;
      }
      for (const [real, mirrored] of pairs) {
        mirrored.position.copy(real.position);
        mirrored.quaternion.copy(real.quaternion);
      }
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        object.material.alphaMap?.dispose();
        object.material.dispose();
      });
      environment.dispose();
      backdrop.dispose();
      renderer.dispose();
    },
  };
}
