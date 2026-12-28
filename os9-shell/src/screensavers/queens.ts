// Queens 3D: eight queens looking for a square where none can take another.
import * as THREE from 'three';
import { ThreeSaver, between, paintTexture, softDot } from './stage';

const N = 8;
const TILE = 1;
const DUST = 220;
const CELEBRATION = 9;

const ROOM = `
  vec3 paint(vec2 uv, vec2 p) {
    float t = uTime * 0.05;
    vec3 colour = mix(vec3(0.004, 0.004, 0.012), vec3(0.03, 0.022, 0.07), smoothstep(1.5, 0.0, length(p - vec2(0.0, 0.25))));
    colour += vec3(0.09, 0.03, 0.12) * exp(-length(p - vec2(-1.1 + 0.3 * sin(t), 0.5)) * 1.7);
    colour += vec3(0.015, 0.06, 0.12) * exp(-length(p - vec2(1.2, 0.3 + 0.3 * cos(t))) * 1.6);
    return colour;
  }`;

/** Half the outline of a chess queen, from the base up. */
const PROFILE: [number, number][] = [
  [0, 0], [0.36, 0], [0.38, 0.04], [0.37, 0.1], [0.31, 0.13], [0.31, 0.17], [0.33, 0.2], [0.29, 0.25], [0.2, 0.33], [0.145, 0.48], [0.12, 0.68],
  [0.115, 0.86], [0.2, 0.9], [0.205, 0.94], [0.14, 0.97], [0.165, 1.02], [0.17, 1.05], [0.135, 1.08], [0.16, 1.18], [0.235, 1.32], [0.2, 1.33], [0.15, 1.28], [0, 1.27],
];

const centre = (n: number) => (n - (N - 1) / 2) * TILE;

class Queens3D extends ThreeSaver {
  id = 'queens';
  name = 'Queens 3D';
  category = 'gl' as const;
  protected fov = 32;
  protected glow = { strength: 0.35, radius: 0.6, threshold: 0.9 };

  // Solver: each row tries its columns in its own random order, so every solution differs.
  private order: number[][] = [];
  private tried: number[] = [];
  private placed: number[] = [];
  private row = 0;
  private steps = 0;
  private wait = 0;
  private solvedAt = -1;

  private queens: { real: THREE.Group; mirror: THREE.Group; material: THREE.MeshPhysicalMaterial; x: number; lift: number }[] = [];
  private beams: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private lamps!: THREE.InstancedMesh;
  private heat: THREE.Color[] = [];
  private spot!: THREE.SpotLight;

  protected build() {
    this.queens = [];
    this.beams = [];
    this.heat = Array.from({ length: N * N }, () => new THREE.Color(0, 0, 0));
    this.addBackdrop(ROOM);
    this.addStudio('#0c0c16', [
      { colour: '#ffffff', power: 9, size: [6, 2], at: [0, 8, 2] },
      { colour: '#fff1dc', power: 6, size: [1, 9], at: [-7, 3, 5] },
      { colour: '#dfe8ff', power: 5, size: [1, 9], at: [7, 3, 4] },
      { colour: '#b45cff', power: 4, size: [4, 5], at: [-8, 2, -5] },
      { colour: '#2fb8ff', power: 4, size: [4, 5], at: [8, 2, -5] },
    ]);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.spot = new THREE.SpotLight('#fff2de', 260, 40, 0.5, 0.7);
    this.spot.position.set(4, 12, 5);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0008;
    this.scene.add(this.spot);

    this.buildBoard();
    this.buildQueens();
    this.buildDust();
    this.reset();
  }

  private buildBoard() {
    // Slightly see-through lacquer over mirrored pieces gives a true reflection.
    const tile = new THREE.BoxGeometry(TILE * 0.965, 0.16, TILE * 0.965);
    for (const dark of [true, false]) {
      const veins = paintTexture(512, 512, (ctx) => {
        ctx.fillStyle = dark ? '#0b0b13' : '#6f6b80';
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 26; i++) {
          ctx.strokeStyle = `rgba(${dark ? '150,130,220' : '255,250,255'},${between(0.05, 0.28)})`;
          ctx.lineWidth = between(0.6, 3);
          ctx.beginPath();
          let [x, y] = [Math.random() * 512, Math.random() * 512];
          ctx.moveTo(x, y);
          for (let k = 0; k < 9; k++) ctx.lineTo((x += between(-20, 70)), (y += between(-50, 60)));
          ctx.stroke();
        }
      });
      const material = new THREE.MeshPhysicalMaterial({ map: veins, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: dark ? 0.7 : 0.84, envMapIntensity: 0.55 });
      const cells = Array.from({ length: N * N }, (_, i) => i).filter((i) => ((i % N) + Math.floor(i / N)) % 2 === (dark ? 1 : 0));
      const mesh = new THREE.InstancedMesh(tile, material, cells.length);
      cells.forEach((i, k) => mesh.setMatrixAt(k, new THREE.Matrix4().makeRotationY((Math.floor(Math.random() * 4) * Math.PI) / 2).setPosition(centre(i % N), -0.08, centre(Math.floor(i / N)))));
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    const gold = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.22 });
    const half = (N * TILE) / 2;
    // The plinth also hides the mirrored pieces from anywhere but above.
    const plinth = new THREE.MeshPhysicalMaterial({ color: '#0a0a12', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.5 });
    for (let i = 0; i < 4; i++) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(N * TILE + 0.36, 0.26, 0.16), gold);
      rail.rotation.y = (i * Math.PI) / 2;
      rail.position.set(Math.sin(rail.rotation.y) * (half + 0.1), -0.1, Math.cos(rail.rotation.y) * (half + 0.1));
      const side = new THREE.Mesh(new THREE.BoxGeometry(N * TILE + 0.3, 2.2, 0.1), plinth);
      side.rotation.y = rail.rotation.y;
      side.position.set(rail.position.x, -1.3, rail.position.z);
      this.scene.add(rail, side);
    }

    // Light from inside the squares: blue while trying, red under attack, gold when solved.
    this.lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(TILE * 0.93, TILE * 0.93).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N * N);
    this.heat.forEach((colour, i) => {
      this.lamps.setMatrixAt(i, new THREE.Matrix4().setPosition(centre(i % N), 0.006, centre(Math.floor(i / N))));
      this.lamps.setColorAt(i, colour);
    });
    this.scene.add(this.lamps);
  }

  private buildQueens() {
    const body = new THREE.LatheGeometry(new THREE.SplineCurve(PROFILE.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(90), 48);
    const ball = new THREE.SphereGeometry(1, 20, 16);
    for (let i = 0; i < N; i++) {
      const material = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.13, clearcoat: 1, transparent: true });
      const real = new THREE.Group();
      const stem = new THREE.Mesh(body, material);
      const orb = new THREE.Mesh(ball, material);
      orb.scale.setScalar(0.085);
      orb.position.y = 1.4;
      real.add(stem, orb);
      for (let k = 0; k < 9; k++) {
        const pearl = new THREE.Mesh(ball, material);
        pearl.scale.setScalar(0.042);
        pearl.position.set(Math.cos((k / 9) * Math.PI * 2) * 0.222, 1.345, Math.sin((k / 9) * Math.PI * 2) * 0.222);
        real.add(pearl);
      }
      real.children.forEach((child) => (child.castShadow = true));
      const mirror = real.clone();
      mirror.children.forEach((child) => (child.castShadow = false));
      mirror.scale.y = -1;
      this.scene.add(real, mirror);
      this.queens.push({ real, mirror, material, x: 0, lift: 1 });

      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2450').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      beam.visible = false;
      this.scene.add(beam);
      this.beams.push(beam);
    }
  }

  private buildDust() {
    const spots = Array.from({ length: DUST * 3 }, (_, i) => (i % 3 === 1 ? between(0, 6) : between(-7, 7)));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    this.scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ map: softDot(), color: '#8f86c8', size: 0.045, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
  }

  protected layout() {
    // Portrait screens need to stand further back to fit the board.
    this.camera.userData.distance = 15.2 * Math.max(1, 1.25 / this.aspect.value);
  }

  private reset() {
    this.order = Array.from({ length: N }, () => Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5));
    this.tried = Array(N).fill(0);
    this.placed = [];
    this.row = this.steps = 0;
    this.wait = 0.8;
    this.solvedAt = -1;
    this.queens.forEach((q, i) => {
      q.x = centre(this.order[i][0]);
      q.lift = 1;
    });
  }

  private attackers(row: number, column: number): number[] {
    return this.placed.flatMap((c, r) => (c === column || Math.abs(c - column) === row - r ? [r] : []));
  }

  /** One move of the search. Returns the pause before the next one. */
  private step(): number {
    this.steps++;
    if (this.tried[this.row] >= N) {
      // Nowhere left in this row: go back and move the queen before it.
      this.tried[this.row] = 0;
      this.row--;
      this.placed.pop();
      this.tried[this.row]++;
      return 0.3;
    }
    const column = this.order[this.row][this.tried[this.row]];
    if (this.attackers(this.row, column).length) {
      this.tried[this.row]++;
    } else {
      this.placed.push(column);
      this.row++;
      if (this.row === N) this.solvedAt = this.clock.value;
    }
    // Unhurried at first, then brisker, so a long search still ends.
    return Math.max(0.16, 0.62 - this.steps * 0.008);
  }

  protected frame(dt: number) {
    const time = this.clock.value;
    const solved = this.solvedAt >= 0;
    const since = solved ? time - this.solvedAt : 0;
    if (solved) {
      if (since > CELEBRATION) this.reset();
    } else if ((this.wait -= dt) <= 0) {
      this.wait = this.step();
    }

    const trying = !solved && this.row < N && this.tried[this.row] < N ? this.order[this.row][this.tried[this.row]] : -1;
    const threats = trying >= 0 ? this.attackers(this.row, trying) : [];
    const ease = 1 - Math.exp(-dt * 11);
    const leaving = solved ? THREE.MathUtils.smoothstep(since, CELEBRATION - 1.6, CELEBRATION) : 0;

    this.queens.forEach((q, r) => {
      const isPlaced = r < this.placed.length;
      const isTrying = r === this.row && trying >= 0;
      if (isPlaced) q.x += (centre(this.placed[r]) - q.x) * ease;
      else if (isTrying) q.x += (centre(trying) - q.x) * ease;
      const rest = isPlaced ? 0 : isTrying ? 0.5 : 1.6;
      q.lift += (rest - q.lift) * (1 - Math.exp(-dt * 8));
      const hop = solved ? Math.max(0, Math.sin(since * 3.2 - r * 0.55)) * 0.28 * Math.min(1, since) : 0;
      const y = q.lift + hop + leaving * 1.4;
      const opacity = (isPlaced ? 1 : isTrying ? 0.75 : 0) * (1 - leaving);
      q.material.opacity += (opacity - q.material.opacity) * ease;
      q.material.color.lerp(new THREE.Color(solved ? '#ffc94d' : isTrying ? (threats.length ? '#ff5d78' : '#8fd0ff') : '#dfe1ec'), ease);
      for (const [group, side] of [[q.real, 1], [q.mirror, -1]] as const) {
        group.visible = q.material.opacity > 0.02;
        group.position.set(q.x, y * side - (side < 0 ? 0.02 : 0), centre(r));
        group.rotation.y = time * 0.3 + r + (solved ? since * 1.5 : 0);
      }
    });

    this.beams.forEach((beam, i) => {
      beam.visible = i < threats.length;
      if (!beam.visible) return;
      const a = new THREE.Vector3(this.queens[this.row].x, 0.62, centre(this.row));
      const b = new THREE.Vector3(this.queens[threats[i]].x, 0.62, centre(threats[i]));
      beam.position.lerpVectors(a, b, 0.5);
      beam.lookAt(b);
      beam.scale.z = a.distanceTo(b);
    });

    const target = new THREE.Color();
    this.heat.forEach((colour, i) => {
      const [c, r] = [i % N, Math.floor(i / N)];
      target.setRGB(0, 0, 0);
      if (solved) {
        const wave = Math.sin(Math.hypot(c - 3.5, r - 3.5) * 1.5 - since * 3.4);
        target.set('#ffb52e').multiplyScalar(Math.max(0, wave) ** 3 * 0.75 * (1 - leaving));
      } else if (r === this.row && c === trying) {
        target.set(threats.length ? '#ff2450' : '#3aa0ff').multiplyScalar(0.95);
      } else if (threats.some((t) => r === t && c === this.placed[t])) {
        target.set('#ff2450').multiplyScalar(0.6);
      } else if (r === this.row) {
        target.set('#2f6bff').multiplyScalar(0.07);
      }
      colour.lerp(target, 1 - Math.exp(-dt * 9));
      this.lamps.setColorAt(i, colour);
    });
    this.lamps.instanceColor!.needsUpdate = true;

    const angle = time * 0.09;
    const distance = this.camera.userData.distance as number;
    const pitch = 0.56 + Math.sin(time * 0.13) * 0.1;
    this.camera.position.set(Math.sin(angle) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(angle) * Math.cos(pitch) * distance);
    this.camera.lookAt(0, -0.25, 0);
    this.spot.position.set(Math.sin(angle + 0.7) * 6, 12, Math.cos(angle + 0.7) * 6);
  }
}

export const queens = new Queens3D();
