# Roll & Rally — 3D Playtest 0.3.0
A fantasy arcade racer for desktop, phones, and tablets.

Play: https://roll-and-rally.anolition.chatgpt.site

## This rebuild
- A cinematic 3D title screen and a dedicated main menu.
- Separate rider profile, racer selection, course selection, settings, instructions, pause, and results screens.
- Four modeled elemental wisps: Ember, Ripple, Zephyr, and Flint.
- Animated spirits, orbiting particles, expressive faces, and modeled rune shield / broom mounts.
- Three selectable procedural 3D circuits: Lanternwood Circuit, Skyfall Ruins, and Cinder Crown.
- Stone roads with curves and elevation, gateways, pine forests, towers, track lanterns, crystals, and fireflies.
- Chase camera, two-lap races, three computer rivals, jumps, drift boosts, Fate dice, spells, hazards, and visible Ward shields.
- Original synthesized menu/race music and gameplay sound effects. The entry click starts audio, as required by browser autoplay restrictions.
- Local rider names, race totals, wins, best time, racer/mount selection, audio settings, and graphics preferences.
- Keyboard and touch controls, pause/restart, automatic pause on lost focus, and a lower graphics setting for mobile.

## Run and build
Requires Node.js 22 or newer.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://localhost:8080. No external CDN assets are needed at runtime.

## Controls
- A/D or arrow keys: steer.
- Shift while steering: charge a drift; release to boost.
- Space: jump.
- E: cast your spell.
- Escape: pause/resume.
- Touch buttons provide the same actions on phones/tablets.

## Source and assets
`src/core.js` owns race simulation. `src/models.js` generates reusable 3D models. `src/scene.js` builds the circuits and renders the chase camera. `src/audio.js` composes the soundtrack with Web Audio. `src/app.js` owns menu navigation and profile/settings state.

The build exports eight racer/mount combinations and five environment assets into `dist/models/*.glb`, suitable for Blender or other glTF-compatible tools. They use the same geometry as the in-game models. The scene animates those generated meshes at runtime.

Three.js is bundled during build; its MIT license is included in `dist/vendor/THREE-LICENSE.txt`.

## Playtest limits
This is solo practice. Profiles are device-local, not authenticated shared accounts. Online room codes, synchronized multiplayer, cross-device saves, bespoke painted textures, recorded music/voices, and further art polish remain future work. WebGL 2 and browser hardware acceleration are required. First-load downloads include the bundled 3D engine.
