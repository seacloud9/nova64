# Cart visual refresh

What changed in the December 2026 refresh, and what would make the biggest
difference next. It is based on photos of 73 carts, taken at their first screen
and again in play, plus phone-sized checks of the 23 carts with the shared start screen.

## Done

- **Start screens.** 23 carts use the shared `nova64.ui.drawTitleScreen()`: big lettering, the live
  scene behind it, a clear prompt and the controls. It adapts to touch, and menu
  rows can be clicked or tapped. See [NOVA64_UI_API.md](./NOVA64_UI_API.md).
- **Touch controls.** Redesigned gamepad and show/hide bar. The picture keeps its
  16:9 shape on phones and tablets.
- **2D colours** now appear as the cart wrote them.
- **HUDs** laid out for half the screen were rebuilt for 640x360, with tappable
  controls: Audio Lab, Input Showcase, Instancing, Particles, Storage Quest.
- **Glow and contrast** toned down wherever text was hard to read.

## Do these first

1. **Extra touch buttons per cart.** The gamepad sends the directions, A
   (Space, Z, Enter), B (X, Escape) and Start. Many carts also use other keys, so
   some features can't be reached on a phone. Let a cart name its extra buttons,
   for example `nova64.input.setTouchButtons([{ key: 'KeyE', label: 'USE' }])`.

   | Key   | Carts that use it                                                                                |
   | ----- | ------------------------------------------------------------------------------------------------ |
   | Q / E | Star Fox, Space Combat, Wing Commander, F-Zero, Breakwater, Minecraft, Voxel Creative and others |
   | R     | Neo-Doom, Space Combat, Minecraft, Game of Life, Storage Quest                                   |
   | C, V  | Wizardry, Nature Explorer, Indie Odyssey, Voxel Creatures, Metaverse                             |
   | T, F  | Minecraft, Voxel Creative, Voxel Terrain, Space Combat                                           |
   | Tab   | Wizardry, Indie Odyssey, NFT Worlds, PBR and Skybox showcases                                    |

2. **Drag to look.** Neo-Doom, Freedoom, Minecraft and the voxel carts are built
   around a mouse. Dragging on the right half of the screen should turn the view.
3. **Bigger small text.** Status lines at 1x (6 px per letter) can't be read on a
   phone. Use 2x for anything the player needs during play.
4. **Kinder openings.** In Neo-Doom and Star Combat a player who does nothing is
   badly hurt within seconds. Give three seconds of safety and start enemies further away.

## Cart by cart

### Action and flight

| Cart             | Suggestion                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| Star Fox Nova 64 | Keep asteroids off the camera path: one can fill the whole view. Add engine trails and a wingman. |
| Star Combat 64   | The enemy ship is dark blue on black: add rim light and engine glow. Ease the first wave.         |
| Space Combat     | Little to see between fights: add a planet, a station and arrows to off-screen enemies.           |
| Wing Commander   | HUD panels overlap. Use one cockpit frame with fixed slots.                                       |
| Space Harrier    | Strong as it is. Add ground shadows and a horizon haze for speed.                                 |
| Neo-Doom         | Enemies need shape and animation, not coloured blocks. Add a muzzle flash and wall lights.        |
| Freedoom         | Light sectors around the player. Show a small face or armour panel on the HUD.                    |
| Cyberpunk City   | Buildings block the chase camera: fade whatever stands between it and the player.                 |
| Space Battle     | Ships read as plain boxes: add windows, engine glow and debris.                                   |
| VR Sword Combat  | Enemies are nearly black on black: add rim light, and trails behind the blade.                    |

### Adventure and platform

| Cart             | Suggestion                                                                              |
| ---------------- | --------------------------------------------------------------------------------------- |
| Wizardry         | Very dark in play: widen the torchlight and frame the party panel.                      |
| Dungeon Delve    | The room fills a third of the screen: move the camera in and light the unexplored edge. |
| Gauntlet 64      | The hero is a small dot: bring the camera down and add a light around the player.       |
| The Verdict      | Move the camera closer, light the clues and give the characters faces.                  |
| Mystical Realm   | Add light shafts and fireflies. The HUD panels could be half the size.                  |
| Super Plumber 64 | Add squash on landing, coin sparkle and shadows under platforms.                        |
| Nature Explorer  | Three separate panels crowd the view: merge them and enlarge the map.                   |
| Storage Quest    | Coins and player are hard to spot on the stone: add outlines or a glow.                 |
| Indie Odyssey    | Portrait text boxes should use a larger font.                                           |

### Worlds and voxels

| Cart                      | Suggestion                                                                      |
| ------------------------- | ------------------------------------------------------------------------------- |
| Minecraft, Voxel Creative | Add corner shading between blocks, moving water and a larger hotbar for thumbs. |
| Voxel Creatures           | Opens on an empty plain: start facing a group of creatures.                     |
| Voxel Terrain             | Add a slow day and night cycle, so the demo changes while you watch.            |
| NFT Worlds                | Add trees and water by biome. Large plain slopes look unfinished.               |

### Demos and tools

| Cart                 | Suggestion                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------- |
| HYPE demo            | Text is tiny and the objects are lost in a dark hall: enlarge both.                       |
| HUD demo             | Labels are too small on phones: use the 2x font.                                          |
| Multiplayer Lobby    | One dot in the dark. Add a floor, player avatars and a clear "waiting for players" state. |
| TV demo              | The set is a silhouette until the video plays: show a test card and light the room.       |
| Blend Aurora         | The lower half is black: reflect the lights in water.                                     |
| Audio Lab            | Show each sound source as a pulsing ring, so you can see what you hear.                   |
| PBR Showcase         | Captions wash out over the bright room: put them on a dark panel.                         |
| Model and Vox Viewer | Drag to turn, pinch to zoom.                                                              |
| Generative Art       | The flow field starts too faint: thicken the lines and fill the screen sooner.            |
| Hello World          | It is many people's first cart: put the title in the shared lettering.                    |
| Particle Fireworks   | Bigger bursts, more than one at a time, over a skyline.                                   |
| AR Hands, VR demo    | Show an illustration of what to do when there is no camera or headset.                    |

## For every new cart

- Prompt with SPACE, not START: in the web player START restarts the cart.
- Text over a 3D scene needs a dark panel behind it.
- Set the bloom threshold to about 0.85 when there is a sky, or the clouds glow white.
- 2D shapes replace what is under them; they don't blend. Fade by drawing darker colours.
- Check the start screen at 844x390 and 390x844 before shipping.
