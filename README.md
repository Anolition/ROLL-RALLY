# Roll & Rally — Weather, Drift & Folklore 0.8.0

Play: https://roll-and-rally.anolition.chatgpt.site

## 0.4 pass
- Manual acceleration, coasting, braking and reverse with keyboard or touch input.
- Sliding drift mechanics: speed gate, turn entry, countersteering, curve-only charge, tiered release boosts, wall failures and cooldown.
- Eight modeled wisps with distinct elemental shapes, details, handling, acceleration and grip.
- Device-local cosmetic wardrobe: crowns, wizard hats, antler charms, gold/silver/copper trim, and three particle trails. All are free for this playtest and do not modify stats.
- Numbered 3D D20 dice tumble above riders, settle toward the camera, and reveal the spell after the animation.
- Target cycling, visible lock marker, traveling Magic Missiles, delayed impact, cast gestures, spell pulses, Ward shields, drift lean and boost exhaust.
- Four separate 1.51–1.78 km route layouts, each with two laps, named sections, narrow bridges, ramps, boost pads and themed obstacles.
- Lanternwood switchbacks / mill bridge / log tunnel; Skyfall climbs / pillars / floating ruins; Cinder volcanic hairpins / lava pools; new Frostveil ice cave / frozen lake / low-grip descent.
- Four original synthesized upbeat race arrangements at 148–164 BPM, layered percussion and bass, plus distinct tones for every spell.
- Clearer back buttons, return to title, and a confirmation before abandoning a race.

## Controls
| Action | Keyboard | Alternative |
|---|---|---|
| Accelerate | W | Up / numpad 8 |
| Brake, then reverse | S | Down / numpad 2 |
| Steer | A / D | Left / Right / numpad 4 / 6 |
| Drift | Shift while turning above 38 MPH | Touch DRIFT |
| Jump | Space | Touch JUMP |
| Cast | E | Touch CAST |
| Cycle target | Q / Tab | Touch TARGET |
| Pause/resume | Escape | Pause button |

Enter a bend at speed, press Shift while turning, and keep holding the direction you want to travel through the slide. Drift charge builds while you hold the slide in that direction. Release Shift after charging to boost. Holding drift on a straight or running into the shoulder will not reward a boost.

Magic Missile keeps its spell if no rider is in range. Q selects a rider within 110 m; casting launches a traveling projectile. Other spells retain their area, self, or dropped-hazard behavior.

## Build and run
Requires Node.js 22 or newer.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://localhost:8080. Runtime assets are bundled locally, with no CDN dependency. The build exports 32 racer/mount GLB combinations and seven environment models into `dist/models/`.

## Architecture
`src/core.js`: distance-sampled authored routes, driving physics, outcomes and race state.
`src/models.js`: 3D wisps, cosmetics, mounts and reusable scenery.
`src/dice.js`: numbered D20 atlas and face orientation.
`src/scene.js`: world generation, chase camera, dice rolls and visual effects.
`src/audio.js`: original Web Audio arrangements and spell sounds.
`src/app.js`: menus, inputs, local profile/settings/wardrobe and HUD.

## Playtest boundaries
Still solo with simulated opponents. Names, cosmetics and results are local to the device; shared accounts and networked rooms are not implemented. The models, textures, animations and soundtrack are procedural. Handling and physical-device performance need further player testing. WebGL 2 is required. Three.js is MIT-licensed; its license is bundled.


### 0.5 — Little spirits, larger world
Fixed chase-camera steering directions. Riders use 38% base race scale with individual spirit sizes. The four courses are 45% longer, with 18–64m of elevation variation, grounded roadside villages / castle approaches, a gradient sky dome and footprint-based road clearance for scenery. Bots anticipate bends and avoid hazards. Collected Fate dice disappear for everyone; untargeted missiles fire and consume normally.

Four mounts include the translucent rune shield, detailed broom, physical bulwark surfing shield and woven carpet. Customize headwear metal separately from mount trim, trail geometry and D20 palettes. Faces and hat heights are fitted per spirit. Weathered parchment menus, differentiated course arrangements, special natural-one/twenty stingers and a synthesized goat-horn-style starting call.

Validation: automated game simulation, menu integration, Three.js geometry and camera projection. Rendering, audio audition and handling still need testing on real browsers/devices.


### 0.6 — controls, weather and race HUD
Fixed slide lean to match the actual drift direction and moved the chase camera behind the rider's facing direction through corners. Fate dice now respawn at a random road section after a short cooldown. Four course-specific sky domes, weather and cloud details; more finely tessellated rider models; angled broom straw; distinct grease puddles and rune rod; trick ramps and hoops with airtime boosts; Gerald's animated race-call sprite and a live course minimap. Parchment panels and dark selected states restore menu contrast across full screens.


### 0.7 — direct-control drift and steadier camera
Drifting now follows the direction held during the slide, including an immediate left/right change without countersteering. The chase camera damps both follow position and look direction, averages the road tangent ahead and recenters behind the rider at race start. Course selection uses an elevated map view. Rider surfaces use finer meshes and clearcoat response; Fate D20 palettes show as swatches and preview on the rider, HUD die and cosmetic showcase. Spell casts use a distinct synthesized voice for each D20 result. Drift prompts explain which direction to keep holding.


### 0.8 — the battered field guide
Fixed the live bundle path so publishing runs the local build and ships the complete runtime, including app modules, Three.js and generated models. The loader now reports a recoverable failure instead of hanging forever. Reworked all screens around aged vellum, ink, wax seals, scuffed brass, course-specific plates and more expressive typography. Replaced the lightweight loop with a fuller original score: stronger bass and percussion, bell harmonics, distinct course instruments, tactile drift and pickup sounds, and a more brassy starting horn.
