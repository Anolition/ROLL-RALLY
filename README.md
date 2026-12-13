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


## 0.14 — the band gets real instruments
- **Music:** every part is now played by recorded instruments from the FluidR3 soundfont (CC BY 3.0, see `src/audio/CREDITS.txt`), about 2.8 MB, sampled every half-octave. Each course loads only its own band, with synthesis as a fallback until the samples arrive.
  - Tavern: accordion, nylon guitar, fiddle, cello and acoustic bass
  - Lanternwood: fiddle, flute, guitar, strings and cello
  - Skyfall: flute, violin, harp, strings, choir, pizzicato bass and glockenspiel
  - Cinder Crown: cello, French horn, brass, pizzicato strings, choir, taiko and timpani
  - Frostveil: celesta, flute, harp, strings and choir
  - Timing and velocity are humanised, and audio CPU is roughly halved.
  - Audio resumes itself if the phone suspends it, and NaN-guarded inputs keep the graph from going silent.
- **Racing:**
  - Grease and Immovable Rods work: wider footprint, a real DEX save (DC 13 and 15), much bigger slow-down, and grease spins you sideways. They expire after 30 s.
  - D20s respawn at their own home spot, so they no longer stack.
- **Online:**
  - Rooms hold up to 6 riders (humans plus bots), with a 6-lane grid and dynamic minimap dots.
  - The new scrying booth in the tavern shows everyone's wisps seated around a crystal ball, which shows a live flyover of the room's course.
- **Mobile:** analog slide-to-steer on the left, auto-gas, big DRIFT, HOP, CAST and BRAKE buttons on the right, and a compact layout for phones held sideways.
- **World:**
  - Scenery is culled inside castles, caves, falls and lakes.
  - Cave-mouth boulders and ceiling rocks no longer poke through; waterfall and lavafall cliffs moved off the road.
  - Skyfall sits far above a blue void with scattered cloud layers.
  - Flint's moss cap is gone.


## 0.15 — Gerald has opinions
- **Gerald** (`src/lines.js`), the race controller and gambling old wizard with money on Ember, has a large line bank. It covers the intro, his bet on you (or against you), GO, rolls, nat 20s and 1s, every spell, hits, saves, tricks, gold and arcane drifts, taking or losing the lead, last place, the final lap, the finish, and idle chatter. Lines appear in a glanceable **subtitle bar** at the bottom of the screen. Important lines are never cut off by chatter, and roll and save details sit under the quip.
- **Gorrak** uses the same subtitle bar, has new lines, and now polishes the mug with two-bone arm IK: one hand grips it, the rag hand circles inside the rim.
- **Tricks:**
  - Ramps only pay a boost if you trick: hold DRIFT in the air.
  - Trick rings sit over the road at the jump's peak (they used to float off to the side), auto-trick, and pay more.
- **Magic Missile** is a crimson orb with a crackling red lightning bolt trailing it. Online, everyone sees other players' missiles.
- **Waterfalls and lavafalls** flow downward, and the Lanternwood curtain spans the road so you ride through it.
- **Course preview:** the camera is lower and closer with less haze, and the route sketch sits below the top bar.


## 0.16 — smarter rivals, secret paths, phone-first
- **Bots:**
  - They drive a racing line (inside of bends) and drift sharp corners for mini-turbos.
  - They dodge rocks, rods and grease.
  - They roll real Fate dice and cast with intent: missiles at riders ahead, Thunderwave when crowded, traps when tailed, Haste saved for shortcuts.
  - Gentle rubber-banding toward the leading human.
- **Fey Path shortcuts:** one per course (Fey Hollow, Cloudwalk, Magma Vent, Wolf Pass), each a chord across a loop of road found offline.
  - A rune gate at the road edge only opens if you hit it while boosting; otherwise it bounces you.
  - Each path has its own themed look, the terrain is carved beneath it, and riders, camera and online snapshots all follow it.
- **Spells interact:**
  - Enlarge squashes riders you run over, and normal-size riders squash Reduced ones (flattened, slowed, stunned).
  - Ward reflects Magic Missiles back at the caster.
  - Reduce dodges half of all missiles.
  - Thunderwave knocks riders into the air.
- **Map loading:** courses stay built after first use (LRU of 4, or 2 in Performance mode) and are pre-built while the title screen is up. Shaders are precompiled after each build, so picking a map no longer freezes.
- **Mobile:**
  - Safe-area padding clears the notch, Dynamic Island and home indicator.
  - A dedicated layout for very short landscape screens (Safari with its bars showing).
  - Touch HUD: the held spell shows on the CAST button, speed is a small pill above the steering slider, and the spell card is hidden.
  - Installable as a full-screen app: a manifest plus iOS Home Screen support, with a dismissible tip in Safari.
- **Music:**
  - Smooth voice-leading on pads and choir, crossfaded sustains, slurred legato leads.
  - 8-bar dynamic swells and a longer hall reverb.
  - Much lighter kick ducking, so no more pumping.
- **Tavern and lines:** Gorrak's shoulders sit lower and the mug is held above the counter; the booth camera is closer. Gerald has new lines for squashes, reflects, dodges, fey paths, closed gates and bot casts.


## 0.17 — two new lands
- **Glimmerglen Hollow** (The Feywild), a moonlit night course under an aurora:
  - giant glowing mushrooms the whole way round, and a spiraling fairy ring with drifting fairy lights
  - a Moonpetal mushroom arch at the start and a bounce-cap at the trick ring
  - the Hollow Elder: a lantern-lit root tunnel beneath a colossal tree
  - Glimmer Lake, with lily pads and lotuses, under the lily bridge
  - the Moonwell Path shortcut, and towering glowing mushrooms on the horizon
  - music: "Moonpetal Waltz" (E major, celesta, flute, harp, strings, choir)
- **Sunscar Bazaar** (The Gilded Sands), a blazing desert course:
  - an oasis gate with gold-capped obelisks, palms and a pool
  - the Bazaar Run: striped market stalls, bunting and lanterns across the road
  - the Dragon's Ribs: a colossal skeleton with a horned skull and glowing eye sockets, whose rib arches you ride beneath
  - the Tomb of the Sun King: a gold-capped pyramid you dive straight through, with torch-lit, faintly glowing hieroglyph halls
  - a plank bridge over the wadi, mirage dunes, sandstone mesas, and the Smuggler's Run shortcut
  - music: "Sands of the Sun King" (E Phrygian dominant, flute, violin, oud-like guitar, cello drone, taiko)
- **Shader stability:** courses borrow lights from a fixed pool of three instead of adding their own, so the light count never changes and switching maps never recompiles shaders.
- **Tavern:** chatter is about twice as loud with more frequent mug clinks, and there are new tavern posters for both lands.


## 0.18 — ready for new players
- **Gerald's tutorial race:** your first race is a guided run (gas, steer, drift for a boost, grab a Fate die, cast, hop and secret paths).
  - Each step advances when you actually do it.
  - Prompts adapt to touch or keyboard.
  - The field is gentler for the lesson.
  - You can skip it, or replay it from Gerald's rules.
- **Victory podium:** the results screen puts the top three on a 1-2-3 podium on the rune stage, with the winner crowned and confetti falling.
- **Controllers:** standard-mapping gamepads (Xbox, PlayStation, Switch Pro):
  - left stick steers (analog), RT gas (analog), LT/B brake, RB/LB drift
  - A hop, X cast, Y target, Start pause
  - A also starts, enters and retries from menus
- **Touch steering sensitivity** (Gentle / Normal / Sharp) in Camp & sound.
- **Haptic taps** on Android for hits, boosts, tricks and GO.


## 0.19 — new riders, honest jumps, Gerald's Training
- **Five new riders,** each with a trait nobody else has:
  - **Snik** (kobold trapsmith): bigger grease and rods that last almost twice as long.
  - **Pip** (fairy): glides on the way down from hops and ramps, and flutters over grease.
  - **Gloop** (slime): half-length staggers, can't be squashed, fast drift charge.
  - **Lid** (mimic): rolls Fate dice with advantage.
  - **Sizzle** (dragonling): a fire boost off the line and longer drift boosts.
- **New mounts:**
  - signature rides: scrap kart, lunar moth, soap bubble, coin hoard, dragon egg
  - shared rides: flying spellbook, bubbling cauldron, teacup
  - 13 riders and 20 mounts in total; hero cards show each rider's trait, and the tavern has five more hangout spots (one on the chandelier)
- **Gerald's Training** is its own solo race, started from the hub (NEW badge until done). Each step must be completed before the next:
  - gas, steer, drift-boost, grab a die, cast, hop, take a Fey Path
  - it pays 50 coins the first time
  - real races no longer show the tutorial
- **Jumps and tricks:**
  - Ramps only launch riders who are actually on them.
  - Holding drift in the air fires a mid-air "Trick!", and trick rings count straight away.
- **Shortcuts:**
  - The entry zone is generous, and a boost or a charged drift opens the gate.
  - Six glowing chevrons on the road edge lead to every gate.
- **Camera:** it follows harder at speed so it never drifts back, the boost FOV is calmer, and a new **Race camera** setting offers Close, Normal or Far.
- **Settings:** new **Gerald's chatter** (Chatty, Normal, Quiet) and touch steering sensitivity options.
- **World:** the terrain flattens to road height under castles, caves, markets, ribs and the tomb, and dips into basins under lakes and pools. The course preview stops re-rendering shadows, so it runs smoother.
- **Fixes:**
  - Ripple's shell is whole and coral.
  - Volt's coilboard no longer blooms.
  - Gorrak's elbows bend naturally.
  - The synthetic tavern chatter is cut, leaving only a soft fire crackle.


## 0.20 — smoother, sturdier, Marigold
- **Performance:**
  - Static scenery is folded into one mesh per material after each course builds, taking draw calls from 900–1,800 down to 160–380 per course.
  - The 32 dice and the hazards fold into one or two meshes each.
  - Shadow casters dropped by up to 90%.
  - Automatic Performance mode kicks in if a race can't hold about 38 fps.
  - Music schedules 0.45 s ahead, so frame hitches don't make it stutter or drag.
- **Camera:** the look-point now follows as fast as the camera, so it no longer pitches into the ground on boosts or corners.
- **Course preview:** shadows refresh periodically, fixing the blank or black preview.
- **Terrain:** a global clamp keeps the ground beneath the road everywhere.
- **Sunscar:** a smaller tomb and pyramid, so Smuggler's Run is clear; dunes respect their real footprint.
- **Finishing and DNF:**
  - Finished riders keep cruising instead of freezing at the line.
  - 15-second DNF rule: online once another human has finished, solo once every bot is home. DNF pays 5 coins and shows on the results.
- **Creatures and rides:**
  - Gloop floats inside a big soap bubble, with no feet.
  - Lid has no smile and staggered teeth.
  - Snik and Sizzle have no mouths and get clawed hands.
  - Gorrak's eyes sit in front of his brow.
  - The spellbook's stray page is gone.
  - Nyx rides a real extruded crescent moon.
  - Ripple sits in a full clam with a hinged top shell.
- **Marigold**, the barmaid, hosts the scrying booth:
  - She greets you, reacts to host, join, start and leave, and turns away a seventh seat.
  - Your wisp sits at the booth even outside a room, and bots take seats too.
- **Fey Paths:** you can steer left and right within the path, and the offset is synced online.
- **Mobile:**
  - The tutorial card sits on the right, middle.
  - The roster is much smaller on phones.
  - The top bar no longer overflows in full-screen mode.


## 0.21 — one root bug, real traps, Marigold's titles
- **Root-cause fix:** while you were in an online room, every lobby poll (about one a second) rebuilt that room's course in the 3D scene, even during races and course previews. That made the preview snap back to Lanternwood, swapped worlds under races (Frostveil physics in Sunscar scenery), produced the Fey Gate teleport loop, and caused a lot of the lag. The lobby now only builds a course while you're looking at the booth.
- **Traps:** one mesh per trap, removed when the trap is triggered or expires. The old index-matched meshes drifted away from the real hitboxes. Grease and rods now always stagger whoever runs into them, then vanish like bananas.
- **Shortcuts:** each Fey Path can be taken once per lap.
- **Bots:**
  - about 7% faster base pace, and they corner faster
  - rubber-banding up to +16% when far behind you
  - stuck recovery if a bot stalls for 4 s
- **Speed:**
  - All six courses stay cached.
  - Pre-building continues on every tavern screen.
  - The reverb impulse is 2.2 s instead of 3.3 s.
  - The hidden tavern-chatter graph is removed.
  - Audio uses "playback" latency for safer buffers on phones.
  - The tavern has fewer floating motes, and the juggling and tumbling dice are gone.
- **World:** the ground-height function respects the under-road clamp, so scenery near roads no longer floats (Sunscar edges).
- **Tavern:**
  - The fireplace banner text fits.
  - Side benches have back cushions.
  - The booth seats six around the table (no one hides behind the ball).
  - Podium wisps disappear when you leave results.
  - Gorrak has a slimmer torso, so his arms and mug read, plus a gentle sway.
- **Rides:** Ripple's clam is a full 360° shell; Gloop's bubble rides higher.
- **Marigold**, rebuilt as an emo-goth barmaid:
  - taller than the booth, leaning on its backrest, chin in hand, tray balanced in the other
  - striped stockings, plaid skirt, corset waist, a covered band tee
  - side-swept fringe, winged liner, piercings
  - she blows bubble gum and eye-rolls while talking
- **Marigold's Titles:** a new shop (hub, and the booth) of titles shown next to your name in the top bar and online lobbies.
  - Buyable: Dice Goblin, Certified Menace, Lord of Grease, Gerald's Favourite, Tall, Dark & Spooky, Tavern Legend.
  - Earned: Trained by Gerald, Fey Pathfinder, Nat 20 Enjoyer, Grand Champion.
- **Lines:** Marigold is much sassier and jabs at Gerald after races; Gerald is a bit more unhinged.


## 0.22 — baseline performance
Measured on the tavern hub: about 1,700 draws per frame down to about 550.
- **Tavern furniture:** the walls, bar, bottles, tables, booth and posters (≈150 meshes) are folded into 29 (`src/fold.js` `foldStatic`).
- **Characters:** wisps, Gorrak and Marigold fold every part that never moves (`foldRig`).
  - The folder plays each rig through 14 poses, detects anything whose transform or visibility changes, and merges only the rest, each into its nearest moving ancestor.
  - Named or hidden parts are left alone.
  - The 13 tavern wisps drop from 660 meshes to 447 visible; Gorrak drops from 43 to 30.
- **Tavern shadows:** they refresh about 10 times a second instead of every frame. Before, about 930 shadow draws ran every frame.
- **Lights:** the crystal ball's point light is removed, so one less light shades every pixel.
- **Retina screens:** High quality renders at 1.5× instead of 2× on retina displays (44% fewer pixels).
- **Dynamic resolution:** render resolution adapts everywhere (tavern, previews, races) to hold about 50 fps, scaling between 55% and 100%.
- **Course building:** no background building, which froze the tavern for a moment every 1.5 s. Courses build on demand behind a "Painting the track…" card the first time, then switch instantly from the cache.


## 0.23 — Marigold v3, leaving tables cleanly, 4–6 rider races
- **Marigold v3:**
  - taller (about 2.4 m), with long hair down her back, strands over her shoulders, side fringe and purple streak
  - a proper neck under the head, and arms attached at the shoulders
  - a squared upper body with a defined, covered chest in a fitted top; corset belt and choker
  - curvy legs in thigh-high striped stockings, fitted shorts, a flat front-only half apron, and platform boots
- **Tavern:** the hangout spot that stood in front of her moved across the room.
- **Leaving online:** going back from the booth while in a room asks first (Marigold: "Leaving the table? Your party will be dismissed.").
  - Leaving always stops polling and frees your seat.
  - A host leaving closes the table for everyone; the room API gains a `closed` phase and closed rooms refuse joins with 410.
  - Closing the page sends a leave beacon.
- **Offline races:** a 4, 5 or 6 rider picker sits next to Start race. Extra bots are distinct wisps on their own signature mounts.
- **Loading:** a deliberate staged loading bar on the "Painting the track…" card.
- **Course select music:** its own tune, "The Map Room" (F major: flute, violin, harp, strings, choir). Flipping course cards no longer restarts the menu music.
- **Fixes:**
  - The roster's selected orb rises above the bar instead of being clipped.
  - "← Step outside" is at the top of the hub panel.
  - Audio buffers are guarded against zero length.


## 0.24 — the online panel crash, fixed
- **Crash fix:** 0.23's "host closed the table" check read the room before it was defined, so every online-panel refresh crashed. That caused the missing room code, courses, bots and players, and the crash screen on leaving.
  - Verified end to end in a browser: host → code, six courses and bot buttons → Marigold's titles and back (still in the room) → leave through Marigold's prompt → room fully closed → re-host gets a fresh code, with zero page errors.
- **Shops:** Gorrak's or Marigold's shop opened from a party returns to the party.
- **Marigold:**
  - longer arms and fuller thighs
  - hair falls behind her shoulders and the front strands sit outside the chest
  - she leans fully on the booth with her forearm laid along the backrest
  - the tray of drinks is back; it had been merged away with her hand, which is now named so the folder keeps it
- **Tavern:** a neon "Biller High Life" sign above the bar.
- **Debug:** `window.__RALLY__.net` is exposed for debugging.


## 0.25 — outside the Lucky Lum
- **Title screen** (`src/exterior.js`): a low, snowy night shot of the tavern front.
  - timber-and-plaster wall on a stone base, a snow-laden roof with icicles, frosted glowing windows (one with a little "Biller" neon), lanterns either side of an arched plank door
  - the hanging "Lucky Lum" bracket sign sideways to the right of the door, swaying
  - snowy ground with cobbles peeking through at the door, drifts against the wall, and a fence, snow-capped barrels, a lamp post and pines fading into the dark on the right
  - steady snowfall
  - built cheaply: no shadows, static parts merged
- **Transitions:** "Enter the tavern" pushes the camera to the door as it swings open in warm light (1.25 s, real time), then opens the hub. "Step outside" plays it backwards.
- **Outside audio:** the band is heard through the wall (quiet, low-passed at about 520 Hz), over a gusting wind and a faint hiss of snow. Stepping in swells the music back.
- **What's new:** a pill under the top-right buttons (title and hub) opens a short card of headline features. It pulses until you've read it for the current version.


## 0.26 — a real doorway, party etiquette
- **Exterior:** the wall has a real doorway cut through it, framed by stone jambs, an arch and a keystone standing proud of the brick. The beams and stone base stop at the door, and a warm entry room behind it means the door swings into the tavern instead of through the wall.
- **Door animation:** the wait is capped at 1.6 s of wall-clock time (background tabs pause frames), and a screen change during it is respected.
- **Marigold's prompts (one reusable dialog):**
  - leaving the booth
  - **racing solo or training while in a party:** "You'll leave your friends' table if you race alone." (hosts are told their table closes)
  - **host hand-off:** if the host disappears (closes the browser), the new host gets "The table's yours now", with Keep the table or Close it; everyone else hears who's running the table
- **Party panel:** has a Gorrak's counter link, and shops return to the party.
- **Results:** bots that never made it home get a funny DNF once every human is done ("DNF · stopped for snacks"…).
- **Marigold:** her fringe sits in front of the eye it covers, and her forearm rests on top of the booth's backrest.
- **Phones:** no accidental text selection, long-press menus, tap highlights or double-tap zoom.


## 0.27 — Time Trial
- A **Grand Prix | Time Trial** toggle on the course screen.
- **Time Trial:** just you, no Fate dice, one Haste in your pocket.
- **Ghosts:** your best run per course is recorded at about 10 Hz (progress, lane, height, heading and Fey Path state) and replayed as a translucent ghost of the rider you used, with a live "vs ghost ±s" readout.
- **Medals:** Gerald's medal targets per course are Bronze, Silver, Gold and Gerald's Time (derived from course length).
  - The first time you earn each medal pays coins (15 / 30 / 60 / 120); jumping straight to a higher medal pays the lower ones too.
  - Results list each medal's target and whether you earned it.
- **Robustness:**
  - Concurrent loads of the same course are de-duplicated, so the loading card can't get stuck.
  - Every audio call at screen changes and race starts is guarded, so sound can never block play.
  - The synthesized pluck skips any note that would produce a non-finite pitch or rate.
- **SUBMISSION.md:** pitch, how to play, multiplayer steps, features and credits for the challenge entry.


## 0.28 — the band, tricks and tavern touches
- **Music pass (from "MIDI" toward a band):**
  - The synthesized snare, hi-hats, shakers and crash are removed.
  - Races get a soft kick on 1 and 3, a recorded taiko backbeat on 2 and 4, timpani hits on new sections and timpani rolls into them. The menus are drumless.
  - Melodies rest on the last bar of each 4-bar phrase.
  - Guitar and harp strum the chord on the downbeat, then pick eighths instead of 16ths.
  - Bass holds roots (and fifths in races) instead of riffing.
  - Measured result: high-frequency hiss is down 35–60% on race tracks.
- **Tricks:** off a ramp, riders do a full barrel roll, front flip or 360 spin (eased to finish before landing), and bots trick too. The HUD names your trick.
- **Marigold:** her fringe sweeps over one eye only, and her arm rests lower on the booth.
- **Tavern:**
  - The Biller High Life neon moves above the bottle shelves, as tubes only with no backing.
  - New "Bores Banquet" tin sign on the back wall, plus stubby bottles on the bar.
- **Layout:**
  - The hub menu fits short laptop screens (it scrolls instead of hiding behind the taskbar).
  - The duplicate "Step outside" is removed.
  - The What's new pill moves to top center.
  - A broad mobile shrink pass covers panels, the rider card, the top bar and the course-screen controls.
- **Fixes:** the tavern bottle construction (a mesh position can't be reassigned in three.js); preview renders for the course-select tune.


## 0.29 — a fresh soundtrack, a living tavern
- **New soundtrack:** every tune is rewritten with a new songwriter-style composer (`compose2`).
  - Each melody is a singable two-bar motif with long notes and chord tones on strong beats, an answer that holds into a breath bar, the motif restated on the new chord, then a cadence home.
  - New progressions and names for all six courses, the tavern ("A Warm Hearth") and the Map Room.
  - Races sit at 126–144 BPM: upbeat but unhurried.
  - Each place keeps its band.
- **Tavern ambience:** recorded tracks (Pixabay, credited in `src/audio/ambience/CREDITS.txt`).
  - a fire-and-chores bed at 0.42, plus a quieter crowd of laughter and clinks at 0.15
  - each crossfaded into itself every loop (3 s overlap) so there's no seam
  - heard faintly outside, silent in races; it replaces the synthetic crackle
- **Front door:**
  - The rounded top is a proper extruded half-disc sitting exactly on the door, under a stone arch matched to it.
  - The entry's side walls now sit inside the opening (no z-fighting with the wall), and the snow stops at the building with a wooden floor in the entry.
  - A warm light wash plays as you step through.
- **Lounge mode:** ☕ beside the roster hides the menus and frames the whole room; ✕ returns.


## 0.30 — softer leads, clean landings, louder tavern
- **Instruments:**
  - The violin and fiddle leads (sharp attacks, they read as harsh and jumpy) are replaced by FluidR3 **clarinet** (tavern, Map Room, Skyfall and Sunscar B sections) and **recorder** (Lanternwood lead). About 400 KB of samples.
- **Tricks always land upright:** progress is measured against the real time left until touchdown (from height, vertical speed and gravity 24, or 12 for Pip's glide). The simulation shows exactly 360° at touchdown for every jump.
- **Ambience:** raised to 0.95 for the fire bed and 0.40 for the crowd.
- **Music volume:** defaults to 25% for new players. Anyone still on the old 60% default is moved down once.
- **Marigold's voice:** her own, a softer triangle-wave babble, higher, with lazy syllables and a sassy downward drop at the end of each line.
- **Signs:** the Biller neon is a little higher, and Bores Banquet hangs beside it on the left (it was hidden behind the fireplace).


## 0.31 — real music by Ivan Duch
- **Recorded tracks** (`src/audio/music`, credits in `CREDITS.txt` and Settings: "Music by Ivan Duch · ivanduch.com"):
  - "The Crazy Squirrel Tavern" (Dragon Tales 1) plays in the tavern, and muffled through the wall on the title screen.
  - "Discovery" (a 3-minute excerpt, faded out) and "Aegir" (Northlanders) alternate in the Map Room.
  - Races keep the composed score, which follows the course and speeds up on the final lap.
- **Size:** about 5.9 MB in total, down from 35 MB (re-encoded at 112–128 kbps with the embedded album art stripped).
- **Streaming:** tracks stream through `HTMLAudioElement` → `MediaElementSource` → the music bus, never fully decoded into memory (a decoded 3-minute track is about 60 MB of RAM). Volume, the wall muffle and fades all apply.
- **Playback behavior:**
  - The generated score covers until a recording is actually playing, then steps aside while the ambience continues.
  - The music falls back to the generated score if a file can't load.
  - A retry on `canplay` plus a 1.5 s watchdog nudges any stream that stalls at 0:00.
- **Verified in isolation:** tavern → Map Room → race → tavern plays the right track each time, silences the generated score while it plays, and restores it in races.


## 0.32 — race music
- **One recorded song per course,** made with Suno (`RACE_TRACKS` in `audio.js`, credits in `src/audio/music/CREDITS.txt` and Settings):
  - Lanternwood: "Lanternwood Circuit" (weighted 2:1) or its alternate take
  - Skyfall: "Leaping Above Ruins"
  - Cinder Crown: "Forge of Speed"
  - Frostveil: "Magical Drift"
  - Glimmerglen: "Untitled"
  - Sunscar: "Deschase"
- **One song per race:** it's picked once and kept, looping if the race runs long.
- **No double downloads:** race starts debounce two back-to-back requests (mode change, then `newRace`), so 7 races fetch exactly 7 files.
- **Final lap:** the song speeds up to 1.06× with pitch preserved.
- **Pause:** pausing pauses the song.
- **Preparation:** embedded album art stripped, 112 kbps, 0.3 s fade-in and 2.5 s fade-out so the loop is smooth. About 2–3 MB per song, and only the current race's song downloads.
- **Fallback:** the composed score remains the fallback if a song can't load.


## 0.33 — clean music handoffs, gentler ride sounds
- **No old-music pop-ins:**
  - While a recording loads, the composed score stays silent; it only covers if the song fails or takes more than 6 s.
  - A pending race song also holds it back during the 80 ms pick window.
  - Measured result: zero composed notes on entering the tavern, the Map Room, race start, or the return to the tavern.
- **Menu songs resume:** the tavern and Map Room songs stay loaded and paused between visits, so returning picks up exactly where they left off. The tavern song is also warmed into the browser cache while the title screen is up.
- **Ambience:** silent in the Map Room (and in races), and about 20% quieter in the tavern (fire 0.78, crowd 0.32).
- **Ride sound:**
  - Wind is about 3× quieter, and the hum about 4× quieter with its filter capped near 1 kHz (no buzz on boosts).
  - Each of the 20 mounts has its own mix: wind amount and tone, plus hum amount, pitch and brightness (`MOUNT_SOUND`).


## 0.34 — tricks fixed for real, wider Fey Paths, honest bot times
- **Tricks:**
  - Each frame now resets every rotation axis. Pitch was never reset, so a front flip or spin left riders (bots too) tilted half into the ground for the rest of the race.
  - Landing clears the trick state (`trickShown`, `trickAir`, `rampLaunch`), so ordinary hops after a ramp no longer count as tricks.
  - Verified in simulation.
- **Fey Paths:**
  - 4.6 m half-width (from 3.4) and ±3.9 m steering (from ±2.7).
  - Lanterns stand on the path edge instead of floating 0.9 m beyond it, and there are a third fewer of them.
  - The ground is flattened under every path.
- **Offline results:** when you finish, the bots are fast-forwarded for up to 15 s of race time, so close bots post real times and only bots 15 s or more behind get a (joke) DNF. Covered by a new test.
- **Marigold:**
  - Her voice is audible: a sawtooth source like the others, keeping her pitch, pace and sassy drop.
  - Her elbow rests on the booth with her hand in front of her.
  - The lip and brow rings are turned to pass through.
  - A fuller crown and a higher back fall of hair (no bald top).
- **Audio:** the Map Room song fades out in 0.25 s as a race starts.


## 0.35 — Fey Path handling, map notes, hub scroll
- **Fey Paths:**
  - The sideways "centrifugal" push used the *main road's* curvature even while you were on a Fey Path, shoving riders toward one side; it's now off on paths.
  - Lateral slide (including drifts) counts at 60% there, with a gentle re-centering.
  - Measured: about 1 m of hands-off drift across a whole path on Lanternwood and Skyfall, with full reach to the edges when you steer for it.
- **Map Notes:**
  - Press N in a race, or tap 📍 Mark this spot in the pause menu, and type a note.
  - Each note records the course, lap, distance and percentage, section, lane (or Fey Path progress and offset), speed and whether you're airborne.
  - Settings → "Copy map notes" puts them all on the clipboard to paste into a chat.
- **Hub menu:** the slim gold scrollbar now matches the other panels, touch scrolling works on phones, and the scroll area is sized correctly for the 78% phone zoom.


## 0.36 — a fuller Lucky Lum
- **The bar** runs from near the fireplace to the right wall: 9.2 m, with extended back shelves and 26 bottles.
- **Bottles and mugs:** the Bores bottles sit on the counter (they had been placed 2 m in front of it), and mugs and bottles are sprinkled across the tables, stools and bar.
- **Signs:**
  - The low rafter in front of the bar signs is removed, and its wisp now chats on the table beside the other one.
  - Bores Banquet is wider with its tagline fitted, and moves up clear of the bottles.
  - New: Gerald's Odds chalkboard to its left, and a WANTED poster ("whoever ate the dice") on the far-left wall.
- **Walls:** an antler rack, a shelf of tankards and crossed oars dress the left wall. The course posters on the right wall trace each course's real route, with a start dot.
- **Foreground tables:** two, with stools and mugs, frame the lounge view and stay outside the hub and results cameras.
- **Map Notes are developer-only:** they're enabled per device with `?mapnotes=on` (remembered), disabled with `?mapnotes=off`, and hidden and inert for everyone else (covered by a test).


## 0.37 — playtest fixes (online DNF, Fey Paths, minimap, try-on)
- **Online:**
  - Every race message (`s`, `fx`, `rod`, `missile`) is tagged with the race number, and messages from another race are ignored. A peer's stale "finished" state from the last race used to start the next race's 15 s DNF clock immediately.
  - The DNF clock also resets at every race start.
- **Fey Paths:**
  - A 28 m entry window (was 13 m), anywhere on that half of the road (was within about 1 m of the edge), opened by normal speed (≥20) or a boost or drift.
  - No more sideways shove at the gate.
  - Gerald calls each one out about 150 m ahead, naming the side.
- **Obstacles:** break on contact and respawn about 18 s later at a random spot at least 70 m from every rider, with a pop-in. Bots ignore broken ones.
- **Unstick:** a rider pinned on a road edge, nearly stopped while driving, for 0.8 s is eased back onto the road (the Sunscar wall report).
- **Minimap:** the route is drawn from the race's own course at every race start (online races used to show the last-browsed course), and dots use the race's course.
- **Booth:** every booth wisp is re-added if it went missing, so seats never sit empty.
- **Menus:**
  - The hub menu always opens scrolled to the top.
  - Profile, Settings and Rules opened from a party return to the booth.
- **Gorrak's counter:** try before you buy. The first tap previews the item on your rider; the "Buy for ◉ N" button (or a second tap) confirms. Leaving takes it off.
- **Rules:** a "Reading a character sheet" section (DEX, STR, CON, ARC, traits) and the Fey Path rule.


## 0.38 — Fey Path fixes, full booth, bonus points, Gerald (developer-only)
- **Fey Paths:**
  - Steering on a path was drawn mirrored on the four right-side paths (Lanternwood, Skyfall, Cinder Crown, Frostveil): steering right moved you left, which felt like being shoved into the wall. The offset now means "the rider's right" everywhere (core, rider render, chase camera, ghosts); verified on all six.
  - Entry needs a boost or a charged drift again, with the wide 28 m window and no shove.
  - **One Fey Path per rider per race.** Gerald only calls out paths you can still take, and bots obey the same rule.
- **Booth:**
  - The bot seating loop re-checked "seats left" against the list it was filling, so with you plus 5 bots only 3 sat; all six do now.
  - Seats are re-spaced and filled in visibility order, and the booth camera is more head-on, so nobody hides behind the crystal ball or a backrest, and Marigold stays in frame.
- **Stats:** STR now adds acceleration (+3% per point) and CON shortens staggers and grease knockback (−6% per point); before, both were display-only. The eight base wisps (no trait) get a **bonus point** to place in DEX, STR, CON or ARC, shown on the card and applied in every race.
- **Party:**
  - "Change rider ✦" in the party panel opens the roster in a party mode (menu hidden) with "← Back to the table".
  - Shops, profile, settings and rules return to the booth.
- **Shops:** "Take it off" is now a plum button. Marigold's titles ask "Buy … for ◉ N?" before charging.
- **What's new** is trimmed to six current headlines.
- **Black flashes:** dynamic resolution changes far less (down only after two slow 2 s windows, up only after five fast ones and never mid-race, at most once per 8 s); each change resizes the canvas, the likely flash.
- **Gerald (developer-only rider):**
  - in his candy-red hot rod (chrome blower, side pipes, flame decals, fat rear tyres, exhaust fire on boosts, honking his horn)
  - stats +3/+2/+2/+3; House Edge: Fate dice never roll below 10
  - unlocked per device with `?dev=<passphrase>` (only a SHA-256 hash ships; the passphrase is stripped from the address bar); `?dev=off` locks again
  - the name "Anolition" is reserved for the unlocked device, and the unlock also enables Map Notes
  - never used by bots or tavern regulars (`PLAYABLE`)
