// Roll & Rally room API — lobby, WebRTC signaling and a low-rate relay fallback.
// Racing traffic goes peer-to-peer over WebRTC; this API only handles a few requests per player.
// The same handler runs on Sites (Cloudflare Worker + D1, see index.js) and in the local dev server (MemStore).

const CODE_CHARS = "BCDFGHJKLMNPQRSTVWXZ"; // no vowels: no accidental words
const MAX_PLAYERS = 6, ROOM_TTL = 3 * 3600 * 1000, PLAYER_TIMEOUT = 20000;
const COURSES = ["wildwood", "sky", "ember", "frost", "glimmer", "dune"];
const clean = (v, n = 24) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const id = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Rally-Token", "Access-Control-Max-Age": "86400" };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });
const fail = (error, status = 400) => json({ error }, status);

function playerFrom(body) {
  let cosmetics = {};
  try { cosmetics = typeof body.cosmetics === "object" && body.cosmetics ? JSON.parse(JSON.stringify(body.cosmetics).slice(0, 600)) : {}; } catch { cosmetics = {}; }
  return { name: clean(body.name) || "Rider", racer: clean(body.racer, 12) || "fire", mount: clean(body.mount, 16) || "shield", cosmetics };
}

export async function handleApi(request, store) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean); // api, rooms, CODE, action
  if (parts[0] !== "api") return fail("not found", 404);
  if (parts[1] === "health") return json({ ok: true, now: Date.now() });
  if (parts[1] !== "rooms") return fail("not found", 404);
  let body = {};
  if (request.method === "POST") { try { body = await request.json(); } catch { return fail("bad json"); } }
  const now = Date.now();

  // POST /api/rooms — create a room and become its host
  if (parts.length === 2 && request.method === "POST") {
    await store.sweep(now - ROOM_TTL);
    let c = code();
    for (let i = 0; i < 6 && (await store.getRoom(c)); i++) c = code();
    // pid is public (other players see it); token is this player's private key and is only ever returned to them.
    const pid = id(), token = id(24), room = { code: c, host: pid, course: COURSES.includes(body.course) ? body.course : "wildwood", phase: "lobby", start: 0, seed: Math.floor(Math.random() * 1e9), bots: 1, created: now, round: 0 };
    await store.putRoom(room);
    await store.putPlayer(c, { pid, token, ...playerFrom(body), joined: now, seen: now });
    return json({ code: c, pid, token, room });
  }
  const c = clean(parts[2], 4).toUpperCase(), action = parts[3] || "";
  const room = await store.getRoom(c);
  if (!room) return fail("No room with that code. Check the letters and try again.", 404);

  if (action === "join" && request.method === "POST") {
    const players = (await store.listPlayers(c)).filter((p) => now - p.seen < PLAYER_TIMEOUT);
    if (players.length >= MAX_PLAYERS) return fail("That room is full (6 riders).", 409);
    if (room.phase === "closed") return fail("That table has been closed. Ask your host for a new code.", 410);
    if (room.phase !== "lobby") return fail("That race already started. Ask the host to head back to the lobby.", 409);
    const pid = id(), token = id(24);
    await store.putPlayer(c, { pid, token, ...playerFrom(body), joined: now, seen: now });
    return json({ code: c, pid, token, room });
  }
  const pid = clean(url.searchParams.get("pid") || body.pid, 16);
  const me = pid && (await store.getPlayer(c, pid));
  const token = clean(request.headers.get("X-Rally-Token") || body.token, 32);
  if (!me || !me.token || me.token !== token) return fail("You are not in this room.", 403);

  // GET /api/rooms/CODE?pid=&after= — lobby state + signals addressed to me (poll)
  if (!action && request.method === "GET") {
    me.seen = now;
    await store.putPlayer(c, me);
    let players = await store.listPlayers(c);
    const alive = players.filter((p) => now - p.seen < PLAYER_TIMEOUT);
    if (!alive.some((p) => p.pid === room.host) && alive.length) { room.host = alive.sort((a, b) => a.joined - b.joined)[0].pid; await store.putRoom(room); }
    const after = Number(url.searchParams.get("after") || 0);
    const signals = await store.takeSignals(c, pid, after);
    return json({ room, players: alive.map(({ pid, name, racer, mount, cosmetics, joined }) => ({ pid, name, racer, mount, cosmetics, joined })), signals, now });
  }
  if (action === "signal" && request.method === "POST") {
    const to = clean(body.to, 16);
    if (!to) return fail("missing recipient");
    await store.addSignal(c, { to, from: pid, data: JSON.stringify(body.data ?? null).slice(0, 20000), created: now });
    return json({ ok: true });
  }
  if (action === "update" && request.method === "POST") {
    // Any player may update their own racer; only the host may change room settings.
    Object.assign(me, playerFrom({ ...me, ...body }), { seen: now });
    await store.putPlayer(c, me);
    if (pid === room.host) {
      if (COURSES.includes(body.course)) room.course = body.course;
      if (Number.isFinite(body.bots)) room.bots = Math.max(0, Math.min(5, Math.floor(body.bots)));
      if (body.phase === "racing" || body.phase === "lobby" || body.phase === "closed") { room.phase = body.phase; if (body.phase === "racing") { room.round++; room.seed = Math.floor(Math.random() * 1e9); } }
      if (Number.isFinite(body.start)) room.start = body.start;
      await store.putRoom(room);
    }
    return json({ room });
  }
  if (action === "leave" && request.method === "POST") {
    await store.removePlayer(c, pid);
    return json({ ok: true });
  }
  // Relay fallback for players whose network blocks peer-to-peer connections.
  if (action === "state" && request.method === "POST") {
    await store.putState(c, pid, JSON.stringify(body.data ?? null).slice(0, 4000), now);
    return json({ ok: true });
  }
  if (action === "states" && request.method === "GET") {
    const states = (await store.getStates(c)).filter((s) => s.pid !== pid && now - s.updated < 5000).map((s) => ({ pid: s.pid, data: JSON.parse(s.data), updated: s.updated }));
    return json({ states, now });
  }
  return fail("not found", 404);
}

// ---------- in-memory store (local dev server, tests) ----------
export class MemStore {
  constructor() { this.rooms = new Map(); this.seq = 0; }
  async sweep(before) { for (const [k, r] of this.rooms) if (r.room.created < before) this.rooms.delete(k); }
  async getRoom(c) { return this.rooms.get(c)?.room ? { ...this.rooms.get(c).room } : null; }
  async putRoom(room) { const e = this.rooms.get(room.code) || { players: new Map(), signals: [], states: new Map() }; e.room = { ...room }; this.rooms.set(room.code, e); }
  async getPlayer(c, pid) { const p = this.rooms.get(c)?.players.get(pid); return p ? { ...p } : null; }
  async putPlayer(c, p) { this.rooms.get(c)?.players.set(p.pid, { ...p }); }
  async removePlayer(c, pid) { this.rooms.get(c)?.players.delete(pid); }
  async listPlayers(c) { return [...(this.rooms.get(c)?.players.values() || [])].map((p) => ({ ...p })); }
  async addSignal(c, s) { this.rooms.get(c)?.signals.push({ ...s, id: ++this.seq }); }
  async takeSignals(c, pid, after) { const e = this.rooms.get(c); if (!e) return []; e.signals = e.signals.filter((s) => Date.now() - s.created < 60000); return e.signals.filter((s) => s.to === pid && s.id > after).map((s) => ({ id: s.id, from: s.from, data: JSON.parse(s.data) })); }
  async putState(c, pid, data, updated) { this.rooms.get(c)?.states.set(pid, { pid, data, updated }); }
  async getStates(c) { return [...(this.rooms.get(c)?.states.values() || [])]; }
}

// ---------- Cloudflare D1 store (Sites) ----------
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, data TEXT NOT NULL, created INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS players (code TEXT NOT NULL, pid TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (code, pid))",
  "CREATE TABLE IF NOT EXISTS signals (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, to_pid TEXT NOT NULL, from_pid TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS signals_to ON signals (code, to_pid, id)",
  "CREATE TABLE IF NOT EXISTS states (code TEXT NOT NULL, pid TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (code, pid))",
];
let schemaReady = null;
export class D1Store {
  constructor(db) { this.db = db; }
  async ready() { schemaReady ||= this.db.batch(SCHEMA.map((q) => this.db.prepare(q))); await schemaReady; }
  async sweep(before) {
    await this.ready();
    const old = await this.db.prepare("SELECT code FROM rooms WHERE created < ?").bind(before).all();
    for (const { code } of old.results || []) await this.db.batch(["rooms", "players", "signals", "states"].map((t) => this.db.prepare(`DELETE FROM ${t} WHERE code = ?`).bind(code)));
    await this.db.prepare("DELETE FROM signals WHERE created < ?").bind(Date.now() - 60000).run();
  }
  async getRoom(c) { await this.ready(); const r = await this.db.prepare("SELECT data FROM rooms WHERE code = ?").bind(c).first(); return r ? JSON.parse(r.data) : null; }
  async putRoom(room) { await this.ready(); await this.db.prepare("INSERT INTO rooms (code, data, created) VALUES (?1, ?2, ?3) ON CONFLICT(code) DO UPDATE SET data = ?2").bind(room.code, JSON.stringify(room), room.created).run(); }
  async getPlayer(c, pid) { await this.ready(); const r = await this.db.prepare("SELECT data FROM players WHERE code = ? AND pid = ?").bind(c, pid).first(); return r ? JSON.parse(r.data) : null; }
  async putPlayer(c, p) { await this.ready(); await this.db.prepare("INSERT INTO players (code, pid, data) VALUES (?1, ?2, ?3) ON CONFLICT(code, pid) DO UPDATE SET data = ?3").bind(c, p.pid, JSON.stringify(p)).run(); }
  async removePlayer(c, pid) { await this.ready(); await this.db.prepare("DELETE FROM players WHERE code = ? AND pid = ?").bind(c, pid).run(); }
  async listPlayers(c) { await this.ready(); const r = await this.db.prepare("SELECT data FROM players WHERE code = ?").bind(c).all(); return (r.results || []).map((x) => JSON.parse(x.data)); }
  async addSignal(c, s) { await this.ready(); await this.db.prepare("INSERT INTO signals (code, to_pid, from_pid, data, created) VALUES (?, ?, ?, ?, ?)").bind(c, s.to, s.from, s.data, s.created).run(); }
  async takeSignals(c, pid, after) { await this.ready(); const r = await this.db.prepare("SELECT id, from_pid, data FROM signals WHERE code = ? AND to_pid = ? AND id > ? ORDER BY id LIMIT 50").bind(c, pid, after).all(); return (r.results || []).map((x) => ({ id: x.id, from: x.from_pid, data: JSON.parse(x.data) })); }
  async putState(c, pid, data, updated) { await this.ready(); await this.db.prepare("INSERT INTO states (code, pid, data, updated) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(code, pid) DO UPDATE SET data = ?3, updated = ?4").bind(c, pid, data, updated).run(); }
  async getStates(c) { await this.ready(); const r = await this.db.prepare("SELECT pid, data, updated FROM states WHERE code = ?").bind(c).all(); return r.results || []; }
}
