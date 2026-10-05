# Roll & Rally — Prototype 0.2
Fantasy arcade racer prototype for desktop + mobile browsers.

## Current playable slice
- Auto-forward racing feel
- Steering, jump, drift-charge boost
- Touch controls and keyboard controls
- Placeholder Wisp + Rune Shield rendering
- Fate D20 pickups
- Haste, Magic Missile, Immovable Rod, Enlarge prototype spells
- Gerald contextual commentary
- Replaceable procedural/placeholder art

## Desktop controls
- A/D or arrows: steer
- Shift: drift
- Space: jump
- E: cast held spell

## Next milestone
1. Proper lobby and room codes
2. Authoritative multiplayer race state
3. Networked racer snapshots and interpolation
4. Synced D20 rolls/items/hits
5. Synchronized finish order + rematch
6. Course biome progression

This is deliberately dependency-free for the first feel prototype. Multiplayer will require a persistent realtime backend rather than relying on stateless request handlers alone.

## Prototype 0.2 update
- Pre-race racer selection for Fire, Water, Wind, and Earth wisps
- Visible DEX / STR / CON / ARC / Weight cards
- Rune Shield and Broom mount selection
- Countdown, finish, results, and rematch flow
- Fate Die roll tiers now influence the item awarded
- Natural 1 Wild Magic and Natural 20 Critical Surge
- Expanded prototype magic pool
- Automatic visible DEX saving throw for track hazards
- Racer DEX affects handling; ARC affects spell strength/duration
- Responsive touch UI retained for phones/tablets

## Run locally
Use Node.js 22 or newer:

```sh
npm start
```

Open http://localhost:8080. The game is a solo practice prototype with three simulated rivals. Online rooms are planned, not implemented yet.

## Validate

```sh
npm test
```

No package installation is required. Tests cover Fate roll tiers, race flow, spell consumption, Ward expiration/rematch cleanup, and keyboard/touch input cleanup.

## GitHub update fixes
- Clear Ward and held controls at the start of every race.
- Release controls when the browser loses focus or a touch is canceled.
- Ignore repeated jump/cast key events and prevent gameplay keys scrolling.
- Keep touch buttons in one row, including narrow phone screens.
