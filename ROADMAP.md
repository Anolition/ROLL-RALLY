# Roll & Rally Roadmap

## Milestone A — Game-feel vertical slice (current)
- [x] Auto-forward movement
- [x] Steering / jump / drift boost
- [x] Four wisp archetypes and visible stats
- [x] Two cosmetic mounts
- [x] Fate D20 item tiers
- [x] Prototype spells and selective saving throw
- [x] Gerald commentary
- [x] Race countdown / finish / rematch
- [x] Desktop and touch controls

## Milestone B — Multiplayer foundation (next)
- [ ] Create room / join room by short code
- [ ] 2–6 connected players
- [ ] Lobby racer/mount selection and ready state
- [ ] Server-authoritative synchronized countdown
- [ ] Networked racer snapshots + interpolation
- [ ] Authoritative Fate Die pickups and item rolls
- [ ] Authoritative item hits / major effects
- [ ] Agreed finish order
- [ ] Results and rematch synchronization
- [ ] Reconnect / player-left handling

## Milestone C — P2 public build
- [ ] Public deployment
- [ ] Test on iPhone/iPad + desktop
- [ ] Shareable room URL/code
- [ ] One complete fantasy course
- [ ] Full v0.1 magic pool
- [ ] Basic cosmetic unlock/local storage
- [ ] Audio/feedback polish
- [ ] Gerald contextual line pass

## Architecture rule
Do not trust individual clients for outcomes that other players must agree on. Room state, countdown, Fate rolls, item hits, major status effects, and finish order need an authoritative shared source of truth.
