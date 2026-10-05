# Roll & Rally — 0.3 visual and gameplay design

The Arcane Grand Prix is a warm, storybook fantasy rally: tiny elemental spirits racing past pine forests, amber lanterns, worn stone, blue crystals and distant towers. The presentation uses restrained brass borders, cream serif titles, deep green menu surfaces and large, clear choices.

## Navigation
Title / music entry → main menu → racer and mount selection → course selection → race → results.
The main menu also opens the device-local rider ledger, settings and controls. Escape pauses gameplay. Visibility/focus loss pauses the race and releases controls.

## Models and world
Four procedural 3D spirits use distinct shapes: a flame, a droplet, a wind spirit with orbit rings, and a faceted stone spirit. Each has eyes, a small smile, floating hands and animated motes. Mounts are a hexagonal runic shield or a wooden broom. Shared geometry is exported into GLB model assets during build.

Curved, elevated circuits are generated from track coordinates. Road geometry, shoulders, lanterns, dice and hazards use the same coordinate frame as the race simulation. Forests use instanced meshes; environment modules include gateways, crystals, pines, towers and lanterns. Course variants change palette, elevation and environment details.

## Racing
Two laps with auto-forward movement. Racer stats affect handling, saves and spell power. Holding drift during steering charges a release boost. Shoulders slow the rider. Jumping and Ward can avoid hazards. Fate dice award tiered items including critical surges and wild magic. AI riders remain simulated practice opponents.

## Sound
An original Web Audio arrangement layers plucked arpeggios, flute-like melody, softened string-like tones, low notes and room reverb. Racing adds faster timing and percussion. Pickup, cast, hit, jump and finish cues are synthesized. A user gesture is required to begin audio.

## Current boundaries
The local ledger is not an authenticated account. Multiplayer is not implemented. The GLB assets are original procedural models, not hand-sculpted production art. Recorded audio, detailed textures and authored course routes can replace these foundations in later passes.
