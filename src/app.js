// Roll & Rally 0.10 — app shell: screens, tavern hub, race loop, HUD, input, profile and settings.
import { RACERS, COURSES, COSMETICS, MOUNTS, mountsFor, COIN_REWARDS, Race, VERSION, ordinal, sectionAt, minimapPoint } from "./core.js";
import { RallyScene } from "./scene.js";
import { RallyAudio } from "./audio.js";
import { RallyNet, shareLink } from "./net.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const GLYPHS = { fire: "♨\uFE0E", water: "≈", wind: "≋", earth: "◆", ice: "❄\uFE0E", storm: "ϟ", nature: "♣\uFE0E", shadow: "☾\uFE0E" };
const TIER = ["#5fb4ff", "#5fb4ff", "#ffc23e", "#d36bff"];

// ---------- persistence ----------
function read(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") }; } catch { return { ...fallback }; }
}
const save = (key, data) => { try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; } };
const profile = read("rr-profile-v3", { name: "Rider", races: 0, wins: 0, best: 0, racer: "fire", mount: "shield", cosmetics: {}, bestByCourse: {}, coins: 0, owned: {} });
if (!RACERS[profile.racer]) profile.racer = "fire";
if (!MOUNTS.some((m) => m.id === profile.mount)) profile.mount = "shield";
profile.cosmetics = { hat: "none", trim: "gold", trail: "element", ...profile.cosmetics };
for (const [key, list] of [["hat", COSMETICS.hats], ["trim", COSMETICS.trims], ["trail", COSMETICS.trails], ["headwear", COSMETICS.headwear], ["dice", COSMETICS.dice]])
  if (!list.some((x) => x.id === profile.cosmetics[key])) profile.cosmetics[key] = list[0].id;
profile.bestByCourse ||= {};
profile.coins = Math.max(0, Math.floor(Number(profile.coins) || 0));
profile.owned = profile.owned && typeof profile.owned === "object" ? profile.owned : {};
const COS_KEY = { hat: "hats", trim: "trims", trail: "trails", headwear: "headwear", dice: "dice" };
function owns(key, item) {
  if (item.earned === "win") return profile.wins > 0;
  return !item.price || (profile.owned[key] || []).includes(item.id);
}
if (!mountsFor(profile.racer).some((m) => m.id === profile.mount)) profile.mount = "shield";
profile.name = typeof profile.name === "string" ? profile.name.slice(0, 24) || "Rider" : "Rider";
const settings = read("rr-settings-v3", { music: 60, sfx: 75, quality: matchMedia("(pointer:coarse)").matches ? "low" : "high" });
settings.music = Math.max(0, Math.min(100, Number(settings.music) || 0));
settings.sfx = Math.max(0, Math.min(100, Number(settings.sfx) || 0));

let scene, screen = "title", race = null, course = "wildwood", paused = false, muted = false;
let last = performance.now(), clock = 0, accumulator = 0, geraldUntil = 0, hornUntil = 0, gorrakUntil = 0, savedResult = false, lastCount = 0;
const audio = new RallyAudio(settings);
const keys = {};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const timeString = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const clearKeys = () => { for (const k of Object.keys(keys)) delete keys[k]; };
const heroSync = () => scene.setHero(profile.racer, profile.mount, profile.cosmetics);

// ---------- screens ----------
const RENDER = { online: renderRoom, hub: renderHub, cosmetics: renderCosmetics, course: renderCourses, profile: renderProfile, settings: renderSettings };
function setScreen(next) {
  screen = next;
  clearKeys();
  $$(".screen").forEach((s) => (s.hidden = s.id !== next));
  document.body.classList.toggle("racing", next === "race");
  document.body.classList.toggle("on-title", next === "title");
  $("#pause-overlay").hidden = true;
  $("#exit-confirm").hidden = true;
  paused = false;
  audio.setMode(next === "race" ? "race" : "menu", course);
  RENDER[next]?.();
}
function renderTop() {
  $("#profile-label").textContent = profile.name;
  $(".profile-avatar").textContent = profile.name.charAt(0).toUpperCase();
  $("#welcome").textContent = `Welcome back, ${profile.name}.`;
  $("#coin-count").textContent = profile.coins;
}
const GORRAK = {
  hello: ["You race. You win coin. Gorrak sells hats. Simple.", "Gorrak has shiny things. Gorrak has fair prices. Mostly fair.", "Spirit want new look? Gorrak sees you squinting at the halo."],
  bought: ["Good choice. Gorrak would buy it too. If Gorrak was tiny and glowing.", "Coin goes in. Hat goes on. Everyone happy.", "Sold! No refunds. Orc law."],
  broke: ["Not enough coin, little spark. Go win a race.", "Gorrak runs a tavern, not a charity. Win more races.", "That costs more than you have. Gorrak can count. Mostly."],
  crown: ["The victory crown is not for sale. You win it. With your face. Fast."],
};
function gorrakSay(kind) {
  const lines = GORRAK[kind], line = lines[Math.floor(Math.random() * lines.length)];
  $("#gorrak-line").textContent = line;
  const box = $(".gorrak-say"); box.classList.remove("talk"); void box.offsetWidth; box.classList.add("talk");
  gorrakUntil = clock + 1.6 + line.length * 0.035;
  audio.babble?.("gorrak", line.length);
}
function renderHub() {
  renderTop();
  const r = RACERS[profile.racer];
  document.documentElement.style.setProperty("--accent", r.hex);
  $("#roster").innerHTML = Object.entries(RACERS).map(([key, w]) =>
    `<button data-racer="${key}" class="${key === profile.racer ? "active" : ""}" style="--c:${w.hex}" aria-pressed="${key === profile.racer}" aria-label="${w.name}, ${w.element}"><span class="glyph">${GLYPHS[key] || "✦"}</span><span class="name">${w.name}</span></button>`).join("");
  $("#hero-name").textContent = r.name;
  $("#hero-element").textContent = r.element;
  $("#hero-desc").textContent = r.description;
  $("#hero-stats").innerHTML = ["dex", "str", "con", "arc"].map((k) => `<div class="${r[k] > 0 ? "pos" : r[k] < 0 ? "neg" : ""}"><span>${k.toUpperCase()}</span><strong>${r[k] > 0 ? "+" : ""}${r[k]}</strong></div>`).join("");
  $("#mount-picker").innerHTML = mountsFor(profile.racer).map((m) => `<button data-mount="${m.id}" class="${m.owner ? "signature " : ""}${m.id === profile.mount ? "active" : ""}" aria-pressed="${m.id === profile.mount}" title="${m.owner ? "Signature mount for " + r.name : m.name}">${m.owner ? "★ " : ""}${m.name}</button>`).join("");
  heroSync();
}
function renderCosmetics() {
  const groups = [["hat", "Headwear", COSMETICS.hats], ["headwear", "Headwear metal", COSMETICS.headwear], ["trim", "Mount trim", COSMETICS.trims], ["dice", "Fate D20", COSMETICS.dice], ["trail", "Magic trail", COSMETICS.trails]];
  $("#cosmetic-options").innerHTML = groups.map(([key, title, list]) =>
    `<div class="field-label">${title}</div><div class="cosmetic-row">${list.map((c) => {
      const swatch = key === "dice" ? c.color : typeof c.color === "number" ? "#" + c.color.toString(16).padStart(6, "0") : "";
      const own = owns(key, c), state = own ? (profile.cosmetics[key] === c.id ? "active" : "") : c.earned ? "earned" : "locked";
      const tag = own ? "" : c.earned ? "<small>Win a race</small>" : `<small>◉ ${c.price}</small>`;
      return `<button data-cosmetic="${key}" data-value="${c.id}" ${swatch ? `style="--swatch:${swatch}"` : ""} class="${state}" aria-pressed="${profile.cosmetics[key] === c.id}">${c.name}${tag}</button>`;
    }).join("")}</div>`).join("");
  heroSync();
}
function renderCourses() {
  $("#course-grid").innerHTML = COURSES.map((c, i) =>
    `<button class="course-card ${course === c.id ? "active" : ""}" data-course="${c.id}" style="--c:#${c.accent.toString(16).padStart(6, "0")}" aria-pressed="${course === c.id}"><span class="num">${["I", "II", "III", "IV"][i]} · ${c.region}</span><h2>${c.name}</h2><p>${c.description}</p><span class="meta">${c.difficulty} · ${(c.length / 1000).toFixed(2)} km</span></button>`).join("");
  $("#race-summary").textContent = `${profile.name} · ${RACERS[profile.racer].name} on a ${MOUNTS.find((m) => m.id === profile.mount).name.toLowerCase()}`;
  scene.buildCourse(course);
  const sel = COURSES.find((c) => c.id === course);
  $("#course-preview-name").textContent = sel.name;
  $("#course-preview-region").textContent = sel.region;
  $("#course-preview-distance").textContent = `${(sel.length / 1000).toFixed(2)} km`;
  let d = "";
  for (let i = 0; i <= 180; i++) { const q = minimapPoint((sel.length * i) / 180, course); d += (i ? "L" : "M") + q.x.toFixed(2) + " " + q.y.toFixed(2) + " "; }
  for (const id of ["#map-route", "#course-preview-route"]) $(id).setAttribute("d", d);
  $(".course-preview-outline").setAttribute("d", d);
  const start = minimapPoint(0, course);
  for (const id of ["#course-preview-start", "#course-preview-finish"]) { $(id).setAttribute("cx", start.x); $(id).setAttribute("cy", start.y); }
}
function renderProfile() {
  renderTop();
  $("#rider-name").value = profile.name;
  $("#profile-races").textContent = profile.races;
  $("#profile-wins").textContent = profile.wins;
  $("#profile-best").textContent = profile.best ? timeString(profile.best) : "—";
  $("#profile-message").textContent = "";
  heroSync();
}
function renderSettings() {
  $("#music-volume").value = settings.music;
  $("#sfx-volume").value = settings.sfx;
  $("#music-value").value = settings.music + "%";
  $("#sfx-value").value = settings.sfx + "%";
  $("#quality").value = settings.quality;
  heroSync();
}

// ---------- Gerald ----------
function speak(text) {
  if (!text) return;
  $("#gerald-line").textContent = text;
  geraldUntil = clock + Math.min(5, 1.8 + text.length * 0.045);
  audio.babble?.("gerald", text.length);
}
function updateGerald() {
  const talking = clock < geraldUntil;
  $("#gerald").classList.toggle("talking", talking);
  scene.gerald(clock < hornUntil ? "blow" : race?.phase === "countdown" && race.countdown < 1.6 ? "raise" : "idle", talking && clock >= hornUntil);
}


// ---------- online rally ----------
const API_BASE = (document.querySelector('meta[name="rally-api"]')?.content || location.origin).replace(/\/$/, "") + "/api";
const BOT_NAMES = ["Mosswick", "Fenn", "Aster"];
let net = null, online = false, onlineRound = -1, sendTick = 0, resultsTimer = 0;
const meForNet = () => ({ name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics });
const localId = (nid) => (nid === net?.pid ? "you" : nid.startsWith("ai") ? nid : "p:" + nid);
const netId = (r) => (r.id === "you" ? net.pid : r.id.startsWith("p:") ? r.id.slice(2) : r.id);
function ensureNet() {
  if (net) return net;
  net = new RallyNet(API_BASE);
  net.on("lobby", () => { renderRoom(); maybeStartOnline(); })
    .on("peers", renderRoom)
    .on("error", (m) => { if (screen === "online") $("#online-message").textContent = m; })
    .on("kicked", (m) => { $("#online-message").textContent = m; online = false; document.body.classList.remove("online"); renderRoom(); })
    .on("start", () => maybeStartOnline())
    .on("s", (d) => { if (!race || !online || !d?.id) return; const r = race.riders.find((x) => x.id === localId(d.id)); if (r?.remote) race.applySnapshot(r, d); })
    .on("fx", (d) => { if (!race || !online) return; const r = race.riders.find((x) => x.id === localId(d.target)); if (r && !r.remote) race.affect(r, d.fx); })
    .on("rod", (d) => { if (race && online && d.by !== net.pid) race.addRemoteRod(d, localId(d.by)); });
  return net;
}
function renderRoom() {
  const inRoom = !!net?.code;
  $("#online-start").hidden = inRoom;
  $("#online-room").hidden = !inRoom;
  if (!inRoom) return;
  const room = net.room, host = net.isHost;
  $("#room-code").textContent = net.code;
  const rows = net.players.slice().sort((a, b) => a.joined - b.joined).map((p) => {
    const w = RACERS[p.racer] || RACERS.fire, isMe = p.pid === net.pid, peer = net.peers.get(p.pid);
    const status = isMe ? "you" : peer ? (peer.state === "p2p" ? "p2p" : peer.state === "relay" ? "relay" : "") : "";
    const label = isMe ? "You" : peer ? ({ p2p: "Direct", relay: "Relay", connecting: "Connecting…" })[peer.state] : "Via host";
    return `<div class="room-player"><span class="orb" style="--c:${w.hex}">${GLYPHS[p.racer] || "✦"}</span><div><b>${esc(p.name)}${p.pid === room.host ? " ♛" : ""}</b><small>${w.name} · ${(MOUNTS.find((m) => m.id === p.mount) || MOUNTS[0]).name}</small></div><span class="status ${status}">${label}</span></div>`;
  });
  const bots = Math.min(room.bots, 4 - net.players.length);
  for (let i = 0; i < bots; i++) rows.push(`<div class="room-player empty"><span class="orb" style="--c:#7a6a5a">⚙</span><div><b>${BOT_NAMES[i]}</b><small>Tavern bot</small></div><span class="status">Bot</span></div>`);
  $("#room-players").innerHTML = rows.join("");
  $("#host-controls").hidden = !host;
  $("#room-courses").innerHTML = COURSES.map((c) => `<button data-room-course="${c.id}" class="${room.course === c.id ? "active" : ""}">${c.name}</button>`).join("");
  $("#room-bots").innerHTML = [0, 1, 2, 3].map((n) => `<button data-room-bots="${n}" class="${room.bots === n ? "active" : ""}" ${n > 4 - net.players.length ? "disabled" : ""}>${n}</button>`).join("");
  const hostName = net.players.find((p) => p.pid === room.host)?.name || "the host";
  $("#room-wait").textContent = host ? `${COURSES.find((c) => c.id === room.course).name} · share the code, then start when everyone's in.` : `Waiting for ${hostName} to start on ${COURSES.find((c) => c.id === room.course).name}…`;
}
function maybeStartOnline() {
  const room = net?.room;
  if (!room || room.phase !== "racing" || room.round === onlineRound || !room.start) return;
  onlineRound = room.round;
  const humans = net.players.slice().sort((a, b) => a.joined - b.joined);
  const used = new Set(humans.map((p) => p.racer)), spare = Object.keys(RACERS).filter((k) => !used.has(k));
  const roster = humans.map((p, slot) => p.pid === net.pid
    ? { id: "you", name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, kind: "local", slot }
    : { id: "p:" + p.pid, name: p.name, racer: p.racer, mount: p.mount, cosmetics: p.cosmetics, kind: "remote", slot });
  roster.sort((a, b) => (a.kind === "local" ? -1 : b.kind === "local" ? 1 : 0)); // the local rider must be riders[0]
  for (let i = 0; i < Math.min(room.bots, 4 - humans.length); i++)
    roster.push({ id: "ai" + i, name: BOT_NAMES[i], racer: spare[i * 2 % spare.length], mount: "shield", cosmetics: { hat: ["crown", "none", "wizard"][i] }, kind: net.isHost ? "bot" : "remote", slot: humans.length + i });
  course = room.course;
  scene.buildCourse(course);
  race = new Race({ course, roster });
  race.countdown = Math.max(0.6, (room.start - net.serverNow()) / 1000);
  race.onEffect = (r, fx) => net.send("fx", { target: netId(r), fx }, true);
  race.onRod = (rod) => net.send("rod", { s: rod.s, lane: rod.lane, grease: rod.grease, by: net.pid }, true);
  online = true;
  document.body.classList.add("online");
  savedResult = false; accumulator = 0; lastCount = 0;
  setScreen("race");
  audio.newRace?.();
  scene.startRace(race);
  speak(`An online rally! ${humans.length} rider${humans.length > 1 ? "s" : ""} on the line. Try not to embarrass the tavern.`);
}
function sendOnlineState() {
  if (!online || !race || !net) return;
  if (++sendTick % 3) return; // 20 Hz
  net.send("s", { id: net.pid, ...race.snapshot() });
  if (net.isHost) for (const r of race.riders) if (r.id.startsWith("ai")) net.send("s", { id: r.id, ...race.snapshot(r) });
}

// ---------- race ----------
async function startRace() {
  await audio.start();
  scene.buildCourse(course);
  race = new Race({ racer: profile.racer, mount: profile.mount, name: profile.name, course, cosmetics: profile.cosmetics });
  savedResult = false;
  accumulator = 0;
  lastCount = 0;
  setScreen("race");
  audio.newRace?.();
  scene.startRace(race);
  speak("Riders! Wisps! Questionable magical entities! Take your positions!");
}
function pause(value) {
  if (screen !== "race" || !race || race.phase === "finished") return;
  paused = value && !online; // online races keep running: everyone shares one clock
  clearKeys();
  $("#pause-overlay").hidden = !value;
  audio.setPaused(value);
}
function results() {
  if (savedResult) return;
  savedResult = true;
  profile.races++;
  const standing = race.standings(), rank = standing.findIndex((r) => r.id === "you") + 1;
  const firstWin = rank === 1 && profile.wins === 0;
  if (rank === 1) profile.wins++;
  const newBest = !profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course];
  const earned = COIN_REWARDS[rank - 1] + (newBest ? 20 : 0);
  profile.coins += earned;
  if (!profile.best || race.player.finishTime < profile.best) profile.best = race.player.finishTime;
  if (!profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course]) profile.bestByCourse[course] = race.player.finishTime;
  save("rr-profile-v3", profile);
  $("#result-heading").textContent = rank === 1 ? "A little legend!" : `${ordinal(rank)} at the line.`;
  $("#result-subtitle").textContent = `${COURSES.find((c) => c.id === course).name} · ${timeString(race.player.finishTime)} · +${earned} coins${newBest ? " (new course best!)" : ""}${firstWin ? " · Victory crown unlocked! Gorrak has it ready at the counter." : rank === 1 ? " · Gerald reluctantly admits he is impressed." : ""}`;
  renderTop();
  renderResultTable();
  setScreen("results");
  audio.effect("finish");
}
function renderResultTable() {
  const standing = race.standings();
  $("#result-table").innerHTML = standing.map((r, i) =>
    `<div class="result-row ${r.id === "you" ? "you" : ""}"><span class="rank">${i + 1}</span><div>${esc(r.name)}${r.id === "you" ? " · you" : ""}<small>${RACERS[r.racer].element}</small></div><span>${r.finished ? timeString(r.finishTime) : online ? "still racing…" : `${Math.ceil(race.total - r.progress)} m back`}</span></div>`).join("");
}
function updateHud() {
  const p = race.player, rank = race.standings().findIndex((r) => r.id === "you") + 1;
  $("#position").innerHTML = `${rank}<small>${["", "st", "nd", "rd", "th"][rank]}</small>`;
  $("#lap").textContent = `${Math.min(race.course.laps, Math.max(0, Math.floor(p.progress / race.length)) + 1)} / ${race.course.laps}`;
  $("#time").textContent = timeString(race.time);
  $("#speed").textContent = Math.round((p.speed || 0) * 2.24);
  const rolling = p.rollTimer > 0;
  $("#die").textContent = rolling ? "?" : p.roll || "20";
  $("#die").classList.toggle("rolling", rolling);
  $("#die").style.setProperty("--dice-color", COSMETICS.dice.find((c) => c.id === profile.cosmetics.dice)?.color || "#305a4c");
  $("#spell").textContent = rolling ? "Fate is rolling…" : p.item || "Find a Fate die";
  $("#spell-hint").textContent = p.item ? "E / Cast" : "Golden dice on the road";
  const tier = p.drift >= 2.1 ? 3 : p.drift >= 1.4 ? 2 : p.drift >= 0.8 ? 1 : 0;
  const meter = $("#boost-meter");
  meter.style.setProperty("--tier", p.boost > 0 ? "#ffcc3d" : TIER[tier]);
  meter.firstElementChild.style.width = Math.min(100, (p.boost > 0 ? p.boost / 4 : p.drift / 2.5) * 100) + "%";
  $("#boost-label").textContent = p.boost > 0 ? "Boost!" : tier ? ["", "Blue spark — let go!", "Gold spark — let go!", "Arcane spark — let go!"][tier] : p.drifting ? `Hold ${p.driftSign < 0 ? "left" : "right"}…` : "Turn + hold Shift";
  $("#race-status").textContent = p.ward > 0 ? "Ward!" : p.stun > 0 ? "Staggered!" : "";
  const count = race.phase === "countdown" ? Math.max(1, Math.ceil(race.countdown)) : race.time < 0.8 ? "GO!" : "";
  if (count !== lastCount) { const el = $("#countdown"); el.textContent = count; el.classList.remove("tick"); void el.offsetWidth; if (count) el.classList.add("tick"); lastCount = count; }
  $("#course-section").textContent = sectionAt(p.progress, course);
  const target = race.riders.find((r) => r.id === race.targetId);
  $("#target-readout").textContent = target ? `Target locked: ${target.name} · ${Math.round(target.progress - p.progress)} m` : p.item === "Magic Missile" ? "Q to lock a target" : "";
  $("#race-music").textContent = audio.trackName?.() || "";
  race.riders.forEach((r, i) => { const dot = $("#map-" + (i === 0 ? "player" : "rival-" + (i - 1))), m = minimapPoint(r.progress, course); dot.setAttribute("cx", m.x.toFixed(2)); dot.setAttribute("cy", m.y.toFixed(2)); });
}

// ---------- actions & input ----------
const actions = {
  enter: async () => {
    await audio.start();
    const invite = new URLSearchParams(location.search).get("room");
    if (invite && /^[A-Za-z]{4}$/.test(invite) && !net?.code) { setScreen("online"); $("#join-code").value = invite.toUpperCase(); actions["join-room"](); }
    else setScreen("hub");
  },
  home: () => (screen === "race" ? pause(true) : screen !== "title" && setScreen("hub")),
  title: () => { race = null; setScreen("title"); },
  hub: () => setScreen("hub"), cosmetics: () => { setScreen("cosmetics"); gorrakSay("hello"); }, course: () => setScreen("course"),
  profile: () => setScreen("profile"), settings: () => setScreen("settings"), controls: () => setScreen("controls"),
  start: startRace, restart: startRace,
  pause: () => pause(true), resume: () => pause(false),
  quit: () => ($("#exit-confirm").hidden = false),
  "cancel-exit": () => ($("#exit-confirm").hidden = true),
  "confirm-exit": () => { $("#exit-confirm").hidden = true; race = null; setScreen(online ? "online" : "hub"); },
  online: () => setScreen("online"),
  "host-room": async () => { $("#online-message").textContent = "Opening a room…"; try { await ensureNet().host(meForNet()); $("#online-message").textContent = ""; renderRoom(); } catch (e) { $("#online-message").textContent = e.message; } },
  "join-room": async () => {
    const code = $("#join-code").value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { $("#online-message").textContent = "Room codes are 4 letters."; return; }
    $("#online-message").textContent = "Joining…";
    try { await ensureNet().join(code, meForNet()); $("#online-message").textContent = ""; renderRoom(); } catch (e) { $("#online-message").textContent = e.message; }
  },
  "leave-room": async () => { online = false; onlineRound = -1; document.body.classList.remove("online"); await net?.leave(); renderRoom(); },
  "copy-link": async () => { try { await navigator.clipboard.writeText(shareLink(net.code)); $("#online-message").textContent = "Invite link copied!"; } catch { $("#online-message").textContent = shareLink(net.code); } },
  "room-start": async () => {
    if (!net?.isHost) return;
    try { await net.update({ phase: "racing", start: net.serverNow() + 5000 }); net.send("start", {}, true); maybeStartOnline(); } catch (e) { $("#online-message").textContent = e.message; }
  },
  "room-lobby": async () => { race = null; if (net?.isHost) { try { await net.update({ phase: "lobby" }); } catch { /* poll will catch up */ } } setScreen("online"); },
  "save-profile": () => {
    profile.name = $("#rider-name").value.trim().replace(/\s+/g, " ").slice(0, 24) || "Rider";
    $("#rider-name").value = profile.name;
    $("#profile-message").textContent = save("rr-profile-v3", profile) ? "Rider saved. See you on the starting line." : "Rider updated for this session. Browser storage is unavailable.";
    renderTop();
  },
  fullscreen: async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { /* not allowed here */ } },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.action) { audio.effect("click"); Promise.resolve(actions[d.action]?.()).catch(showError); }
  if (d.racer) {
    profile.racer = d.racer;
    if (!mountsFor(d.racer).some((m) => m.id === profile.mount)) profile.mount = mountsFor(d.racer).find((m) => m.owner)?.id || "shield";
    save("rr-profile-v3", profile); renderHub(); audio.effect("click");
  }
  if (d.mount) { profile.mount = d.mount; save("rr-profile-v3", profile); renderHub(); audio.effect("click"); }
  if (d.cosmetic) {
    const key = d.cosmetic, item = COSMETICS[COS_KEY[key]].find((c) => c.id === d.value);
    if (owns(key, item)) { profile.cosmetics[key] = item.id; audio.effect("click"); }
    else if (item.earned) gorrakSay("crown");
    else if (profile.coins >= item.price) {
      profile.coins -= item.price;
      (profile.owned[key] ||= []).push(item.id);
      profile.cosmetics[key] = item.id;
      audio.effect("pickup");
      gorrakSay("bought");
      const c = $(".coins"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
    } else gorrakSay("broke");
    save("rr-profile-v3", profile); renderCosmetics(); renderTop();
  }
  if (d.course) { course = d.course; renderCourses(); audio.effect("click"); }
  if (d.roomCourse && net?.isHost) net.update({ course: d.roomCourse }).then(renderRoom).catch(() => {});
  if (d.roomBots && net?.isHost) net.update({ bots: Number(d.roomBots) }).then(renderRoom).catch(() => {});
  if ((d.racer || d.mount || d.cosmetic) && net?.code) net.update(meForNet()).catch(() => {});
});
for (const [id, key] of [["music-volume", "music"], ["sfx-volume", "sfx"]]) {
  $("#" + id).addEventListener("input", (e) => {
    settings[key] = Number(e.target.value);
    $("#" + key + "-value").value = settings[key] + "%";
    setMuted(false);
    save("rr-settings-v3", settings);
  });
}
$("#quality").addEventListener("change", (e) => { settings.quality = e.target.value; scene.setQuality(settings.quality); save("rr-settings-v3", settings); });
function setMuted(value) {
  muted = value;
  audio.settings = muted ? { ...settings, music: 0, sfx: 0 } : settings;
  audio.apply();
  const b = $("#sound-toggle");
  b.textContent = muted ? "✕" : "♪";
  b.classList.toggle("muted", muted);
  b.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
}
$("#sound-toggle").onclick = async () => { await audio.start(); setMuted(!muted); };

const DRIVE_KEYS = ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Numpad8", "Numpad2", "Numpad4", "Numpad6", "KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "KeyE", "KeyQ", "Tab"];
addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (!$("#exit-confirm").hidden) { $("#exit-confirm").hidden = true; return; }
    if (screen === "race") return pause(!paused);
    if (screen !== "title" && screen !== "hub") setScreen("hub");
    return;
  }
  if (screen !== "race" || paused) return;
  if (DRIVE_KEYS.includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "Space") race.jump();
  if (e.code === "KeyE") race.cast();
  if (e.code === "KeyQ" || e.code === "Tab") race.cycleTarget();
});
addEventListener("keyup", (e) => (keys[e.code] = false));
for (const b of $$("[data-control]")) {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (paused || screen !== "race") return;
    const k = b.dataset.control;
    if (k === "jump") race.jump(); else if (k === "cast") race.cast(); else if (k === "target") race.cycleTarget(); else keys[k] = true;
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, () => (keys[b.dataset.control] = false));
}
addEventListener("blur", () => { clearKeys(); if (screen === "race") pause(true); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { clearKeys(); if (screen === "race") pause(true); audio.context?.suspend(); } else audio.context?.resume();
});

// ---------- loop ----------
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  if (screen === "race" && race && (!paused || online)) {
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      race.step(1 / 60, {
        steer: (keys.KeyD || keys.ArrowRight || keys.Numpad6 || keys.right ? 1 : 0) - (keys.KeyA || keys.ArrowLeft || keys.Numpad4 || keys.left ? 1 : 0),
        throttle: (keys.KeyW || keys.ArrowUp || keys.Numpad8 || keys.forward ? 1 : 0) - (keys.KeyS || keys.ArrowDown || keys.Numpad2 || keys.reverse ? 1 : 0),
        drift: keys.ShiftLeft || keys.ShiftRight || keys.drift,
      });
      accumulator -= 1 / 60;
    }
    for (const event of race.events.splice(0)) {
      speak(event.text);
      if (event.type === "go") hornUntil = clock + 2.1;
      if (event.type !== "target") audio.effect(event.type, event.item, event.roll);
      scene.effect?.(event);
    }
    updateHud();
    sendOnlineState();
    audio.update?.(race.player, race);
    if (race.phase === "finished") results();
  }
  if (screen === "race") updateGerald();
  if (online && race) {
    if (screen === "results") { sendOnlineState(); if ((resultsTimer += dt) > 1) { resultsTimer = 0; renderResultTable(); } }
    else if (screen !== "race") sendOnlineState();
    for (const r of race.riders) if (r.remote && screen === "results") race.remoteStep(r, dt);
  }
  scene.gorrakTalking = clock < gorrakUntil;
  scene.update(clock, screen, race, dt);
  requestAnimationFrame(frame);
}
function showError(error) {
  console.error(error);
  window.__RALLY_BOOT_FAILED__ = true;
  $("#loading").hidden = true;
  $("#fatal").hidden = false;
  $("#fatal-message").textContent = "The 3D renderer needs WebGL 2. Try an updated browser with hardware acceleration enabled. " + (error?.message || "");
}

// gilded beads around Gerald's frame
$("#frame-beads").innerHTML = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return `<circle cx="${(110 + Math.cos(a) * 94).toFixed(1)}" cy="${(140 + Math.sin(a) * 121).toFixed(1)}" r="4"/>`; }).join("");

try {
  scene = new RallyScene($("#world"), settings);
  renderTop();
  heroSync();
  $("#loading").hidden = true;
  $("#app").hidden = false;
  setScreen("title");
  window.__RALLY_BOOTED__ = true;
  requestAnimationFrame(frame);
  window.__RALLY__ = { get screen() { return screen; }, get race() { return race; }, get scene() { return scene; }, get profile() { return profile; }, version: VERSION };
} catch (e) {
  showError(e);
}
