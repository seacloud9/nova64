# 🎮 Nova64 Ultimate 3D Fantasy Console API

## 🌟 **Revolutionary 3D Graphics System**

Nova64 delivers **spectacular Nintendo 64/PlayStation-style 3D graphics** with modern performance, featuring advanced materials, cinematic lighting, and 100% test coverage (35/35 tests passing).

### 🚀 **What's New in v0.2.5**

- **New Primitives**: `createCone`, `createCapsule`, `createTorus` — expands the primitive library to 7 shapes
- **PBR Material Control**: `setPBRProperties(meshId, {metalness, roughness, envMapIntensity})` — tune materials at runtime
- **Image Skybox + IBL**: `createImageSkybox([6 urls])` — cube-map backgrounds with image-based lighting
- **Gradient & Solid Skyboxes**: `createGradientSkybox(top, bottom)`, `createSolidSkybox(color)`
- **Skybox Animation API**: `setSkyboxSpeed()`, `enableSkyboxAutoAnimate()`, `disableSkyboxAutoAnimate()`
- **`removeMesh` Alias**: `removeMesh()` is now identical to `destroyMesh()` — both work
- **Cylinder Fixed**: `createCylinder()` now correctly produces a cylinder, not a box

### ✨ **Key Features**

- **🚀 Three.js Integration**: Hardware-accelerated 3D rendering with WebGL2
- **🎨 Advanced Materials**: Holographic, metallic, emissive, and animated surfaces
- **💡 Cinematic Lighting**: Multi-layered ambient, directional, and point lighting
- **🌫️ Atmospheric Effects**: Dynamic fog, volumetric lighting, particle systems
- **📐 High-Quality Shadows**: 4K shadow maps with soft shadow filtering
- **🎪 Post-Processing**: ACES tone mapping, bloom effects, motion blur

## 🏗️ **Progressive Enhancement Architecture**

Nova64's intelligent renderer system ensures maximum compatibility:

1. **🎯 Three.js** (Ultimate) - Complete 3D fantasy console with advanced effects
2. **⚡ WebGL2** (Enhanced) - High-performance 2D with shader effects and tone mapping
3. **🖼️ Canvas2D** (Compatible) - Universal 2D fallback for any device

**🔧 Renderer Control**: Use control panel dropdown or `localStorage.setItem('nova64-render-mode', 'threejs')`

## 🎯 **Complete 3D API Reference** (35+ Functions)

### 🎨 **Advanced Object Creation**

#### `createCube(size, color, position, options?)` / `createCube(width, height, depth, color, position, options?)` ⭐

Creates a cube or rectangular box mesh.

- `size` (number): Cube side length (default: 1)
- `width`, `height`, `depth` (number): Box dimensions when using the rectangular signature
- `color` (hex): Colour, e.g. `0xff4488`
- `position` (array): `[x, y, z]` world position (default: `[0, 0, 0]`)
- `options` (object): Material options — see Material Options table
- **Returns**: mesh ID (number)

```javascript
// Basic cube
const box = createCube(2, 0xff4488, [0, 1, 0]);

// Rectangular box
const wall = createCube(8, 3, 0.5, 0x666688, [0, 1.5, -4]);

// Holographic cube
const holoCube = createCube(1.5, 0x00ff88, [3, 1, -3], {
  material: 'holographic',
  emissive: 0x004400,
  metalness: 0.8,
  roughness: 0.2,
});
```

#### `createSphere(radius, color, position, options?)` ⭐

Creates a sphere mesh.

- `radius` (number): Sphere radius (default: 1)
- `color` (hex): Colour
- `position` (array): `[x, y, z]`
- `options` (object): Material options; also accepts `segments` (default: 8)
- **Returns**: mesh ID (number)

```javascript
// Metallic planet
const planet = createSphere(2, 0x4488ff, [0, 2, -8], {
  material: 'metallic',
  metalness: 0.9,
  roughness: 0.1,
});

// Low-poly N64 orb
const orb = createSphere(0.8, 0xffff00, [-4, 1, -5], {
  material: 'emissive',
  segments: 8,
});
```

#### `createPlane(width, height, color, position, options?)` ⭐

Creates a flat plane — ground, walls, ceilings.

- `width, height` (numbers): Plane dimensions
- `color` (hex): Colour
- `position` (array): `[x, y, z]`
- `options` (object): Material options
- **Returns**: mesh ID (number)

```javascript
// Ground plane
const ground = createPlane(100, 100, 0x228b22, [0, 0, 0]);

// Holographic wall
const wall = createPlane(8, 6, 0x00ffff, [5, 3, -10], {
  material: 'holographic',
  transparent: true,
  opacity: 0.7,
});
```

#### `loadModel(url, position, scale)` (async)

Loads GLTF/GLB 3D models with automatic N64-style material conversion.

- `url` (string): Path to .gltf or .glb file
- `position` (array): [x, y, z] position (default: [0, 0, 0])
- `scale` (number): Uniform scale factor (default: 1)
- Returns: Promise resolving to mesh ID

```js
const spaceship = await loadModel('/assets/ship.glb', [0, 0, 0], 0.5);
```

### Object Manipulation

#### `setPosition(meshId, x, y, z)`

Sets absolute position of a 3D object.

```js
nova64.scene.setPosition(cube, 5, 2, -3);
```

#### `setRotation(meshId, x, y, z)`

Sets absolute rotation in radians.

```js
nova64.scene.setRotation(cube, 0, Math.PI / 4, 0); // 45° Y rotation
```

#### `setScale(meshId, x, y, z)` or `setScale(meshId, uniform)`

Sets object scale. Use single number for uniform scaling.

```js
nova64.scene.setScale(cube, 2); // Double size uniformly
nova64.scene.setScale(cube, 1, 2, 1); // Stretch vertically only
```

#### `rotateMesh(meshId, x, y, z)`

Rotates by the specified amounts (additive).

```js
// Spin cube each frame
nova64.scene.rotateMesh(cube, 0, dt, 0);
```

#### `moveMesh(meshId, x, y, z)`

Moves by the specified offset (additive).

```js
nova64.scene.moveMesh(cube, 0, Math.sin(time) * dt, 0); // Bob up and down
```

#### `destroyMesh(meshId)`

Removes object from scene and frees memory.

```js
nova64.scene.destroyMesh(cube);
```

### Camera Controls

#### `setCameraPosition(x, y, z)`

Sets camera position in world space.

```js
nova64.camera.setCameraPosition(0, 5, 10); // Behind and above origin
```

#### `setCameraTarget(x, y, z)`

Sets what the camera looks at.

```js
nova64.camera.setCameraTarget(0, 0, 0); // Look at origin
```

#### `setCameraFOV(degrees)`

Sets field of view angle.

```js
nova64.camera.setCameraFOV(75); // Wide angle view
```

### Scene Effects

#### `setFog(color, near, far)`

Adds atmospheric fog for depth perception.

- `color` (hex): Fog color as 0xRRGGBB
- `near` (number): Distance where fog starts
- `far` (number): Distance where fog is fully opaque

```js
nova64.light.setFog(0x003366, 10, 50); // Blue distance fog
```

#### `setLightDirection(x, y, z)`

Places the main directional light at (x, y, z), shining toward the origin. Only the
direction matters: the vector is normalised so the shadow camera always covers the
scene. Keep `y` positive. A negative `y` lights every mesh from underneath, so tops
go dark and floors look black.

```js
nova64.light.setLightDirection(1, 1, 0.5); // Light from upper-right
```

#### `setDefaultMaterial(type, options?)`

Choose the material that meshes get when a create call doesn't name one. The
default is `'lambert'` (flat, ignores sky reflections). `'standard'` (or `'pbr'`)
gives every unspecified mesh a physically based material that picks up
image-based lighting from the sky.

- `options.roughness` (default 0.55), `options.metalness` (default 0)
- Call it before creating meshes; existing meshes keep their material
- Reset to `'lambert'` on every cart load

```js
nova64.scene.setDefaultMaterial?.('standard', { roughness: 0.45 });
```

Three.js only; Babylon.js returns `false` and Godot ignores it (both already
use PBR materials).

#### `enablePixelation(factor)`

Applies N64-style pixelation effect.

- `factor` (number): Pixelation intensity (1 = none, 2+ = pixelated)

```js
nova64.fx.enablePixelation(2); // Double-pixel rendering
```

#### `enableDithering(enabled)`

Toggles color dithering for authentic retro look.

```js
nova64.fx.enableDithering(true);
```

### Procedural Surfaces

#### `setSurface(meshId, preset, options?)`

Give a mesh a physically based material whose albedo, normal, roughness/metalness
and (for glowing presets) emissive maps are generated from seamless noise when the
cart loads. No image files are needed.

- `preset`: `stone`, `rock`, `cobblestone`, `concrete`, `brick`, `tiles`, `marble`,
  `wood`, `metal`, `scratched`, `rust`, `hull`, `hex`, `circuit`, `carbon`,
  `plastic`, `fabric`, `sand`, `dirt`, `grass`, `snow`, `ice`, `crystal`, `lava`,
  `asphalt` (also `getSurfacePresets()`)
- `options.color`: main colour; each preset has its own default
- `options.scale`: world units covered by one texture tile. UVs are laid out in
  world units, so a long wall and a small crate get the same texel density
- `options.roughness`, `options.metalness`: base values; the maps vary around them
- `options.bump`: normal-map strength (0 = flat)
- `options.seed`: change it for a different pattern
- `options.emissive`, `options.emissiveIntensity`: light the preset's glow mask
  (lava cracks, circuit traces, hex seams, crystal edges)
- `options.instanced: true`: target an id from `createInstancedMesh`
- Also `opacity`, `envMapIntensity`, `flatShading`, `doubleSided`, `veinColor`
  (marble) and the physical layers `clearcoat`, `sheen`, `transmission`, `ior`,
  `iridescence`, `anisotropy`

Meshes with the same preset and options share one material and one set of
textures. Each surface takes roughly 10–40 ms to generate at the default 256×256.

```js
const wall = nova64.scene.createCube(8, 3, 0.4, 0x9c4a30, [0, 1.5, -4]);
nova64.scene.setSurface?.(wall, 'brick', { color: 0x9c4a30, scale: 2 });

const floor = nova64.scene.createPlane(40, 40, 0x7d7770, [0, 0, 0]);
nova64.scene.setRotation(floor, -Math.PI / 2, 0, 0);
nova64.scene.setSurface?.(floor, 'cobblestone', { scale: 3 });

const core = nova64.scene.createSphere(1, 0x2a211e, [0, 2, 0], 48);
nova64.scene.setSurface?.(core, 'lava', { emissiveIntensity: 3 });
```

Surfaces need an environment to reflect: any sky (`createSkyPreset`,
`createGradientSkybox`, `createSpaceSkybox`, `createHDRSkybox`) bakes one.

Call `setSurface` after `setScale`: box UVs are laid out from the mesh's scale at
the time of the call. Avoid it on meshes that each get a unique colour or scale
(game-of-life cells, randomly sized debris): every distinct option set generates
its own textures. Keep the options fixed and let the per-mesh colour vary instead.

Backends: full texture maps on Three.js. Babylon.js and Godot apply the preset's
colour, roughness, metalness and glow as plain PBR values. The RetroArch core has
no `setSurface` yet, so call it as `setSurface?.(…)` and create the mesh in the
colour you want there.

#### `displaceMesh(meshId, options | fn)`

Move vertices with 3D noise: boulders and asteroids from spheres, terrain from a
subdivided plane. Vertices that share a position move together, so seams don't
crack, and normals are recomputed smoothly.

- `options.amount`: largest offset in local units (default 0.3)
- `options.frequency`: noise features per local unit (default 1)
- `options.octaves` (default 4), `options.seed`, `options.ridged` (sharp crests)
- `options.axis`: `'x'`, `'y'` or `'z'` to move along one local axis (heightfields)
  instead of along the surface normal
- Or pass `fn(x, y, z) => offset` (local coordinates) to use your own height
  function, for example the one your gameplay also samples

```js
const rock = nova64.scene.createSphere(1.5, 0x7a6d60, [4, 1, 0], 48);
nova64.scene.displaceMesh?.(rock, { amount: 0.5, frequency: 0.7, octaves: 5 });
nova64.scene.setSurface?.(rock, 'rock');

// nova64.scene.createPlane(…, { segments }) subdivides; planes lie in local XY, so heights go on z.
const land = nova64.scene.createPlane(100, 100, 0x4f7d33, [0, 0, 0], { segments: 128 });
nova64.scene.setRotation(land, -Math.PI / 2, 0, 0);
nova64.scene.displaceMesh?.(land, { amount: 6, frequency: 0.04, ridged: true, axis: 'z' });
nova64.scene.setSurface?.(land, 'grass', { scale: 5 });
```

Three.js only for now; other backends return `false` and leave the mesh as is.

### HDR Skies

#### `createHDRSkybox(url, options?)` (async)

Load an equirectangular `.hdr` as the background and as the scene's image-based
lighting. Returns a promise, so give it a fallback for hosts without HDR support:

```js
const sky = nova64.light.createHDRSkybox?.('/assets/sky/hdr/venice_sunset_1k.hdr', {
  sunLight: true,
});
if (sky?.catch) sky.catch(() => nova64.light.createGradientSkybox?.(0x3a4a7a, 0xf4a060));
else nova64.light.createGradientSkybox?.(0x3a4a7a, 0xf4a060);
nova64.fx.setToneMapping?.('aces', 1);
```

- `options.intensity`: scales both the visible sky and its lighting (default 1)
- `options.rotation`: turn the sky around the Y axis (radians)
- `options.blur`: 0–1 background blur, useful for studio HDRs
- `options.sunLight: true`: aim the main light at the HDR's brightest point (the
  sun), kept above the horizon. Skip it if the cart moves the light every frame
  or replaces it with `setDirectionalLight`

While an HDR is up the hemisphere fill light is dimmed, because the sky already
lights the scene. Calling any other sky function, or loading another HDR, cancels
an HDR that is still downloading.

Bundled skies live in `public/assets/sky/hdr/` (see `CREDITS.md` there): daylight
(`kloofendal_48d_partly_cloudy_puresky_1k`, `syferfontein_0d_clear_puresky_1k`,
`kloofendal_misty_morning_puresky_1k`, `overcast_soil_puresky_1k`,
`kloppenheim_06_puresky_1k`, `wasteland_clouds_puresky_1k`), sunsets
(`belfast_sunset_puresky_1k`, `industrial_sunset_puresky_1k`, `venice_sunset_1k`,
`qwantani_dusk_2_puresky_1k`), night (`qwantani_night_puresky_1k`,
`kloppenheim_02_puresky_1k`, `kloppenheim_07_puresky_1k`, `satara_night_no_lamps_1k`,
`rooftop_night_1k`, `shanghai_bund_1k`), studios (`studio_small_09_1k`,
`neon_photostudio_1k`) and three generated nebulae (`nova64_space_deep_2k`,
`nova64_space_violet_2k`, `nova64_space_ember_2k`, made by
`scripts/gen-space-hdr.mjs`).

**Tuning.** Photo HDRs are exposure-normalised: a night sky is about as bright on
average as a noon sky. Set the mood with `intensity`:

| Sky                 | `intensity`                              | Bloom threshold |
| ------------------- | ---------------------------------------- | --------------- |
| Daylight / overcast | 0.8–1                                    | 2.5–4           |
| Sunset / dusk       | 0.5–0.8                                  | 1.5–3           |
| Night photo skies   | 0.15–0.4 (`satara_night_no_lamps` 1–1.5) | 0.7–1.2         |
| Generated nebulae   | 0.8–1.2                                  | 0.8–1.4         |

Bloom runs on linear HDR values before tone mapping, so its threshold is in
linear units. With a bright sky behind the scene, a threshold below 1 blooms the
whole sky into a white haze. Match `setFog`'s colour to the sky's horizon so
distant geometry melts into it.

### Advanced Features

#### `raycastFromCamera(x, y)`

Cast a ray from camera through screen coordinates for object picking.

- Returns: `{ meshId, point, distance }` or `null`

```js
const hit = raycastFromCamera(mouseX, mouseY);
if (hit) {
  console.log(`Clicked object ${hit.meshId} at distance ${hit.distance}`);
}
```

#### `get3DStats()`

Returns rendering performance statistics.

```js
const stats = get3DStats();
console.log(`Triangles: ${stats.render.triangles}, Calls: ${stats.render.calls}`);
```

#### Direct Three.js Access

For advanced users who need full Three.js control:

```js
const scene = getScene();
const camera = getCamera();
const renderer = getRenderer();
const mesh = getMesh(meshId);
```

## N64-Style Best Practices

### Geometry

- Keep polygon counts low (< 1000 tri per object)
- Use `segments` parameter on spheres (6-12 recommended)
- Prefer simple, angular shapes over smooth curves

### Materials

- Use flat, saturated colors
- Avoid complex textures
- Embrace vertex lighting over per-pixel

### Performance

- Batch similar objects when possible
- Use fog to hide distant detail
- Keep scene complexity moderate (< 50 active objects)

### Aesthetic

- Use pixelation factor 1.5-2.0 for authentic feel
- Enable dithering for color banding
- Limit color palette for true retro look

## Example Cart Structure

```js
let objects = [];
let time = 0;

export async function init() {
  // Setup scene
  nova64.camera.setCameraPosition(0, 5, 10);
  nova64.light.setFog(0x001122, 10, 30);
  nova64.fx.enablePixelation(1.5);

  // Create objects
  objects.push(createCube(1, 0xff0000, [0, 0, 0]));

  // Load models if needed
  const model = await loadModel('/assets/ship.glb');
  objects.push(model);
}

export function update(dt) {
  time += dt;

  // Animate objects
  objects.forEach((obj, i) => {
    nova64.scene.rotateMesh(obj, 0, dt, 0);
  });

  // Move camera
  const camX = Math.cos(time * 0.5) * 10;
  const camZ = Math.sin(time * 0.5) * 10;
  nova64.camera.setCameraPosition(camX, 5, camZ);
  nova64.camera.setCameraTarget(0, 0, 0);
}

export function draw() {
  nova64.draw.cls(); // Clear 2D overlay
  // 3D renders automatically

  // Add 2D HUD elements
  nova64.draw.print('3D Scene Active', 8, 8, rgba8(255, 255, 255, 255));
  nova64.draw.print(`Objects: ${objects.length}`, 8, 24, rgba8(200, 200, 200, 255));
}
```

## Migration from 2D

Existing 2D carts continue to work unchanged. To add 3D elements:

1. Initialize 3D scene in `init()`
2. Create/animate 3D objects in `update()`
3. Use `draw()` for 2D overlay elements
4. 3D rendering happens automatically between `update()` and `draw()`

The 2D framebuffer becomes a transparent overlay rendered on top of the 3D scene, perfect for HUD elements, text, and UI.
