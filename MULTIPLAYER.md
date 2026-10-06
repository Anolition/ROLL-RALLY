# Roll & Rally — online multiplayer

## How it works
- **The game** (static `dist/`) stays exactly as it is hosted now.
- **The room API** is a small Cloudflare Worker with a D1 database, deployed as a *second* Sites project from `api-site/`. It handles:
  - creating and joining rooms by 4-letter code
  - the player list and the host's settings (course, number of bots)
  - a shared start time, so every countdown hits GO together
  - the one-time WebRTC handshake
  - a low-rate relay for players whose network blocks direct connections
- **Race traffic is peer-to-peer.** It runs over WebRTC data channels at 20 updates a second, with the host as hub. The server sees only a few requests per player per race, which keeps D1 usage tiny.
- **Who simulates what:**
  - Each player simulates their own rider.
  - The host also simulates the bots.
  - Spells that hit another player (Magic Missile, Thunderwave) are sent to that player and applied there.
  - Immovable Rods and Grease are broadcast to everyone.
- **Pausing:** Pause doesn't freeze an online race, since everyone shares one clock.

## Deploy the room API (second Sites project)
1. Create a new Sites project in **Worker mode** with a **D1** binding named `DB`. R2 is not needed.
2. In `api-site/.openai/hosting.json`, set `project_id` to that project's id. Keep `"d1": "DB"`.
3. Run `npm run build:api`. This produces:
   - `api-site/dist/server/index.js`, a single bundled file
   - `api-site/dist/.openai/hosting.json`
4. Deploy `api-site/` as that project. Then check `https://<api-url>/api/health`; it should return `{"ok":true,...}`.
   - The database tables are created automatically on the first request.
5. In the **game's** `src/index.html`, put the API URL in the meta tag, then rebuild and redeploy the game:
   ```html
   <meta name="rally-api" content="https://<api-url>">
   ```
   - If left empty, the game calls `/api` on its own domain. That's what the local dev server provides.

## Test locally
Run `npm run build && npm start`, then open http://localhost:8080 in two windows (or two devices on the same Wi-Fi). In each window:
1. Open the tavern and choose **Online rally**.
2. In the first window, choose **Host a room**.
3. In the second, enter the code, or open the invite link (`?room=CODE`).

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/rooms` | Create a room. Body: name, racer, mount, cosmetics. Returns code and pid. |
| POST | `/api/rooms/CODE/join` | Join a room (max 4 players, lobby only). |
| GET | `/api/rooms/CODE?pid=&after=` | Room state, players, and handshake messages for you. Clients poll this about once a second. |
| POST | `/api/rooms/CODE/signal` | Send a handshake message to one player. |
| POST | `/api/rooms/CODE/update` | Update your racer. The host can also set course, bots, phase and start time. |
| POST | `/api/rooms/CODE/leave` | Leave the room. |
| POST | `/api/rooms/CODE/state` | Relay fallback: post your latest state. |
| GET | `/api/rooms/CODE/states` | Relay fallback: read everyone else's state. |
