// Starfield: a drift through coloured nebulae, with a jump to warp every so often.
import * as THREE from 'three';
import { ThreeSaver, between, pick, smooth } from './stage';

const STARS = 2600;
const DEPTH = 120;
const CYCLE = 24;
const STAR_COLOURS = ['#ffffff', '#ffffff', '#cfe0ff', '#9fc2ff', '#ffe3b8', '#ffc08a', '#e0c8ff'];

const NEBULA = `
  uniform float uWarp;
  uniform float uSeed;
  vec3 paint(vec2 uv, vec2 p) {
    float t = uTime * 0.012 + uSeed;
    float a = uTime * 0.008;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p * (1.15 - 0.25 * uWarp);
    vec2 bend = vec2(fbm(q * 1.3 + t), fbm(q * 1.3 - t + 5.2));
    float cloud = fbm(q * 1.6 + bend * 2.2 + uSeed);
    float dust = fbm(q * 3.4 - bend * 1.5 + 9.0);
    float hue = uTime * 0.02 + uSeed;
    // Neighbouring hues: opposite ones would mix to grey.
    vec3 cool = pow(0.5 + 0.5 * cos(hue + vec3(0.0, 2.1, 4.2)), vec3(1.6));
    vec3 warm = pow(0.5 + 0.5 * cos(hue + 1.25 + vec3(0.0, 2.1, 4.2)), vec3(1.6));
    vec3 colour = vec3(0.002, 0.003, 0.01);
    colour += cool * pow(smoothstep(0.42, 1.0, cloud), 1.6) * 0.42;
    colour += warm * pow(smoothstep(0.5, 0.95, bend.x * 0.6 + cloud * 0.6), 1.7) * 0.6;
    colour *= 0.35 + 1.0 * smoothstep(0.68, 0.32, dust);
    float core = exp(-length(p) * 3.2);
    colour += mix(cool, vec3(1.0), 0.6) * core * (0.01 + 0.3 * uWarp);
    return colour * (1.0 - 0.45 * uWarp);
  }`;

class Starfield extends ThreeSaver {
  id = 'starfield';
  name = 'Starfield';
  category = 'classic' as const;
  protected fov = 70;
  protected glow = { strength: 0.7, radius: 0.6, threshold: 0.6 };

  private travel = { value: 0 };
  private streak = { value: 0 };
  private warp = { value: 0 };

  protected build() {
    this.travel = { value: 0 };
    this.streak = { value: 0 };
    this.warp = { value: 0 };
    this.addBackdrop(NEBULA, { uWarp: this.warp, uSeed: { value: Math.random() * 20 } });

    // Each star is a quad stretched between where it is and where it just was.
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.instanceCount = STARS;
    const place: number[] = [];
    const look: number[] = [];
    for (let i = 0; i < STARS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.2 + Math.sqrt(Math.random()) * 75;
      place.push(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.random() * DEPTH, 0.5 + Math.random() ** 6 * 2.4);
      const colour = new THREE.Color(pick(STAR_COLOURS)).multiplyScalar(between(0.6, 1.8));
      look.push(colour.r, colour.g, colour.b);
    }
    geometry.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
    geometry.setAttribute('aColour', new THREE.InstancedBufferAttribute(new Float32Array(look), 3));
    const stars = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.clock, uAspect: this.aspect, uTravel: this.travel, uStreak: this.streak },
        vertexShader: `
          attribute vec4 aPlace;
          attribute vec3 aColour;
          uniform float uTime, uAspect, uTravel, uStreak;
          varying vec2 vAt;
          varying vec3 vColour;
          void main() {
            float z = mod(aPlace.z - uTravel, ${DEPTH}.0);
            vec4 head = projectionMatrix * viewMatrix * vec4(aPlace.xy, -z - 1.0, 1.0);
            vec4 tail = projectionMatrix * viewMatrix * vec4(aPlace.xy, -z - 1.0 - uStreak, 1.0);
            vec2 a = head.xy / head.w * vec2(uAspect, 1.0);
            vec2 b = tail.xy / tail.w * vec2(uAspect, 1.0);
            float size = clamp(0.085 * aPlace.w / (z + 1.0), 0.0014, 0.016);
            vec2 along = a - b;
            along = length(along) > 0.0001 ? normalize(along) : vec2(1.0, 0.0);
            vec2 at = mix(b - along * size, a + along * size, position.y) + vec2(-along.y, along.x) * position.x * size;
            gl_Position = vec4(at / vec2(uAspect, 1.0), 0.0, 1.0);
            vAt = vec2(position.x, length(a - b) > size * 2.0 ? position.y : 2.0 + position.y);
            float twinkle = 0.8 + 0.2 * sin(uTime * 2.0 + aPlace.x * 9.0);
            vColour = aColour * twinkle * smoothstep(${DEPTH}.0, ${(DEPTH * 0.55).toFixed(1)}, z) * smoothstep(0.0, 2.0, z);
          }`,
        fragmentShader: `
          varying vec2 vAt;
          varying vec3 vColour;
          void main() {
            float side = 1.0 - vAt.x * vAt.x;
            float along = vAt.y < 1.5 ? pow(clamp(vAt.y, 0.0, 1.0), 1.7) : max(0.0, 1.0 - pow((vAt.y - 2.5) * 2.0, 2.0));
            gl_FragColor = vec4(vColour * side * along * 2.2, 1.0);
          }`,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    stars.frustumCulled = false;
    this.scene.add(stars);
  }

  protected frame(dt: number) {
    const cycle = this.clock.value % CYCLE;
    const warp = smooth(12, 15, cycle) * (1 - smooth(20, 21.5, cycle));
    this.warp.value = warp;
    this.travel.value += dt * (5 + warp * warp * 95);
    this.streak.value = 0.12 + warp * warp * 15;
    this.camera.rotation.z = Math.sin(this.clock.value * 0.07) * 0.35;
  }
}

export const starfield = new Starfield();
