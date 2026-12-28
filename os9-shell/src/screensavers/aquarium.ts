// Aquarium 3D: a reef in shafts of sunlight, with fish that swim with their whole bodies.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE, ThreeSaver, between, paintTexture, pick } from './stage';

const FLOOR = -7;
const KELP = 90;
const BUBBLES = 150;
const SCHOOL = 70;
const DEEP = '#0b5a74';

const WATER = `
  vec3 paint(vec2 uv, vec2 p) {
    vec3 colour = mix(vec3(0.002, 0.018, 0.045), vec3(0.01, 0.16, 0.26), smoothstep(0.0, 1.0, uv.y));
    // Sunbeams fan out from a point above the surface.
    vec2 q = p - vec2(-0.35, 2.3);
    float angle = q.x / -q.y;
    float beams = noise(vec2(angle * 7.0 + uTime * 0.09, uTime * 0.12)) * noise(vec2(angle * 17.0 - uTime * 0.13, uTime * 0.1 + 4.0));
    float reach = smoothstep(-0.9, 1.1, p.y) * exp(-angle * angle * 1.6);
    colour += vec3(0.2, 0.62, 0.7) * pow(beams, 1.3) * reach * 1.1;
    colour += vec3(0.25, 0.75, 0.8) * exp(-length(q * vec2(0.6, 1.0)) * 1.5) * 1.1;
    return colour;
  }`;

/** Rippling light on whatever faces up, plus an optional bend, added to a standard material. */
function submerge<T extends THREE.MeshStandardMaterial>(material: T, clock: { value: number }, bend = ''): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock;
    shader.vertexShader = `uniform float uTime;\nvarying vec3 vWater;\nvarying float vUp;\n${bend ? 'attribute float aPhase;\n' : ''}${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec4 at = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           at = instanceMatrix * at;
         #endif
         vWater = (modelMatrix * at).xyz;
         vUp = inverseTransformDirection(transformedNormal, viewMatrix).y;`
      );
    shader.fragmentShader = `uniform float uTime;\nvarying vec3 vWater;\nvarying float vUp;\n${NOISE}\n${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `vec2 c = vWater.xz * 0.62 + vWater.y * 0.25;
       float web = abs(noise(c + uTime * 0.35) - noise(c * 1.25 - uTime * 0.3 + 7.0));
       float caustic = pow(1.0 - web, 13.0);
       outgoingLight += diffuseColor.rgb * vec3(0.55, 1.0, 0.95) * caustic * smoothstep(-0.15, 0.9, vUp) * 1.25;
       #include <opaque_fragment>`
    );
  };
  // Materials with different bends must not share a compiled program.
  material.customProgramCacheKey = () => `submerged:${bend}`;
  return material;
}

type Painter = (x: number, y: number, z: number) => THREE.ColorRepresentation;

interface Species {
  length: number;
  height: number;
  width: number;
  tail: number;
  fin: number;
  body: Painter;
  fins: string;
}

const SPECIES: Species[] = [
  // Clownfish: orange, with white bands edged in black.
  { length: 1, height: 0.46, width: 0.24, tail: 0.42, fin: 0.3, fins: '#ff7a14', body: (_x, _y, z) => { const band = Math.min(...[0.48, -0.02, -0.55].map((b) => Math.abs(z - b))); return band < 0.085 ? '#ffffff' : band < 0.13 ? '#15100c' : '#ff6a0a'; } },
  // Blue tang: royal blue with a black sweep and a yellow tail.
  { length: 1.15, height: 0.62, width: 0.2, tail: 0.5, fin: 0.26, fins: '#ffd21c', body: (_x, y, z) => (z < -0.72 ? '#ffd21c' : Math.abs(y - 0.3 + z * z * 0.25) < 0.14 && z < 0.55 ? '#070b24' : '#1450ff') },
  // Butterflyfish: tall and yellow, with a dark eye stripe.
  { length: 0.9, height: 0.8, width: 0.17, tail: 0.34, fin: 0.42, fins: '#fff2c0', body: (_x, y, z) => (Math.abs(z - 0.58) < 0.08 ? '#16130c' : z < -0.55 ? '#fff6dc' : y > 0.25 ? '#ffb400' : '#ffe14a') },
  // Anthias: pink fading to violet.
  { length: 1.05, height: 0.4, width: 0.19, tail: 0.6, fin: 0.36, fins: '#ff8ad0', body: (_x, y, z) => new THREE.Color('#ff4f9a').lerp(new THREE.Color('#8a4dff'), THREE.MathUtils.clamp(0.5 - z * 0.6 + y * 0.4, 0, 1)) },
];

const SARDINE: Species = { length: 1, height: 0.25, width: 0.12, tail: 0.32, fin: 0.12, fins: '#9fd8e8', body: (_x, y) => (y > 0.25 ? '#2f7f9e' : y > 0.05 ? '#8fe3ff' : '#f2feff') };

/** A fish facing +z: a tapered body, forked tail, fins and eyes, coloured per vertex. */
function buildFish(s: Species): THREE.BufferGeometry {
  const paint = (geometry: THREE.BufferGeometry, colour: Painter) => {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry;
    const at = plain.attributes.position;
    const colours = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) new THREE.Color(colour(at.getX(i), at.getY(i) / s.height, at.getZ(i) / s.length)).toArray(colours, i * 3);
    plain.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    plain.deleteAttribute('uv');
    return plain;
  };
  const body = new THREE.SphereGeometry(1, 40, 48).rotateX(Math.PI / 2);
  const at = body.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i);
    const taper = z < 0 ? 1 - 0.42 * z * z : 1 - 0.12 * z;
    at.setXYZ(i, at.getX(i) * s.width * taper, at.getY(i) * s.height * taper, z * s.length);
  }
  body.computeVertexNormals();

  const sheet = (points: [number, number][]) => {
    // Shapes are drawn as (z, y) and turned to stand along the body.
    const shape = new THREE.Shape();
    shape.moveTo(...points[0]);
    shape.splineThru(points.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
    return new THREE.ShapeGeometry(shape, 8).rotateY(-Math.PI / 2);
  };
  const { length: l, height: h, tail: t, fin: f } = s;
  const parts = [
    paint(body, s.body),
    paint(sheet([[-l * 0.86, 0.02], [-l - t * 0.7, t * 0.75], [-l - t, t * 0.85], [-l - t * 0.55, 0], [-l - t, -t * 0.85], [-l - t * 0.7, -t * 0.75], [-l * 0.86, -0.02]]), () => s.fins),
    paint(sheet([[l * 0.35, h * 0.82], [0, h + f * 0.75], [-l * 0.5, h * 0.6 + f], [-l * 0.62, h * 0.5]]), () => s.fins),
    paint(sheet([[0, -h * 0.9], [-l * 0.35, -h * 0.75 - f * 0.8], [-l * 0.6, -h * 0.5]]), () => s.fins),
  ];
  for (const side of [-1, 1]) {
    const fin = sheet([[0, 0.03], [-l * 0.22, h * 0.16], [-l * 0.42, 0], [-l * 0.3, -h * 0.2], [0, -0.03]]).rotateZ(side * 0.5).rotateY(-side * 0.75).translate(side * s.width * 0.93, -h * 0.2, l * 0.2);
    parts.push(paint(fin, () => s.fins));
    const eye = new THREE.SphereGeometry(h * 0.17, 14, 12).translate(side * s.width * 0.66, h * 0.16, l * 0.68);
    const pupil = new THREE.SphereGeometry(h * 0.11, 12, 10).translate(side * (s.width * 0.66 + h * 0.085), h * 0.16, l * 0.7);
    parts.push(paint(eye, () => '#f4f4ec'), paint(pupil, () => '#050505'));
  }
  return mergeGeometries(parts);
}

/** Swimming: a wave that grows towards the tail. */
const swim = (length: number) => `
  float back = clamp((${(length * 0.55).toFixed(2)} - position.z) / ${(length * 2).toFixed(2)}, 0.0, 1.2);
  transformed.x += sin(position.z * ${(2.4 / length).toFixed(2)} + uTime * 7.5 + aPhase) * back * back * ${(0.5 * length).toFixed(2)};`;

const SWAY = `
  float up = position.y;
  vec2 lean = vec2(sin(uTime * 0.7 + aPhase + up * 2.6), cos(uTime * 0.55 + aPhase * 1.7 + up * 2.1));
  transformed.x += lean.x * up * up * 1.25 + sin(up * 26.0 + aPhase) * 0.12;
  transformed.z += lean.y * up * up * 1.0;`;

interface Swimmer {
  mesh: THREE.InstancedMesh;
  index: number;
  size: number;
  centre: THREE.Vector3;
  reach: THREE.Vector3;
  speed: number;
  phase: number;
  offset: THREE.Vector3;
}

class Aquarium3D extends ThreeSaver {
  id = 'aquarium';
  name = 'Aquarium 3D';
  category = 'gl' as const;
  protected fov = 46;
  protected glow = { strength: 0.3, radius: 0.7, threshold: 0.8 };

  private swimmers: Swimmer[] = [];

  protected build() {
    this.swimmers = [];
    this.scene.fog = new THREE.FogExp2(DEEP, 0.03);
    this.addBackdrop(WATER);
    const sun = new THREE.DirectionalLight('#dffcff', 2.1);
    sun.position.set(-4, 20, 8);
    this.scene.add(sun, new THREE.HemisphereLight('#7fe4ff', '#3a4a52', 1.5));
    const fill = new THREE.DirectionalLight('#8fd8ff', 0.7);
    fill.position.set(2, 1, 20);
    this.scene.add(fill);

    this.buildReef();
    this.buildKelp();
    for (const species of SPECIES) this.addFish(species, 5, () => ({ size: between(0.75, 1.25) }));
    // One shoal: the same path for everyone, each at its own offset.
    const shared = { centre: new THREE.Vector3(0, 2.2, -7), reach: new THREE.Vector3(15, 2.2, 6), speed: 0.17, phase: Math.random() * 6 };
    this.addFish(SARDINE, SCHOOL, () => ({ ...shared, size: between(0.42, 0.56), offset: new THREE.Vector3().randomDirection().multiply(new THREE.Vector3(3.6, 1.5, 2.2)).multiplyScalar(Math.cbrt(Math.random())) }));
    this.buildBubbles();
  }

  private addFish(species: Species, count: number, traits: () => Partial<Swimmer>) {
    const geometry = buildFish(species);
    const phases = Float32Array.from({ length: count }, () => Math.random() * 6.28);
    geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    const material = submerge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }), this.clock, swim(species.length));
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    for (let index = 0; index < count; index++) {
      this.swimmers.push({
        mesh,
        index,
        size: 1,
        centre: new THREE.Vector3(between(-5, 5), between(-3.6, 3.6), between(-6, 3)),
        reach: new THREE.Vector3(between(6, 12), between(0.5, 1.6), between(1.5, 5)),
        speed: between(0.1, 0.2) * (Math.random() > 0.5 ? 1 : -1),
        phase: Math.random() * 6.28,
        offset: new THREE.Vector3(),
        ...traits(),
      });
    }
  }

  private ground = (x: number, z: number) => FLOOR + Math.sin(x * 0.32 + 1) * Math.cos(z * 0.27) * 0.55 + Math.sin(x * 0.11 - z * 0.16) * 0.5;

  private buildReef() {
    const sand = new THREE.PlaneGeometry(90, 60, 110, 80).rotateX(-Math.PI / 2);
    const at = sand.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, this.ground(at.getX(i), at.getZ(i) - 12) + Math.sin(at.getZ(i) * 4 + Math.sin(at.getX(i) * 0.7) * 1.4) * 0.035);
    sand.computeVertexNormals();
    const floor = new THREE.Mesh(sand, submerge(new THREE.MeshStandardMaterial({ color: '#cdb78a', roughness: 1 }), this.clock));
    floor.position.z = -12;
    this.scene.add(floor);

    const lumpy = (radius: number, detail: number, rough: number, frequency: number) => {
      // Shared vertices, so the surface shades smoothly.
      const facets = new THREE.IcosahedronGeometry(radius, detail);
      facets.deleteAttribute('normal');
      facets.deleteAttribute('uv');
      const geometry = mergeVertices(facets);
      const p = geometry.attributes.position;
      const v = new THREE.Vector3();
      const [a, b, c] = [Math.random() * 9, Math.random() * 9, Math.random() * 9];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        const bump = Math.sin(v.x * frequency + a) * Math.sin(v.y * frequency + b) * Math.sin(v.z * frequency + c);
        v.multiplyScalar(radius * (1 + bump * rough));
        p.setXYZ(i, v.x, v.y * 0.8, v.z);
      }
      geometry.computeVertexNormals();
      return geometry;
    };
    const paint = (colour: string, roughness = 0.75) => submerge(new THREE.MeshStandardMaterial({ color: colour, roughness }), this.clock);
    const rock = paint('#56616b', 1);
    const corals = ['#ff5d73', '#ff9e3d', '#c05cff', '#ff6fc4', '#2fd6b4', '#ffd84f'].map((c) => paint(c));
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.random() * 6.28;
      this.scene.add(mesh);
      return mesh;
    };

    // Two outcrops frame the view, leaving the middle open for the fish.
    for (const [cx, cz, scale] of [[-8.5, -3, 1.25], [9, -5, 1.5], [1.5, -13, 1.1], [-15, -12, 1.8], [16, -14, 1.7]]) {
      for (let i = 0; i < 4; i++) {
        const [x, z] = [cx + between(-2, 2) * scale, cz + between(-1.4, 1.4) * scale];
        add(lumpy(between(0.9, 1.9) * scale, 5, 0.3, 3.2), rock, x, this.ground(x, z) + 0.4 * scale, z);
      }
      for (let i = 0; i < 9; i++) {
        const [x, z] = [cx + between(-3, 3) * scale, cz + between(-0.6, 2.4) * scale];
        const y = this.ground(x, z);
        const material = pick(corals);
        if (i % 3 === 0) {
          // Brain coral
          add(lumpy(between(0.45, 0.85) * scale, 14, 0.09, 17), material, x, y + 0.45 * scale, z);
        } else if (i % 3 === 1) {
          // Tube sponges
          const tubes = Array.from({ length: 7 }, () => {
            const height = between(0.7, 2) * scale;
            const points = [[0.1, 0], [0.15, height * 0.5], [0.21, height], [0.17, height + 0.03], [0.1, height * 0.8]].map(([r, h]) => new THREE.Vector2(r * scale, h));
            return new THREE.LatheGeometry(points, 14).rotateZ(between(-0.25, 0.25)).rotateX(between(-0.2, 0.2)).translate(between(-0.45, 0.45) * scale, 0, between(-0.35, 0.35) * scale);
          });
          add(mergeGeometries(tubes), material, x, y, z).material.side = THREE.DoubleSide;
        } else {
          // Staghorn: branches that keep splitting.
          const twigs: THREE.BufferGeometry[] = [];
          const grow = (from: THREE.Vector3, direction: THREE.Vector3, length: number, radius: number, depth: number) => {
            const to = from.clone().addScaledVector(direction, length);
            const twig = new THREE.CapsuleGeometry(radius, length, 3, 7).translate(0, length / 2, 0);
            twig.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction));
            twigs.push(twig.translate(from.x, from.y, from.z));
            if (depth) for (let k = 0; k < 3; k++) grow(to, direction.clone().add(new THREE.Vector3(between(-0.8, 0.8), between(0, 0.5), between(-0.8, 0.8))).normalize(), length * 0.72, radius * 0.75, depth - 1);
          };
          grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0.6 * scale, 0.11 * scale, 3);
          add(mergeGeometries(twigs), material, x, y, z);
        }
      }
    }
  }

  private buildKelp() {
    const ribbon = new THREE.PlaneGeometry(0.55, 1, 2, 40).translate(0, 0.5, 0);
    const at = ribbon.attributes.position;
    for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * Math.sin(Math.min(1, (1 - at.getY(i)) * 3 + 0.05) * 1.57) * (0.8 + 0.2 * Math.sin(at.getY(i) * 40)));
    ribbon.setAttribute('aPhase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: KELP }, () => Math.random() * 6.28), 1));
    const kelp = new THREE.InstancedMesh(ribbon, submerge(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide }), this.clock, SWAY), KELP);
    const pose = new THREE.Object3D();
    for (let i = 0; i < KELP; i++) {
      // Clumps to the sides and along the back.
      const clump = i % 6;
      const [cx, cz] = [[-12, -5], [12.5, -7], [-6, -14], [7, -15], [-19, -13], [20, -14]][clump];
      const x = cx + between(-2, 2);
      const z = cz + between(-1.8, 1.8);
      pose.position.set(x, this.ground(x, z) - 0.1, z);
      pose.rotation.y = between(-0.9, 0.9);
      pose.scale.set(between(0.8, 1.5), between(6, 13), 1);
      pose.updateMatrix();
      kelp.setMatrixAt(i, pose.matrix);
      kelp.setColorAt(i, new THREE.Color().setHSL(between(0.24, 0.4), 0.65, between(0.2, 0.34)));
    }
    kelp.frustumCulled = false;
    this.scene.add(kelp);
  }

  private buildBubbles() {
    const bubble = paintTexture(96, 96, (ctx) => {
      const shell = ctx.createRadialGradient(48, 48, 24, 48, 48, 45);
      shell.addColorStop(0, 'rgba(190,240,255,0.05)');
      shell.addColorStop(0.8, 'rgba(200,245,255,0.5)');
      shell.addColorStop(1, 'rgba(200,245,255,0)');
      ctx.fillStyle = shell;
      ctx.fillRect(0, 0, 96, 96);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.ellipse(33, 31, 8, 5, -0.7, 0, 7);
      ctx.fill();
    });
    // Streams from a few vents: xyz is the vent, w the bubble's place in its stream.
    const vents = [[-6.5, -2], [7.5, -3], [2, -9], [-13, -9]];
    const spots: number[] = [];
    for (let i = 0; i < BUBBLES; i++) {
      const [x, z] = vents[i % vents.length];
      spots.push(x + between(-0.25, 0.25), this.ground(x, z) + 0.8, z + between(-0.25, 0.25));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(Array.from({ length: BUBBLES }, () => Math.random()), 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: this.clock, uMap: { value: bubble }, uScale: this.pointScale },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime, uScale;
        varying float vFade;
        void main() {
          // Bursts: each vent breathes, so bubbles come in strings.
          float age = fract(uTime * (0.055 + aPhase * 0.02) + aPhase * 7.0);
          vec3 at = position;
          at.y += age * 17.0;
          at.x += sin(uTime * 1.7 + aPhase * 40.0 + age * 14.0) * (0.12 + age * 0.75);
          at.z += cos(uTime * 1.3 + aPhase * 60.0) * age * 0.7;
          vFade = smoothstep(0.0, 0.05, age) * smoothstep(1.0, 0.8, age);
          vec4 view = modelViewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = uScale * (0.1 + 0.3 * fract(aPhase * 13.7) * (0.5 + age)) / -view.z;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vFade;
        void main() { gl_FragColor = texture2D(uMap, gl_PointCoord) * vec4(1.0, 1.0, 1.0, vFade * 0.85); }`,
      transparent: true,
      depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private pointScale = { value: 1 };

  protected layout() {
    // Point sizes are in pixels, so they follow the canvas height.
    this.pointScale.value = this.renderer.domElement.height / Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) / 2;
  }

  protected frame() {
    const time = this.clock.value;
    const pose = new THREE.Object3D();
    const ahead = new THREE.Vector3();
    const path = (s: Swimmer, t: number, out: THREE.Vector3) => {
      const a = t * s.speed + s.phase;
      return out.set(s.centre.x + Math.sin(a) * s.reach.x, s.centre.y + Math.sin(a * 2.3 + s.phase) * s.reach.y, s.centre.z + Math.cos(a) * s.reach.z).add(s.offset);
    };
    for (const s of this.swimmers) {
      path(s, time, pose.position);
      path(s, time + 0.15, ahead);
      pose.position.y += Math.sin(time * 0.9 + s.index) * 0.12;
      ahead.y += Math.sin((time + 0.15) * 0.9 + s.index) * 0.12;
      pose.lookAt(ahead);
      pose.scale.setScalar(s.size);
      pose.updateMatrix();
      s.mesh.setMatrixAt(s.index, pose.matrix);
      s.mesh.instanceMatrix.needsUpdate = true;
    }
    this.camera.position.set(Math.sin(time * 0.06) * 2.6, -0.4 + Math.sin(time * 0.09) * 0.7, 17);
    this.camera.lookAt(Math.sin(time * 0.045) * 1.2, -0.9, -4);
  }
}

export const aquarium = new Aquarium3D();
