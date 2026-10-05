# Roll & Rally — 0.8 design

Preserve the warm Arcane Grand Prix title and green/brass menus. Add specificity through gameplay and model changes rather than recoloring the same track.

## Driving
Riders start at rest. Positive throttle accelerates, releasing it coasts, and negative throttle brakes into reverse. Steering changes visual heading and the lateral travel direction. Each wisp has its own speed, acceleration and grip.

Drift entry needs a turn at speed and a new drift-button press. A short hop initiates the slide. Heading and momentum separate while grip falls; steering in the direction you want to travel manages the slide. Charge requires throttle, same-direction steering, a grounded rider, and margin from the track edge. Release produces a blue/gold/arcane tier boost. The shoulder slows the rider and cancels the slide; a cooldown prevents instant re-entry. The chase camera damps its follow position and look direction independently and aims behind the rider along a short average of the route tangent.

## Routes
Each circuit has its own closed control-point route and measured arc length. Simulation and rendering sample the same distance table. Bridge segments narrow the driveable road, boost pads are lane-specific, ramps launch at speed, and hazards use per-lap visit tracking. Course selection presents the selected circuit from above with the track visible behind its details. No outcomes depend on frame rate.

## Spirits and wardrobe
Fire, water, wind, earth, ice, storm, nature and shadow have distinct geometry and animated elemental details. Cosmetics add visible headwear, mount trim and particle colors without affecting stats. Cosmetic and racer choices persist in the existing local profile.

## Magic
A Fate pickup begins a visible 3D roll above the rider. The held item becomes available only after the roll resolves. The numbered die settles its result face toward the camera. Target selection identifies a nearby rider; a Magic Missile travels to that rider and applies its effect on impact. Self spells use expanding rings and state effects, while cast hands, drift lean and boost exhaust communicate actions.

## Sound and navigation
Each course has a distinct faster melody, harmony and tempo, with percussion and bass. Each spell has a named tone sequence and its own timbre. Back buttons are visible bordered controls. Abandoning a race requires confirmation; Escape pauses instead of leaving the race.

## Boundaries
Single-device profiles and solo racing remain. The curve-following simulation models lateral slides on an authored track rather than a general-purpose vehicle physics engine. Visual and audio presentation still needs real-browser and physical-device playtests.

Race scale: 0.38 × individual spirit size. Right-hand track normal matches chase-camera screen direction. Roadside footprints reject placement against all route segments. Music uses per-course synthesis and a horn-style GO cue.

0.6: Drift presentation follows lateral travel sign. Camera follows rider heading through turns. Pickups globally cool down and respawn at a random lane/section after 5–13 seconds. Air time can be tricked by holding drift in midair; trick gates place repeatable launch ramps/hoops. Race HUD positions announcer at upper left and route radar upper right. Weather is course-keyed for falling snow, ember ash, forest particles, and high cloud cover.


0.8: static publishing must run the app build before packaging, then preserve all generated modules, vendor runtime and models in the archive. The loading screen has a timed recovery state for module failures. Interface treatment uses stained parchment, carved borders, wax marks and course-specific color plates. Audio adds a dynamic-compressed master, richer percussion and bell layers, per-course voices, tactile movement effects and a harmonically richer race call.
