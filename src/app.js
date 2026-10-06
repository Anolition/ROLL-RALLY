// Roll & Rally 0.10 — app shell: screens, tavern hub, race loop, HUD, input, profile and settings.
import { RACERS, COURSES, COSMETICS, MOUNTS, Race, VERSION, ordinal, sectionAt, minimapPoint } from "./core.js";
import { RallyScene } from "./scene.js";
import { RallyAudio } from "./audio.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const GLYPHS = { fire: "♨\uFE0E", water: "≈", wind: "≋", earth: "◆", ice: "❄\uFE0E", storm: "ϟ", nature: "♣\uFE0E", shadow: "☾\uFE0E" };
const TIER = ["#5fb4ff", "#5fb4ff", "#ffc23e", "#d36bff"];

// ---------- persistence ----------
function read(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") }; } catch { return { ...fallback }; }
}
const save = (key, data) => { try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; } };
const profile = read("rr-profile-v3", { name: "Rider", races: 0, wins: 0, best: 0, racer: "fire", mount: "shield", cosmetics: {}, bestByCourse: {} });
if (!RACERS[profile.racer]) profile.racer = "fire";
if (!MOUNTS.some((m) => m.id === profile.mount)) profile.mount = "shield";
profile.cosmetics = { hat: "none", trim: "gold", trail: "element", ...profile.cosmetics };
for (const [key, list] of [["hat", COSMETICS.hats], ["trim", COSMETICS.trims], ["trail", COSMETICS.trails], ["headwear", COSMETICS.headwear], ["dice", COSMETICS.dice]])
  if (!list.some((x) => x.id === profile.cosmetics[key])) profile.cosmetics[key] = list[0].id;
profile.bestByCourse ||= {};
profile.name = typeof profile.name === "string" ? profile.name.slice(0, 24) || "Rider" : "Rider";
const settings = read("rr-settings-v3", { music: 60, sfx: 75, quality: matchMedia("(pointer:coarse)").matches ? "low" : "high" });
settings.music = Math.max(0, Math.min(100, Number(settings.music) || 0));
settings.sfx = Math.max(0, Math.min(100, Number(settings.sfx) || 0));

let scene, screen = "title", race = null, course = "wildwood", paused = false, muted = false;
let last = performance.now(), clock = 0, accumulator = 0, geraldUntil = 0, hornUntil = 0, savedResult = false, lastCount = 0;
const audio = new RallyAudio(settings);
const keys = {};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const timeString = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const clearKeys = () => { for (const k of Object.keys(keys)) delete keys[k]; };
const heroSync = () => scene.setHero(profile.racer, profile.mount, profile.cosmetics);

// ---------- screens ----------
const RENDER = { hub: renderHub, cosmetics: renderCosmetics, course: renderCourses, profile: renderProfile, settings: renderSettings };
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
  $$("[data-mount]").forEach((b) => { b.classList.toggle("active", b.dataset.mount === profile.mount); b.setAttribute("aria-pressed", String(b.dataset.mount === profile.mount)); });
  heroSync();
}
function renderCosmetics() {
  const groups = [["hat", "Headwear", COSMETICS.hats], ["headwear", "Headwear metal", COSMETICS.headwear], ["trim", "Mount trim", COSMETICS.trims], ["dice", "Fate D20", COSMETICS.dice], ["trail", "Magic trail", COSMETICS.trails]];
  $("#cosmetic-options").innerHTML = groups.map(([key, title, list]) =>
    `<div class="field-label">${title}</div><div class="cosmetic-row">${list.map((c) => {
      const swatch = key === "dice" ? c.color : typeof c.color === "number" ? "#" + c.color.toString(16).padStart(6, "0") : "";
      return `<button data-cosmetic="${key}" data-value="${c.id}" ${swatch ? `style="--swatch:${swatch}"` : ""} class="${profile.cosmetics[key] === c.id ? "active" : ""}" aria-pressed="${profile.cosmetics[key] === c.id}">${c.name}</button>`;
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
}
function updateGerald() {
  const talking = clock < geraldUntil;
  $("#gerald").classList.toggle("talking", talking);
  scene.gerald(clock < hornUntil ? "blow" : race?.phase === "countdown" && race.countdown < 1.6 ? "raise" : "idle", talking && clock >= hornUntil);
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
  paused = value;
  clearKeys();
  $("#pause-overlay").hidden = !value;
  audio.setPaused(value);
}
function results() {
  if (savedResult) return;
  savedResult = true;
  profile.races++;
  const standing = race.standings(), rank = standing.findIndex((r) => r.id === "you") + 1;
  if (rank === 1) profile.wins++;
  if (!profile.best || race.player.finishTime < profile.best) profile.best = race.player.finishTime;
  if (!profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course]) profile.bestByCourse[course] = race.player.finishTime;
  save("rr-profile-v3", profile);
  $("#result-heading").textContent = rank === 1 ? "A little legend!" : `${ordinal(rank)} at the line.`;
  $("#result-subtitle").textContent = `${COURSES.find((c) => c.id === course).name} · ${timeString(race.player.finishTime)} · ${rank === 1 ? "Gerald reluctantly admits he is impressed." : "Gerald insists the betting ledger is unrelated."}`;
  $("#result-table").innerHTML = standing.map((r, i) =>
    `<div class="result-row ${r.id === "you" ? "you" : ""}"><span class="rank">${i + 1}</span><div>${esc(r.name)}${r.id === "you" ? " · you" : ""}<small>${RACERS[r.racer].element}</small></div><span>${r.finished ? timeString(r.finishTime) : `${Math.ceil(race.total - r.progress)} m back`}</span></div>`).join("");
  setScreen("results");
  audio.effect("finish");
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
  enter: async () => { await audio.start(); setScreen("hub"); },
  home: () => (screen === "race" ? pause(true) : screen !== "title" && setScreen("hub")),
  title: () => { race = null; setScreen("title"); },
  hub: () => setScreen("hub"), cosmetics: () => setScreen("cosmetics"), course: () => setScreen("course"),
  profile: () => setScreen("profile"), settings: () => setScreen("settings"), controls: () => setScreen("controls"),
  start: startRace, restart: startRace,
  pause: () => pause(true), resume: () => pause(false),
  quit: () => ($("#exit-confirm").hidden = false),
  "cancel-exit": () => ($("#exit-confirm").hidden = true),
  "confirm-exit": () => { $("#exit-confirm").hidden = true; race = null; setScreen("hub"); },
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
  if (d.racer) { profile.racer = d.racer; save("rr-profile-v3", profile); renderHub(); audio.effect("click"); }
  if (d.mount) { profile.mount = d.mount; save("rr-profile-v3", profile); renderHub(); audio.effect("click"); }
  if (d.cosmetic) { profile.cosmetics[d.cosmetic] = d.value; save("rr-profile-v3", profile); renderCosmetics(); audio.effect("click"); }
  if (d.course) { course = d.course; renderCourses(); audio.effect("click"); }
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
  if (screen === "race" && race && !paused) {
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
    audio.update?.(race.player, race);
    if (race.phase === "finished") results();
  }
  if (screen === "race") updateGerald();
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
