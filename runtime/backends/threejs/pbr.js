// runtime/api-3d/pbr.js
// Normal maps, PBR roughness/metalness/AO maps, procedural surfaces

import * as THREE from 'three';
import { normalizeColorToHex } from './materials.js';
import { createProceduralSurfaces } from '../../procedural-surfaces.js';
import { logger } from '../../logger.js';

export function pbrModule({ meshes, instancedMeshes, gpu }) {
  const _texLoader = new THREE.TextureLoader();

  // createSphere/createCube return a mesh *proxy* on Three.js, not a number.
  // Looking that object up in the Map never matched, so setPBRProperties,
  // setPBRMaps and setNormalMap silently returned false for cart-created
  // meshes and every "PBR" surface stayed a flat Lambert material.
  function resolveMesh(idOrProxy) {
    if (typeof idOrProxy === 'number') return meshes.get(idOrProxy);
    if (idOrProxy && typeof idOrProxy === 'object') {
      if (typeof idOrProxy.__meshId === 'number') return meshes.get(idOrProxy.__meshId);
      const val = idOrProxy.valueOf?.();
      if (typeof val === 'number') return meshes.get(val);
    }
    return null;
  }

  function loadNormalMap(url) {
    return new Promise((resolve, reject) => {
      _texLoader.load(
        url,
        texture => {
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          resolve(texture);
        },
        undefined,
        err => reject(err)
      );
    });
  }

  function _upgradeToStandard(mesh) {
    if (!mesh?.material) return;
    if (mesh.material.isMeshStandardMaterial) return;
    const old = mesh.material;
    const standard = new THREE.MeshStandardMaterial({
      color: old.color?.clone() ?? new THREE.Color(0xffffff),
      map: old.map ?? null,
      metalness: 0.0,
      roughness: 0.6,
      transparent: old.transparent ?? false,
      opacity: old.opacity ?? 1.0,
    });
    old.dispose();
    mesh.material = standard;
  }

  function setNormalMap(meshId, texture) {
    const mesh = resolveMesh(meshId);
    if (!mesh) return false;
    _upgradeToStandard(mesh);
    mesh.material.normalMap = texture;
    mesh.material.needsUpdate = true;
    return true;
  }

  function setPBRMaps(meshId, maps = {}) {
    const mesh = resolveMesh(meshId);
    if (!mesh) return false;
    _upgradeToStandard(mesh);
    const mat = mesh.material;
    if (maps.normalMap) {
      mat.normalMap = maps.normalMap;
    }
    if (maps.roughnessMap) {
      mat.roughnessMap = maps.roughnessMap;
    }
    if (maps.aoMap) {
      mat.aoMap = maps.aoMap;
    }
    if (maps.metalness !== undefined) mat.metalness = maps.metalness;
    if (maps.roughness !== undefined) mat.roughness = maps.roughness;
    mat.needsUpdate = true;
    return true;
  }

  /**
   * Set PBR properties on a mesh without requiring texture maps. The mesh gets
   * its own MeshPhysicalMaterial (cached materials are shared between meshes),
   * so the change only affects this mesh. Anything not passed keeps the value
   * from the current material.
   *
   * Colours accept hex numbers or rgba8() BigInts.
   *
   * @param {number} meshId - ID returned by createSphere / createCube etc.
   * @param {object} [opts]
   * Core
   * @param {number} [opts.metalness]          0 (dielectric) → 1 (metal)
   * @param {number} [opts.roughness]          0 (mirror) → 1 (fully rough)
   * @param {number} [opts.envMapIntensity]    strength of environment reflections
   * @param {number} [opts.color]              surface colour
   * @param {number} [opts.emissive]           glow colour
   * @param {number} [opts.emissiveIntensity]
   * @param {number} [opts.opacity]            < 1 makes the surface translucent
   * Refraction (glass, gems, liquids)
   * @param {number} [opts.transmission]       0 → 1 light passing through (glass ≈ 1)
   * @param {number} [opts.ior]                index of refraction (water 1.33, glass 1.5, diamond 2.42)
   * @param {number} [opts.thickness]          volume thickness, bends the refraction
   * @param {number} [opts.dispersion]         rainbow fringes from splitting light (0 = none; 3–8 reads well on gems)
   * @param {number} [opts.attenuationColor]   tint picked up travelling through the volume
   * @param {number} [opts.attenuationDistance]
   * Coatings & special surfaces
   * @param {number} [opts.clearcoat]          lacquer layer (car paint ≈ 1)
   * @param {number} [opts.clearcoatRoughness]
   * @param {number} [opts.sheen]              velvet / cloth rim
   * @param {number} [opts.sheenColor]
   * @param {number} [opts.sheenRoughness]
   * @param {number} [opts.iridescence]        thin-film rainbow (soap bubble, oil)
   * @param {number} [opts.iridescenceIOR]
   * @param {number} [opts.anisotropy]         brushed-metal streaks (0 → 1)
   * @param {number} [opts.anisotropyRotation]
   * @param {number} [opts.specularIntensity]
   * @param {number} [opts.specularColor]
   * @returns {boolean} true on success
   */
  function setPBRProperties(meshId, opts = {}) {
    const mesh = resolveMesh(meshId);
    if (!mesh) return false;
    const old = mesh.material || {};
    const clamp01 = (v) => Math.max(0, Math.min(1, Number(v)));
    const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
    const col = (v, fallback) =>
      v !== undefined && v !== null ? new THREE.Color(normalizeColorToHex(v)) : fallback;

    const transmission = clamp01(num(opts.transmission, old.transmission ?? 0));
    const opacity = clamp01(num(opts.opacity, old.opacity ?? 1));
    const mat = new THREE.MeshPhysicalMaterial({
      color: col(opts.color, old.color?.clone() ?? new THREE.Color(0xffffff)),
      map: old.map ?? null,
      normalMap: old.normalMap ?? null,
      metalness: clamp01(num(opts.metalness, old.metalness ?? 0)),
      roughness: clamp01(num(opts.roughness, old.roughness ?? 0.6)),
      envMapIntensity: num(opts.envMapIntensity, old.envMapIntensity ?? 1),
      emissive: col(opts.emissive, old.emissive?.clone() ?? new THREE.Color(0)),
      emissiveIntensity: num(opts.emissiveIntensity, old.emissiveIntensity ?? 0),
      transmission,
      ior: Math.max(1, Math.min(2.333, num(opts.ior, old.ior ?? 1.5))),
      thickness: Math.max(0, num(opts.thickness, old.thickness ?? (transmission > 0 ? 1 : 0))),
      dispersion: Math.max(0, num(opts.dispersion, old.dispersion ?? 0)),
      attenuationColor: col(opts.attenuationColor, old.attenuationColor?.clone() ?? new THREE.Color(0xffffff)),
      attenuationDistance: num(opts.attenuationDistance, old.attenuationDistance ?? Infinity),
      clearcoat: clamp01(num(opts.clearcoat, old.clearcoat ?? 0)),
      clearcoatRoughness: clamp01(num(opts.clearcoatRoughness, old.clearcoatRoughness ?? 0)),
      sheen: clamp01(num(opts.sheen, old.sheen ?? 0)),
      sheenColor: col(opts.sheenColor, old.sheenColor?.clone() ?? new THREE.Color(0xffffff)),
      sheenRoughness: clamp01(num(opts.sheenRoughness, old.sheenRoughness ?? 1)),
      iridescence: clamp01(num(opts.iridescence, old.iridescence ?? 0)),
      iridescenceIOR: num(opts.iridescenceIOR, old.iridescenceIOR ?? 1.3),
      anisotropy: clamp01(num(opts.anisotropy, old.anisotropy ?? 0)),
      anisotropyRotation: num(opts.anisotropyRotation, old.anisotropyRotation ?? 0),
      specularIntensity: num(opts.specularIntensity, old.specularIntensity ?? 1),
      specularColor: col(opts.specularColor, old.specularColor?.clone() ?? new THREE.Color(0xffffff)),
      transparent: opacity < 1 || (old.transparent ?? false),
      opacity,
      side: old.side ?? THREE.FrontSide,
    });
    // The old material may be cached and shared with other meshes; don't dispose it.
    mesh.material = mat;
    mat.needsUpdate = true;
    return true;
  }

  // ── Procedural surfaces ────────────────────────────────────────────────────
  // setSurface(mesh, 'stone', opts) generates seamless albedo / normal /
  // roughness-metalness (and emissive) maps from noise and gives the mesh a
  // PBR material that uses them. Textures and materials are cached, so a
  // hundred cubes with the same surface share one material.
  const _surfaces = createProceduralSurfaces();
  const _surfaceTextures = new Map();
  const _surfaceMaterials = new Map();
  const _warned = new Set();
  const TAU = Math.PI * 2;

  function _surfaceTexture(data, size, srgb) {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.min(8, gpu?.renderer?.capabilities?.getMaxAnisotropy?.() ?? 1);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function _surfaceMaps(preset, opts) {
    const d = _surfaces.describe(preset, opts);
    const key = JSON.stringify([
      preset,
      String(d.color),
      d.roughness,
      d.metalness,
      d.bump,
      d.seed,
      d.size,
      d.emissive === null ? null : String(d.emissive),
      opts.veinColor === undefined ? null : String(opts.veinColor),
    ]);
    let maps = _surfaceTextures.get(key);
    if (!maps) {
      const g = _surfaces.generate(preset, opts);
      maps = {
        key,
        material: g.material,
        map: _surfaceTexture(g.albedo, g.size, true),
        normalMap: _surfaceTexture(g.normal, g.size, false),
        ormMap: _surfaceTexture(g.orm, g.size, false),
        emissiveMap: g.emissive ? _surfaceTexture(g.emissive, g.size, false) : null,
      };
      _surfaceTextures.set(key, maps);
    }
    return maps;
  }

  const PHYSICAL_KEYS = ['clearcoat', 'sheen', 'transmission', 'iridescence', 'anisotropy'];

  function _surfaceMaterial(maps, opts) {
    const d = maps.material;
    const physical = d.clearcoat > 0 || d.sheen > 0 || PHYSICAL_KEYS.some(k => opts[k] > 0);
    const opacity = typeof opts.opacity === 'number' ? Math.max(0, Math.min(1, opts.opacity)) : 1;
    const key = JSON.stringify([
      maps.key,
      physical,
      d.emissiveIntensity,
      d.clearcoat,
      d.clearcoatRoughness,
      d.sheen,
      opts.sheenColor === undefined ? null : String(opts.sheenColor),
      opts.transmission ?? 0,
      opts.ior ?? 1.5,
      opts.thickness ?? 0,
      opts.iridescence ?? 0,
      opts.anisotropy ?? 0,
      opts.envMapIntensity ?? 1,
      opacity,
      !!opts.flatShading,
      !!opts.doubleSided,
    ]);
    let mat = _surfaceMaterials.get(key);
    if (mat) return mat;
    const params = {
      color: 0xffffff,
      map: maps.map,
      normalMap: maps.normalMap,
      roughnessMap: maps.ormMap,
      metalnessMap: maps.ormMap,
      roughness: 1,
      metalness: 1,
      envMapIntensity: typeof opts.envMapIntensity === 'number' ? opts.envMapIntensity : 1,
      transparent: opacity < 1,
      opacity,
      flatShading: !!opts.flatShading,
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (d.emissive !== null && d.emissive !== undefined) {
      params.emissive = new THREE.Color(normalizeColorToHex(d.emissive));
      params.emissiveIntensity = d.emissiveIntensity;
      if (maps.emissiveMap) params.emissiveMap = maps.emissiveMap;
    }
    if (physical) {
      Object.assign(params, {
        clearcoat: d.clearcoat,
        clearcoatRoughness: d.clearcoatRoughness,
        sheen: d.sheen,
        sheenColor: new THREE.Color(normalizeColorToHex(opts.sheenColor ?? d.color)),
        sheenRoughness: 0.5,
        transmission: opts.transmission ?? 0,
        ior: opts.ior ?? 1.5,
        thickness: opts.thickness ?? (opts.transmission > 0 ? 1 : 0),
        iridescence: opts.iridescence ?? 0,
        anisotropy: opts.anisotropy ?? 0,
      });
    }
    mat = physical ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
    // Shared by every mesh with this surface: destroyMesh must not dispose it
    // (clearScene frees the cache instead).
    mat.userData.nova64Shared = true;
    _surfaceMaterials.set(key, mat);
    return mat;
  }

  // Lay the mesh's UVs out in world units so one texture tile covers `scale`
  // units on every face, whatever the mesh's size. Boxes (and displaced
  // meshes) get a box projection; round shapes keep their own UV layout with a
  // whole number of repeats around the seam so the tiling stays continuous.
  function _fitSurfaceUVs(object, scale) {
    const geo = object.geometry;
    const pos = geo?.attributes?.position;
    const uv = geo?.attributes?.uv;
    if (!pos || !uv) return;
    const s = object.isInstancedMesh ? { x: 1, y: 1, z: 1 } : object.scale;
    const fit = `${scale}|${s.x}|${s.y}|${s.z}`;
    if (geo.userData.nova64SurfaceUV === fit) return;
    const base = geo.userData.nova64BaseUV ?? (geo.userData.nova64BaseUV = Float32Array.from(uv.array));
    const nrm = geo.attributes.normal;
    const P = geo.parameters ?? {};
    const out = uv.array;
    const n = pos.count;
    if (geo.type === 'BoxGeometry' || geo.userData.nova64BoxUV || !nrm) {
      for (let i = 0; i < n; i++) {
        const x = pos.getX(i) * s.x;
        const y = pos.getY(i) * s.y;
        const z = pos.getZ(i) * s.z;
        const ax = nrm ? Math.abs(nrm.getX(i)) : 0;
        const ay = nrm ? Math.abs(nrm.getY(i)) : 1;
        const az = nrm ? Math.abs(nrm.getZ(i)) : 0;
        let u;
        let v;
        if (ax >= ay && ax >= az) {
          u = z;
          v = y;
        } else if (ay >= az) {
          u = x;
          v = z;
        } else {
          u = x;
          v = y;
        }
        out[i * 2] = u / scale;
        out[i * 2 + 1] = v / scale;
      }
    } else {
      const sr = Math.max(s.x, s.z);
      const around = r => Math.max(1, Math.round((TAU * r * sr) / scale));
      let ru = 1;
      let rv = 1;
      let cap = 0; // cylinders/cones: repeat for the flat end caps
      switch (geo.type) {
        case 'PlaneGeometry':
          ru = (P.width * s.x) / scale;
          rv = (P.height * s.y) / scale;
          break;
        case 'SphereGeometry':
          ru = around(P.radius);
          rv = Math.max(1, Math.round((Math.PI * P.radius * s.y) / scale));
          break;
        case 'CylinderGeometry':
        case 'ConeGeometry': {
          const r =
            geo.type === 'ConeGeometry' ? P.radius : Math.max(P.radiusTop ?? 0, P.radiusBottom ?? 0);
          ru = around(r);
          rv = (P.height * s.y) / scale;
          cap = (2 * r * sr) / scale;
          break;
        }
        case 'TorusGeometry':
          ru = around(P.radius);
          rv = Math.max(1, Math.round((TAU * P.tube * sr) / scale));
          break;
        case 'CapsuleGeometry':
          ru = around(P.radius);
          rv = (((P.height ?? P.length ?? 1) + 2 * P.radius) * s.y) / scale;
          break;
        default: {
          geo.computeBoundingBox?.();
          const b = geo.boundingBox;
          if (b) {
            ru = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / scale;
            rv = (b.max.y - b.min.y) / scale;
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const isCap = cap > 0 && nrm && Math.abs(nrm.getY(i)) > 0.999;
        out[i * 2] = base[i * 2] * (isCap ? cap : ru);
        out[i * 2 + 1] = base[i * 2 + 1] * (isCap ? cap : rv);
      }
    }
    uv.needsUpdate = true;
    geo.userData.nova64SurfaceUV = fit;
  }

  function _warnOnce(key, msg) {
    if (_warned.has(key)) return;
    _warned.add(key);
    logger.warn(msg);
  }

  /**
   * Give a mesh a procedural PBR surface: noise-generated albedo, normal,
   * roughness/metalness and (for glowing presets) emissive maps.
   *
   * @param {number|object} meshId  mesh from createCube/createSphere/…, or an
   *                                instanced-mesh id with { instanced: true }
   * @param {string} preset         one of getSurfacePresets(): stone, rock,
   *   cobblestone, concrete, brick, tiles, marble, wood, metal, scratched,
   *   rust, hull, hex, circuit, carbon, plastic, fabric, sand, dirt, grass,
   *   snow, ice, crystal, lava, asphalt
   * @param {object} [opts]
   * @param {number} [opts.color]      main colour (hex or rgba8); defaults per preset
   * @param {number} [opts.scale]      world units covered by one texture tile
   * @param {number} [opts.roughness]  base roughness (the map varies around it)
   * @param {number} [opts.metalness]
   * @param {number} [opts.bump]       normal-map strength (0 = flat)
   * @param {number} [opts.seed]       noise seed; change it for variation
   * @param {number} [opts.size]       texture resolution (default 256)
   * @param {number} [opts.emissive]   glow colour; lights up the preset's glow
   *                                   mask (lava cracks, circuit traces, hex seams)
   * @param {number} [opts.emissiveIntensity]
   * Also: opacity, envMapIntensity, flatShading, doubleSided, veinColor
   * (marble), and the physical layers clearcoat, clearcoatRoughness, sheen,
   * sheenColor, transmission, ior, thickness, iridescence, anisotropy.
   * @returns {boolean} true on success
   */
  function setSurface(meshId, preset, opts = {}) {
    if (!_surfaces.describe(preset)) {
      _warnOnce(
        `preset:${preset}`,
        `setSurface: unknown preset "${preset}" (try: ${_surfaces.presetNames().join(', ')})`
      );
      return false;
    }
    const target = opts.instanced ? instancedMeshes?.get(meshId)?.mesh : resolveMesh(meshId);
    if (!target) return false;
    const root = target.__threeObject ?? target;
    const maps = _surfaceMaps(preset, opts);
    const mat = _surfaceMaterial(maps, opts);
    const scale = maps.material.scale;
    const apply = obj => {
      if (!obj.isMesh) return;
      _fitSurfaceUVs(obj, scale);
      obj.material = mat;
      // The material is shared through the surface cache: let setMeshColor /
      // setMeshEmissive / setMeshOpacity clone it before changing one mesh.
      obj.__nova64OwnMaterial = false;
    };
    if (root.isMesh) apply(root);
    else root.traverse?.(apply);
    return true;
  }

  function getSurfacePresets() {
    return _surfaces.presetNames();
  }

  /**
   * Push a mesh's vertices in or out with 3D noise — rocks and asteroids from
   * spheres, terrain from a subdivided plane (createPlane(…, { segments })).
   * Vertices that share a position move together, so seams never crack.
   *
   * @param {number|object} meshId
   * @param {object|function} [opts]  options, or fn(x, y, z) → offset in
   *   local units, for when gameplay needs the same height function
   * @param {number} [opts.amount=0.3]     largest offset, local units
   * @param {number} [opts.frequency=1]    noise features per local unit
   * @param {number} [opts.octaves=4]
   * @param {number} [opts.seed=1]
   * @param {boolean} [opts.ridged=false]  sharp crests instead of rolling bumps
   * @param {string} [opts.axis]           'y' / 'z' to move along one local
   *   axis (heightfields) instead of along the surface normal
   * @returns {boolean}
   */
  function displaceMesh(meshId, opts = {}) {
    const target = resolveMesh(meshId);
    if (!target) return false;
    const obj = target.__threeObject ?? target;
    const geo = obj.geometry;
    const pos = geo?.attributes?.position;
    if (!pos) return false;
    const fn = typeof opts === 'function' ? opts : null;
    const o = fn ? {} : opts;
    const amount = o.amount ?? 0.3;
    const freq = o.frequency ?? 1;
    const octaves = o.octaves ?? 4;
    const seed = o.seed ?? 1;
    const ridged = !!o.ridged;
    const axis = o.axis === 'y' ? 1 : o.axis === 'z' ? 2 : o.axis === 'x' ? 0 : -1;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    const n = pos.count;
    const keyOf = i =>
      `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    const groups = new Map();
    const keys = new Array(n);
    for (let i = 0; i < n; i++) {
      const k = keyOf(i);
      keys[i] = k;
      let g = groups.get(k);
      if (!g) {
        g = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i), nx: 0, ny: 0, nz: 0, d: 0 };
        groups.set(k, g);
      }
      g.nx += nrm.getX(i);
      g.ny += nrm.getY(i);
      g.nz += nrm.getZ(i);
    }
    for (const g of groups.values()) {
      const l = Math.hypot(g.nx, g.ny, g.nz) || 1;
      g.nx /= l;
      g.ny /= l;
      g.nz /= l;
      g.d = fn
        ? Number(fn(g.x, g.y, g.z)) || 0
        : amount * _surfaces.noise3(g.x * freq, g.y * freq, g.z * freq, seed, octaves, ridged);
    }
    for (let i = 0; i < n; i++) {
      const g = groups.get(keys[i]);
      if (axis === 0) pos.setX(i, g.x + g.d);
      else if (axis === 1) pos.setY(i, g.y + g.d);
      else if (axis === 2) pos.setZ(i, g.z + g.d);
      else pos.setXYZ(i, g.x + g.nx * g.d, g.y + g.ny * g.d, g.z + g.nz * g.d);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // Average the recomputed normals across split vertices (sphere seams,
    // poles, box edges) so the lighting has no visible seam either.
    const sum = new Map();
    for (let i = 0; i < n; i++) {
      const s = sum.get(keys[i]) ?? { x: 0, y: 0, z: 0 };
      s.x += nrm.getX(i);
      s.y += nrm.getY(i);
      s.z += nrm.getZ(i);
      sum.set(keys[i], s);
    }
    for (let i = 0; i < n; i++) {
      const s = sum.get(keys[i]);
      const l = Math.hypot(s.x, s.y, s.z) || 1;
      nrm.setXYZ(i, s.x / l, s.y / l, s.z / l);
    }
    nrm.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    // Displaced shapes have stretched native UVs; project surfaces instead.
    if (axis < 0) geo.userData.nova64BoxUV = true;
    delete geo.userData.nova64SurfaceUV;
    return true;
  }

  /**
   * Material for plain primitives created from now on: 'standard' (PBR, lit
   * by the HDR environment) or 'lambert' (flat palette colours, the default).
   * Resets to 'lambert' when the next cart loads.
   * @param {'standard'|'pbr'|'lambert'} [type='standard']
   * @param {{roughness?: number, metalness?: number}} [opts]
   */
  function setDefaultMaterial(type = 'standard', opts = {}) {
    return gpu?.setDefaultMaterial ? gpu.setDefaultMaterial(type, opts) : false;
  }

  function _clearSurfaceCache() {
    for (const mat of _surfaceMaterials.values()) mat.dispose();
    for (const maps of _surfaceTextures.values()) {
      maps.map.dispose();
      maps.normalMap.dispose();
      maps.ormMap.dispose();
      maps.emissiveMap?.dispose();
    }
    _surfaceMaterials.clear();
    _surfaceTextures.clear();
  }

  return {
    loadNormalMap,
    setNormalMap,
    setPBRMaps,
    setPBRProperties,
    setSurface,
    getSurfacePresets,
    displaceMesh,
    setDefaultMaterial,
    _clearSurfaceCache,
  };
}
