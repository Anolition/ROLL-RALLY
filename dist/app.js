// Roll & Rally 0.10 — app shell: screens, tavern hub, race loop, HUD, input, profile and settings.
import { RACERS, COURSES, COSMETICS, MOUNTS, mountsFor, COIN_REWARDS, Race, VERSION, ordinal, sectionAt, minimapPoint, PLAYABLE, withBonus, STAFF_FX } from "./core.js";
// Developer flag (set by ?dev=<passphrase>, see below). Declared first: the roster reads it at startup.
let DEV = (() => { try { return localStorage.getItem("rr-dev") === "1"; } catch { return false; } })();
const RESERVED = /^anolition$/i;
import { RallyScene } from "./scene.js";
import { RallyAudio } from "./audio.js";
import { RallyNet, shareLink } from "./net.js";
import { GERALD, GORRAK as GORRAK_LINES, MARIGOLD, BORRAK, PEGGY, MARI_CALL, PEGGY_CALL, TITLES, pick } from "./lines.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const GLYPHS = { gerald: "✶", marigold: "❦", gorrak: "⚒\uFE0E", kobold: "⚒\uFE0E", fairy: "✿\uFE0E", slime: "●", mimic: "▣", dragon: "♆\uFE0E", fire: "♨\uFE0E", water: "≈", wind: "≋", earth: "◆", ice: "❄\uFE0E", storm: "ϟ", nature: "♣\uFE0E", shadow: "☾\uFE0E" };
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
profile.stats = profile.stats && typeof profile.stats === "object" ? profile.stats : {};
profile.titles = Array.isArray(profile.titles) ? profile.titles : [];
const titleOf = () => (TITLES.find((t) => t.id === profile.title) || TITLES[0]).text;
function titleEarned(t) { const st = profile.stats; return t.earned === "training" ? !!profile.tutorialDone : t.earned === "shortcuts5" ? (st.shortcuts || 0) >= 5 : t.earned === "nat20" ? (st.nat20 || 0) >= 1 : t.earned === "wins10" ? profile.wins >= 10 : false; }
const ownsTitle = (t) => (t.earned ? titleEarned(t) : !t.price || profile.titles.includes(t.id));
profile.owned = profile.owned && typeof profile.owned === "object" ? profile.owned : {};
const COS_KEY = { hat: "hats", trim: "trims", trail: "trails", headwear: "headwear", dice: "dice" };
function owns(key, item) {
  if (item.earned === "win") return profile.wins > 0;
  return !item.price || (profile.owned[key] || []).includes(item.id);
}
if (!mountsFor(profile.racer).some((m) => m.id === profile.mount)) profile.mount = "shield";
profile.name = typeof profile.name === "string" ? profile.name.slice(0, 24) || "Rider" : "Rider";
const settings = read("rr-settings-v3", { music: 25, sfx: 75, quality: matchMedia("(pointer:coarse)").matches ? "low" : "high", steer: "normal", camera: "normal", chatter: "normal", riders: 4, raceMode: "gp" });
const STEER_TRAVEL = { gentle: 84, normal: 60, sharp: 40 }; // px of thumb travel for full lock
const buzz = (ms) => { if (touchMode) try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
settings.music = Math.max(0, Math.min(100, Number(settings.music) || 0));
settings.sfx = Math.max(0, Math.min(100, Number(settings.sfx) || 0));

let scene, screen = "title", race = null, course = "wildwood", paused = false, muted = false;
let entering = false, subtitleUntil = 0, speechPriority = 0, nextIdle = 0, lastRank = 0, lastLap = 1, saidBet = false;
let last = performance.now(), clock = 0, accumulator = 0, geraldUntil = 0, hornUntil = 0, gorrakUntil = 0, savedResult = false, lastCount = 0;
const audio = new RallyAudio(settings);
const keys = {};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const timeString = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const clearKeys = () => { for (const k of Object.keys(keys)) delete keys[k]; };
const heroSync = () => {
  scene.setHero(profile.racer, profile.mount, profile.cosmetics);
  let inRoom = false; try { inRoom = !!net?.code; } catch { /* early boot */ }
  if (inRoom) { const p = { racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics }; clearTimeout(heroSync.t); heroSync.t = setTimeout(() => scene.prewarmLobby?.(p), 250); } // your booth seat is ready before you sit back down
};

// ---------- screens ----------
const RENDER = { titles: () => renderTitles(), online: renderRoom, hub: renderHub, cosmetics: renderCosmetics, course: renderCourses, profile: renderProfile, settings: renderSettings };
function setScreen(next) {
  screen = next;
  if (next === "race") setCaller();
  clearKeys();
  $$(".screen").forEach((s) => (s.hidden = s.id !== next));
  document.body.classList.toggle("racing", next === "race");
  document.body.classList.toggle("on-title", next === "title");
  $("#pause-overlay").hidden = true;
  $("#exit-confirm").hidden = true;
  paused = false;
  safeAudio(() => audio.setMode(next === "race" ? "race" : next === "course" ? "select" : "menu", course)); // the course select has its own tune
  safeAudio(() => audio.setOutside?.(next === "title"));
  $("#news").hidden = !(next === "title" || next === "hub");
  // (background course pre-building removed: each build froze the tavern for a moment)
  if (next === "hub") { const hm = $(".hub-menu"); if (hm) hm.scrollTop = 0; }
  updateStand();
  document.body.classList.toggle("party-pick", next === "hub" && !!net?.code);
  if (next !== "titles") { titlePending = null; const tc = $("#title-confirm"); if (tc) tc.hidden = true; }
  if (next !== "hub" && document.body.classList.contains("lounge")) { document.body.classList.remove("lounge"); scene.lounge = false; $("#lounge-btn").textContent = "☕"; }
  if (next !== "cosmetics") takeOff();
  if (next !== "race" && next !== "online" && next !== "cosmetics" && next !== "titles") { subtitleUntil = 0; $("#subtitle").classList.remove("show"); } // lines don't follow you between screens
  RENDER[next]?.();
}
function renderTop() {
  $("#profile-label").textContent = profile.name;
  $(".profile-avatar").textContent = profile.name.charAt(0).toUpperCase();
  $("#welcome").textContent = `Welcome back, ${profile.name}.`;
  $("#training-badge").hidden = !!profile.tutorialDone;
  $("#coin-count").textContent = profile.coins;
  $("#profile-label").textContent = titleOf() ? `${profile.name} · ${titleOf()}` : profile.name;
}
// ---------- Stand-ins: when you or anyone in your party rides as Gorrak or Marigold, Borrak and Peggy cover for them ----------
function staffOut() {
  // your own seat counts as whoever you are right now (the room's copy of you can lag a poll behind)
  const riders = [profile.racer, ...(net?.code ? net.players.filter((p) => p.pid !== net.pid).map((p) => p.racer) : [])];
  return { gorrak: riders.includes("gorrak"), marigold: riders.includes("marigold") };
}
const npc = () => { const o = staffOut(); return { g: o.gorrak ? "Borrak" : "Gorrak", m: o.marigold ? "Peggy" : "Marigold", gLines: o.gorrak ? BORRAK : GORRAK_LINES, mLines: o.marigold ? PEGGY : MARIGOLD }; };
const mp = (mari, peggy) => (staffOut().marigold ? peggy : mari); // Peggy says it her way while she covers the booth
let standKey = "";
function updateStand() {
  const o = staffOut(), key = `${o.gorrak}|${o.marigold}`;
  if (key === standKey) return;
  standKey = key;
  scene.setStand?.(o);
  const n = npc();
  $$(".npc-g").forEach((e) => (e.textContent = n.g));
  $$(".npc-m").forEach((e) => (e.textContent = n.m));
}
function subtitle(who, text, detail = "", seconds = 3) {
  $("#subtitle-who").textContent = who;
  $("#subtitle-text").textContent = text;
  $("#subtitle-detail").textContent = detail;
  const el = $("#subtitle");
  el.classList.toggle("gorrak", who === "Gorrak");
  el.classList.toggle("marigold", who === "Marigold");
  el.classList.toggle("borrak", who === "Borrak");
  el.classList.toggle("peggy", who === "Peggy");
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  subtitleUntil = clock + seconds;
}
// 0.30: music now defaults to 25% so nobody gets blasted; move anyone still on the old 60% default once
if (!settings.music25) { if (settings.music === 60) settings.music = 25; settings.music25 = true; save("rr-settings-v3", settings); }
let marigoldUntil = 0;
function marigoldSay(kind) {
  const n = npc(), line = pick(n.mLines[kind] || MARIGOLD[kind]);
  subtitle(n.m, line, "", 2.2 + line.length * 0.05);
  marigoldUntil = clock + 1.4 + line.length * 0.035;
  audio.babble?.(n.m === "Peggy" ? "peggy" : "marigold", line.length); // her own voice (Peggy's is brighter)
}
let lastHost = null;
function hostWatch() {
  const room = net?.room;
  if (!room || !net.code) { lastHost = null; return; }
  if (lastHost && room.host !== lastHost && room.phase !== "closed") {
    if (room.host === net.pid) askMarigold("The table's yours now", mp("Your host walked out, sugar, so the booth is yours. Keep it running, or close it up?", "Your host left, so YOU'RE the host now! Congratulations! Keep the table going, or close it up?"), "Keep the table", "Close it", () => {}, async () => { await leaveTable(); setScreen("hub"); });
    else { const who = net.players.find((p) => p.pid === room.host)?.name || "Someone"; subtitle(npc().m, mp(`The host left. ${who} is running the table now.`, `The host left! ${who} is in charge now! Yay, ${who}!`), "", 4); }
  }
  lastHost = room.host;
}
let dialogYes = null, dialogNo = null;
function askMarigold(title, text, yes, no, onYes, onNo = () => {}) {
  $("#leave-table-title").textContent = title; $("#leave-table-text").textContent = text;
  $("#leave-table-yes").textContent = yes; $("#leave-table-no").textContent = no;
  dialogYes = onYes; dialogNo = onNo; $("#leave-table").hidden = false;
  const n = npc(); subtitle(n.m, text, "", 4); marigoldUntil = clock + 2;
  audio.babble?.(n.m === "Peggy" ? "peggy" : "marigold", text.length);
}
// Leaving always ends your part in the room: polling stops, your seat frees up, and a host closes the table for everyone.
async function leaveTable() {
  if (!net?.code) return;
  online = false; onlineRound = -1; document.body.classList.remove("online");
  if (net.isHost) { try { await net.update({ phase: "closed" }); } catch { /* the room times out anyway */ } }
  await net.leave();
  renderRoom();
}
addEventListener("pagehide", () => {
  if (!net?.code) return;
  try { navigator.sendBeacon(`${net.base}/rooms/${net.code}/leave`, new Blob([JSON.stringify({ pid: net.pid, token: net.token })], { type: "text/plain" })); } catch { /* best effort */ }
});
function renderTitles() {
  $("#title-options").innerHTML = TITLES.map((t) => {
    const own = ownsTitle(t), on = (profile.title || "none") === t.id;
    const tag = own ? "" : t.earned ? `<small>${{ training: "Finish Gerald's training", shortcuts5: "Take 5 Fey Paths", nat20: "Roll a natural 20", wins10: "Win 10 races" }[t.earned]}</small>` : `<small>◉ ${t.price}</small>`;
    return `<button data-title="${t.id}" class="${on ? "active" : own ? "" : t.earned ? "earned" : "locked"}">${t.name}${tag}</button>`;
  }).join("");
}
function gorrakSay(kind) {
  const n = npc(), line = pick(n.gLines[kind] || GORRAK_LINES[kind]);
  $("#gorrak-line").textContent = line;
  subtitle(n.g, line, "", 2 + line.length * 0.05);
  const box = $(".gorrak-say"); box.classList.remove("talk"); void box.offsetWidth; box.classList.add("talk");
  gorrakUntil = clock + 1.6 + line.length * 0.035;
  audio.babble?.(n.g === "Borrak" ? "borrak" : "gorrak", line.length);
}
function renderHub() {
  renderTop();
  if (RACERS[profile.racer]?.dev && !DEV) { profile.racer = "fire"; profile.mount = "skillet"; }
  const r = withBonus(profile.racer, profile.bonus?.[profile.racer]), base = RACERS[profile.racer];
  document.documentElement.style.setProperty("--accent", r.hex);
  if (RACERS[profile.racer]?.dev && !DEV) { profile.racer = "fire"; profile.mount = "skillet"; }
  // Staff (developer) riders share ONE roster slot: the last staff member you picked, with a ▾ menu for the others.
  const staffPick = RACERS[profile.racer]?.dev ? profile.racer : RACERS[profile.staff]?.dev ? profile.staff : "gerald";
  $("#roster").innerHTML = Object.entries(RACERS).filter(([key, w]) => !w.dev || (DEV && key === staffPick)).map(([key, w]) =>
    `<button data-racer="${key}" class="${key === profile.racer ? "active" : ""}" style="--c:${w.hex}" aria-pressed="${key === profile.racer}" aria-label="${w.name}, ${w.element}"><span class="glyph">${GLYPHS[key] || "✦"}</span><span class="name">${w.name}</span></button>`).join("");
  if (DEV) { const orb = $(`#roster [data-racer="${staffPick}"]`); if (orb) orb.insertAdjacentHTML("afterend", `<button class="staff-caret" data-action="staff-menu" aria-label="Pick a staff rider" title="Gerald, Marigold or Gorrak">▾</button>`); }
  $("#hero-name").textContent = r.name;
  $("#hero-element").textContent = r.element;
  $("#hero-desc").textContent = r.description;
  $("#hero-trait").textContent = r.trait || "";
  $("#hero-stats").innerHTML = ["dex", "str", "con", "arc"].map((k) => `<div class="${r[k] > 0 ? "pos" : r[k] < 0 ? "neg" : ""}${r[k] !== base[k] ? " bonus" : ""}"><span>${k.toUpperCase()}</span><strong>${r[k] > 0 ? "+" : ""}${r[k]}</strong></div>`).join("");
  const pick = profile.bonus?.[profile.racer];
  $("#hero-bonus").hidden = !!base.trait;
  $("#hero-bonus").innerHTML = base.trait ? "" : `<span>Bonus point</span>${["dex", "str", "con", "arc"].map((k) => `<button data-bonus="${k}" class="${pick === k ? "active" : ""}">+1 ${k.toUpperCase()}</button>`).join("")}`;
  $("#mount-picker").innerHTML = mountsFor(profile.racer).map((m) => `<button data-mount="${m.id}" class="${m.owner ? "signature " : ""}${m.id === profile.mount ? "active" : ""}" aria-pressed="${m.id === profile.mount}" title="${m.owner ? "Signature mount for " + r.name : m.name}">${m.owner ? "★ " : ""}${m.name}</button>`).join("");
  heroSync();
  updateStand();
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
// ---------- Time Trial: you vs. your best ghost, with Gerald's medals ----------
let trial = false, ghostRec = null, ghostTick = 0;
const ghostKey = (id) => `rr-ghost-v1:${id}`;
function loadGhost(id) { try { return JSON.parse(localStorage.getItem(ghostKey(id)) || "null"); } catch { return null; } }
function medalTimes(id) { const c = COURSES.find((x) => x.id === id), total = c.length * c.laps; return { gerald: total / 34.2, gold: total / 32, silver: total / 30, bronze: total / 27.5 }; }
const MEDALS = [["gerald", "Gerald's Time", 120], ["gold", "Gold", 60], ["silver", "Silver", 30], ["bronze", "Bronze", 15]];
function medalFor(id, t) { const m = medalTimes(id); return MEDALS.find(([k]) => t <= m[k]) || null; }
function renderCourses() {
  document.body.classList.toggle("trial", settings.raceMode === "tt");
  $$("[data-race-mode]").forEach((b) => b.classList.toggle("active", b.dataset.raceMode === (settings.raceMode || "gp")));
  $$("[data-riders]").forEach((b) => b.classList.toggle("active", Number(b.dataset.riders) === (settings.riders || 4)));
  $("#course-grid").innerHTML = COURSES.map((c, i) =>
    `<button class="course-card ${course === c.id ? "active" : ""}" data-course="${c.id}" style="--c:#${c.accent.toString(16).padStart(6, "0")}" aria-pressed="${course === c.id}"><span class="num">${["I", "II", "III", "IV", "V", "VI"][i]} · ${c.region}</span><h2>${c.name}</h2><p>${c.description}</p><span class="meta">${c.difficulty} · ${(c.length / 1000).toFixed(2)} km</span></button>`).join("");
  $("#race-summary").textContent = `${profile.name} · ${RACERS[profile.racer].name} on a ${MOUNTS.find((m) => m.id === profile.mount).name.toLowerCase()}`;
  loadCourse(course);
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
const STAFF_LINES = { gerald: "Gerald's actually racing. In a hot rod. So you get me on the mic. Lucky you.", marigold: "Marigold's racing? Then who's... oh no. Peggy's on the booth. Somebody check on Peggy.", gorrak: "Gorrak is racing and BORRAK is minding the counter? Lock up the good hats." };
function applyBonus() {
  if (!race?.player) return;
  race.player.stats = withBonus(race.player.racer, profile.bonus?.[race.player.racer]);
  const line = caller.id === "peggy" ? "Gerald AND Mari are both racing, so I'm in charge! Nobody panic! I'm panicking a little!" : STAFF_LINES[race.player.racer];
  if (line) setTimeout(() => speak(line, 3), 2600);
}
function drawRaceMap() {
  if (!race) return;
  const id = race.course.id; let d = "";
  for (let i = 0; i <= 180; i++) { const q = minimapPoint((race.course.length * i) / 180, id); d += (i ? "L" : "M") + q.x.toFixed(2) + " " + q.y.toFixed(2) + " "; }
  $("#map-route").setAttribute("d", d);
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
  $("#steer-sens").value = settings.steer || "normal";
  $("#camera-dist").value = settings.camera || "normal";
  $("#chatter").value = settings.chatter || "normal";
  heroSync();
}

// Build the other courses while the title screen is up, so picking a map later doesn't freeze.
function schedulePrebuild() {
  const todo = COURSES.map((c) => c.id).filter((id) => !scene.isBuilt?.(id));
  if (!todo.length || !scene.prebuild) return;
  setTimeout(() => { if (screen !== "race" && screen !== "course" && screen !== "results") { scene.prebuild(todo[0]); } schedulePrebuild(); }, 1500); // keep going on any tavern screen
}

// Sound must never stop play: any audio failure (odd devices, suspended contexts) is swallowed and logged.
function safeAudio(fn) { try { const r = fn(); return r && typeof r.catch === "function" ? r.catch((e) => console.warn("audio:", e)) : r; } catch (e) { console.warn("audio:", e); } }

// ---------- Map notes: precise, pasteable feedback about a spot on a course ----------
// ---------- Developer unlock: ?dev=<passphrase> (only its SHA-256 ships in the game), ?dev=off to lock again ----------
const DEV_HASH = "16653e7cb25bc590a28f9a4c62edf0295d87b8d8a329758342ed5aa7de15d23a";
(async () => {
  let q = null; try { q = new URLSearchParams(location.search).get("dev"); } catch { /* fine */ }
  if (q === null) return;
  try { const u = new URL(location.href); u.searchParams.delete("dev"); history.replaceState(null, "", u); } catch { /* fine */ } // never leave the passphrase in the address bar
  if (q === "off") { try { localStorage.removeItem("rr-dev"); } catch { /* fine */ } DEV = false; if (profile.racer === "gerald") { profile.racer = "fire"; profile.mount = "skillet"; save("rr-profile-v3", profile); } renderHub(); return; }
  try {
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(q)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (h === DEV_HASH) { localStorage.setItem("rr-dev", "1"); DEV = true; document.documentElement.classList.add("mapnotes"); renderHub(); speak("Oh. OH. It's you. The hot rod is gassed up, boss.", 3); }
  } catch { /* no crypto.subtle: stay locked */ }
})();
// Map notes are a developer tool: enable on a device with ?mapnotes=on (remembered), disable with ?mapnotes=off.
const MAP_NOTES = (() => { try { const q = new URLSearchParams(location.search).get("mapnotes"); if (q === "on") localStorage.setItem("rr-mapnotes", "1"); if (q === "off") localStorage.removeItem("rr-mapnotes"); return localStorage.getItem("rr-mapnotes") === "1" || localStorage.getItem("rr-dev") === "1"; } catch { return false; } })();
document.documentElement.classList.toggle("mapnotes", MAP_NOTES);
const mapNotes = (() => { try { const v = JSON.parse(localStorage.getItem("rr-map-notes") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })();
function renderMapNotes() { const el = $("#map-notes-count"); if (el) el.textContent = `${mapNotes.length} saved.`; }
function markSpot() {
  if (!MAP_NOTES || screen !== "race" || !race) return;
  const p = race.player, c = race.course, L = c.length, inLap = ((p.progress % L) + L) % L, lap = Math.min(c.laps, Math.floor(Math.max(0, p.progress) / L) + 1);
  const where = `${c.name} · lap ${lap} · ${Math.round(inLap)} m (${Math.round((inLap / L) * 100)}%) · ${sectionAt(p.progress, course)}` +
    (p.sc ? ` · on Fey Path ${p.sc.i + 1}, ${Math.round(p.sc.t * 100)}% along, offset ${(p.sc.off || 0).toFixed(1)} m` : ` · lane ${p.lane >= 0 ? "+" : ""}${p.lane.toFixed(1)} m`) +
    ` · ${Math.round(Math.abs(p.speed) * 2.237)} mph${p.y > 0.05 ? " · airborne" : ""}`;
  const wasPaused = paused;
  if (!wasPaused) pause(true);
  setTimeout(() => {
    const text = prompt(`📍 ${where}\n\nWhat's wrong or worth changing here?`);
    if (text && text.trim()) { mapNotes.push(`${where} — ${text.trim()}`); save("rr-map-notes", mapNotes); subtitle("Gerald", "Noted! I'll pass it to the cartographer. He owes me money.", "", 2.5); }
    renderMapNotes();
    if (!wasPaused) pause(false);
  }, 40);
}

let titlePending = null;
// ---------- Try before you buy (Gorrak's counter) ----------
let trying = null;
function tryOn(key, item) {
  trying = { key, item };
  scene.setHero(profile.racer, profile.mount, { ...profile.cosmetics, [key]: item.id });
  $("#try-on-text").textContent = `Trying on ${item.name} · ◉ ${item.price}`;
  $("#try-on-buy").textContent = profile.coins >= item.price ? `Buy for ◉ ${item.price}` : `Need ◉ ${item.price - profile.coins} more`;
  $("#try-on-buy").disabled = profile.coins < item.price;
  $("#try-on").hidden = false; audio.effect("click");
}
function takeOff() { if (!trying) return; trying = null; $("#try-on").hidden = true; heroSync(); }

// ---------- What's new (player-facing headline features for this version) ----------
const NEWS = [
  "0.48: scenery sits on the ground everywhere, real launch ramps, windmills, a dragon skull with bone wings, Moonwillow giants, and new looks for Gorrak, Gerald and Marigold.",
  "Glimmerglen and Sunscar rebuilt: fairy waterfalls, a pixie village, a real Spore Bounce, a bazaar street, a proper pyramid and desert mirages.",
  "Frostveil rebuilt: race through a snowed-in fort, across the frozen Mirror Lake, past a glacier cave and over an aurora-lit gorge.",
  "Cinder Crown rebuilt: an ash-buried town, foundry towers, a lava river under the basalt bridge, obsidian arches and the Phoenix Gate.",
  "Lanternwood Circuit rebuilt in places: a solid waterfall grotto, a hollow fallen-giant log to ride through, a proper bridge fence, and a varied village.",
  "Fey Paths: one per race, solo or in a party. Ride through the gate itself to open it. Try a second and the fey come after you.",
]
function renderNews() {
  $("#news-list").innerHTML = NEWS.map((n) => `<li>${n}</li>`).join("");
  let seen = ""; try { seen = localStorage.getItem("rr-news-seen") || ""; } catch { /* fine */ }
  $("#news-pill").classList.toggle("fresh", seen !== VERSION);
  $("#news-pill").textContent = `✦ What's new in ${VERSION.replace(/\.0$/, "")}`;
}

// ---------- Gerald (or whoever's minding the mic while he races) ----------
const CALLERS = {
  gerald: { id: "gerald", name: "Gerald", role: "Race wizard", bank: GERALD, backs: "fire" },
  marigold: { id: "marigold", name: "Marigold", role: "On the mic for Gerald", bank: { ...GERALD, ...MARI_CALL }, backs: "shadow" },
  peggy: { id: "peggy", name: "Peggy", role: "On the mic (help)", bank: { ...GERALD, ...PEGGY_CALL }, backs: "*" },
};
let caller = CALLERS.gerald;
const CALL = () => caller.bank;
const backed = () => caller.backs === "*" || profile.racer === caller.backs;
// Gerald calls the race unless he's in it: then Marigold takes the portrait (and Peggy, if Marigold's racing too).
function wantedCaller() {
  const rs = race?.riders || [], g = !training && rs.some((r) => r.racer === "gerald"), m = rs.some((r) => r.racer === "marigold");
  return g ? (m ? "peggy" : "marigold") : "gerald";
}
function setCaller() {
  caller = CALLERS[wantedCaller()];
  $("#gerald .plate").textContent = caller.name;
  $("#gerald .speech b").textContent = caller.role;
  $("#gerald").setAttribute("aria-label", `${caller.name}, calling the race`);
  scene.setCaller?.(caller.id);
}
function speak(text, priority = 1, detail = "") {
  if (!text) return;
  if (clock < geraldUntil && priority < speechPriority) return; // never cut off something more important
  speechPriority = priority;
  $("#gerald-line").textContent = text;
  const secs = Math.min(5.5, 2 + text.length * 0.05);
  geraldUntil = clock + secs;
  nextIdle = clock + secs + ({ chatty: 6, normal: 11, quiet: 26 }[settings.chatter] || 11) + Math.random() * 8;
  subtitle(caller.name, text, detail, secs);
  audio.babble?.(caller.id, text.length);
}
function updateGerald() {
  if (race && caller.id !== wantedCaller()) setCaller(); // a party rider's pick can land a beat late: the portrait follows the roster all race long
  const talking = clock < geraldUntil;
  $("#gerald").classList.toggle("talking", talking);
  scene.gerald(clock < hornUntil ? "blow" : race?.phase === "countdown" && race.countdown < 1.6 ? "raise" : "idle", talking && clock >= hornUntil);
}


// ---------- online rally ----------
const API_BASE = (document.querySelector('meta[name="rally-api"]')?.content || location.origin).replace(/\/$/, "") + "/api";
const BOT_NAMES = ["Mosswick", "Fenn", "Aster", "Brindle", "Quill"];
let net = null, online = false, onlineRound = -1, sendTick = 0, resultsTimer = 0;
const meForNet = () => ({ name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: { ...profile.cosmetics, title: titleOf() } });
const localId = (nid) => (nid === net?.pid ? "you" : nid.startsWith("ai") ? nid : "p:" + nid);
const netId = (r) => (r.id === "you" ? net.pid : r.id.startsWith("p:") ? r.id.slice(2) : r.id);
function ensureNet() {
  if (net) return net;
  net = new RallyNet(API_BASE);
  { const raw = net.send.bind(net); net.send = (type, data, ...rest) => raw(type, ["s", "fx", "rod", "missile"].includes(type) ? { ...data, round: onlineRound } : data, ...rest); }
  const thisRace = (d) => d && (d.round === undefined || d.round === onlineRound); // stale "finished" states from the last race must not leak in
  net.on("lobby", () => { hostWatch(); renderRoom(); maybeStartOnline(); })
    .on("peers", renderRoom)
    .on("error", (m) => { if (screen === "online") $("#online-message").textContent = m; })
    .on("kicked", (m) => { $("#online-message").textContent = m; online = false; document.body.classList.remove("online"); renderRoom(); })
    .on("start", () => maybeStartOnline())
    .on("s", (d) => { if (!race || !online || !d?.id || !thisRace(d)) return; const r = race.riders.find((x) => x.id === localId(d.id)); if (r?.remote) race.applySnapshot(r, d); })
    .on("fx", (d) => { if (!race || !online || !thisRace(d)) return; const r = race.riders.find((x) => x.id === localId(d.target)); if (r && !r.remote) race.affect(r, d.fx); })
    .on("rod", (d) => { if (race && online && thisRace(d) && d.by !== net.pid) race.addRemoteRod(d, localId(d.by)); })
    .on("missile", (d) => { if (race && online && thisRace(d) && d.by !== net.pid) race.projectiles.push({ actor: localId(d.by), target: d.target ? localId(d.target) : null, origin: 0, end: d.end, lane: d.lane, life: 0.55, duration: 0.55, item: "Magic Missile", hit: false, cosmetic: true }); });
  return net;
}
function renderRoom() {
  const inRoom = !!net?.code;
  $("#online-start").hidden = inRoom;
  $("#online-room").hidden = !inRoom;
  const seated = inRoom ? net.players.slice().sort((a, b) => a.joined - b.joined) : []; // the booth fills while you're in a room (and stays filled between races)
  if (inRoom) { const used = new Set(seated.map((p) => p.racer)), spare = PLAYABLE.filter((k) => !used.has(k)); const want = Math.min(net.room.bots, 6 - seated.length); for (let i = 0; i < want; i++) seated.push({ pid: "bot" + i, racer: spare[(i * 2) % spare.length], mount: "shield", cosmetics: { hat: ["crown", "none", "wizard", "jester", "tophat"][i] } }); }
  if (inRoom) seated.forEach((p, i) => { if (p.pid === net.pid) seated[i] = { ...p, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics }; }); // your own seat shows you as you are now, not as the room last heard
  scene.setLobby?.(seated);
  updateStand();
  if (inRoom && net.room?.phase === "closed" && !net.isHost) { const n = net; online = false; document.body.classList.remove("online"); n.leave(); renderRoom(); $("#online-message").textContent = "The host closed the table."; return; }
  if (!inRoom) return;
  const room = net.room, host = net.isHost;
  if (screen === "online") loadCourse(room.course); // never from background polls (it swapped the world under races and previews)
  $("#room-code").textContent = net.code;
  const rows = net.players.slice().sort((a, b) => a.joined - b.joined).map((p) => {
    const w = RACERS[p.racer] || RACERS.fire, isMe = p.pid === net.pid, peer = net.peers.get(p.pid);
    const status = isMe ? "you" : peer ? (peer.state === "p2p" ? "p2p" : peer.state === "relay" ? "relay" : "") : "";
    const label = isMe ? "You" : peer ? ({ p2p: "Direct", relay: "Relay", connecting: "Connecting…" })[peer.state] : "Via host";
    return `<div class="room-player"><span class="orb" style="--c:${w.hex}">${GLYPHS[p.racer] || "✦"}</span><div><b>${esc(p.name)}${p.pid === room.host ? " ♛" : ""}</b><small>${p.cosmetics?.title ? `<i>${esc(p.cosmetics.title)}</i> · ` : ""}${w.name} · ${(MOUNTS.find((m) => m.id === p.mount) || MOUNTS[0]).name}</small></div><span class="status ${status}">${label}</span></div>`;
  });
  const bots = Math.min(room.bots, 6 - net.players.length);
  for (let i = 0; i < bots; i++) rows.push(`<div class="room-player empty"><span class="orb" style="--c:#7a6a5a">⚙</span><div><b>${BOT_NAMES[i]}</b><small>Tavern bot</small></div><span class="status">Bot</span></div>`);
  $("#room-players").innerHTML = rows.join("");
  $("#host-controls").hidden = !host;
  $("#room-courses").innerHTML = COURSES.map((c) => `<button data-room-course="${c.id}" class="${room.course === c.id ? "active" : ""}">${c.name}</button>`).join("");
  $("#room-bots").innerHTML = [0, 1, 2, 3, 4, 5].map((n) => `<button data-room-bots="${n}" class="${room.bots === n ? "active" : ""} ${n > 6 - net.players.length ? "over" : ""}">${n}</button>`).join("");
  const hostName = net.players.find((p) => p.pid === room.host)?.name || "the host";
  $("#room-wait").textContent = host ? `${COURSES.find((c) => c.id === room.course).name} · share the code, then start when everyone's in.` : `Waiting for ${hostName} to start on ${COURSES.find((c) => c.id === room.course).name}…`;
}
async function maybeStartOnline() {
  const room = net?.room;
  if (!room || room.phase !== "racing" || room.round === onlineRound || !room.start) return;
  onlineRound = room.round;
  const humans = net.players.slice().sort((a, b) => a.joined - b.joined);
  const used = new Set(humans.map((p) => p.racer)), spare = PLAYABLE.filter((k) => !used.has(k));
  const roster = humans.map((p, slot) => p.pid === net.pid
    ? { id: "you", name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, kind: "local", slot }
    : { id: "p:" + p.pid, name: p.name, racer: p.racer, mount: p.mount, cosmetics: p.cosmetics, kind: "remote", slot });
  roster.sort((a, b) => (a.kind === "local" ? -1 : b.kind === "local" ? 1 : 0)); // the local rider must be riders[0]
  for (let i = 0; i < Math.min(room.bots, 6 - humans.length); i++)
    roster.push({ id: "ai" + i, name: BOT_NAMES[i], racer: spare[(i * 2) % spare.length], mount: "shield", cosmetics: { hat: ["crown", "none", "wizard", "jester", "tophat"][i] }, kind: net.isHost ? "bot" : "remote", slot: humans.length + i });
  course = room.course;
  await loadCourse(course);
  race = new Race({ course, roster });
  race.countdown = Math.max(0.6, (room.start - net.serverNow()) / 1000);
  race.onEffect = (r, fx) => net.send("fx", { target: netId(r), fx }, true);
  race.onRod = (rod) => net.send("rod", { s: rod.s, lane: rod.lane, grease: rod.grease, by: net.pid }, true);
  online = true; trial = false; scene.setGhost?.(null);
  document.body.classList.add("online");
  savedResult = false; accumulator = 0; lastCount = 0;
  setScreen("race");
  safeAudio(() => audio.newRace?.());
  scene.startRace(race);
  dnfAt = 0; drawRaceMap(); applyBonus();
  saidBet = false; lastRank = 0; lastLap = 1;
  speak(`An online rally! ${humans.length} rider${humans.length > 1 ? "s" : ""} on the line. Bets are open. Mine are already placed.`, 3);
}
function sendOnlineState() {
  if (!online || !race || !net) return;
  if (++sendTick % 3) return; // 20 Hz
  net.send("s", { id: net.pid, ...race.snapshot() });
  if (net.isHost) for (const r of race.riders) if (r.id.startsWith("ai")) net.send("s", { id: r.id, ...race.snapshot(r) });
}

// Courses build on demand (the first time only — after that they're cached and switch instantly).
// A small "painting the track" card goes up first so the moment of work reads as loading, not a freeze.
const loading = new Map(); // one load per course at a time: a second request just waits for the first
function loadCourse(id) {
  if (!scene.isBuilt || scene.isBuilt(id)) { scene.buildCourse(id); return Promise.resolve(); }
  if (loading.has(id)) return loading.get(id).then(() => scene.buildCourse(id));
  const job = loadCourseNow(id).finally(() => loading.delete(id));
  loading.set(id, job);
  return job;
}
function loadCourseNow(id) {
  $("#build-name").textContent = COURSES.find((c) => c.id === id)?.name || "";
  const bar = $("#build-bar");
  bar.style.transition = "none"; bar.style.width = "0%"; $("#build-veil").hidden = false; void bar.offsetWidth;
  bar.style.transition = ""; bar.style.width = "65%";
  return new Promise((done) => setTimeout(() => requestAnimationFrame(() => {
    scene.buildCourse(id);
    bar.style.width = "100%";
    setTimeout(() => { $("#build-veil").hidden = true; done(); }, 280);
  }), 320));
}

// ---------- race ----------
async function startRace() {
  await safeAudio(() => audio.start());
  const riders = Math.max(4, Math.min(6, settings.riders || 4));
  await loadCourse(course);
  trial = settings.raceMode === "tt";
  if (trial) {
    // just you, no Fate dice, one Haste in your pocket, and your best ghost to chase
    race = new Race({ course, roster: [{ id: "you", name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, kind: "local", slot: 0 }] });
    for (const p of race.pickups) { p.active = false; p.respawnAt = Infinity; }
    race.player.item = "Haste"; race.player.roll = 20;
    ghostRec = []; ghostTick = 0;
    scene.setGhost?.(loadGhost(course));
    savedResult = false; accumulator = 0; lastCount = 0;
    setScreen("race"); audio.newRace?.(); scene.startRace(race);
    saidBet = true; lastRank = 0; lastLap = 1;
    const best = loadGhost(course);
    speak(best ? `Time Trial! Your ghost ran ${timeString(best.time)}. Beat it, or I'm telling everyone.` : "Time Trial! No ghost yet, so set a time and haunt yourself later.", 3);
    return;
  }
  scene.setGhost?.(null);
  const others = PLAYABLE.filter((x) => x !== profile.racer).sort(() => Math.random() - 0.5);
  race = riders === 4 ? new Race({ racer: profile.racer, mount: profile.mount, name: profile.name, course, cosmetics: profile.cosmetics }) : new Race({ course, roster: [{ id: "you", name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, kind: "local", slot: 0 }, ...Array.from({ length: riders - 1 }, (_, i) => ({ id: "ai" + i, name: BOT_NAMES[i], racer: others[i], mount: mountsFor(others[i]).find((m) => m.owner)?.id || "shield", cosmetics: { hat: ["crown", "none", "wizard", "jester", "tophat"][i] }, kind: "bot", slot: i + 1 }))] });
  savedResult = false;
  accumulator = 0;
  lastCount = 0;
  setScreen("race");
  safeAudio(() => audio.newRace?.());
  scene.startRace(race);
  dnfAt = 0; drawRaceMap(); applyBonus();
  saidBet = false; lastRank = 0; lastLap = 1;
  speak(pick(CALL().intro), 3);
}
// Gerald's commentary: picks a line for each race event; detail keeps the rules info (rolls, saves) glanceable.
function geraldReact(e) {
  const vars = { name: profile.name, wisp: RACERS[profile.racer].name, roll: e.roll };
  const mine = !e.actor || e.actor === "you";
  switch (e.type) {
    case "go": return speak(pick(CALL().go), 3);
    case "pickup": return speak(pick(CALL().pickup), 1);
    case "roll-result":
      if (e.roll === 20) return speak(pick(CALL().nat20), 3, `Natural 20 · ${e.item}`);
      if (e.roll === 1) return speak(pick(CALL().nat1), 3, `Natural 1 · ${e.item}`);
      return speak(pick(e.roll >= 12 ? CALL().rollHigh : CALL().rollLow, vars), 1, `Rolled ${e.roll} · ${e.item}`);
    case "cast":
      if (e.actor && e.actor !== "you") return speak(pick(CALL().botCast, { rival: race.riders.find((r) => r.id === e.actor)?.name || "A rival", item: e.item }), 1, e.item);
      return speak(pick(CALL().cast[e.item] || CALL().go), 2, e.item);
    case "squash": return speak(pick(CALL().squash), 2, e.text);
    case "squashed": return speak(pick(CALL().squashed), 2);
    case "reflect": return speak(pick(CALL().reflect), 2);
    case "dodge": return speak(pick(CALL().dodge), 1);
    case "shortcut": return speak(pick(CALL().shortcut), 3, e.text);
    case "gate": return speak(e.text, 1);
    case "fey-ahead": return speak(e.text, 3); // which side, before you get there
    case "hit": return speak(pick(mine ? CALL().hit : CALL().hitThem), 2, /DEX/.test(e.text) ? e.text : "");
    case "save": return speak(pick(CALL().save), 1, e.text);
    case "trick": return speak(pick(CALL().trick), 2, e.text);
    case "ramp": return speak(e.text, 1);
    case "boost": return e.tier >= 2 ? speak(pick(e.tier >= 3 ? CALL().driftArcane : CALL().driftGold), 1) : undefined;
    case "finish": {
      const won = race.standings()[0]?.id === "you";
      return speak(pick(won ? (backed() ? CALL().finishWinEmber : CALL().finishWin) : CALL().finishOther), 3);
    }
    default: return e.text ? speak(e.text, 0) : undefined;
  }
}
function geraldWatch() {
  if (!race || race.phase !== "race") return;
  const standing = race.standings(), rank = standing.findIndex((r) => r.id === "you") + 1, lap = Math.floor(race.player.progress / race.length) + 1;
  if (!saidBet && race.time > 2.5) { saidBet = true; speak(pick(backed() ? CALL().backingYou : CALL().notBackingYou, { wisp: RACERS[profile.racer].name }), 2); }
  if (lap > lastLap && lap === race.course.laps) speak(pick(CALL().finalLap), 3);
  lastLap = lap;
  if (lastRank && rank !== lastRank && race.time > 5) {
    if (rank === 1) speak(pick(CALL().lead, { name: profile.name }), 2);
    else if (lastRank === 1) speak(pick(CALL().leadLost, { rival: standing[0].name }), 2);
    else if (rank === race.riders.length && race.riders.length > 2) speak(pick(CALL().last), 1);
  }
  lastRank = rank;
  if (clock > nextIdle && clock > geraldUntil && !training) speak(pick(CALL().idle), 0);
}
// ---------- Gerald's tutorial: each step advances when you actually do the thing ----------
const TUTORIAL = [
  { title: "Get rolling", key: "W", touch: "Gas is automatic", text: "Hold W (or ↑) to race forward.", done: (p) => p.speed > 14 },
  { title: "Steer", key: "A · D", touch: "Slide your left thumb", text: "Steer with A and D (or ← →) to follow the road.", done: (p, ev, st) => st.steered > 1.2 },
  { title: "Drift for a boost", key: "Shift", touch: "Hold DRIFT", text: "On a bend, turn and HOLD drift. Sparks go blue → gold → purple. Let go for a boost!", done: (p, ev) => ev.some((e) => e.type === "boost" && e.tier) },
  { title: "Grab a Fate die", key: "D20", touch: "Drive through one", text: "Golden dice on the road roll you a random spell. Higher rolls, bigger magic.", done: (p, ev) => ev.some((e) => e.type === "pickup") },
  { title: "Cast your spell", key: "E", touch: "Tap CAST", text: "When the die settles, cast it! Missiles hit riders ahead; grease and rods drop behind you.", done: (p, ev) => ev.some((e) => e.type === "cast" && (!e.actor || e.actor === "you")) },
  { title: "Hop", key: "Space", touch: "HOP", text: "Tap hop to jump over rocks and spills. Ramps launch you; hold drift in the air to trick for a boost.", done: (p, ev) => ev.some((e) => e.type === "jump") || p.y > 0.6 },
  { title: "Take a Fey Path", key: "Keep to that side", touch: "Keep to that side", text: "Gerald calls out each Fey Path ahead. You get one per race, so pick it well! Keep to that side of the road and drive through the glowing rune gate at speed to open a secret shortcut.", done: (p, ev) => ev.some((e) => e.type === "shortcut") },
];
let tut = null, training = false;
// Gerald's Training: just you on an empty Lanternwood, no clock pressure; each step must be done to move on.
async function startTraining() {
  await safeAudio(() => audio.start());
  course = "wildwood";
  await loadCourse(course);
  race = new Race({ course, roster: [{ id: "you", name: profile.name, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, kind: "local", slot: 0 }] });
  race.total = 1e9; // the lesson never "finishes" a lap count; it ends when every step is done
  training = true; online = false; trial = false; scene.setGhost?.(null); savedResult = false; accumulator = 0; lastCount = 0;
  setScreen("race");
  document.body.classList.add("training");
  safeAudio(() => audio.newRace?.());
  scene.startRace(race);
  dnfAt = 0; drawRaceMap(); applyBonus();
  saidBet = true; lastRank = 0; lastLap = 1;
  tut = { i: 0, steered: 0, stepTime: 0 }; showCoach();
  speak("Welcome to Gerald's Training! Just you, the road, and my extremely reasonable instructions.", 3);
}
function startTutorial() { tut = { i: 0, steered: 0, stepTime: 0 }; showCoach(); }
function showCoach() {
  const s = TUTORIAL[tut.i], el = $("#coach");
  $("#coach-step").textContent = `${tut.i + 1} / ${TUTORIAL.length}`;
  $("#coach-title").textContent = s.title;
  $("#coach-text").textContent = s.text;
  $("#coach-key").textContent = touchMode ? s.touch : s.key;
  el.hidden = false; el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
}
function endTutorial(finished) {
  tut = null; $("#coach").hidden = true;
  const first = !profile.tutorialDone;
  profile.tutorialDone = true;
  if (finished && first) profile.coins += 50;
  save("rr-profile-v3", profile); renderTop();
  if (finished) speak(first ? "Training complete! Fifty coins for your trouble. Now go win me some gold." : "Training complete! Still got it.", 3);
  if (training) setTimeout(() => { if (training) { training = false; document.body.classList.remove("training"); race = null; setScreen("hub"); } }, finished ? 4200 : 300);
}
function tutorialTick(dt, events) {
  if (tut) $("#coach").classList.toggle("waiting", !race || race.phase !== "race" || race.time < 1.2); // appear a beat after GO
  if (!tut || !race || race.phase !== "race") return;
  tut.stepTime += dt;
  if (Math.abs(touchSteer) > 0.3 || keys.KeyA || keys.KeyD || keys.ArrowLeft || keys.ArrowRight || Math.abs(padState.steer) > 0.3) tut.steered += dt;
  if (TUTORIAL[tut.i].done(race.player, events, tut)) {
    tut.i++; tut.stepTime = 0; audio.effect("save"); buzz(20);
    if (tut.i >= TUTORIAL.length) endTutorial(true); else showCoach();
  }
}

// ---------- controllers (standard mapping: Xbox / PlayStation / Switch Pro) ----------
const padState = { steer: 0, gas: 0, brake: 0, drift: false, prev: [] };
function readPad() {
  const pad = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected);
  if (!pad) { padState.steer = padState.gas = padState.brake = 0; padState.drift = false; return; }
  const b = (i) => pad.buttons[i]?.value || (pad.buttons[i]?.pressed ? 1 : 0), x = pad.axes[0] || 0;
  padState.steer = Math.abs(x) > 0.15 ? Math.sign(x) * (Math.abs(x) - 0.15) / 0.85 : (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
  padState.gas = b(7); padState.brake = Math.max(b(6), b(1)); padState.drift = b(5) > 0.5 || b(4) > 0.5;
  const pressed = (i) => b(i) > 0.5 && !padState.prev[i];
  if (screen === "race" && race && !paused) { if (pressed(0)) race.jump(); if (pressed(2)) race.cast(); if (pressed(3)) race.cycleTarget(); }
  if (pressed(9)) { if (screen === "race") pause(!paused); }
  if (pressed(0)) { if (screen === "title") actions.enter(); else if (screen === "course") startRace(); else if (screen === "results" && !online) startRace(); else if (paused) pause(false); }
  padState.prev = pad.buttons.map((x) => x.pressed);
}

function pause(value) {
  if (screen !== "race" || !race || race.phase === "finished") return;
  paused = value && !online; // online races keep running: everyone shares one clock
  clearKeys();
  $("#pause-overlay").hidden = !value;
  audio.setPaused(value);
}
// If High quality can't hold ~38 fps for a few seconds of racing, step down to Performance once and say so.
let perfSamples = 0, perfTime = 0, perfDowngraded = false;
function perfWatch(dt) {
  if (perfDowngraded || settings.quality !== "high" || race.phase !== "race") return;
  perfSamples++; perfTime += dt;
  if (perfTime > 4) {
    const fps = perfSamples / perfTime; perfSamples = 0; perfTime = 0;
    if (fps < 38) { perfDowngraded = true; settings.quality = "low"; scene.setQuality("low"); save("rr-settings-v3", settings); speak("Gerald turned the sparkle down a notch so the race runs smoothly. Camp & sound if you want it back.", 2); }
  }
}
let dnfAt = 0;
function dnfWatch() {
  const p = race.player, el = $("#dnf-timer");
  if (training || race.phase !== "race" || p.finished) { el.hidden = true; return; }
  const others = race.riders.filter((r) => r !== p), trigger = online ? others.some((r) => r.id.startsWith("p:") && r.finished) : others.length && others.every((r) => r.finished);
  if (!trigger) { dnfAt = 0; el.hidden = true; return; }
  if (!dnfAt) dnfAt = clock + 15;
  const left = Math.ceil(dnfAt - clock);
  el.hidden = false; $("#dnf-count").textContent = left;
  if (left <= 0) {
    p.finished = true; p.dnf = true; p.finishTime = 1e6; race.finishers.push(p); race.phase = "finished"; el.hidden = true;
    speak("Time's up! Gerald is marking that a DNF. Did Not… Fully commit.", 3);
  }
}
// Record ~10 samples a second; show how far ahead/behind the ghost you are.
function trialTick(dt) {
  const p = race.player;
  if (race.phase === "race" && !p.finished && (ghostTick += dt) >= 0.1) {
    ghostTick = 0;
    ghostRec.push(+race.time.toFixed(2), +p.progress.toFixed(2), +p.lane.toFixed(2), +p.y.toFixed(2), +p.heading.toFixed(3), p.sc ? p.sc.i : -1, p.sc ? +p.sc.t.toFixed(3) : 0, p.sc ? +(p.sc.off || 0).toFixed(2) : 0);
  }
  const el = $("#ghost-delta"), g = scene.ghostAt?.(race.time);
  if (!g || race.phase !== "race") { el.hidden = true; return; }
  const d = (g.progress - p.progress) / Math.max(12, p.speed);
  el.hidden = false; el.textContent = `vs ghost ${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}s`;
  el.classList.toggle("ahead", d <= 0); el.classList.toggle("behind", d > 0);
}
function trialResults() {
  savedResult = true;
  $("#ghost-delta").hidden = true;
  const t = race.player.finishTime, old = loadGhost(course), pb = !old || t < old.time;
  if (pb) { try { localStorage.setItem(ghostKey(course), JSON.stringify({ time: t, racer: profile.racer, mount: profile.mount, cosmetics: profile.cosmetics, samples: ghostRec })); } catch { /* storage full: keep racing */ } }
  profile.medals ||= {};
  const medal = medalFor(course, t), had = profile.medals[course], rankOf = (k) => MEDALS.findIndex(([m]) => m === k);
  let earned = 0;
  if (medal && (had === undefined || rankOf(medal[0]) < rankOf(had))) { for (const [k, , coins] of MEDALS.slice(rankOf(medal[0]))) if (had === undefined || rankOf(k) < rankOf(had)) earned += coins; profile.medals[course] = medal[0]; }
  profile.coins += earned; save("rr-profile-v3", profile); renderTop();
  const m = medalTimes(course);
  $("#result-heading").textContent = medal ? `${medal[1]}!` : "Run complete.";
  $("#result-subtitle").textContent = `${COURSES.find((c) => c.id === course).name} · ${timeString(t)}${pb ? " · new personal best, ghost saved" : ` · best ${timeString(old.time)}`}${earned ? ` · +${earned} coins` : ""}`;
  $("#result-table").innerHTML = MEDALS.map(([k, name]) => `<div class="result-row ${medal?.[0] === k ? "you" : ""}"><span class="rank">${{ gerald: "✦", gold: "1", silver: "2", bronze: "3" }[k]}</span><div>${name}<small>${t <= m[k] ? "earned" : "target"}</small></div><span>${timeString(m[k])}</span></div>`).join("");
  scene.setPodium?.([{ racer: profile.racer, mount: profile.mount, cosmetics: { ...profile.cosmetics, ...(medal ? { hat: "victory" } : {}) }, you: true }]);
  setScreen("results");
  audio.effect("finish");
  speak(medal?.[0] === "gerald" ? "You beat MY time? I demand a recount. And a nap." : medal ? `${medal[1]}! Gerald is mildly impressed.` : "Respectable. Now do it faster.", 3);
}
// Offline: when you cross the line, fast-forward the bots so the board shows their real times.
// Only bots still out 15 s after your finish get a DNF (the same rule you race under).
function finishBotsOffline() {
  if (online || training || trial || !race) return;
  const limit = Math.min(race.player.finishTime, 1e5) + 15;
  const phase = race.phase; race.phase = "race"; // the race stops advancing once you're done, so run it on briefly
  for (let i = 0; i < 30 * 240 && race.riders.some((r) => !r.finished) && race.time < limit; i++) { race.phase = "race"; race.step(1 / 30, {}); } // the step re-ends the race each time you're finished
  race.phase = phase;
  if (Array.isArray(race.events)) race.events.length = 0; // no stray commentary or sounds from the fast-forward
  for (const r of race.riders) if (!r.finished) { r.finished = true; r.dnf = true; r.finishTime = 1e6; }
}
function results() {
  dnfAt = 0;
  if (!savedResult) finishBotsOffline();
  if (trial && !savedResult) return trialResults();
  if (savedResult) return;
  savedResult = true;
  profile.races++;
  const standing = race.standings(), rank = standing.findIndex((r) => r.id === "you") + 1;
  const firstWin = rank === 1 && profile.wins === 0;
  if (rank === 1) profile.wins++;
  const newBest = !race.player.dnf && (!profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course]);
  const dnf = !!race.player.dnf, earned = dnf ? 5 : (COIN_REWARDS[rank - 1] ?? 10) + (newBest ? 20 : 0);
  profile.coins += earned;
  if (!race.player.dnf) {
    if (!profile.best || race.player.finishTime < profile.best) profile.best = race.player.finishTime;
    if (!profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course]) profile.bestByCourse[course] = race.player.finishTime;
  }
  save("rr-profile-v3", profile);
  $("#result-heading").textContent = race.player.dnf ? "Did not finish." : rank === 1 ? "A little legend!" : `${ordinal(rank)} at the line.`;
  $("#result-subtitle").textContent = `${COURSES.find((c) => c.id === course).name} · ${timeString(race.player.finishTime)} · +${earned} coins${newBest ? " (new course best!)" : ""}${firstWin ? " · Victory crown unlocked! Gorrak has it ready at the counter." : rank === 1 ? " · Gerald reluctantly admits he is impressed." : ""}`;
  renderTop();
  renderResultTable();
  scene.setPodium?.(standing.slice(0, 3).map((r, i) => ({ racer: r.racer, mount: r.mount, cosmetics: { ...(r.id === "you" ? profile.cosmetics : r.cosmetics || {}), ...(i === 0 ? { hat: "victory" } : {}) }, you: r.id === "you" })));
  if (tut) endTutorial(false);
  setScreen("results");
  if (Math.random() < 0.45) setTimeout(() => { if (screen === "results") marigoldSay("gerald"); }, 4200); // Marigold has opinions about Gerald
  audio.effect("finish");
}
const BOT_DNF = ["DNF · stopped for snacks", "DNF · chasing a butterfly", "DNF · still reading the rules", "DNF · Gerald bet against them", "DNF · took a wrong turn at the tavern"];
function renderResultTable() {
  const standing = race.standings();
  $("#result-table").innerHTML = standing.map((r, i) =>
    `<div class="result-row ${r.id === "you" ? "you" : ""}"><span class="rank">${i + 1}</span><div>${esc(r.name)}${r.id === "you" ? " · you" : ""}<small>${RACERS[r.racer].element}</small></div><span>${r.finished ? (r.finishTime >= 1e5 ? (r.id.startsWith("ai") ? BOT_DNF[i % BOT_DNF.length] : "DNF") : timeString(r.finishTime)) : r.id.startsWith("ai") && race.riders.every((x) => x.id.startsWith("ai") || x.finished) ? BOT_DNF[i % BOT_DNF.length] : online ? "still racing…" : `${Math.ceil(race.total - r.progress)} m back`}</span></div>`).join("");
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
  $("#die").style.setProperty("--dice-color", STAFF_FX[profile.racer]?.dice || COSMETICS.dice.find((c) => c.id === profile.cosmetics.dice)?.color || "#305a4c");
  $("#spell").textContent = rolling ? "Fate is rolling…" : p.item || "Find a Fate die";
  $("#spell-hint").textContent = p.item ? "E / Cast" : "Golden dice on the road";
  if (touchMode) {
    const cb = $(".t-cast");
    cb.innerHTML = rolling ? "<b>?</b><small>rolling…</small>" : p.item ? `<b>${p.roll || ""}</b><small>${p.item}</small>` : "<small>no spell</small>";
    cb.classList.toggle("empty", !p.item && !rolling); cb.classList.toggle("rolling", rolling);
  }
  const tier = p.drift >= 2.1 ? 3 : p.drift >= 1.4 ? 2 : p.drift >= 0.8 ? 1 : 0;
  const meter = $("#boost-meter");
  meter.style.setProperty("--tier", p.boost > 0 ? "#ffcc3d" : TIER[tier]);
  meter.firstElementChild.style.width = Math.min(100, (p.boost > 0 ? p.boost / 4 : p.drift / 2.5) * 100) + "%";
  $("#boost-label").textContent = p.boost > 0 ? "Boost!" : tier ? ["", "Blue spark — let go!", "Gold spark — let go!", "Arcane spark — let go!"][tier] : p.drifting ? `Hold ${p.driftSign < 0 ? "left" : "right"}…` : "Turn + hold Shift";
  $("#race-status").textContent = p.ward > 0 ? "Ward!" : p.stun > 0 ? "Staggered!" : p.trickShown && p.y > 0.05 ? ["Barrel roll!", "Front flip!", "Spin!"][p.trickKind || 0] : "";
  const count = race.phase === "countdown" ? Math.max(1, Math.ceil(race.countdown)) : race.time < 0.8 ? "GO!" : "";
  if (count !== lastCount) { const el = $("#countdown"); el.textContent = count; el.classList.remove("tick"); void el.offsetWidth; if (count) el.classList.add("tick"); lastCount = count; }
  $("#course-section").textContent = sectionAt(p.progress, course);
  const target = race.riders.find((r) => r.id === race.targetId);
  $("#target-readout").textContent = target ? `Target locked: ${target.name} · ${Math.round(target.progress - p.progress)} m` : p.item === "Magic Missile" ? "Q to lock a target" : "";
  $("#race-music").textContent = audio.trackName?.() || "";
  const svg = $("#map-svg");
  for (let i = svg.querySelectorAll(".rival").length; i < race.riders.length - 1; i++) {
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", "3"); c.setAttribute("class", "rival"); c.id = "map-rival-" + i; svg.insertBefore(c, $("#map-player"));
  }
  $("#position-of").textContent = `of ${race.riders.length}`;
  race.riders.forEach((r, i) => { const dot = $("#map-" + (i === 0 ? "player" : "rival-" + (i - 1))), m = minimapPoint(r.progress, race.course.id); dot.setAttribute("cx", m.x.toFixed(2)); dot.setAttribute("cy", m.y.toFixed(2)); });
}

// ---------- actions & input ----------
const actions = {
  hub: () => {
    if (["titles", "cosmetics", "profile", "settings", "controls"].includes(screen) && net?.code) { takeOff(); setScreen("online"); return; }
    if (screen === "online" && net?.code) { askMarigold("Leaving the table?", net.isHost ? mp("You're the host, sweetie. Leave and the whole party gets dismissed.", "You're the host! If you leave, everybody has to go home! Are you sure?") : mp("Leaving the table? Your seat goes back to the regulars.", "Leaving already? Your seat will miss you! I'll miss you!"), "Leave the table", "Stay", async () => { await leaveTable(); setScreen("hub"); }); return; }
    setScreen("hub");
  },
  enter: async () => {
    if (entering) return;
    entering = true;
    await safeAudio(() => audio.start());
    audio.setOutside?.(false); // the music swells as the door opens
    // never wait on frames forever (background tabs pause them): the door gets 1.6 s at most
    const wash = $("#door-wash"); wash.className = "";
    setTimeout(() => { if (entering) wash.className = "on"; }, 850); // warm light floods in as the door opens
    if (screen === "title" && scene.playEnter) await Promise.race([scene.playEnter(), new Promise((r) => setTimeout(r, 1600))]);
    setTimeout(() => (wash.className = "off"), 120);
    if (screen !== "title") { entering = false; return; } // something else already took us elsewhere
    entering = false;
    const invite = new URLSearchParams(location.search).get("room");
    if (invite && /^[A-Za-z]{4}$/.test(invite) && !net?.code) { setScreen("online"); $("#join-code").value = invite.toUpperCase(); actions["join-room"](); }
    else setScreen("hub");
  },
  home: () => (screen === "race" ? pause(true) : screen !== "title" && setScreen("hub")),
  title: () => { race = null; setScreen("title"); scene.playExit?.(); },
  cosmetics: () => { setScreen("cosmetics"); gorrakSay("hello"); }, course: () => { if (net?.code) { askMarigold("Racing solo?", net.isHost ? mp("Race alone and your table closes, sugar. Your friends get sent home.", "If you race alone, the table closes and your friends go home! Sad!") : mp("You'll leave your friends' table if you race alone.", "Racing alone means leaving your friends' table! Are you sure?"), "Race solo", "Stay with the party", async () => { await leaveTable(); setScreen("course"); }); return; } setScreen("course"); },
  profile: () => setScreen("profile"), settings: () => setScreen("settings"), controls: () => setScreen("controls"),
  start: startRace, restart: startRace,
  pause: () => pause(true), resume: () => pause(false),
  quit: () => ($("#exit-confirm").hidden = false),
  "cancel-exit": () => ($("#exit-confirm").hidden = true),
  "confirm-exit": () => { $("#exit-confirm").hidden = true; race = null; if (training) { training = false; tut = null; $("#coach").hidden = true; document.body.classList.remove("training"); } setScreen(online ? "online" : "hub"); },
  online: () => { setScreen("online"); if (!net?.code) marigoldSay("hello"); },
  titles: () => { setScreen("titles"); renderTitles(); marigoldSay("titles"); },
  "host-room": async () => { $("#online-message").textContent = "Opening a room…"; try { await ensureNet().host(meForNet()); $("#online-message").textContent = ""; renderRoom(); marigoldSay("host"); } catch (e) { $("#online-message").textContent = e.message; } },
  "join-room": async () => {
    const code = $("#join-code").value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { $("#online-message").textContent = "Room codes are 4 letters."; return; }
    $("#online-message").textContent = "Joining…";
    try { await ensureNet().join(code, meForNet()); $("#online-message").textContent = ""; renderRoom(); marigoldSay("join"); } catch (e) { $("#online-message").textContent = e.message; }
  },
  "leave-room": async () => { await leaveTable(); marigoldSay("leave"); },
  "copy-link": async () => { try { await navigator.clipboard.writeText(shareLink(net.code)); $("#online-message").textContent = "Invite link copied!"; } catch { $("#online-message").textContent = shareLink(net.code); } },
  "room-start": async () => {
    if (!net?.isHost) return;
    try { await net.update({ phase: "racing", start: net.serverNow() + 5000 }); net.send("start", {}, true); maybeStartOnline(); } catch (e) { $("#online-message").textContent = e.message; }
  },
  "room-lobby": async () => { race = null; if (net?.isHost) { try { await net.update({ phase: "lobby" }); } catch { /* poll will catch up */ } } setScreen("online"); },
  "save-profile": () => {
    const wanted = $("#rider-name").value.trim().replace(/\s+/g, " ").slice(0, 24) || "Rider";
    if (RESERVED.test(wanted.replace(/\s/g, "")) && !DEV) { $("#rider-name").value = profile.name; $("#profile-message").textContent = "That name belongs to the management. Gerald says pick another."; return; }
    profile.name = wanted;
    $("#rider-name").value = profile.name;
    $("#profile-message").textContent = save("rr-profile-v3", profile) ? "Rider saved. See you on the starting line." : "Rider updated for this session. Browser storage is unavailable.";
    renderTop();
  },
  "skip-tutorial": () => endTutorial(false),
  "replay-tutorial": () => startTraining(),
  training: () => { if (net?.code) { askMarigold("Training alone?", mp("Gerald's training is a solo lesson, so you'd leave the table.", "Gerald's training is just you! So you'd have to leave the table. Okay?"), "Leave and train", "Stay", async () => { await leaveTable(); startTraining(); }); return; } startTraining(); },
  "stay-table": () => { $("#leave-table").hidden = true; const f = dialogNo; dialogNo = dialogYes = null; f?.(); },
  "confirm-leave-table": async () => { $("#leave-table").hidden = true; const f = dialogYes; dialogNo = dialogYes = null; await f?.(); },
  lounge: () => { const on = !document.body.classList.contains("lounge"); document.body.classList.toggle("lounge", on); scene.lounge = on; $("#lounge-btn").textContent = on ? "✕" : "☕"; },
  "mark-spot": () => markSpot(),
  "try-buy": () => { if (!trying) return; const { key, item } = trying; document.querySelector(`[data-cosmetic="${key}"][data-value="${item.id}"]`)?.click(); },
  "try-off": () => takeOff(),
  "title-buy": () => { if (titlePending) document.querySelector(`[data-title="${titlePending}"]`)?.click(); },
  "title-cancel": () => { titlePending = null; $("#title-confirm").hidden = true; },
  "party-rider": () => setScreen("hub"),
  "staff-menu": () => {
    const menu = $("#staff-menu"), orb = $(`#roster [data-racer="${RACERS[profile.racer]?.dev ? profile.racer : profile.staff || "gerald"}"]`);
    menu.innerHTML = Object.entries(RACERS).filter(([, w]) => w.dev).map(([k, w]) => `<button data-staff="${k}" class="${k === profile.racer ? "active" : ""}" style="--c:${w.hex}"><span class="glyph">${GLYPHS[k] || "✦"}</span>${w.name}</button>`).join("");
    if (orb) { const r = orb.getBoundingClientRect(); menu.style.left = `${r.left + r.width / 2}px`; menu.style.bottom = `${innerHeight - r.top + 10}px`; }
    menu.hidden = !menu.hidden;
  },
  "back-to-table": () => setScreen("online"),
  "copy-map-notes": async () => {
    const text = mapNotes.length ? `Roll & Rally map notes (v${VERSION})\n` + mapNotes.map((n, i) => `${i + 1}. ${n}`).join("\n") : "No map notes yet.";
    try { await navigator.clipboard.writeText(text); $("#map-notes-count").textContent = `${mapNotes.length} copied — paste them to Claude.`; }
    catch { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); $("#map-notes-count").textContent = `${mapNotes.length} copied.`; }
  },
  "clear-map-notes": () => { if (mapNotes.length && confirm(`Clear ${mapNotes.length} map notes?`)) { mapNotes.length = 0; save("rr-map-notes", mapNotes); renderMapNotes(); } },
  news: () => { const card = $("#news-card"); card.hidden = !card.hidden; },
  "news-close": () => { $("#news-card").hidden = true; try { localStorage.setItem("rr-news-seen", VERSION); } catch { /* fine */ } $("#news-pill").classList.remove("fresh"); },
  "dismiss-tip": () => { $("#install-tip").hidden = true; try { localStorage.setItem("rr-tip", "1"); } catch { /* fine */ } },
  fullscreen: async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { /* not allowed here */ } },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.action) { audio.effect("click"); Promise.resolve(actions[d.action]?.()).catch(showError); }
  if (d.bonus) { profile.bonus = { ...(profile.bonus || {}), [profile.racer]: d.bonus }; save("rr-profile-v3", profile); renderHub(); audio.effect("click"); }
  if (d.staff) $("#staff-menu").hidden = true;
  if (d.staff || d.racer) {
    const picked = d.staff || d.racer;
    if (RACERS[picked]?.dev) profile.staff = picked;
    profile.racer = picked;
    if (RACERS[picked]?.dev) profile.mount = mountsFor(picked).find((m) => m.owner)?.id || "shield"; // staff arrive in their own rides
    else if (!mountsFor(picked).some((m) => m.id === profile.mount)) profile.mount = mountsFor(picked).find((m) => m.owner)?.id || "shield";
    save("rr-profile-v3", profile); renderHub(); audio.effect("click");
  }
  if (d.mount) { profile.mount = d.mount; save("rr-profile-v3", profile); renderHub(); audio.effect("click"); }
  if (d.title) {
    const t = TITLES.find((x) => x.id === d.title);
    if (ownsTitle(t)) { profile.title = t.id; audio.effect("click"); }
    else if (t.earned) marigoldSay("earned");
    else if (titlePending !== t.id) { // first tap: ask
      titlePending = t.id;
      $("#title-confirm-text").textContent = `Buy “${t.name}” for ◉ ${t.price}?`;
      $("#title-confirm-buy").textContent = profile.coins >= t.price ? `Buy for ◉ ${t.price}` : `Need ◉ ${t.price - profile.coins} more`;
      $("#title-confirm-buy").disabled = profile.coins < t.price;
      $("#title-confirm").hidden = false; audio.effect("click"); return;
    }
    else if (profile.coins >= t.price) { titlePending = null; $("#title-confirm").hidden = true; profile.coins -= t.price; profile.titles.push(t.id); profile.title = t.id; audio.effect("pickup"); marigoldSay("bought"); }
    else marigoldSay("broke");
    save("rr-profile-v3", profile); renderTitles(); renderTop();
    if (net?.code) net.update(meForNet()).catch(() => {});
  }
  if (d.cosmetic) {
    const key = d.cosmetic, item = COSMETICS[COS_KEY[key]].find((c) => c.id === d.value);
    if (owns(key, item)) { profile.cosmetics[key] = item.id; audio.effect("click"); }
    else if (item.earned) gorrakSay("crown");
    else if (trying?.key !== key || trying?.item.id !== item.id) { tryOn(key, item); return; } // first tap: try it on
    else if (profile.coins >= item.price) {
      trying = null; $("#try-on").hidden = true;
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
  if (d.raceMode) { settings.raceMode = d.raceMode; save("rr-settings-v3", settings); renderCourses(); audio.effect("click"); }
  if (d.riders) { settings.riders = Number(d.riders); save("rr-settings-v3", settings); renderCourses(); audio.effect("click"); }
  if (d.roomCourse && net?.isHost) net.update({ course: d.roomCourse }).then(renderRoom).catch(() => {});
  if (d.roomBots && net?.isHost) {
    const n = Number(d.roomBots);
    if (n > 6 - net.players.length) marigoldSay("full");
    else { if (n > (net.room?.bots || 0)) marigoldSay("bots"); net.update({ bots: n }).then(renderRoom).catch(() => {}); }
  }
  if ((d.racer || d.mount || d.cosmetic) && net?.code) net.update(meForNet()).then(() => { renderRoom(); updateStand(); }).catch(() => {});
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
$("#steer-sens").addEventListener("change", (e) => { settings.steer = e.target.value; save("rr-settings-v3", settings); });
$("#camera-dist").addEventListener("change", (e) => { settings.camera = e.target.value; save("rr-settings-v3", settings); });
$("#chatter").addEventListener("change", (e) => { settings.chatter = e.target.value; save("rr-settings-v3", settings); });
function setMuted(value) {
  muted = value;
  audio.settings = muted ? { ...settings, music: 0, sfx: 0 } : settings;
  audio.apply();
  const b = $("#sound-toggle");
  b.textContent = muted ? "✕" : "♪";
  b.classList.toggle("muted", muted);
  b.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
}
$("#sound-toggle").onclick = async () => { await safeAudio(() => audio.start()); setMuted(!muted); };

const DRIVE_KEYS = ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Numpad8", "Numpad2", "Numpad4", "Numpad6", "KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "KeyE", "KeyQ", "Tab"];
addEventListener("keydown", (e) => {
  if (MAP_NOTES && e.code === "KeyN" && screen === "race" && !e.repeat) { e.preventDefault(); markSpot(); return; }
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
// Touch: analog slide-to-steer + auto-gas. Any touch on the race controls switches the HUD to touch layout.
let touchSteer = 0, touchMode = matchMedia("(pointer: coarse)").matches;
document.body.classList.toggle("touch", touchMode);
addEventListener("touchstart", () => { if (!touchMode) { touchMode = true; document.body.classList.add("touch"); } }, { passive: true });
{
  const zone = $("#touch-steer"), knob = $("#steer-knob");
  let origin = null, pointer = null;
  const set = (v) => { touchSteer = v; knob.style.transform = `translateX(${v * 70}px)`; };
  zone.addEventListener("pointerdown", (e) => { e.preventDefault(); zone.setPointerCapture(e.pointerId); pointer = e.pointerId; origin = e.clientX; set(0); });
  zone.addEventListener("pointermove", (e) => { if (e.pointerId === pointer && origin !== null) set(Math.max(-1, Math.min(1, (e.clientX - origin) / (STEER_TRAVEL[settings.steer] || 60)))); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) zone.addEventListener(ev, (e) => { if (e.pointerId === pointer) { origin = null; pointer = null; set(0); } });
}
for (const b of $$("[data-control]")) {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (paused || screen !== "race") return;
    const k = b.dataset.control;
    b.classList.add("held");
    if (k === "jump") race.jump(); else if (k === "cast") race.cast(); else if (k === "target") race.cycleTarget(); else keys[k] = true;
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, () => { keys[b.dataset.control] = false; b.classList.remove("held"); });
}
addEventListener("blur", () => { clearKeys(); if (screen === "race") pause(true); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { clearKeys(); if (screen === "race") pause(true); audio.context?.suspend(); } else audio.context?.resume();
});

// ---------- loop ----------
// Dynamic resolution: hold ~50 fps on any device by trading render resolution, everywhere (tavern, previews, races).
let drsScale = 1, drsTime = 0, drsFrames = 0, drsSlow = 0, drsFast = 0, drsLast = 0;
// Dynamic resolution, calmly: every change resizes the canvas (which can flash a frame on some GPUs), so it only steps
// down after 2 slow windows, only steps up after 5 fast ones and never during a race, and at most once every 8 s.
function drsWatch(rawDt) {
  drsTime += rawDt; drsFrames++;
  if (drsTime < 2) return;
  const fps = drsFrames / drsTime; drsTime = 0; drsFrames = 0;
  drsSlow = fps < 42 ? drsSlow + 1 : 0; drsFast = fps > 57 ? drsFast + 1 : 0;
  if (clock - drsLast < 8) return;
  let next = drsScale;
  if (drsSlow >= 2) next = Math.max(0.55, drsScale - 0.15);
  else if (drsFast >= 5 && screen !== "race") next = Math.min(1, drsScale + 0.15);
  if (next !== drsScale) { drsScale = next; drsLast = clock; drsSlow = drsFast = 0; scene.setRenderScale?.(drsScale); }
}
function frame(now) {
  const rawDt = (now - last) / 1000, dt = Math.min(0.1, rawDt);
  last = now;
  clock += dt;
  if (!document.hidden && rawDt < 1) drsWatch(rawDt);
  readPad();
  if (screen === "race" && race && (!paused || online)) {
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      race.step(1 / 60, {
        steer: Math.max(-1, Math.min(1, (keys.KeyD || keys.ArrowRight || keys.Numpad6 ? 1 : 0) - (keys.KeyA || keys.ArrowLeft || keys.Numpad4 ? 1 : 0) + touchSteer + padState.steer)),
        throttle: keys.reverse || keys.KeyS || keys.ArrowDown || keys.Numpad2 || padState.brake > 0.3 ? -1 : padState.gas > 0.05 ? padState.gas : keys.KeyW || keys.ArrowUp || keys.Numpad8 || touchMode ? 1 : 0,
        drift: keys.ShiftLeft || keys.ShiftRight || keys.drift || padState.drift,
      });
      accumulator -= 1 / 60;
    }
    const frameEvents = race.events.splice(0);
    tutorialTick(dt, frameEvents);
    for (const event of frameEvents) {
      if (event.actor === "you" || !event.actor) { if (event.type === "shortcut") profile.stats.shortcuts = (profile.stats.shortcuts || 0) + 1; if (event.type === "roll-result" && event.roll === 20) profile.stats.nat20 = (profile.stats.nat20 || 0) + 1; }
      if (event.type === "hit" || event.type === "squashed") buzz(45); else if (event.type === "boost" || event.type === "trick") buzz(15); else if (event.type === "go") buzz(30);
      geraldReact(event);
      if (event.type === "go") hornUntil = clock + 2.1;
      if (event.type !== "target") audio.effect(event.type, event.item, event.roll);
      if (online && event.type === "cast" && event.item === "Magic Missile") { const pr = race.projectiles.at(-1); net.send("missile", { by: net.pid, target: event.target ? netId(race.riders.find((r) => r.id === event.target)) : null, end: pr?.end, lane: pr?.lane }, true); }
      scene.effect?.(event);
    }
    updateHud();
    sendOnlineState();
    audio.update?.(race.player, race);
    dnfWatch();
    if (trial) trialTick(dt);
    perfWatch(dt);
    if (race.phase === "finished") results();
  }
  if (screen === "race") { updateGerald(); geraldWatch(); }
  if (clock > subtitleUntil) $("#subtitle").classList.remove("show");
  if (online && race) {
    if (screen === "results") { sendOnlineState(); if ((resultsTimer += dt) > 1) { resultsTimer = 0; renderResultTable(); } }
    else if (screen !== "race") sendOnlineState();
    for (const r of race.riders) if (r.remote && screen === "results") race.remoteStep(r, dt);
  }
  scene.gorrakTalking = clock < gorrakUntil;
  scene.marigoldTalking = clock < marigoldUntil;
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
  setTimeout(() => { try { fetch("audio/music/dragon-tales-crazy-squirrel-tavern.mp3", { cache: "force-cache" }).catch(() => {}); } catch { /* fine */ } }, 1500);
  renderNews(); renderMapNotes();
  // iPhone Safari can't go full screen from a page; a Home Screen launch can.
  const iOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let dismissed = false; try { dismissed = !!localStorage.getItem("rr-tip"); } catch { /* fine */ }
  if (iOS && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches && !dismissed) $("#install-tip").hidden = false;
  requestAnimationFrame(frame);
  window.__RALLY__ = { get audio() { return audio; }, get net() { return net; }, set net(v) { net = v; }, get screen() { return screen; }, get race() { return race; }, get scene() { return scene; }, get profile() { return profile; }, version: VERSION };
} catch (e) {
  showError(e);
}
