// Shared three.js set-up for the screensavers: one renderer, glow, tidy teardown.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { ScreensaverHack } from './types';

const MAX_PIXEL_RATIO = 1.5;

export abstract class ThreeSaver implements ScreensaverHack {
  abstract id: string;
  abstract name: string;
  abstract category: ScreensaverHack['category'];

  protected renderer!: THREE.WebGLRenderer;
  protected scene!: THREE.Scene;
  protected camera!: THREE.PerspectiveCamera;
  protected fov = 50;
  protected toneMapping: THREE.ToneMapping = THREE.ACESFilmicToneMapping;
  /** Bloom settings, or null for none. */
  protected glow: { strength: number; radius: number; threshold: number } | null = null;
  /** Seconds since init, and width / height: shared with every shader. */
  protected clock = { value: 0 };
  protected aspect = { value: 1 };

  private composer: EffectComposer | null = null;
  private owned: { dispose(): void }[] = [];

  /** Builds the scene. Also runs when a saver is started again, so it must reset its state. */
  protected abstract build(): void;
  protected abstract frame(dt: number): void;
  /** Called after the camera is updated for a new size, and once after build. */
  protected layout(): void {}

  init(canvas: HTMLCanvasElement, width: number, height: number) {
    this.clock = { value: 0 };
    this.aspect = { value: width / height };
    this.owned = [];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.glow, powerPreference: 'high-performance' });
    this.renderer.toneMapping = this.toneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.fov, width / height, 0.1, 400);
    this.build();
    if (this.glow) {
      // Multisampled: the canvas's own antialiasing doesn't reach an offscreen target.
      const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
      const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), this.glow.strength, this.glow.radius, this.glow.threshold);
      const output = new OutputPass();
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(bloom);
      this.composer.addPass(output);
      this.owned.push(bloom, output, this.composer);
    }
    this.resize(width, height);
  }

  draw(_time: number, dt: number) {
    if (!this.renderer) return;
    // A tab coming back from the background would otherwise jump by minutes.
    const step = Math.min(dt, 0.1);
    this.clock.value += step;
    this.frame(step);
    if (this.composer) this.composer.render(step);
    else this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number) {
    if (!this.renderer) return;
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(width, height);
    this.aspect.value = this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.layout();
  }

  destroy() {
    this.scene?.traverse((object) => {
      const { geometry, material } = object as THREE.Mesh;
      geometry?.dispose();
      if (object instanceof THREE.InstancedMesh) object.dispose();
      for (const m of [material ?? []].flat()) {
        const values = m instanceof THREE.ShaderMaterial ? Object.values(m.uniforms).map((u) => u.value) : Object.values(m);
        for (const value of values) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      }
    });
    this.owned.forEach((thing) => thing.dispose());
    this.owned = [];
    this.composer = null;
    this.renderer?.dispose();
  }

  /** A full-screen shader behind the scene. `source` defines `vec3 paint(vec2 uv, vec2 p)`,
   *  where p is centred and aspect-correct, with y spanning -1..1. Colours are linear. */
  protected addBackdrop(source: string, uniforms: Record<string, THREE.IUniform> = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.clock, uAspect: this.aspect, ...uniforms },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: `
          uniform float uTime;
          uniform float uAspect;
          varying vec2 vUv;
          ${NOISE}
          ${source}
          void main() {
            vec3 colour = paint(vUv, (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0));
            colour *= 1.0 + (hash(gl_FragCoord.xy) - 0.5) * 0.05; // hides banding in dark gradients
            gl_FragColor = vec4(max(colour, 0.0), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        depthTest: false,
        depthWrite: false,
      })
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    this.scene.add(mesh);
    return mesh;
  }

  /** Lights the scene with a dark room hung with softboxes, for chrome and glass to reflect. */
  protected addStudio(base: string, boxes: Softbox[], blur = 0.01) {
    const room = new THREE.Scene();
    room.background = new THREE.Color(base);
    for (const { colour, power, size, at } of boxes) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(...size),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide })
      );
      panel.position.set(...at);
      panel.lookAt(0, 0, 0);
      room.add(panel);
    }
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const environment = pmrem.fromScene(room, blur, 0.1, 100, { size: 512 });
    pmrem.dispose();
    room.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
    });
    this.scene.environment = environment.texture;
    this.owned.push(environment);
  }
}

export interface Softbox {
  colour: string;
  power: number;
  size: [number, number];
  at: [number, number, number];
}

/** Hash, value noise and fractal noise for the shaders. */
export const NOISE = `
  float hash(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
  }`;

/** A texture painted with canvas 2D. */
export function paintTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A soft round dot, for sparks, dust and flames. */
export const softDot = () =>
  paintTexture(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.3, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });

export const between = (low: number, high: number) => low + Math.random() * (high - low);
export const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
export const smooth = (low: number, high: number, x: number) => THREE.MathUtils.smoothstep(x, low, high);
