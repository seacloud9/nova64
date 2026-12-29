// Plasma: the classic sum of sines, folded over itself and lit like poured enamel.
import * as THREE from 'three';
import { ThreeSaver } from './stage';

const PLASMA = `
  uniform float uSeed;

  float field(vec2 p) {
    float t = uTime * 0.16 + uSeed;
    // Bend the space first, so the bands flow instead of forming rings.
    p += 0.42 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.5 - t * 0.8));
    p += 0.24 * vec2(sin(p.y * 3.1 - t * 1.3), cos(p.x * 2.7 + t * 1.1));
    float v = sin(p.x * 1.9 + t) + sin(p.y * 1.6 - t * 0.7) + sin((p.x + p.y) * 1.3 + t * 0.5);
    vec2 c = p - vec2(sin(t * 0.4), cos(t * 0.3)) * 0.7;
    return (v + sin(sqrt(dot(c, c) + 0.2) * 3.4 - t * 1.4)) * 0.25;
  }
  // Four blue-green enamels, each a loop through four colours: lagoon, spring, deep water, reef.
  vec3 mood(float n, float v) {
    vec3 a, b, c, d;
    if (n < 1.0) { a = vec3(0.01, 0.05, 0.2); b = vec3(0.02, 0.36, 0.7); c = vec3(0.1, 0.82, 0.78); d = vec3(0.8, 0.98, 0.92); }
    else if (n < 2.0) { a = vec3(0.01, 0.09, 0.14); b = vec3(0.02, 0.45, 0.44); c = vec3(0.18, 0.84, 0.56); d = vec3(0.7, 0.98, 0.86); }
    else if (n < 3.0) { a = vec3(0.02, 0.03, 0.2); b = vec3(0.05, 0.27, 0.75); c = vec3(0.14, 0.64, 0.95); d = vec3(0.7, 0.95, 1.0); }
    else { a = vec3(0.01, 0.07, 0.17); b = vec3(0.02, 0.5, 0.47); c = vec3(0.2, 0.86, 0.62); d = vec3(0.2, 0.5, 0.95); }
    float t = fract(v) * 4.0, k = smoothstep(0.0, 1.0, fract(t));
    return t < 1.0 ? mix(a, b, k) : t < 2.0 ? mix(b, c, k) : t < 3.0 ? mix(c, d, k) : mix(d, a, k);
  }
  vec3 paint(vec2 uv, vec2 p) {
    float v = field(p);
    vec2 e = vec2(0.012, 0.0);
    vec2 slope = vec2(field(p + e.xy) - v, field(p + e.yx) - v) / e.x;
    float bands = v * 1.7 + uTime * 0.02;

    float m = mod(uTime / 22.0 + uSeed, 4.0);
    float next = smoothstep(0.75, 1.0, fract(m));
    vec3 colour = mix(mood(m, bands), mood(mod(m + 1.0, 4.0), bands), next);
    colour = pow(colour, vec3(2.0));

    vec3 normal = normalize(vec3(-slope * 0.62, 1.0));
    vec3 light = normalize(vec3(-0.5, 0.75, 0.75));
    colour *= 0.35 + 1.0 * max(dot(normal, light), 0.0);
    float sheen = pow(max(reflect(-light, normal).z, 0.0), 26.0);
    float rim = pow(1.0 - normal.z, 1.6);
    colour += sheen * 0.42 + rim * colour * 1.3;
    return colour * (1.0 - 0.55 * dot(uv - 0.5, uv - 0.5));
  }`;

class Plasma extends ThreeSaver {
  id = 'plasma';
  name = 'Plasma';
  category = 'classic' as const;
  protected toneMapping = THREE.NoToneMapping;

  protected build() {
    this.addBackdrop(PLASMA, { uSeed: { value: Math.random() * 40 } });
  }

  protected frame() {}
}

export const plasma = new Plasma();
