# Roll & Rally — Handling & Magic Playtest 0.4.0

Play: https://roll-and-rally.anolition.chatgpt.site

## 0.4 pass
- Manual acceleration, coasting, braking and reverse with keyboard or touch input.
- Sliding drift mechanics: speed gate, turn entry, countersteering, curve-only charge, tiered release boosts, wall failures and cooldown.
- Eight modeled wisps with distinct elemental shapes, details, handling, acceleration and grip.
- Device-local cosmetic wardrobe: crowns, wizard hats, antler charms, gold/silver/copper trim, and three particle trails. All are free for this playtest and do not modify stats.
- Numbered 3D D20 dice tumble above riders, settle toward the camera, and reveal the spell after the animation.
- Target cycling, visible lock marker, traveling Magic Missiles, delayed impact, cast gestures, spell pulses, Ward shields, drift lean and boost exhaust.
- Four separate 1.04–1.23 km route layouts, each with two laps, named sections, narrow bridges, ramps, boost pads and themed obstacles.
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

Enter a bend at speed, press Shift while turning, then countersteer to hold the slide. Charge only builds in a bend with the throttle held and enough room from the edges. Release Shift after charging to boost. Holding drift on a straight or running into the shoulder will not reward a boost.

Magic Missile keeps its spell if no rider is in range. Q selects a rider within 110 m; casting launches a traveling projectile. Other spells retain their area, self, or dropped-hazard behavior.

## Build and run
Requires Node.js 22 or newer.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://localhost:8080. Runtime assets are bundled locally, with no CDN dependency. The build exports 16 racer/mount GLB combinations and five environment models into `dist/models/`.

## Architecture
`src/core.js`: distance-sampled authored routes, driving physics, outcomes and race state.
`src/models.js`: 3D wisps, cosmetics, mounts and reusable scenery.
`src/dice.js`: numbered D20 atlas and face orientation.
`src/scene.js`: world generation, chase camera, dice rolls and visual effects.
`src/audio.js`: original Web Audio arrangements and spell sounds.
`src/app.js`: menus, inputs, local profile/settings/wardrobe and HUD.

## Playtest boundaries
Still solo with simulated opponents. Names, cosmetics and results are local to the device; shared accounts and networked rooms are not implemented. The models, textures, animations and soundtrack are procedural. Handling and physical-device performance need further player testing. WebGL 2 is required. Three.js is MIT-licensed; its license is bundled.
