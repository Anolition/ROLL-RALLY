import { RACERS, COURSES, COSMETICS, MOUNTS, Race, LENGTH, VERSION, ordinal, sectionAt, minimapPoint } from "./core.js";
import { RallyScene } from "./scene.js";
import { RallyAudio } from "./audio.js";
const $ = (s) => document.querySelector(s);
function read(key, fallback) {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return fallback;
  }
}
const profile = read("rr-profile-v3", {
  name: "Rider",
  races: 0,
  wins: 0,
  best: 0,
  racer: "fire",
  mount: "shield",
  cosmetics: { hat: "none", trim: "gold", trail: "element" },
  bestByCourse: {},
});
if (!RACERS[profile.racer]) profile.racer = "fire";
if (!MOUNTS.some((m) => m.id === profile.mount)) profile.mount = "shield";
profile.cosmetics = { hat: "none", trim: "gold", trail: "element", ...profile.cosmetics };
for (const [key, list] of [
  ["hat", COSMETICS.hats],
  ["trim", COSMETICS.trims],
  ["trail", COSMETICS.trails],
  ["headwear", COSMETICS.headwear],
  ["dice", COSMETICS.dice],
])
  if (!list.some((x) => x.id === profile.cosmetics[key])) profile.cosmetics[key] = list[0].id;
profile.bestByCourse = profile.bestByCourse || {};
profile.name = typeof profile.name === "string" ? profile.name.slice(0, 24) || "Rider" : "Rider";
const settings = read("rr-settings-v3", {
  music: 60,
  sfx: 75,
  quality: matchMedia("(pointer:coarse)").matches ? "low" : "high",
});
settings.music = Math.max(0, Math.min(100, Number(settings.music) || 0));
settings.sfx = Math.max(0, Math.min(100, Number(settings.sfx) || 0));
let scene,
  audio = new RallyAudio(settings),
  screen = "title",
  race = null,
  course = "wildwood",
  paused = false,
  last = performance.now(),
  clock = 0,
  accumulator = 0,
  geraldUntil = 0,
  savedResult = false,
  muted = false;
const keys = {};
const save = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
};
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function timeString(s) {
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}
function clearKeys() {
  for (const k of Object.keys(keys)) delete keys[k];
}
function setScreen(next) {
  screen = next;
  clearKeys();
  // The course flyover is the map preview, so the darkening vignette backs off there.
  $(".cinema").style.opacity = next === "race" ? "0.8" : next === "course" ? "0.3" : "1";
  document.querySelectorAll(".screen").forEach((s) => (s.hidden = s.id !== next));
  document.body.classList.toggle("racing", next === "race");
  $("#topbar").hidden = next === "title";
  $("#footer").hidden = next === "race" || next === "title";
  $("#pause-overlay").hidden = true;
  $("#exit-confirm").hidden = true;
  paused = false;
  audio.setMode(next === "race" ? "race" : "menu", course);
  if (next !== "race") {
    scene.showcase.visible = true;
    scene.riderMeshes.forEach((g) => (g.visible = false));
  }
  if (next === "profile") renderProfile();
  if (next === "settings") renderSettings();
  if (next === "menu") renderMenu();
  if (next === "racer") renderRacers();
  if (next === "cosmetics") renderCosmetics();
  if (next === "course") renderCourses();
}
function renderMenu() {
  $("#welcome").textContent = `Welcome back, ${profile.name}.`;
  $("#menu-racer").textContent = RACERS[profile.racer].name;
  $("#menu-element").textContent = RACERS[profile.racer].element.toUpperCase();
  $("#profile-label").textContent = profile.name;
  $(".profile-avatar").textContent = profile.name.charAt(0).toUpperCase();
}
function renderRacers() {
  const r = RACERS[profile.racer];
  document.documentElement.style.setProperty("--accent", r.hex);
  $("#racer-grid").innerHTML = Object.entries(RACERS)
    .map(
      ([key, r], i) =>
        `<button class="racer-card ${key === profile.racer ? "active" : ""}" data-racer="${key}" style="--card-color:${r.hex}" aria-pressed="${key === profile.racer}"><span class="element-glyph">${["♨", "≈", "≋", "◇", "❄", "ϟ", "♧", "☾"][i]}</span><strong>${r.name}</strong><small>${r.element}</small></button>`,
    )
    .join("");
  $("#racer-detail").innerHTML =
    `<h2>${r.element}</h2><p>${r.description}</p><div class="stat-grid">${["dex", "str", "con", "arc"].map((key) => `<div><span>${key.toUpperCase()}</span><strong>${r[key] > 0 ? "+" : ""}${r[key]}</strong></div>`).join("")}</div>`;
  document.querySelectorAll("[data-mount]").forEach((b) => {
    b.classList.toggle("active", b.dataset.mount === profile.mount);
    b.setAttribute("aria-pressed", String(b.dataset.mount === profile.mount));
  });
  $("#model-name").textContent = r.name;
  scene.setShowcase(profile.racer, profile.mount, profile.cosmetics);
}
function renderCosmetics() {
  const groups = [
    ["hat", "HEADWEAR", COSMETICS.hats],
    ["trim", "MOUNT TRIM", COSMETICS.trims],
    ["headwear", "HEADWEAR METAL", COSMETICS.headwear],
    ["dice", "FATE D20 COLOR", COSMETICS.dice],
    ["trail", "MAGIC TRAIL", COSMETICS.trails],
  ];
  $("#cosmetic-options").innerHTML = groups
    .map(
      ([key, title, list]) =>
        `<div class="field-label">${title}</div><div class="cosmetic-row">${list.map((c) => `<button data-cosmetic="${key}" data-value="${c.id}" style="${key === "dice" ? `--dice-swatch:${c.color}` : ""}" class="${profile.cosmetics[key] === c.id ? "active" : ""}" aria-pressed="${profile.cosmetics[key] === c.id}">${c.name}</button>`).join("")}</div>`,
    )
    .join("");
  scene.setShowcase(profile.racer, profile.mount, profile.cosmetics, true);
}
function renderCourses() {
  $("#course-grid").innerHTML = COURSES.map(
    (c, i) =>
      `<button class="course-card ${course === c.id ? "active" : ""}" data-course="${c.id}" aria-pressed="${course === c.id}"><span class="course-number">0${i + 1}</span><div class="eyebrow">${c.region}</div><h2>${c.name}</h2><p>${c.description}</p><span class="course-meta">${c.difficulty.toUpperCase()} · ${(c.length / 1000).toFixed(2)} KM / LAP</span></button>`,
  ).join("");
  $("#race-summary").textContent =
    `${profile.name} · ${RACERS[profile.racer].name} · ${MOUNTS.find((m) => m.id === profile.mount).name}`;
  scene.buildCourse(course);
  scene.setShowcase(profile.racer, profile.mount, profile.cosmetics);
  const selected = COURSES.find((c) => c.id === course);
  $("#footer-course").textContent = selected.name.toUpperCase();
  $("#course-preview-name").textContent = selected.name;
  $("#course-preview-region").textContent = selected.region.toUpperCase();
  $("#course-preview-distance").textContent = `${(selected.length / 1000).toFixed(2)} KM / LAP`;
  let d = "";
  for (let i = 0; i <= 180; i++) {
    const q = minimapPoint((selected.length * i) / 180, course);
    d += (i ? "L" : "M") + q.x.toFixed(2) + " " + q.y.toFixed(2) + " ";
  }
  for (const selector of ["#map-route", "#course-preview-route", "#course-preview-outline"]) {
    const path = $(selector);
    if (path) path.setAttribute("d", d);
  }
  const start = minimapPoint(0, course),
    finish = minimapPoint(selected.length, course);
  $("#course-preview-start").setAttribute("cx", start.x);
  $("#course-preview-start").setAttribute("cy", start.y);
  $("#course-preview-finish").setAttribute("cx", finish.x);
  $("#course-preview-finish").setAttribute("cy", finish.y);
}
function renderProfile() {
  $("#rider-name").value = profile.name;
  $("#profile-races").textContent = profile.races;
  $("#profile-wins").textContent = profile.wins;
  $("#profile-best").textContent = profile.best ? timeString(profile.best) : "—";
  $("#profile-message").textContent = "";
}
function renderSettings() {
  $("#music-volume").value = settings.music;
  $("#sfx-volume").value = settings.sfx;
  $("#music-value").value = settings.music + "%";
  $("#sfx-value").value = settings.sfx + "%";
  $("#quality").value = settings.quality;
}
function speak(text) {
  if (!text) return;
  $("#gerald-line").textContent = text;
  geraldUntil = clock + 5;
  $("#gerald").style.opacity = "1";
  $("#gerald").classList.add("is-talking");
}
async function startRace() {
  await audio.start();
  scene.buildCourse(course);
  race = new Race({
    racer: profile.racer,
    mount: profile.mount,
    name: profile.name,
    course,
    cosmetics: profile.cosmetics,
  });
  savedResult = false;
  accumulator = 0;
  setScreen("race");
  audio.newRace?.();
  scene.startRace(race);
  speak("Riders! Wisps! Questionable magical entities! Take your positions!");
  $("#countdown").textContent = "3";
}
function pause(value) {
  if (screen !== "race" || race.phase === "finished") return;
  paused = value;
  clearKeys();
  $("#pause-overlay").hidden = !value;
  // Pausing muffles the race music instead of switching songs.
  if (audio.setPaused) audio.setPaused(value);
  else audio.setMode(value ? "menu" : "race", course);
}
function results() {
  if (savedResult) return;
  savedResult = true;
  profile.races++;
  const standing = race.standings(),
    rank = standing.findIndex((r) => r.id === "you") + 1;
  if (rank === 1) profile.wins++;
  if (!profile.best || race.player.finishTime < profile.best) profile.best = race.player.finishTime;
  if (!profile.bestByCourse[course] || race.player.finishTime < profile.bestByCourse[course])
    profile.bestByCourse[course] = race.player.finishTime;
  save("rr-profile-v3", profile);
  $("#result-heading").textContent = rank === 1 ? "A little legend." : `${ordinal(rank)} at the line.`;
  $("#result-subtitle").textContent =
    `${COURSES.find((c) => c.id === course).name} · ${timeString(race.player.finishTime)} · ${rank === 1 ? "Gerald reluctantly admits he is impressed." : "Gerald insists the betting ledger is unrelated."}`;
  $("#result-table").innerHTML = standing
    .map(
      (r, i) =>
        `<div class="result-row ${r.id === "you" ? "you" : ""}"><span class="rank">${i + 1}</span><div>${esc(r.name)} ${r.id === "you" ? "· YOU" : ""}<small>${RACERS[r.racer].element}</small></div><span>${r.finished ? timeString(r.finishTime) : `${Math.ceil(race.total - r.progress)}m behind`}</span></div>`,
    )
    .join("");
  setScreen("results");
  scene.setShowcase(profile.racer, profile.mount, profile.cosmetics);
  audio.effect("finish");
}
const actions = {
  enter: async () => {
    await audio.start();
    audio.effect("click");
    setScreen("menu");
  },
  home: () => {
    if (screen === "race") pause(true);
    else if (screen !== "title") setScreen("menu");
  },
  title: () => {
    race = null;
    setScreen("title");
  },
  cosmetics: () => setScreen("cosmetics"),
  menu: () => setScreen("menu"),
  racer: () => setScreen("racer"),
  course: () => setScreen("course"),
  profile: () => setScreen("profile"),
  settings: () => setScreen("settings"),
  controls: () => setScreen("controls"),
  start: startRace,
  pause: () => pause(true),
  resume: () => pause(false),
  restart: startRace,
  quit: () => {
    $("#exit-confirm").hidden = false;
  },
  "cancel-exit": () => {
    $("#exit-confirm").hidden = true;
  },
  "confirm-exit": () => {
    $("#exit-confirm").hidden = true;
    race = null;
    setScreen("menu");
  },
  "save-profile": () => {
    profile.name = $("#rider-name").value.trim().replace(/\s+/g, " ").slice(0, 24) || "Rider";
    $("#rider-name").value = profile.name;
    $("#profile-message").textContent = save("rr-profile-v3", profile)
      ? "Rider saved. See you on the starting line."
      : "Rider updated for this session. Browser storage is unavailable.";
    renderMenu();
    audio.effect("click");
  },
  fullscreen: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("#quality").focus();
    }
  },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.action) {
    audio.effect("click");
    Promise.resolve(actions[b.dataset.action]?.()).catch(showError);
  }
  if (b.dataset.cosmetic) {
    profile.cosmetics[b.dataset.cosmetic] = b.dataset.value;
    save("rr-profile-v3", profile);
    renderCosmetics();
    audio.effect("click");
  }
  if (b.dataset.racer) {
    profile.racer = b.dataset.racer;
    save("rr-profile-v3", profile);
    renderRacers();
    audio.effect("click");
  }
  if (b.dataset.mount) {
    profile.mount = b.dataset.mount;
    save("rr-profile-v3", profile);
    renderRacers();
    audio.effect("click");
  }
  if (b.dataset.course) {
    course = b.dataset.course;
    renderCourses();
    audio.effect("click");
  }
});
for (const [id, key] of [
  ["music-volume", "music"],
  ["sfx-volume", "sfx"],
]) {
  $("#" + id).addEventListener("input", (e) => {
    settings[key] = Number(e.target.value);
    $("#" + (key === "music" ? "music-value" : "sfx-value")).value = settings[key] + "%";
    muted = false;
    $("#sound-toggle").textContent = "♫";
    audio.settings = settings;
    audio.apply();
    save("rr-settings-v3", settings);
  });
}
$("#quality").addEventListener("change", (e) => {
  settings.quality = e.target.value;
  scene.setQuality(settings.quality);
  save("rr-settings-v3", settings);
});
$("#sound-toggle").onclick = async () => {
  await audio.start();
  muted = !muted;
  audio.settings = muted ? { ...settings, music: 0, sfx: 0 } : settings;
  audio.apply();
  $("#sound-toggle").textContent = muted ? "♪̸" : "♫";
  $("#sound-toggle").setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
};
addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (!$("#exit-confirm").hidden) {
      $("#exit-confirm").hidden = true;
      return;
    }
    if (screen === "race") {
      pause(!paused);
      return;
    }
    if (screen === "course" || screen === "cosmetics") setScreen("racer");
    else if (screen !== "title") setScreen("menu");
    return;
  }
  if (screen !== "race" || paused) return;
  if (
    [
      "Space",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Numpad8",
      "Numpad2",
      "Numpad4",
      "Numpad6",
      "KeyW",
      "KeyS",
      "ShiftLeft",
      "ShiftRight",
      "KeyE",
      "KeyQ",
      "Tab",
    ].includes(e.code)
  )
    e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "Space") race.jump();
  if (e.code === "KeyE") race.cast();
  if (e.code === "KeyQ" || e.code === "Tab") race.cycleTarget();
});
addEventListener("keyup", (e) => (keys[e.code] = false));
for (const b of document.querySelectorAll("[data-control]")) {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (paused || screen !== "race") return;
    const key = b.dataset.control;
    if (key === "jump") race.jump();
    else if (key === "cast") race.cast();
    else if (key === "target") race.cycleTarget();
    else keys[key] = true;
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(event, () => (keys[b.dataset.control] = false));
}
addEventListener("blur", () => {
  clearKeys();
  if (screen === "race") pause(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearKeys();
    if (screen === "race") pause(true);
    audio.context?.suspend();
  } else audio.context?.resume();
});
function updateHud() {
  const p = race.player,
    rank = race.standings().findIndex((r) => r.id === "you") + 1;
  $("#position").innerHTML = `${rank}<small>${["", "ST", "ND", "RD", "TH"][rank]}</small>`;
  $("#lap").textContent =
    `${Math.min(race.course.laps, Math.max(0, Math.floor(p.progress / race.length)) + 1)} / ${race.course.laps}`;
  $("#time").textContent = timeString(race.time);
  $("#speed").textContent = Math.round((p.speed || 0) * 2.24);
  $("#die").textContent = p.rollTimer > 0 ? "…" : p.roll || "D20";
  $("#spell").textContent = p.rollTimer > 0 ? "Fate is rolling…" : p.item || "Find a Fate die";
  $("#spell-hint").textContent = p.item ? "E / CAST" : "GOLDEN DICE ON THE ROAD";
  $("#die").style.setProperty(
    "--dice-color",
    COSMETICS.dice.find((c) => c.id === profile.cosmetics.dice)?.color || "#305a4c",
  );
  $("#race-progress").style.width = (Math.max(0, p.progress) / race.total) * 100 + "%";
  $("#boost-meter i").style.width = Math.min(100, (p.boost > 0 ? p.boost / 4 : p.drift / 2.5) * 100) + "%";
  $("#boost-label").textContent =
    p.boost > 0
      ? "ARCANE SURGE"
      : p.drift >= 0.8
        ? "RELEASE TO BOOST"
        : p.drifting
          ? `HOLD ${p.driftSign < 0 ? "LEFT" : "RIGHT"} THROUGH THE SLIDE`
          : "TURN + HOLD SHIFT";
  $("#race-status").textContent = p.ward > 0 ? "WARD ACTIVE" : p.stun > 0 ? "STAGGERED" : p.boost > 0 ? "HASTE" : "";
  $("#countdown").textContent =
    race.phase === "countdown" ? Math.max(1, Math.ceil(race.countdown)) : race.time < 0.7 ? "GO!" : "";
  const speaking = clock < geraldUntil;
  $("#gerald").style.opacity = speaking ? "1" : ".92";
  $("#gerald").classList.toggle("is-talking", speaking);
  $("#course-section").textContent = sectionAt(p.progress, course);
  const target = race.riders.find((r) => r.id === race.targetId);
  $("#target-readout").textContent = target
    ? `LOCK: ${target.name} · ${Math.round(target.progress - p.progress)}m`
    : "Q / TARGET · E / CAST";
  $("#race-music").textContent = audio.trackName?.() || "";
  for (let i = 0; i < race.riders.length; i++) {
    const dot = $("#map-" + (i === 0 ? "player" : "rival-" + (i - 1))),
      m = minimapPoint(race.riders[i].progress, course);
    dot.setAttribute("cx", m.x.toFixed(2));
    dot.setAttribute("cy", m.y.toFixed(2));
  }
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  if (screen === "race" && race && !paused) {
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      race.step(1 / 60, {
        steer:
          (keys.KeyD || keys.ArrowRight || keys.Numpad6 || keys.right ? 1 : 0) -
          (keys.KeyA || keys.ArrowLeft || keys.Numpad4 || keys.left ? 1 : 0),
        throttle:
          (keys.KeyW || keys.ArrowUp || keys.Numpad8 || keys.forward ? 1 : 0) -
          (keys.KeyS || keys.ArrowDown || keys.Numpad2 || keys.reverse ? 1 : 0),
        drift: keys.ShiftLeft || keys.ShiftRight || keys.drift,
      });
      accumulator -= 1 / 60;
    }
    for (const event of race.events.splice(0)) {
      speak(event.text);
      if (event.type !== "target") audio.effect(event.type, event.item, event.roll);
      scene.effect?.(event);
    }
    updateHud();
    audio.update?.(race.player, race);
    if (race.phase === "finished") results();
  }
  scene.update(clock, screen, race, dt);
  requestAnimationFrame(frame);
}
function showError(error) {
  console.error(error);
  window.__RALLY_BOOT_FAILED__ = true;
  $("#loading").hidden = true;
  $("#fatal").hidden = false;
  $("#fatal-message").textContent =
    "The 3D renderer needs WebGL 2. Try an updated browser with hardware acceleration enabled. " +
    (error?.message || "");
}
try {
  scene = new RallyScene($("#world"), settings);
  renderMenu();
  renderRacers();
  scene.camera.position.set(135, 55, 100);
  scene.focus.set(0, 8, 0);
  $("#loading").hidden = true;
  $("#app").hidden = false;
  setScreen("title");
  window.__RALLY_BOOTED__ = true;
  requestAnimationFrame(frame);
  window.__RALLY__ = {
    get screen() {
      return screen;
    },
    get race() {
      return race;
    },
    get scene() {
      return scene;
    },
    get profile() {
      return profile;
    },
    version: VERSION,
  };
} catch (e) {
  showError(e);
}
