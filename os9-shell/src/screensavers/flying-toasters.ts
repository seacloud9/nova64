// Flying toasters: a chrome squadron with feathered wings, and toast, over moonlit clouds.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ThreeSaver, between, paintTexture } from './stage';

const TOASTERS = 11;
const SLICES = 9;

const NIGHT = `
  vec3 paint(vec2 uv, vec2 p) {
    vec3 colour = mix(vec3(0.02, 0.012, 0.07), vec3(0.001, 0.002, 0.014), smoothstep(0.0, 0.85, uv.y));
    vec2 g = p * 16.0;
    float star = hash(floor(g));
    vec2 off = fract(g) - 0.2 - 0.6 * vec2(hash(floor(g) + 3.0), hash(floor(g) + 8.0));
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + star * 2.0) + star * 50.0);
    colour += step(0.72, star) * smoothstep(0.085 * star, 0.0, length(off)) * twinkle * vec3(0.75, 0.85, 1.0) * 0.8;
    vec2 m = p - vec2(uAspect * 0.62, 0.6);
    float d = length(m);
    float disc = smoothstep(0.2, 0.193, d);
    float craters = 0.72 + 0.4 * noise(m * 13.0 + 4.0) * noise(m * 29.0);
    colour = mix(colour, vec3(1.0, 0.93, 0.78) * craters * 0.95, disc);
    colour += vec3(0.45, 0.42, 0.7) * exp(-d * 2.7) * 0.2;
    // Two banks of cloud sliding past, rim-lit by the moon.
    for (float i = 0.0; i < 2.0; i++) {
      vec2 q = p * vec2(0.75, 1.5) * (1.35 - i * 0.45) + vec2(uTime * (0.022 + i * 0.03) + i * 7.0, i * 3.0);
      float n = fbm(q + fbm(q * 1.7) * 0.6);
      float top = -0.42 - i * 0.36 + n * 0.75;
      float body = smoothstep(top + 0.1, top - 0.35, p.y);
      float rim = smoothstep(top + 0.12, top - 0.06, p.y) * smoothstep(top - 0.3, top, p.y);
      vec3 shade = mix(vec3(0.055, 0.04, 0.13), vec3(0.016, 0.012, 0.05), i) + n * vec3(0.05, 0.035, 0.1);
      colour = mix(colour, shade, body * 0.92);
      colour += vec3(0.42, 0.38, 0.7) * rim * 0.22 * exp(-d * 0.7);
    }
    return colour;
  }`;

/** A fan of flattened feathers reaching along +z. */
function feathers(count: number, length: number, spread: number): THREE.BufferGeometry {
  const parts = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const reach = length * (1 - 0.45 * t ** 1.5);
    const feather = new THREE.SphereGeometry(1, 10, 8);
    feather.scale(0.34, 0.055, reach / 2);
    feather.translate(0, 0, reach / 2);
    feather.rotateY(-0.15 + t * spread);
    feather.translate(t * 0.8 - 0.4, -t * 0.09, 0);
    return feather;
  });
  return mergeGeometries(parts);
}

function sliceShape(size: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-1 * size, -1.15 * size);
  shape.lineTo(1 * size, -1.15 * size).quadraticCurveTo(1.12 * size, -1.15 * size, 1.1 * size, -1 * size);
  shape.lineTo(1.04 * size, 0.35 * size).bezierCurveTo(1.5 * size, 0.6 * size, 1.3 * size, 1.25 * size, 0.7 * size, 1.22 * size);
  shape.lineTo(-0.7 * size, 1.22 * size).bezierCurveTo(-1.3 * size, 1.25 * size, -1.5 * size, 0.6 * size, -1.04 * size, 0.35 * size);
  shape.lineTo(-1.1 * size, -1 * size).quadraticCurveTo(-1.12 * size, -1.15 * size, -1 * size, -1.15 * size);
  return shape;
}

interface Flyer {
  group: THREE.Group;
  /** Shoulder and elbow joints, near side then far side. Empty for toast. */
  wings: { shoulder: THREE.Group; elbow: THREE.Group; side: number }[];
  slices: THREE.Object3D[];
  speed: number;
  phase: number;
  spin: THREE.Vector3;
}

class FlyingToasters3D extends ThreeSaver {
  id = 'flying-toasters';
  name = 'Flying Toasters 3D';
  category = 'gl' as const;
  protected fov = 38;
  protected glow = { strength: 0.28, radius: 0.6, threshold: 0.9 };

  private flyers: Flyer[] = [];

  protected build() {
    this.flyers = [];
    this.camera.position.z = 50;
    this.scene.fog = new THREE.Fog('#0a0820', 60, 115);
    this.addBackdrop(NIGHT);
    this.addStudio('#2b2c55', [
      { colour: '#b9c0ff', power: 1.7, size: [16, 5], at: [-2, 3, 9] },
      { colour: '#fff3dc', power: 4, size: [5, 4], at: [5, 6, 5] },
      { colour: '#ffffff', power: 3, size: [12, 0.8], at: [0, 3, 8] },
      { colour: '#6a5cff', power: 4, size: [6, 8], at: [-8, 1, 2] },
      { colour: '#ff5fa8', power: 2.6, size: [12, 3], at: [0, -7, 3] },
      { colour: '#4fc3ff', power: 3, size: [3, 8], at: [8, 0, -4] },
    ]);
    const moonlight = new THREE.DirectionalLight('#fff0d8', 1.3);
    moonlight.position.set(20, 24, 26);
    this.scene.add(moonlight, new THREE.HemisphereLight('#8f9dff', '#3a1f55', 0.5));

    const kit = this.buildKit();
    for (let i = 0; i < TOASTERS + SLICES; i++) {
      const flyer = i < TOASTERS ? this.buildToaster(kit) : this.buildSlice(kit, i % 3 === 0);
      flyer.group.scale.setScalar(i < TOASTERS ? 1.15 : 0.95);
      this.scene.add(flyer.group);
      this.flyers.push(flyer);
    }
  }

  private buildKit() {
    const crumb = paintTexture(256, 256, (ctx) => {
      const gradient = ctx.createRadialGradient(128, 128, 20, 128, 128, 170);
      gradient.addColorStop(0, '#d99a4e');
      gradient.addColorStop(0.6, '#e9b970');
      gradient.addColorStop(1, '#a8642a');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,66,22,0.25)' : 'rgba(255,226,170,0.25)';
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 256, between(0.6, 3), 0, 7);
        ctx.fill();
      }
    });
    crumb.repeat.set(0.4, 0.4);
    crumb.offset.set(0.5, 0.5);
    crumb.wrapS = crumb.wrapT = THREE.RepeatWrapping;
    const bread = new THREE.ExtrudeGeometry(sliceShape(1.15), { depth: 0.34, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10 });
    bread.translate(0, 0, -0.17);
    return {
      shell: new RoundedBoxGeometry(5, 3.5, 2.7, 6, 0.75),
      foot: new RoundedBoxGeometry(5.15, 0.55, 2.85, 4, 0.25),
      slot: new RoundedBoxGeometry(3.4, 0.16, 0.5, 3, 0.07),
      lever: new RoundedBoxGeometry(0.4, 0.3, 0.8, 3, 0.12),
      dial: new THREE.CylinderGeometry(0.34, 0.38, 0.24, 28).rotateX(Math.PI / 2),
      ring: new THREE.TorusGeometry(0.44, 0.045, 10, 36),
      inner: feathers(9, 2.6, 0.5),
      outer: feathers(9, 3.6, 0.95),
      bread,
      butter: new RoundedBoxGeometry(0.75, 0.75, 0.22, 3, 0.1),
      chrome: new THREE.MeshStandardMaterial({ color: '#f1f2f8', metalness: 1, roughness: 0.07, envMapIntensity: 1.25 }),
      dark: new THREE.MeshStandardMaterial({ color: '#14141c', roughness: 0.35, metalness: 0.3 }),
      hot: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a1f').multiplyScalar(3), toneMapped: false }),
      plume: new THREE.MeshStandardMaterial({ color: '#d9dcf0', roughness: 0.8, envMapIntensity: 0.35 }),
      crust: new THREE.MeshStandardMaterial({ color: '#7a4217', roughness: 0.85 }),
      crumb: new THREE.MeshStandardMaterial({ map: crumb, roughness: 0.9 }),
      gold: new THREE.MeshPhysicalMaterial({ color: '#ffd85a', roughness: 0.25, clearcoat: 1 }),
    };
  }

  private buildToaster(kit: ReturnType<FlyingToasters3D['buildKit']>): Flyer {
    const group = new THREE.Group();
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = group) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    add(kit.shell, kit.chrome, 0, 0, 0);
    add(kit.foot, kit.dark, 0, -1.6, 0);
    const slices = [-0.6, 0.6].map((z) => {
      add(kit.slot, kit.hot, 0, 1.7, z);
      return add(kit.bread, [kit.crumb, kit.crust], 0, 0.9, z);
    });
    add(kit.lever, kit.dark, -2.65, 0.5, 0);
    add(kit.dial, kit.dark, 1.55, -0.65, 1.42);
    add(kit.ring, kit.hot, 1.55, -0.65, 1.36);
    const wings = [1, -1].map((side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.3, 0.75, side * 1.3);
      shoulder.scale.z = side;
      const elbow = new THREE.Group();
      elbow.position.z = 2;
      add(kit.inner, kit.plume, 0, 0, 0, shoulder);
      add(kit.outer, kit.plume, 0, 0.03, 0, elbow);
      shoulder.add(elbow);
      group.add(shoulder);
      return { shoulder, elbow, side };
    });
    return { group, wings, slices, speed: between(5.5, 8.5), phase: Math.random() * 6.28, spin: new THREE.Vector3() };
  }

  private buildSlice(kit: ReturnType<FlyingToasters3D['buildKit']>, buttered: boolean): Flyer {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(kit.bread, [kit.crumb, kit.crust]));
    if (buttered) {
      const butter = new THREE.Mesh(kit.butter, kit.gold);
      butter.position.set(0.1, 0.1, 0.3);
      butter.rotation.z = 0.4;
      group.add(butter);
    }
    group.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    return { group, wings: [], slices: [], speed: between(4, 6), phase: Math.random() * 6.28, spin: new THREE.Vector3(between(-0.5, 0.5), between(-0.7, 0.7), between(-0.3, 0.3)) };
  }

  protected layout() {
    // Lanes across the flight path, shuffled in depth, keep the squadron from bunching up.
    const span = this.span();
    this.flyers.forEach((flyer, i) => {
      const lane = (i * 0.618) % 1;
      const along = ((i * 7) % this.flyers.length) / this.flyers.length;
      flyer.group.userData = { lane, along: along * span.length, depth: -26 + ((i * 11) % this.flyers.length) * 1.75 };
    });
  }

  /** Half the visible height and width at z = 0, and the length of the flight path. */
  private span() {
    const tall = 50 * Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) * 1.45;
    const wide = tall * this.aspect.value;
    return { tall, wide, length: 2 * (tall + wide) };
  }

  protected frame(dt: number) {
    const time = this.clock.value;
    const { tall, wide, length } = this.span();
    for (const { group, wings, slices, speed, phase, spin } of this.flyers) {
      const path = group.userData;
      path.along = (path.along + speed * dt) % length;
      // Down and to the left, as they always have.
      const across = (path.lane - 0.5) * (tall + wide) * 1.25;
      const down = path.along - length / 2;
      group.position.set(-down * 0.82 + across * 0.5, -down * 0.5 + across * 0.72, path.depth);
      if (!wings.length) {
        group.rotation.x += spin.x * dt;
        group.rotation.y += spin.y * dt;
        group.rotation.z += spin.z * dt;
        continue;
      }
      const beat = time * (4.4 + (phase % 1)) + phase;
      group.position.y += Math.sin(beat - 0.6) * 0.35;
      group.rotation.set(0.34, 0.42 + Math.sin(time * 0.4 + phase) * 0.16, 0.2 + Math.sin(time * 0.6 + phase) * 0.06);
      for (const { shoulder, elbow, side } of wings) {
        shoulder.rotation.x = -side * (0.35 + Math.sin(beat) * 0.62);
        elbow.rotation.x = -(0.12 + Math.sin(beat - 0.9) * 0.5);
      }
      // Toast pops up now and then.
      const pop = Math.max(0, Math.sin(time * 0.55 + phase * 3)) ** 8;
      slices.forEach((slice, i) => (slice.position.y = 0.35 + pop * (1.15 + i * 0.2)));
    }
  }
}

export const flyingToasters = new FlyingToasters3D();
