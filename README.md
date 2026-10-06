# Roll & Rally — The World Beyond the Rail 0.9.0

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


### 0.9 — the world beyond the rail
Course select is now a live flyover: the selected circuit is framed from above with a glowing route, travelling comet and start marker; cards sit in a compact strip at the bottom and START RACE is always on screen (also on phones). New `src/world.js` adds a painted shader sky per course (sun glow, clouds, stars, Frostveil aurora), three hazed mountain ranges, one landmark per course (Lanternwood's Elder Oak and hill keep, Skyfall's floating islands over a cloud sea, Cinder Crown's smoking volcano, Frostveil's ice spires), floating motes and roadside grass/ash/ice detail. New `src/fx.js` adds elemental ribbon trails, blue/gold/arcane drift sparks, landing dust and squash, pickup/hit/boost bursts and peripheral speed lines. High graphics adds half-resolution bloom (Performance mode skips it). Shadows follow the player around the whole lap. Racer select frames the wisp in the open half of the screen. Fixed Skyfall's upside-down "islands" planted beside the road, set castle bulwarks back from the track, shrank the roll-reveal D20 so it no longer blocks the road, and fixed unreadable racer description text.

**CSS note:** `styles.css` contains many stacked override layers from earlier passes. The `/* 0.9 COURSE SELECT — final authority */` block at the end owns the course screen — edit it there rather than appending another layer.

**Debug:** `__RALLY__.scene.snapCamera = true` in the console snaps every camera instantly (useful for screenshots/tests).

### 0.9 audio — the tavern band
`src/audio.js` was rewritten. Still fully synthesized (no samples), but with instrument models instead of raw oscillators: bowed fiddle with vibrato and bow hiss, breathy flute, Karplus-Strong plucked lute/harp, FM celesta and bells, string pads, a formant choir, a hurdy-gurdy drone, brass, and a folk/rock kit (kick, snare, bodhrán, taiko, tambourine, sleigh bells, anvil). Hall reverb, ping-pong delay on the lead, kick-ducked pads, and a master chain with DC blocking, glue compression and a limiter.

Each course has its own key, mode and two 8-bar progressions — Lanternwood D dorian reel, Skyfall A lydian, Cinder Crown D harmonic minor, Frostveil F♯ aeolian — and a composed melody in an Intro → A → A′ → B → A″ form with fills and cymbal swells. The last lap speeds the song up 7% with a brass sting and extra percussion. Pausing muffles the race music rather than switching songs.

Race sound reacts to play: wind rush and an element-pitched "magic hum" follow speed, drift sizzle brightens with charge, and blue/gold/arcane tier chimes ring as it builds. Boost whoosh, landing thump, countdown beats, dice rattle on pickup, a fanfare on a natural 20, a sad trombone on a natural 1, and a distinct sound design per spell. Each course has an ambient bed (birdsong, forge crackle, wind and ice chimes).

Performance graphics mode also lightens the band (no choir, doublings or ambience). Mix levels were balanced from rendered stems, and `RallyAudio.renderPreview(OfflineAudioContext, {course, seconds})` renders any track offline for auditioning.

## 0.10 — the Lucky Lum (ground-up rebuild)
- **New wisps** (`src/wisps.js`, written from scratch): glowing spirit shader, Rayman-style floating mitten hands and shoes, cartoon faces placed on the body surface (Rime has a face again), and a signature silhouette per element: flame tongues, water crest and bubbles, wind spiral tail, mossy rock plates, ice crown, storm-cloud puffs with lightning horns, leaf ears and flower, shadow ghost with crescent horns. Idle personalities: dance, sleep, juggle, chat, sit, cheer, wave. New mounts: painted rune shield, straw broom, heraldic kite-shield board, rippling woven carpet.
- **Tavern hub** (`src/tavern.js`): the game starts in the Lucky Lum tavern with all eight wisps hanging out. Your pick hops onto the rune stage with its mount; the old one takes its spot.
- **Gerald** (`src/gerald.js`): a chest-up model for a gilded oval portrait. He talks with a moving jaw, brows and gestures, and blows a ram's horn on GO.
- **UI** rewritten from scratch (`index.html`, `styles.css`, `app.js`): chunky Rayman-meets-D&D style, with bundled OFL fonts (Grenze Gotisch, Fredoka) in `src/fonts`.
- **Fixes:** plain hops no longer grant a boost (only ramps and trick gates do); the mute button now silences reverb tails too; the race camera is closer (3.9 m behind instead of 5.8 m).
- **GO call:** a synthesized ram's horn (shofar).

## 0.11 — places worth racing through
- **Set pieces** (`src/setpieces.js`) you ride *through*, anchored to stretches of each lap:
  - **Lanternwood:** the Lanternwatch Keep (gatehouse, curtain walls, a vaulted great hall with chandeliers, a bannered courtyard, an inner gate) and a waterfall grotto you ride straight through.
  - **Skyfall:** now genuinely in the sky. A marble sky-road with balustrades over a cloud sea, carried on floating islands; the Starfall Cascade pours through the road; the Ruined Observatory has a spinning brass orrery overhead; Cloudspire Gate spires mark the start.
  - **Cinder Crown:** an underground lava cavern with lava channels, stalactites and glowing crystals; a lavafall and lava lake at Caldera Crossing; smoking foundry chimneys at the start.
  - **Frostveil:** a translucent crystal ice cave with icicles, a frozen cascade with an ice arch over the road, and Mirror Lake.
- **Taller world:** each course is ringed by tall cliffs, basalt columns, snowy peaks or floating spires.
- **Road surfaces** change by section: flagstones, marble with gold inlay, glowing basalt, polished ice.
- **Fixes:** wisp seams (lathe normals were split at the seam, and the wobble opened the crack); eyes sit proud of the body; the title logo outline sits behind the letters; drift sparks are bigger and denser, with a tier-coloured glow under the mount.

## 0.12 — Gorrak's counter
- **Coins:** each race pays by finishing place (60 / 40 / 25 / 15), plus 20 for a new course best. The balance shows in the top bar.
- **Gorrak** (`src/gorrak.js`), the orc bartender, polishes mugs behind the bar and runs the shop. The wardrobe is now his counter: owned items equip with a tap, others show a price and buy with coins. Your wisp hops onto the bar to model purchases. He talks in a gruff babble voice.
- **Victory crown:** an animated golden laurel crown, unlocked by your first win (it can't be bought). During races, a floating golden crown marks whoever is in the lead.
- **New cosmetics:** 9 hats (victory crown, flower crown, toadstool cap, jester cap, top hat, corsair tricorn, raider helm, knight helm, saint's halo), plus new metals, trims, dice and trails (ember wake, void smoke, rainbow-cycling prism).
- **Signature mounts:** one per wisp, offered only to that wisp (★ in the picker):
  - Ember: cinder skillet
  - Ripple: tidecaller shell
  - Zephyr: pocket cloud
  - Flint: delver's minecart
  - Rime: hoarfrost sled
  - Volt: tesla coilboard
  - Briar: elder leaf
  - Nyx: crescent moon
- **Tavern ambience:** murmuring patrons, clinking mugs and a crackling fire in every tavern screen. Gerald also gets a wobbly wizard babble when he speaks.
