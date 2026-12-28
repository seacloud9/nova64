// Bouncing logo: a chrome NOVA 64 badge that repaints the room every time it hits an edge.
import * as THREE from 'three';
import { LETTERS } from '../wallpapers/letterforms';
import { ThreeSaver, between, softDot } from './stage';

const COLOURS = ['#ff3d81', '#ff8a1f', '#ffd21f', '#36e27a', '#1fd6ff', '#5b7cff', '#b45cff'];
const RINGS = 4;
const SPARKS = 260;

// The wall behind: a dot screen lit by the badge, with a ring spreading from each hit.
const WALL = `
  uniform vec2 uLogo;
  uniform vec3 uColour;
  uniform vec4 uRings[${RINGS}]; // x, y, age, strength
  uniform vec3 uRingColours[${RINGS}];
  vec3 paint(vec2 uv, vec2 p) {
    float d = length((p - uLogo) * vec2(0.72, 1.0));
    vec3 light = uColour * (0.62 * exp(-d * 2.2) + 0.08 * exp(-d * 0.8));
    for (int i = 0; i < ${RINGS}; i++) {
      float r = length(p - uRings[i].xy), age = uRings[i].z;
      float band = r - age * 1.5;
      light += uRingColours[i] * uRings[i].w * exp(-age * 1.5) * (exp(-band * band * 90.0) * 0.9 + exp(-r * 3.0) * 0.5);
    }
    vec2 cell = fract(p * 17.0) - 0.5;
    float level = clamp(dot(light, vec3(0.5)), 0.0, 1.0);
    float dots = smoothstep(0.05, -0.05, length(cell) - 0.1 - 0.3 * sqrt(level));
    return vec3(0.0025, 0.0028, 0.005) + light * (0.16 + 1.15 * dots) + vec3(0.006, 0.007, 0.012) * dots;
  }`;

class BouncingLogo extends ThreeSaver {
  id = 'bouncing-logo';
  name = 'Bouncing Logo';
  category = 'retro' as const;
  protected fov = 30;
  protected glow = { strength: 0.4, radius: 0.6, threshold: 1 };

  private badge!: THREE.Group;
  private neon!: THREE.MeshBasicMaterial;
  private key!: THREE.PointLight;
  private sparks!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private sparkState: { vx: number; vy: number; life: number; colour: THREE.Color }[] = [];
  private nextSpark = 0;
  private half = { x: 0.4, y: 0.25 };
  private position = new THREE.Vector2();
  private velocity = new THREE.Vector2();
  private tilt = new THREE.Vector2();
  private hue = 0;
  private colour = new THREE.Color();
  private rings: THREE.Vector4[] = [];
  private ringColours: THREE.Color[] = [];
  private nextRing = 0;

  protected build() {
    this.hue = Math.floor(Math.random() * COLOURS.length);
    this.colour = new THREE.Color(COLOURS[this.hue]);
    this.rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 99, 0));
    this.ringColours = Array.from({ length: RINGS }, () => new THREE.Color());
    this.position.set(between(-0.4, 0.4), between(-0.4, 0.4));
    this.velocity.set(Math.random() > 0.5 ? 0.42 : -0.42, Math.random() > 0.5 ? 0.31 : -0.31);
    this.tilt.set(0, 0);
    this.addBackdrop(WALL, {
      uLogo: { value: this.position },
      uColour: { value: this.colour },
      uRings: { value: this.rings },
      uRingColours: { value: this.ringColours },
    });
    this.addStudio('#1c1f2c', [
      { colour: '#cfd6ee', power: 1.25, size: [14, 5], at: [0, 5, 9] },
      { colour: '#ffffff', power: 8, size: [8, 2], at: [0, 7, 4] },
      { colour: '#dfe6ff', power: 5, size: [1.2, 8], at: [-6, 1, 6] },
      { colour: '#ffffff', power: 4, size: [0.7, 8], at: [5, 1, 7] },
      { colour: '#6f7cff', power: 3, size: [4, 4], at: [-8, -3, 2] },
      { colour: '#ff7ab8', power: 3, size: [4, 4], at: [8, -3, 2] },
    ]);

    this.badge = new THREE.Group();
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#eef0f6', metalness: 1, roughness: 0.14, clearcoat: 1 });
    this.neon = new THREE.MeshBasicMaterial({ toneMapped: false });
    const word = (text: string, scale: number, y: number) => {
      const row = new THREE.Group();
      let x = 0;
      for (const char of text) {
        const letter = LETTERS[char];
        const geometry = new THREE.ExtrudeGeometry(letter.shape(), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelOffset: -0.03, bevelSegments: 5, curveSegments: 14 });
        const mesh = new THREE.Mesh(geometry, chrome);
        mesh.position.x = x;
        row.add(mesh);
        x += letter.width + 0.1;
      }
      row.scale.setScalar(scale);
      row.position.set((-(x - 0.1) * scale) / 2, y, 0);
      this.badge.add(row);
      return (x - 0.1) * scale;
    };
    const wide = word('NOVA', 0.2, 0.015);
    const narrow = word('64', 0.2, -0.235);
    const bar = (wide - narrow) / 2 - 0.05;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, bar - 0.026, 6, 12), this.neon);
        tube.rotation.z = Math.PI / 2;
        tube.position.set(side * (wide / 2 - bar / 2), -0.07 - i * 0.065, 0.03);
        this.badge.add(tube);
      }
    }
    this.half = { x: wide / 2, y: 0.23 };
    this.scene.add(this.badge);
    this.key = new THREE.PointLight('#ffffff', 2.5, 4);
    this.scene.add(this.key);

    this.nextSpark = this.nextRing = 0;
    this.sparkState = Array.from({ length: SPARKS }, () => ({ vx: 0, vy: 0, life: 0, colour: new THREE.Color() }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparks = new THREE.Points(geometry, new THREE.PointsMaterial({ map: softDot(), size: 0.035, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
  }

  protected layout() {
    // At this distance the plane z = 0 is exactly two units tall.
    this.camera.position.z = 1 / Math.tan(THREE.MathUtils.degToRad(this.fov / 2));
    this.badge.scale.setScalar(Math.min(1, this.aspect.value * 0.85));
  }

  private hit(x: number, y: number, corner: boolean) {
    this.hue = (this.hue + 1 + Math.floor(Math.random() * (COLOURS.length - 1))) % COLOURS.length;
    const colour = new THREE.Color(COLOURS[this.hue]);
    this.rings[this.nextRing].set(x, y, 0, corner ? 2 : 0.8);
    this.ringColours[this.nextRing].copy(colour);
    this.nextRing = (this.nextRing + 1) % RINGS;
    const at = this.sparks.geometry.attributes.position;
    for (let i = 0; i < (corner ? 180 : 36); i++) {
      const spark = this.sparkState[this.nextSpark];
      const inward = Math.atan2(-y, -x * 0.6) + between(-1.3, 1.3);
      const speed = between(0.15, corner ? 1.9 : 1);
      spark.vx = Math.cos(inward) * speed;
      spark.vy = Math.sin(inward) * speed;
      spark.life = 1;
      spark.colour.set(corner ? COLOURS[i % COLOURS.length] : COLOURS[this.hue]);
      at.setXYZ(this.nextSpark, x, y, 0.1);
      this.nextSpark = (this.nextSpark + 1) % SPARKS;
    }
  }

  protected frame(dt: number) {
    const { position, velocity, tilt } = this;
    const scale = this.badge.scale.x;
    const limit = { x: this.aspect.value - this.half.x * scale - 0.02, y: 1 - this.half.y * scale - 0.02 };
    position.addScaledVector(velocity, dt);
    const hitX = Math.abs(position.x) > limit.x;
    const hitY = Math.abs(position.y) > limit.y;
    if (hitX) {
      velocity.x = -Math.sign(position.x) * Math.abs(velocity.x);
      tilt.y -= Math.sign(position.x) * 0.5;
    }
    if (hitY) {
      velocity.y = -Math.sign(position.y) * Math.abs(velocity.y);
      tilt.x += Math.sign(position.y) * 0.5;
    }
    position.x = THREE.MathUtils.clamp(position.x, -limit.x, limit.x);
    position.y = THREE.MathUtils.clamp(position.y, -limit.y, limit.y);
    if (hitX || hitY) {
      // The moment everyone waits for: close enough to a corner counts.
      const corner = limit.x - Math.abs(position.x) < 0.025 && limit.y - Math.abs(position.y) < 0.025;
      const reach = (axis: 'x' | 'y') => Math.sign(position[axis]) * this.half[axis] * scale;
      this.hit(position.x + (hitX || corner ? reach('x') : 0), position.y + (hitY || corner ? reach('y') : 0), corner);
    }

    this.colour.lerp(new THREE.Color(COLOURS[this.hue]), 1 - Math.exp(-dt * 5));
    this.neon.color.copy(this.colour).multiplyScalar(2.6);
    this.key.color.copy(this.colour);
    this.key.position.set(position.x, position.y - 0.5, 0.7);
    const time = this.clock.value;
    tilt.multiplyScalar(Math.exp(-dt * 2.2));
    this.badge.position.set(position.x, position.y, 0);
    this.badge.rotation.set(-velocity.y * 0.4 + tilt.x * Math.cos(time * 9), velocity.x * 0.7 + Math.sin(time * 0.7) * 0.18 + tilt.y * Math.cos(time * 9), 0);
    for (const ring of this.rings) ring.z += dt;

    const at = this.sparks.geometry.attributes.position;
    const tint = this.sparks.geometry.attributes.color;
    this.sparkState.forEach((spark, i) => {
      spark.life = Math.max(0, spark.life - dt * 0.75);
      spark.vy -= dt * 0.9;
      at.setXYZ(i, at.getX(i) + spark.vx * dt, at.getY(i) + spark.vy * dt, 0.1);
      const k = spark.life ** 2 * 2.5;
      tint.setXYZ(i, spark.colour.r * k, spark.colour.g * k, spark.colour.b * k);
    });
    at.needsUpdate = tint.needsUpdate = true;
  }
}

export const bouncingLogo = new BouncingLogo();
