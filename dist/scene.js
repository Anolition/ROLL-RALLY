import * as T from "./vendor/three.module.js";
import { COURSES, RACERS, STAFF_FX, LENGTH, basis, track, seeded, layout, widthAt, roadClearance, COSMETICS, SHORTCUTS, shortcutGeom, shortcutPoint } from "./core.js";
import { createD20, settleDie } from "./dice.js";
import {
  createWisp,
  animateWisp,
  createWizard,
  animateWizard,
  createArch,
  createCrystal,
  createTower,
  createLantern,
  createHouse,
  createBulwark,
  createBrazier,
  createForgeTower,
  createRuin,
} from "./models.js";
import { buildWorld, sunDirection, glow as glowMap } from "./world.js";
import { tickWisps } from "./wisps.js";
import { buildSetPieces } from "./setpieces.js";
import { buildExterior } from "./exterior.js";
import { buildTavern } from "./tavern.js";
import { createMarigoldCaller, animateMarigoldCaller } from "./marigold.js";
import { makePeggyCaller } from "./standins.js";
import { Trail, Sparks, SpeedLines, Bolt, driftTier, TIER_COLORS } from "./fx.js";
import { EffectComposer } from "./vendor/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "./vendor/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "./vendor/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./vendor/jsm/postprocessing/OutputPass.js";
function spellSigil(item, color) {
  const g = new T.Group(),
    mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false }),
    gold = new T.MeshBasicMaterial({ color: 0xf0cc7c, transparent: true, opacity: 0.9, depthWrite: false }),
    add = (geo, material = mat, x = 0, y = 0, z = 0) => {
      const o = new T.Mesh(geo, material);
      o.position.set(x, y, z);
      g.add(o);
      return o;
    };
  g.name = `Spell effect · ${item}`;
  const outer = add(new T.TorusGeometry(0.78, 0.045, 7, 36), gold);
  outer.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const tick = add(
      new T.BoxGeometry(0.07, 0.035, 0.19),
      gold,
      Math.sin((i * Math.PI) / 4) * 0.78,
      0.02,
      Math.cos((i * Math.PI) / 4) * 0.78,
    );
    tick.rotation.y = (i * Math.PI) / 4;
  }
  if (item === "Thunderwave" || item === "Grease") {
    for (let i = 0; i < 3; i++) {
      const wave = add(new T.TorusGeometry(0.23 + i * 0.18, 0.025, 5, 28), mat);
      wave.rotation.x = Math.PI / 2;
      wave.position.y = 0.015 + i * 0.005;
    }
  } else if (item === "Blink") {
    for (const x of [-0.32, 0.32]) {
      const portal = add(new T.TorusGeometry(0.29, 0.045, 6, 20), x < 0 ? gold : mat, x, 0.04, 0);
      portal.rotation.x = Math.PI / 2;
    }
    add(new T.OctahedronGeometry(0.2, 1), gold, 0, 0.05, 0);
  } else if (item === "Ward") {
    const shield = add(new T.OctahedronGeometry(0.42, 0), gold, 0, 0.02, 0);
    shield.scale.set(0.7, 1.05, 0.22);
  } else if (item === "Immovable Rod") {
    const rod = add(new T.CylinderGeometry(0.055, 0.075, 0.85, 8), gold, 0, 0.02, 0);
    rod.rotation.z = Math.PI / 2;
    for (const x of [-0.35, 0.35]) {
      const ring = add(new T.TorusGeometry(0.12, 0.025, 5, 14), mat, x, 0.02, 0);
      ring.rotation.x = Math.PI / 2;
    }
  } else if (item === "Enlarge" || item === "Reduce") {
    for (const s of [1, -1]) {
      const halo = add(new T.TorusGeometry(0.28, 0.04, 6, 22), s > 0 ? gold : mat, s * 0.26, 0.02, 0);
      halo.rotation.x = Math.PI / 2;
    }
  } else if (item === "Haste" || item === "Critical Surge") {
    for (let i = 0; i < 3; i++) {
      const shard = add(new T.TetrahedronGeometry(0.2, 1), i === 1 ? gold : mat, (i - 1) * 0.34, 0.05, 0);
      shard.scale.set(0.65, 1.45, 0.6);
      shard.rotation.z = (i - 1) * 0.5;
    }
  } else if (item === "Wild Magic") {
    for (let i = 0; i < 4; i++) {
      const star = add(
        new T.OctahedronGeometry(0.12, 0),
        i % 2 ? gold : mat,
        Math.sin((i * Math.PI) / 2) * 0.36,
        0.04,
        Math.cos((i * Math.PI) / 2) * 0.36,
      );
      star.rotation.y = i * 0.5;
    }
  } else {
    const bolt = add(new T.ConeGeometry(0.15, 0.8, 6), gold, 0, 0.04, 0);
    bolt.rotation.z = -0.48;
    for (let i = 0; i < 3; i++) {
      const tail = add(new T.TorusGeometry(0.24 + i * 0.13, 0.022, 5, 18), mat, 0, -0.02 - i * 0.015, 0);
      tail.rotation.x = Math.PI / 2;
    }
  }
  g.userData = { life: 0.8, total: 0.8 };
  return g;
}
function magicMissile() {
  const g = new T.Group(),
    core = new T.Mesh(
      new T.OctahedronGeometry(0.29, 2),
      new T.MeshStandardMaterial({
        color: 0xff5a4a,
        emissive: 0xff1a0a,
        emissiveIntensity: 2.4,
        metalness: 0.25,
        roughness: 0.22,
      }),
    );
  g.name = "Runed magic missile";
  g.add(core);
  for (let i = 0; i < 2; i++) {
    const ring = new T.Mesh(
      new T.TorusGeometry(0.38 + i * 0.13, 0.026, 5, 20),
      new T.MeshBasicMaterial({ color: i ? 0xffb0a0 : 0xd8201a }),
    );
    ring.rotation.x = 0.7 + i * 0.55;
    g.add(ring);
  }
  for (let i = 0; i < 3; i++) {
    const vane = new T.Mesh(
      new T.ConeGeometry(0.095, 0.42, 5),
      new T.MeshBasicMaterial({ color: i === 1 ? 0xffd0c0 : 0xa8100a }),
    );
    vane.position.set(Math.sin((i * Math.PI * 2) / 3) * 0.2, Math.cos((i * Math.PI * 2) / 3) * 0.2, -0.4);
    vane.rotation.x = Math.PI / 2;
    g.add(vane);
  }
  return g;
}
const NEW_LANDS = new Set(["glimmer", "dune"]); // these courses bring their own scenery (set pieces)
const TAVERN_SHOTS = { hub: "hub", cosmetics: "shop", online: "online", titles: "titles", profile: "hub", settings: "hub", controls: "hub", results: "results" };
export class RallyScene {
  constructor(canvas, settings) {
    this.settings = settings;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, settings.quality === "low" ? 1 : 2));
    this.renderer.shadowMap.enabled = settings.quality !== "low";
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 3200);
    this.world = new T.Group();
    this.scene.add(this.world);
    this.scene.add(new T.HemisphereLight(0xe7f7ff, 0x374629, 2.5));
    this.sun = new T.DirectionalLight(0xffdf9b, 3);
    this.sun.position.set(80, 150, 50);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(settings.quality === "low" ? 512 : 2048, settings.quality === "low" ? 512 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 1, far: 350 });
    this.sun.shadow.bias = -0.001;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.camera);
    this.sparks = new Sparks();
    this.scene.add(this.sparks.points);
    this.speedLines = new SpeedLines();
    this.camera.add(this.speedLines.mesh);
    this.trails = [];
    this.tmpV = new T.Vector3();
    this.setupPost();
    this.focus = new T.Vector3();
    this.riderMeshes = [];
    this.motes = [];
    this.course = "";
    this.initWizardPortrait();
    this.buildCourse("wildwood");
    this.tavern = buildTavern();
    this.exterior = buildExterior(); // the title screen: outside the Lucky Lum in the snow
    this.tavern.setHero("fire", "shield", {});
    addEventListener("resize", () => this.resize());
    this.resize();
  }
  setupPost() {
    this.composer?.dispose?.();
    this.composer = null;
    if (this.settings.quality === "low") return;
    try {
      const size = new T.Vector2(innerWidth, innerHeight);
      this.composer = new EffectComposer(this.renderer);
      this.renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(this.renderPass);
      // Half-resolution bloom: wisps, lanterns, dice, sun and drift sparks glow without costing much.
      this.bloom = new UnrealBloomPass(size.clone().multiplyScalar(0.5), 0.55, 0.55, 0.82);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(innerWidth, innerHeight);
    } catch (error) {
      console.warn("Post-processing unavailable; rendering directly.", error);
      this.composer = null;
    }
  }
  initWizardPortrait() {
    const canvas = document.querySelector("#wizard-canvas");
    if (!canvas) return;
    try {
      this.wizardScene = new T.Scene();
      // Painted backdrop: a candlelit study, brushy and warm, like an oil portrait.
      const bg = document.createElement("canvas");
      bg.width = 256; bg.height = 320;
      const x = bg.getContext("2d"), g = x.createRadialGradient(150, 120, 10, 128, 160, 220);
      g.addColorStop(0, "#7a5a2a"); g.addColorStop(0.45, "#3b2a1c"); g.addColorStop(1, "#140c08");
      x.fillStyle = g; x.fillRect(0, 0, 256, 320);
      for (let i = 0; i < 9; i++) { x.fillStyle = `hsla(${20 + i * 25},40%,${18 + (i % 3) * 6}%,.8)`; x.fillRect(8 + i * 26, 40 + (i % 2) * 6, 20, 70); }
      for (let i = 0; i < 2600; i++) { const a = Math.random() * Math.PI; x.strokeStyle = `rgba(${200 + Math.random() * 55},${140 + Math.random() * 60},80,${Math.random() * 0.05})`; x.lineWidth = 2 + Math.random() * 4; const px = Math.random() * 256, py = Math.random() * 320; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 10, py + Math.sin(a) * 10); x.stroke(); }
      const cg = x.createRadialGradient(214, 70, 0, 214, 70, 60); cg.addColorStop(0, "rgba(255,210,120,.9)"); cg.addColorStop(1, "rgba(255,180,80,0)"); x.fillStyle = cg; x.fillRect(150, 10, 120, 120);
      const tex = new T.CanvasTexture(bg); tex.colorSpace = T.SRGBColorSpace;
      this.wizardScene.background = tex;
      this.wizardScene.add(new T.HemisphereLight(0xffe0b8, 0x2a1a10, 1.6));
      const key = new T.DirectionalLight(0xffd29a, 3.2); key.position.set(3, 4, 5); this.wizardScene.add(key);
      const rim = new T.DirectionalLight(0x8fb4ff, 1.6); rim.position.set(-3, 2, -3); this.wizardScene.add(rim);
      this.wizard = createWizard();
      this.wizardScene.add(this.wizard);
      this.wizardCamera = new T.PerspectiveCamera(30, 220 / 280, 0.1, 30);
      this.wizardCamera.position.set(0.45, 2.15, 4.6);
      this.wizardCamera.lookAt(0, 1.95, 0);
      this.wizardRenderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
      this.wizardRenderer.toneMapping = T.ACESFilmicToneMapping;
      this.wizardRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.settings.quality === "low" ? 1 : 1.5));
      this.wizardRenderer.setSize(220, 280, false);
    } catch (error) {
      console.warn("Wizard portrait renderer unavailable; race scene remains active.", error);
      this.wizardRenderer?.dispose();
      this.wizardRenderer = null;
    }
  }
  // Whoever's calling the race sits in the portrait: Gerald, or Marigold (or Peggy) when he's out racing.
  setCaller(id = "gerald") {
    if (!this.wizardScene) return;
    this.callerId = id; this.callers ??= {};
    if (id !== "gerald" && !this.callers[id]) { const m = id === "peggy" ? makePeggyCaller() : createMarigoldCaller(); m.rotation.y = 0.12; this.wizardScene.add(m); this.callers[id] = m; }
    // each caller gets her own backdrop: Gerald's candlelit study, Marigold's velvet stage curtain, Peggy's sunny bunting
    this.callerBg ??= { gerald: this.wizardScene.background };
    if (!this.callerBg[id]) this.callerBg[id] = this.paintCallerBackdrop(id);
    this.wizardScene.background = this.callerBg[id];
    this.wizard.visible = id === "gerald";
    for (const [k, m] of Object.entries(this.callers)) m.visible = k === id;
    const cam = this.wizardCamera;
    if (id === "gerald") { cam.position.set(0.45, 2.15, 4.6); cam.lookAt(0, 1.95, 0); }
    else { cam.position.set(0.1, 2.14, 2.45); cam.lookAt(0.0, 2.0, 0); } // head, shoulders and the mic
  }
  paintCallerBackdrop(id) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 320; const x = c.getContext("2d");
    if (id === "marigold") {
      const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, "#1a0e24"); g.addColorStop(1, "#08050c"); x.fillStyle = g; x.fillRect(0, 0, 256, 320);
      for (let i = 0; i < 11; i++) { const cx = i * 26 - 6, fold = x.createLinearGradient(cx, 0, cx + 26, 0); fold.addColorStop(0, "rgba(40,10,60,.9)"); fold.addColorStop(0.5, "rgba(120,50,170,.75)"); fold.addColorStop(1, "rgba(30,8,44,.9)"); x.fillStyle = fold; x.fillRect(cx, 0, 26, 320); } // velvet curtain folds
      const sp = x.createRadialGradient(128, 150, 10, 128, 160, 150); sp.addColorStop(0, "rgba(220,170,255,.55)"); sp.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = sp; x.fillRect(0, 0, 256, 320); // a spotlight on her
      x.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 40; i++) x.fillRect(Math.random() * 256, Math.random() * 120, 1.5, 1.5);
    } else {
      const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, "#ffd8ec"); g.addColorStop(1, "#fff4c0"); x.fillStyle = g; x.fillRect(0, 0, 256, 320);
      const cols = ["#ff8ac0", "#ffe14a", "#7ad0f0", "#b8ff7a"]; // bunting
      for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { x.fillStyle = cols[(i + row) % 4]; const y0 = 30 + row * 70 + Math.sin(i / 8 * Math.PI) * 14; x.beginPath(); x.moveTo(i * 30, y0); x.lineTo(i * 30 + 28, y0); x.lineTo(i * 30 + 14, y0 + 26); x.fill(); }
      x.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 30; i++) { const px = Math.random() * 256, py = 150 + Math.random() * 170; x.beginPath(); x.arc(px, py, 2 + Math.random() * 3, 0, 7); x.fill(); }
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  gerald(mode, talking) {
    if (mode) this.geraldMode = mode;
    if (talking !== undefined) this.geraldTalking = talking;
  }
  // Dynamic resolution: k scales the quality's pixel ratio (0.55–1). Called by the app's frame-time watcher.
  setRenderScale(k) {
    const base = Math.min(devicePixelRatio, this.settings.quality === "low" ? 1 : 1.5);
    const pr = Math.max(0.5, base * k);
    if (Math.abs(pr - this.renderer.getPixelRatio()) < 0.02) return;
    this.renderer.setPixelRatio(pr);
    this.composer?.setPixelRatio(pr); this.composer?.setSize(innerWidth, innerHeight);
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (this.wizardRenderer)
      this.wizardRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.settings.quality === "low" ? 1 : 1.35));
  }
  setQuality(q) {
    this.settings.quality = q;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q === "low" ? 1 : 1.5)); // 2x on retina screens quadruples the pixels for little gain
    this.renderer.shadowMap.enabled = q !== "low";
    this.sun.shadow.mapSize.set(q === "low" ? 512 : 2048, q === "low" ? 512 : 2048);
    this.sun.shadow.map?.dispose();
    this.setupPost();
  }
  disposeGroup(group) {
    group.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m !== undefined) m.dispose();
        }
      }
    });
  }
  // Built courses are kept (stashed) so switching back is instant; the least recently used is freed past the limit.
  stashCourse() {
    if (!this.course) return;
    this.courseCache ||= new Map();
    const keys = ["world", "pickupMeshes", "hazardMeshes", "padMeshes", "millWheel", "fireflies", "weatherPoints", "worldFx", "setPieces", "cloudBank", "sunDir", "rampSpots", "terrainY"];
    const entry = Object.fromEntries(keys.map((k) => [k, this[k]]));
    entry.fog = this.scene.fog; entry.background = this.scene.background; entry.sunColor = this.sun.color.getHex();
    this.scene.remove(this.world);
    this.courseCache.set(this.course, entry);
    const limit = this.settings.quality === "low" ? 4 : 6; // merged worlds are light: keep every course ready
    while (this.courseCache.size > limit) { const [oldId, old] = this.courseCache.entries().next().value; this.disposeGroup(old.world); this.courseCache.delete(oldId); }
    this.course = null;
  }
  restoreCourse(id) {
    const entry = this.courseCache?.get(id);
    if (!entry) return false;
    this.courseCache.delete(id);
    for (const [k, v] of Object.entries(entry)) if (!["fog", "background", "sunColor"].includes(k)) this[k] = v;
    this.scene.fog = entry.fog; this.scene.background = entry.background; this.sun.color.setHex(entry.sunColor);
    this.scene.add(this.world);
    this.course = id;
    this.applyLights();
    return true;
  }
  mergeStatic(skip) {
    this.world.updateMatrixWorld(true);
    const dynamic = (o) => { for (let p = o; p && p !== this.world; p = p.parent) if (p.userData.dynamic || skip.has(p)) return true; return false; };
    const groups = new Map(), victims = [];
    this.world.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || Array.isArray(o.material) || !o.geometry?.attributes?.position || dynamic(o)) return;
      const vc = !!o.material.vertexColors;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (vc && !geo.attributes.color) return;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      if (!geo.attributes.uv) geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k) && !(k === "color" && vc)) geo.deleteAttribute(k);
      geo.applyMatrix4(o.matrixWorld);
      // Group by what the material looks like, not by instance (most set pieces create their own copies).
      const m = o.material, key = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.flatShading, m.transparent, m.opacity, m.side, m.map?.uuid, m.emissiveMap?.uuid, m.alphaMap?.uuid, vc, m.depthWrite, m.blending, m.fog].join("|");
      const e = groups.get(key) || { mat: m, geos: [], cast: false, receive: false };
      e.geos.push(geo); e.cast ||= o.castShadow; e.receive ||= o.receiveShadow;
      groups.set(key, e); victims.push(o);
    });
    this.foldInto(groups, victims, this.world);
    this.mergedStats = { removed: victims.length, merged: groups.size };
  }
  // Fold one moving object's parts (a die, a hazard) into one mesh per material, keeping the object itself movable.
  foldGroup(g) {
    const pos = g.position.clone(), quat = g.quaternion.clone(), scl = g.scale.clone(), parent = g.parent;
    if (parent) parent.remove(g);
    g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
    const groups = new Map(), victims = [];
    g.traverse((o) => {
      if (o === g || !o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry?.attributes?.position) return;
      const vc = !!o.material.vertexColors;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (vc && !geo.attributes.color) return;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      if (!geo.attributes.uv) geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k) && !(k === "color" && vc)) geo.deleteAttribute(k);
      geo.applyMatrix4(o.matrixWorld);
      const e = groups.get(o.material) || { mat: o.material, geos: [], cast: false, receive: false };
      e.geos.push(geo); e.cast ||= o.castShadow; e.receive ||= o.receiveShadow; groups.set(o.material, e); victims.push(o);
    });
    if (victims.length > 1) this.foldInto(groups, victims, g);
    g.position.copy(pos); g.quaternion.copy(quat); g.scale.copy(scl);
    if (parent) parent.add(g);
    return g;
  }
  foldInto(groups, victims, target) {
    for (const o of victims) o.parent.remove(o);
    for (const [, e] of groups) {
      const mat = e.mat;
      const names = Object.keys(e.geos[0].attributes), total = e.geos.reduce((n, g) => n + g.attributes.position.count, 0), out = new T.BufferGeometry();
      for (const name of names) {
        const size = e.geos[0].attributes[name].itemSize, arr = new Float32Array(total * size);
        let off = 0; for (const g of e.geos) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; g.dispose(); }
        out.setAttribute(name, new T.BufferAttribute(arr, size));
      }
      out.computeBoundingSphere();
      const m = new T.Mesh(out, mat); m.castShadow = e.cast; m.receiveShadow = e.receive; m.userData.merged = true;
      if (target === this.world) m.matrixAutoUpdate = false;
      target.add(m);
    }
  }
  // Fixed pool of three point lights shared by every course (constant light count = no shader recompiles on map change).
  applyLights() {
    if (!this.lightPool) { this.lightPool = [0, 1, 2].map(() => { const l = new T.PointLight(0xffffff, 0, 10, 1.6); this.scene.add(l); return l; }); }
    const specs = this.setPieces?.lights || [];
    this.lightPool.forEach((l, i) => { const s = specs[i]; if (s) { l.position.set(s.x, s.y, s.z); l.color.setHex(s.color); l.intensity = s.intensity; l.distance = s.dist; } else l.intensity = 0; });
  }
  isBuilt(id) { return this.course === id || !!this.courseCache?.has(id); }
  // Build a course in the background (used on the title screen) without changing what's on screen.
  prebuild(id) {
    if (this.isBuilt(id)) return;
    const current = this.course;
    this.buildCourse(id);
    if (current) this.buildCourse(current);
  }
  buildCourse(id) {
    if (this.course === id) return;
    this.stashCourse();
    if (this.restoreCourse(id)) return;
    this.course = id;
    this.world = new T.Group();
    this.scene.add(this.world);
    const config = COURSES.find((c) => c.id === id),
      rand = seeded(523),
      accent = config.accent,
      length = config.length,
      courseLayout = layout(id);
    this.sun.color.setHex(config.sun);
    // Road grid (for keeping the ground under the road): every placement and the terrain mesh use the same rule.
    const roadGrid = new Map(), cellSize = 24, cellKey = (x, z) => `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
    for (let s = 0; s < length; s += 3) { const q = basis(s, id), k = cellKey(q.x, q.z); (roadGrid.get(k) || roadGrid.set(k, []).get(k)).push(q); }
    const underRoad = (x, z) => {
      let lim = Infinity; const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of roadGrid.get(`${cx + i},${cz + j}`) || []) { const d = Math.hypot(q.x - x, q.z - z); if (d < 12) lim = Math.min(lim, q.y - 0.15 + (d < 8.5 ? 0 : (d - 8.5) * 0.6)); }
      return lim;
    };
    const rawGround = (x, z) => {
      let best = Infinity,
        y = -4;
      for (let i = 0; i < config.table.length; i += 4) {
        const q = config.table[i],
          d = Math.hypot(q.x - x, q.z - z);
        if (d < best) {
          best = d;
          y = track(q.s, id).y;
        }
      }
      return y - 0.45 - Math.min(16, best * 0.14);
    };
    const groundHeight = (x, z) => Math.min(rawGround(x, z), underRoad(x, z));
    const terrainGeo = new T.PlaneGeometry(1050, 1050, 96, 96);
    terrainGeo.rotateX(-Math.PI / 2);
    const groundPositions = terrainGeo.attributes.position,
      groundColors = [],
      groundBase = new T.Color(config.terrain);
    for (let i = 0; i < groundPositions.count; i++) {
      const x = groundPositions.getX(i),
        z = groundPositions.getZ(i);
      groundPositions.setY(i, groundHeight(x, z));
      const noise =
          Math.sin(x * 0.019) * Math.cos(z * 0.023) * 0.09 +
          Math.sin((x + z) * 0.071) * 0.045 +
          Math.cos((x - z) * 0.037) * 0.035,
        col = groundBase.clone().multiplyScalar(0.91 + noise);
      groundColors.push(col.r, col.g, col.b);
    }
    terrainGeo.setAttribute("color", new T.Float32BufferAttribute(groundColors, 3));
    terrainGeo.computeVertexNormals();
    const terrain = new T.Mesh(terrainGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    terrain.userData.dynamic = true; // never folded into the static merge: the ground is still reshaped under the road and set pieces after it
    terrain.receiveShadow = true;
    this.cloudBank = null;
    const sky = id === "sky"; // Skyfall floats: no ground, nothing planted on it
    if (!sky) this.world.add(terrain);
    // Scenery footprints must clear every bend; gateways, bridge rails and tunnels are intentional track structures.
    const safeAdd = (object, radius = 4) => {
      object.userData.scatter = true;
      let x = object.position.x,
        z = object.position.z;
      for (let j = 0; j < 50 && roadClearance(x, z, id, radius) < 2; j++) {
        const p = basis(rand() * length, id),
          d = (18 + rand() * 65) * (j % 2 ? 1 : -1);
        x = p.x + p.nx * d;
        z = p.z + p.nz * d;
      }
      if (roadClearance(x, z, id, radius) < 2) return;
      object.position.x = x;
      object.position.z = z;
      object.position.y = groundHeight(x, z);
      this.world.add(object);
    };
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = textureCanvas.height = 512;
    const ctx = textureCanvas.getContext("2d");
    ctx.fillStyle = "#b7b5ab";
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++)
      for (let col = 0; col < 9; col++) {
        const shade = 125 + Math.floor(rand() * 65);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(col * 57 - (row % 2) * 28 + 2, row * 32 + 2, 53, 28);
      }
    const texture = new T.CanvasTexture(textureCanvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.colorSpace = T.SRGBColorSpace;
    const roadMat = new T.MeshStandardMaterial({ color: config.road, map: texture, roughness: 0.98 }),
      edgeMat = new T.MeshStandardMaterial({ color: 0xc1b79b, roughness: 0.9 });
    // Skyfall's Skyglass Bridge has a glass deck (set pieces): leave the stone road out from under it.
    const glassGap = (i) => (id === "sky" && config.features.some((x) => x.type === "bridge" && Math.abs((i / 360) - x.f) < 0.05)) || (id === "frost" && i / 360 > 0.292 && i / 360 < 0.352); // Frostveil: the road gives way to the frozen lake
    const ribbon = (lo, hi, offset, material) => {
      const vertices = [],
        indices = [],
        uv = [];
      for (let i = 0; i <= 360; i++) {
        const p = basis((i / 360) * length, id);
        for (const lane of [lo, hi]) {
          const w = widthAt((i / 360) * length, id) / 6.5;
          vertices.push(p.x + p.nx * lane * w, p.y + offset, p.z + p.nz * lane * w);
        }
        uv.push(0, ((i / 360) * length) / 8, 1, ((i / 360) * length) / 8);
        if (i < 360 && !(glassGap(i) && glassGap(i + 1))) {
          const n = i * 2;
          indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      geo.setIndex(indices);
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, material);
      m.receiveShadow = true;
      material.side = T.DoubleSide;
      this.world.add(m);
    };
    ribbon(-6.5, 6.5, 0, roadMat);
    ribbon(-7.2, -6.5, 0.15, edgeMat);
    ribbon(6.5, 7.2, 0.15, edgeMat);
    const dummy = new T.Object3D();
    const trunk = new T.InstancedMesh(
      new T.CylinderGeometry(0.3, 0.55, 1, 5),
      new T.MeshStandardMaterial({ color: 0x56453a, roughness: 1 }),
      120,
    );
    const foliage = new T.InstancedMesh(
      new T.ConeGeometry(1, 1, 7),
      new T.MeshStandardMaterial({ color: config.trees, roughness: 1, flatShading: true }),
      240,
    );
    trunk.castShadow = foliage.castShadow = true;
    foliage.receiveShadow = true;
    let ti = 0,
      fi = 0;
    for (let i = 0; i < 120; i++) {
      let p,
        distance,
        h = 8 + rand() * 13;
      const side = i % 2 ? 1 : -1;
      do {
        p = basis(rand() * length, id);
        distance = 18 + rand() * 90;
      } while (roadClearance(p.x + p.nx * distance * side, p.z + p.nz * distance * side, id, h * 0.3) < 2);
      const base = groundHeight(p.x + p.nx * distance * side, p.z + p.nz * distance * side);
      dummy.position.set(p.x + p.nx * distance * side, base + h * 0.3, p.z + p.nz * distance * side);
      dummy.scale.set(0.9, h * 0.6, 0.9);
      dummy.updateMatrix();
      trunk.setMatrixAt(ti++, dummy.matrix);
      for (let j = 0; j < 2; j++) {
        dummy.position.y = base + 3 + h * 0.5 + j * h * 0.22;
        dummy.scale.set(h * (0.3 - j * 0.07), h * 0.65, h * (0.3 - j * 0.07));
        dummy.updateMatrix();
        foliage.setMatrixAt(fi++, dummy.matrix);
      }
    }
    if (id === "wildwood" || id === "frost") this.world.add(trunk, foliage);
    else if (id === "ember") this.world.add(trunk);
    const rocks = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ color: id === "ember" ? 0x52423b : 0x757d6e, roughness: 1 }),
      90,
    );
    rocks.castShadow = true;
    for (let i = 0; i < 90; i++) {
      let p, d;
      const size = 1 + rand() * 3;
      do {
        p = basis(rand() * length, id);
        d = (14 + rand() * 85) * (i % 2 ? 1 : -1);
      } while (roadClearance(p.x + p.nx * d, p.z + p.nz * d, id, size) < 2);
      dummy.position.set(p.x + p.nx * d, groundHeight(p.x + p.nx * d, p.z + p.nz * d) + size * 0.3, p.z + p.nz * d);
      dummy.scale.set(size, size * (0.6 + rand()), size);
      dummy.rotation.set(rand(), rand() * 4, rand());
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    if (!sky) this.world.add(rocks);
    const dash = new T.InstancedMesh(
      new T.BoxGeometry(0.17, 0.035, 2),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.23 }),
      120,
    );
    for (let i = 0; i < 120; i++) {
      const p = basis((i / 120) * length, id);
      dummy.position.set(p.x, p.y + 0.03, p.z);
      dummy.rotation.set(0, Math.atan2(p.tx, p.tz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dash.setMatrixAt(i, dummy.matrix);
    }
    this.world.add(dash);
    const nearBridge = (f) => config.features.some((x) => x.type === "bridge" && Math.abs(f - x.f) < 0.07); // bridges carry their own lamps on the rail posts
    for (let i = 0; i < 32; i++) {
      if (nearBridge(i / 32)) continue;
      const p = basis((i / 32) * length, id),
        sign = i % 2 ? 1 : -1,
        lamp = id === "ember" ? createBrazier(accent) : createLantern(accent); // Cinder Crown: big iron braziers on stone posts
      lamp.position.set(p.x + p.nx * (id === "ember" ? 9.2 : 8.2) * sign, p.y, p.z + p.nz * (id === "ember" ? 9.2 : 8.2) * sign);
      if (!sky) safeAdd(lamp, 0.6);
    }
    for (let i = 0; i < 6; i++) {
      const p = basis((i / 6) * length, id),
        arch = createArch(accent);
      arch.position.set(p.x, p.y, p.z);
      arch.rotation.y = Math.atan2(p.tx, p.tz);
      this.world.add(arch);
    }
    const castleMat = new T.MeshStandardMaterial({ color: 0xaaa79c, roughness: 0.9 });
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5,
        tower = id === "ember" ? createForgeTower(34 + i * 4) : createTower(accent, 0x3a5d62, 22 + i * 3, 10); // foundry towers on Cinder Crown; footings everywhere
      tower.position.set(Math.cos(angle) * 27, -3, Math.sin(angle) * 27);
      if (!sky && !NEW_LANDS.has(id)) safeAdd(tower, 5);
    }
    for (let i = 0; i < 12; i++) {
      const crystal = createCrystal(accent),
        p = basis((i / 12) * length, id);
      crystal.position.set(p.x + p.nx * (13 + (i % 3) * 3), p.y, p.z + p.nz * (13 + (i % 3) * 3));
      crystal.scale.setScalar(1.5);
      if (!sky && !NEW_LANDS.has(id)) safeAdd(crystal, 2);
    }
    // 0.9: the old sky islands were removed — safeAdd() grounded them as upside-down cones beside the road.
    //      Floating islands now live in world.js, out on the horizon where they belong.
    for (let i = 0; i < 24; i++) {
      const p = basis(length * (id === "wildwood" ? 0.142 + i * 0.0045 : 0.015 + i * 0.008), id),
        sign = i % 2 ? 1 : -1,
        castle = id === "sky" || id === "ember",
        ash = id === "ember", // Cinder Crown's start is an ash-buried town (houses, porticos, a temple, shops)
        house = ash ? createRuin(i) : castle ? createBulwark(accent) : createHouse(accent, (i * 3 + (i >> 2)) % 15), // five builds, mixed so neighbours differ
        // Castle towers were full-size at 17 m and walled in the road; set them back and scale to the riders.
        offset = ash ? 20 + (i % 3) * 3 : castle ? 30 : 17 + (i % 3) * 2.5;
      if (ash) house.scale.setScalar(0.95 + (i % 4) * 0.08);
      else if (castle) house.scale.setScalar(0.6);
      else house.scale.setScalar(0.88 + ((i * 7) % 5) * 0.06);
      house.position.set(p.x + p.nx * offset * sign, p.y, p.z + p.nz * offset * sign);
      house.rotation.y = Math.atan2(p.tx, p.tz) + (sign * Math.PI) / 2;
      if (!sky && !NEW_LANDS.has(id)) safeAdd(house, ash ? 8.5 : 6);
    }
    const shrubs = new T.InstancedMesh(
      new T.SphereGeometry(1, 7, 5),
      new T.MeshStandardMaterial({ color: config.trees, roughness: 1 }),
      420,
    );
    for (let i = 0; i < 420; i++) {
      let p, d;
      do {
        p = basis(rand() * length, id);
        d = (10 + rand() * 65) * (i % 2 ? 1 : -1);
      } while (roadClearance(p.x + p.nx * d, p.z + p.nz * d, id, 1.3) < 1);
      dummy.position.set(p.x + p.nx * d, groundHeight(p.x + p.nx * d, p.z + p.nz * d) + 0.5, p.z + p.nz * d);
      dummy.scale.set(1.3, 0.7, 1.1);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);
    }
    if (!sky) this.world.add(shrubs);
    if (id === "sky" || id === "wildwood") {
      const bank = new T.InstancedMesh(
        new T.SphereGeometry(1, 18, 12),
        new T.MeshStandardMaterial({
          color: id === "sky" ? 0x82979b : 0x718779,
          transparent: true,
          opacity: 0.24,
          roughness: 1,
          depthWrite: false,
        }),
        70,
      );
      for (let cluster = 0; cluster < 14; cluster++) {
        const cx = (rand() - 0.5) * 740,
          cz = (rand() - 0.5) * 740,
          cy = 69 + rand() * 28,
          scale = 8 + rand() * 8;
        for (let lobe = 0; lobe < 5; lobe++) {
          const i = cluster * 5 + lobe;
          dummy.position.set(
            cx + (lobe - 2) * scale * 0.92,
            cy + Math.sin(lobe * 1.7) * 2,
            cz + Math.cos(lobe * 2) * scale * 0.32,
          );
          dummy.scale.set(
            scale * (1.45 + rand() * 0.45),
            scale * (0.22 + rand() * 0.1),
            scale * (0.48 + rand() * 0.22),
          );
          dummy.rotation.set(0, rand() * 6, 0);
          dummy.updateMatrix();
          bank.setMatrixAt(i, dummy.matrix);
        }
      }
      bank.instanceMatrix.needsUpdate = true;
      this.cloudBank = bank; this.world.add(bank);
    }
    const weatherCount = id === "frost" ? 430 : id === "ember" ? 210 : id === "wildwood" ? 145 : 90,
      weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      weatherPositions[i * 3] = (rand() - 0.5) * 560;
      weatherPositions[i * 3 + 1] = rand() * 120;
      weatherPositions[i * 3 + 2] = (rand() - 0.5) * 560;
    }
    const weatherGeo = new T.BufferGeometry();
    weatherGeo.setAttribute("position", new T.BufferAttribute(weatherPositions, 3));
    const weatherColor =
      id === "frost" ? 0xb9d3dd : id === "ember" ? 0xc47b50 : id === "wildwood" ? 0x9ca879 : 0xb8b9a0;
    this.weatherPoints = new T.Points(
      weatherGeo,
      new T.PointsMaterial({
        color: weatherColor,
        size: id === "frost" ? 0.34 : 0.2,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.world.add(this.weatherPoints);
    const positions = [];
    for (let i = 0; i < 72; i++) positions.push((rand() - 0.5) * 280, 2 + rand() * 24, (rand() - 0.5) * 240);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    this.fireflies = new T.Points(
      geo,
      new T.PointsMaterial({ color: accent, size: 0.14, transparent: true, opacity: 0.52 }),
    );
    this.world.add(this.fireflies);
    this.pickupMeshes = [];
    for (const pickup of courseLayout.pickups) {
      const p = basis(pickup.s, id),
        die = createD20();
      die.position.set(p.x + p.nx * pickup.lane, p.y + 1.8, p.z + p.nz * pickup.lane);
      die.scale.setScalar(0.8);
      die.userData.baseY = p.y + 1.8;
      die.visible = true;
      this.world.add(die);
      this.foldGroup(die);
      this.pickupMeshes.push(die);
    }
    this.hazardMeshes = [];
    for (const h of courseLayout.hazards) {
      const p = basis(h.s, id),
        obstacle = new T.Group();
      obstacle.position.set(p.x + p.nx * h.lane, p.y + 0.5, p.z + p.nz * h.lane);
      obstacle.rotation.y = Math.atan2(p.tx, p.tz);
      if (id === "wildwood") {
        const bark = new T.MeshStandardMaterial({ color: 0x5b412b, roughness: 0.97 }),
          moss = new T.MeshStandardMaterial({ color: 0x536f3e, roughness: 1 });
        const log = new T.Mesh(new T.CylinderGeometry(0.39, 0.48, 2.25, 12, 2), bark);
        log.rotation.x = Math.PI / 2;
        log.castShadow = true;
        obstacle.add(log);
        for (const z of [-1.08, 1.08]) {
          const cut = new T.Mesh(
            new T.TorusGeometry(0.34, 0.045, 6, 18),
            new T.MeshStandardMaterial({ color: 0x98714b, roughness: 0.9 }),
          );
          cut.position.z = z;
          obstacle.add(cut);
        }
        for (let i = 0; i < 5; i++) {
          const tuft = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), moss);
          tuft.position.set(Math.sin(i * 2.2) * 0.35, 0.28, Math.cos(i * 2.2) * 0.45);
          tuft.scale.set(1, 0.45, 1.25);
          obstacle.add(tuft);
        }
      } else if (id === "frost") {
        for (let i = 0; i < 3; i++) {
          const shard = new T.Mesh(
            new T.ConeGeometry(0.42 - i * 0.07, 1.35 - i * 0.18, 6, 2),
            new T.MeshPhysicalMaterial({
              color: i === 1 ? 0x9fd4df : 0xbadce1,
              metalness: 0.16,
              roughness: 0.24,
              clearcoat: 0.55,
            }),
          );
          shard.position.set((i - 1) * 0.39, 0.27 + (i % 2) * 0.08, (i - 1) * 0.15);
          shard.rotation.z = (i - 1) * -0.22;
          shard.rotation.x = (i - 1) * 0.16;
          shard.castShadow = true;
          obstacle.add(shard);
        }
        const base = new T.Mesh(
          new T.DodecahedronGeometry(0.48, 0),
          new T.MeshStandardMaterial({ color: 0x6d9eaa, roughness: 0.33, metalness: 0.14 }),
        );
        base.position.y = -0.05;
        base.scale.set(1, 0.42, 1);
        obstacle.add(base);
      } else if (id === "ember") {
        const core = new T.Mesh(
          new T.DodecahedronGeometry(0.68, 1),
          new T.MeshStandardMaterial({ color: 0x322923, roughness: 0.95, emissive: 0x4d1c0d, emissiveIntensity: 0.38 }),
        );
        core.scale.set(1, 0.72, 0.82);
        core.castShadow = true;
        obstacle.add(core);
        const cracks = new T.LineSegments(
          new T.EdgesGeometry(core.geometry, 22),
          new T.LineBasicMaterial({ color: 0xb55a30, transparent: true, opacity: 0.68 }),
        );
        cracks.scale.copy(core.scale);
        obstacle.add(cracks);
        for (let i = 0; i < 3; i++) {
          const ember = new T.Mesh(new T.OctahedronGeometry(0.12, 0), new T.MeshBasicMaterial({ color: 0xf19a52 }));
          ember.position.set(Math.sin(i * 2.1) * 0.35, 0.24, Math.cos(i * 2.1) * 0.35);
          obstacle.add(ember);
        }
      } else {
        const stone = new T.Mesh(
          new T.DodecahedronGeometry(0.69, 0),
          new T.MeshStandardMaterial({ color: 0x758580, roughness: 0.9, metalness: 0.12 }),
        );
        stone.rotation.set(0.35, 0.4, 0.18);
        stone.scale.set(1, 0.74, 0.88);
        stone.castShadow = true;
        obstacle.add(stone);
        const inlay = new T.Mesh(
          new T.OctahedronGeometry(0.18, 0),
          new T.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.42,
            metalness: 0.4,
            roughness: 0.38,
          }),
        );
        inlay.position.set(0, 0.4, 0.45);
        obstacle.add(inlay);
        const seam = new T.Mesh(
          new T.TorusGeometry(0.34, 0.03, 5, 18),
          new T.MeshStandardMaterial({ color: 0xdbc17d, metalness: 0.55, roughness: 0.34 }),
        );
        seam.position.y = 0.16;
        seam.rotation.x = Math.PI / 2;
        obstacle.add(seam);
      }
      this.world.add(obstacle);
      this.foldGroup(obstacle);
      this.hazardMeshes.push(obstacle);
    }
    this.padMeshes = []; this.rampSpots = [];
    for (const f of config.features) {
      const s = f.f * length,
        p = basis(s, id),
        heading = Math.atan2(p.tx, p.tz);
      if (f.type === "boost" || f.type === "ramp") {
        const pad = new T.Group();
        pad.position.set(p.x + p.nx * (f.lane || 0), p.y + 0.08, p.z + p.nz * (f.lane || 0));
        pad.rotation.y = heading;
        const deck = new T.Mesh(
          new T.BoxGeometry(f.type === "ramp" ? 8 : 3.8, 0.15, f.type === "ramp" ? 6 : 5),
          new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4, roughness: 0.5 }),
        );
        if (f.type === "ramp") {
          // A real wedge you can see coming: flush with the road at the lip, ~1.5 m tall at the launch edge, with solid sides.
          const shroom = id === "glimmer" && f.f < 0.8; // Spore Bounce: the ramp IS the spongy mushroom cap
          const wedge = new T.BoxGeometry(8, 1, 7, 1, 1, 6), wp = wedge.attributes.position;
          (this.rampSpots ??= []).push({ s, lane: f.lane || 0, L: length });
          for (let v = 0; v < wp.count; v++) { const zz = wp.getZ(v) - 2.5, t = (zz + 6) / 7; wp.setZ(v, zz); const top = 0.06 + 1.45 * Math.pow(t, 1.35); wp.setY(v, wp.getY(v) > 0 ? top + (shroom ? Math.sin(t * Math.PI) * 0.25 : 0) : -0.08); } // launch edge (the trigger) sits 1 m before the top
          wedge.computeVertexNormals();
          deck.geometry.dispose(); deck.geometry = wedge;
          if (shroom) { deck.material.color.set(0xa860e8); deck.material.emissive.set(0x5a2a9a); deck.material.emissiveIntensity = 0.45; deck.material.roughness = 0.8; }
          else { const side = new T.MeshStandardMaterial({ color: id === "dune" ? 0xb88a54 : id === "frost" ? 0xa9c8d2 : id === "ember" ? 0x3a2e2a : 0x6b5a48, roughness: 0.9 }); deck.material = [side, side, deck.material, side, side, side]; }
          pad.add(deck);
          for (let j = 0; j < 4; j++) {
            const t = (j + 0.5) / 4, zz = -6 + t * 7, top = 0.06 + 1.45 * Math.pow(t, 1.35) + (shroom ? Math.sin(t * Math.PI) * 0.25 : 0);
            if (shroom) for (const xx of [-2.6, 0, 2.6]) { const dot = new T.Mesh(new T.SphereGeometry(0.42, 8, 6), new T.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0x6a4a8a, emissiveIntensity: 0.3 })); dot.position.set(xx + (j % 2) * 1.2 - 0.6, top + 0.02, zz); dot.scale.y = 0.35; pad.add(dot); }
            else { const rune = new T.Mesh(new T.BoxGeometry(5.6, 0.05, 0.22), new T.MeshBasicMaterial({ color: 0xfff3c8 })); rune.position.set(0, top + 0.04, zz); rune.rotation.x = -Math.atan(1.45 * 1.35 * Math.pow(t, 0.35) / 7); pad.add(rune); }
          }
          for (const sx of [-1, 1]) { const arrow = new T.Mesh(new T.ConeGeometry(0.5, 1.2, 3), new T.MeshBasicMaterial({ color: shroom ? 0xffe8ff : 0xfff3c8 })); arrow.rotation.x = Math.PI / 2; arrow.position.set(sx * 3.1, 1.75, 0.6); pad.add(arrow); }
        } else {
          pad.add(deck);
          for (let j = 0; j < 3; j++) {
            const rune = new T.Mesh(new T.BoxGeometry(2.8, 0.04, 0.18), new T.MeshBasicMaterial({ color: 0xfff3c8 }));
            rune.position.set(0, 0.11, 0.8 * j - 0.8);
            pad.add(rune);
          }
        }
        this.world.add(pad);
        this.padMeshes.push(pad);
      }
      if (f.type === "trick") {
        const ramp = new T.Group();
        ramp.position.set(p.x + p.nx * (f.lane || 0), p.y + 0.12, p.z + p.nz * (f.lane || 0));
        ramp.rotation.y = heading;
        const stone = new T.MeshStandardMaterial({
          color: id === "frost" ? 0xb7d6db : id === "ember" ? 0x503a30 : 0x8d8772,
          roughness: 0.85,
        });
        const slab = new T.Mesh(new T.BoxGeometry(6, 0.55, 8), stone);
        slab.rotation.x = -0.24;
        ramp.add(slab);
        for (let j = -1; j <= 1; j++) {
          const stripe = new T.Mesh(new T.BoxGeometry(0.12, 0.07, 6), new T.MeshBasicMaterial({ color: accent }));
          stripe.position.set(j * 1.7, 0.34, j === 0 ? 0 : 0.2);
          stripe.rotation.x = -0.24;
          ramp.add(stripe);
        }
        this.world.add(ramp);
        const hoop = new T.Mesh(
          new T.TorusGeometry(4, 0.28, 8, 36),
          new T.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.65,
            metalness: 0.35,
            roughness: 0.3,
          }),
        );
        // Riders leave the gate at vy 15 and peak ~0.6 s later, roughly 18 m down the road and 4.7 m up.
        const hp = basis(f.f * length + 18, id);
        hoop.position.set(hp.x + hp.nx * (f.lane || 0), hp.y + 5.6, hp.z + hp.nz * (f.lane || 0));
        hoop.rotation.y = Math.atan2(hp.tx, hp.tz);
        this.world.add(hoop);
      }
      if (f.type === "bridge") {
        // Posts every 3 m right at the road edge, with top and middle rails that follow the deck's height and curve
        // (the old 6 m boxes stayed level on slopes and bends, so their ends floated), plus a fascia under the deck edge.
        const glass = id === "sky", basaltB = id === "ember", gold = new T.MeshStandardMaterial({ color: 0xd8a63a, metalness: 0.7, roughness: 0.3 });
        const lavaSeam = new T.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff4a10, emissiveIntensity: 1.3 });
        const snowRail = new T.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.9 });
        const vineGlow = new T.MeshStandardMaterial({ color: 0x8affd8, emissive: 0x4ad0b0, emissiveIntensity: 1.3 });
        const wood = glass ? gold : new T.MeshStandardMaterial({ color: basaltB ? 0x2e2624 : id === "wildwood" || id === "frost" ? 0x6b4e36 : id === "glimmer" ? 0x5a4a6a : id === "dune" ? 0xc89a64 : accent, roughness: basaltB ? 0.95 : 0.7, flatShading: basaltB }),
          dark = glass ? gold : new T.MeshStandardMaterial({ color: basaltB ? 0x241c1a : id === "wildwood" ? 0x5a4430 : 0x827764, roughness: 0.9, flatShading: basaltB }),
          pane = new T.MeshStandardMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, emissive: 0x3a8ab0, emissiveIntensity: 0.25, depthWrite: false, side: T.DoubleSide });
        // the glass bridge's rails flare out through the taper to meet the stone balustrade exactly
        const span = glass ? length * 0.05 : length * 0.04 - 3, rows = { [-1]: [], [1]: [] };
        for (let q = -span; q <= span + 0.01; q += 3) {
          const bp = basis(s + q, id), w = widthAt(s + q, id) + (glass ? 0.7 : 0.15);
          for (const sign of [-1, 1]) {
            const x = bp.x + bp.nx * w * sign, z = bp.z + bp.nz * w * sign;
            const post = new T.Mesh(basaltB ? new T.CylinderGeometry(0.34, 0.42, 1.5, 6) : new T.BoxGeometry(0.28, 1.35, 0.28), wood); /* basalt: hexagonal columns */ post.position.set(x, bp.y + 0.6, z); post.rotation.y = Math.atan2(bp.tx, bp.tz); this.world.add(post);
            rows[sign].push(new T.Vector3(x, bp.y, z));
            if (!glass && !sky && Math.round(q / 3) % 5 === 2) { // lamps built into the rail: a lantern (or a little brazier on Cinder Crown) on top of the post
              const lamp = basaltB ? createBrazier(accent) : createLantern(accent);
              lamp.scale.setScalar(basaltB ? 0.42 : 0.62); lamp.position.set(x, bp.y + (basaltB ? 0.05 : 0.2), z); lamp.rotation.y = Math.atan2(bp.tx, bp.tz); this.world.add(lamp);
            }
            if (!glass && Math.round(q / 3) % 3 === 0) { const support = new T.Mesh(basaltB ? new T.CylinderGeometry(1.1, 1.4, 12, 6) : new T.BoxGeometry(0.55, 12, 0.55), dark); support.position.set(x, bp.y - 6.2, z); this.world.add(support); }
          }
        }
        for (const sign of [-1, 1]) {
          const pts = rows[sign];
          for (let k = 1; k < pts.length; k++) {
            const a = pts[k - 1], b = pts[k], len = a.distanceTo(b) + 0.12;
            for (const [h, th, mat] of glass ? [[1.22, 0.12, gold], [0.62, 1.1, pane], [-0.08, 0.14, gold]] : id === "glimmer" ? [[1.22, 0.16, wood], [1.34, 0.07, vineGlow], [0.62, 0.12, wood], [-0.35, 0.8, dark]] : id === "frost" ? [[1.22, 0.16, wood], [1.36, 0.12, snowRail], [0.62, 0.12, wood], [-0.35, 0.8, dark]] : basaltB ? [[1.3, 0.34, wood], [1.5, 0.06, lavaSeam], [0.5, 0.5, wood], [-0.6, 1.1, dark]] : [[1.22, 0.16, wood], [0.62, 0.12, wood], [-0.35, 0.8, dark]]) {
              const beam = new T.Mesh(new T.BoxGeometry(mat === pane ? 0.05 : th === 0.8 ? 0.3 : th, th, len), mat);
              beam.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + h, (a.z + b.z) / 2);
              beam.lookAt(b.x, b.y + h, b.z); this.world.add(beam);
            }
          }
        }
      }
      if (f.type === "tunnel" && id !== "ember" && id !== "frost" && id !== "wildwood") { // Lanternwood's tunnel is the Fallen Giant set piece
        for (let q = -24; q <= 24; q += 7) {
          const tp = basis(s + q, id),
            mat = new T.MeshStandardMaterial({
              color: id === "frost" ? 0xadddec : id === "ember" ? 0x554435 : 0x70553c,
              roughness: 0.8,
              metalness: id === "frost" ? 0.3 : 0,
            }),
            arch = new T.Mesh(new T.TorusGeometry(8, 1.25, 7, 18, Math.PI), mat);
          arch.position.set(tp.x, tp.y, tp.z);
          arch.rotation.y = Math.atan2(tp.tx, tp.tz);
          arch.castShadow = true;
          this.world.add(arch);
        }
      }
    }
    if (id === "wildwood") {
      const mill = createTower(accent, 0x584636, 13),
        p = basis(length * 0.42, id);
      mill.position.set(p.x + p.nx * 17, p.y - 1, p.z + p.nz * 17);
      const wheel = new T.Mesh(new T.TorusGeometry(3, 0.25, 7, 16), new T.MeshStandardMaterial({ color: 0x614d37 }));
      wheel.position.set(3, 5, 0);
      wheel.rotation.y = Math.PI / 2;
      mill.add(wheel);
      safeAdd(mill, 7);
      this.millWheel = wheel;
    } else this.millWheel = null;
    if (id === "ember") {
      for (let i = 0; i < 9; i++) {
        const p = basis((i / 9) * length, id),
          pool = new T.Mesh(new T.CircleGeometry(8 + (i % 3) * 5, 24), new T.MeshBasicMaterial({ color: 0xe85719 }));
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(p.x + p.nx * 23, p.y - 2, p.z + p.nz * 23);
        safeAdd(pool, 19);
        const mound = new T.Mesh(
          new T.ConeGeometry(28, 40, 9),
          new T.MeshStandardMaterial({ color: 0x49372e, roughness: 1 }),
        );
        mound.position.set(p.x + p.nx * 55, p.y + 7, p.z + p.nz * 55);
        safeAdd(mound, 28);
      }
    }
    if (id === "sky") {
      for (let i = 0; i < 16; i++) {
        const p = basis((i / 16) * length, id),
          column = new T.Mesh(
            new T.CylinderGeometry(1.1, 1.35, 12 + (i % 3) * 3, 8),
            new T.MeshStandardMaterial({ color: 0xc1c6bf, roughness: 0.7 }),
          );
        column.position.set(p.x + p.nx * 12 * (i % 2 ? 1 : -1), p.y + 4, p.z + p.nz * 12 * (i % 2 ? 1 : -1));
        column.castShadow = true;
        safeAdd(column, 1.5);
      }
    }
    if (id === "frost") {
      const lake = new T.Mesh(
        new T.CircleGeometry(85, 48),
        new T.MeshStandardMaterial({ color: 0x5aaecb, metalness: 0.5, roughness: 0.2 }),
      );
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(-30, -1, -15);
      this.world.add(lake);
      const aurora = new T.Mesh(
        new T.TorusGeometry(160, 4, 4, 80, Math.PI),
        new T.MeshBasicMaterial({ color: 0x74efd0, transparent: true, opacity: 0.28 }),
      );
      aurora.position.set(0, 85, -150);
      aurora.rotation.x = 0.3;
      this.world.add(aurora);
    }
    const start = basis(0, id);
    for (let i = 0; i < 12; i++) {
      const tile = new T.Mesh(
        new T.BoxGeometry(1, 0.03, 1.5),
        new T.MeshStandardMaterial({ color: i % 2 ? 0x263e35 : 0xe7d8ab }),
      );
      tile.position.set(start.x + start.nx * (i - 5.5), start.y + 0.04, start.z + start.nz * (i - 5.5));
      tile.rotation.y = Math.atan2(start.tx, start.tz);
      this.world.add(tile);
    }
    this.sunDir = sunDirection(id);
    const beforeWorldFx = new Set(this.world.children);
    this.worldFx = buildWorld(this, config, id, { world: this.world, groundHeight, createTower });
    const worldFxKids = this.world.children.filter((c) => !beforeWorldFx.has(c));
    this.setPieces = buildSetPieces({ world: this.world, id, config, groundHeight, rand, createTower });
    // Keep the ground under the road everywhere (between nearby road segments the blended terrain could poke through).
    // Run again after the set-piece passes below, so no flattening can push snow, sand or grass up through the road.
    const clampUnderRoad = () => {
      const tp = terrainGeo.attributes.position, cell = 24, grid = new Map(), key = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      for (let s = 0; s < length; s += 3) { const q = basis(s, id), k = key(q.x, q.z); (grid.get(k) || grid.set(k, []).get(k)).push(q); }
      for (let v = 0; v < tp.count; v++) {
        const x = tp.getX(v), z = tp.getZ(v), cx = Math.floor(x / cell), cz = Math.floor(z / cell);
        let lim = Infinity;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(`${cx + i},${cz + j}`) || []) {
          const d = Math.hypot(q.x - x, q.z - z); if (d > 12) continue;
          const allowed = q.y - 0.15 + (d < 8.5 ? 0 : (d - 8.5) * 0.6); // flat under the road, gentle bank beyond it
          if (allowed < lim) lim = allowed;
        }
        if (tp.getY(v) > lim) tp.setY(v, lim);
      }
      tp.needsUpdate = true; terrainGeo.computeVertexNormals();
    };
    if (!sky) clampUnderRoad();
    // Ground meets the set pieces: flatten to road height under castles, caves, markets and halls; dip into basins under lakes.
    if (!sky) {
      const tp = terrainGeo.attributes.position;
      for (const zn of this.setPieces.zones || []) {
        if (!zn.flatten && !zn.basin) continue;
        for (let v = 0; v < tp.count; v++) {
          const x = tp.getX(v), z = tp.getZ(v);
          let best = null, bd = 1e9;
          for (const q of zn.pts) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = q; } }
          const d = Math.sqrt(bd), margin = zn.basin ? 4 : 7;
          if (d > zn.half + margin) continue;
          const target = zn.basin ? zn.y - 1.4 : (best.y ?? tp.getY(v)) - 0.35, k = d < zn.half ? 1 : 1 - (d - zn.half) / margin;
          if (zn.basin || zn.lowerOnly ? tp.getY(v) > target : true) tp.setY(v, tp.getY(v) + (target - tp.getY(v)) * k);
        }
      }
      tp.needsUpdate = true; terrainGeo.computeVertexNormals();
    }
    // Carve the terrain beneath each fey path so the ground sits just under it.
    if (this.setPieces.pathPoints?.length && !sky) {
      const tp = terrainGeo.attributes.position;
      for (let v = 0; v < tp.count; v++) {
        const x = tp.getX(v), z = tp.getZ(v);
        for (const pts of this.setPieces.pathPoints) for (const q of pts) {
          const d = Math.hypot(q.x - x, q.z - z);
          if (d < 12) { const target = q.y - 0.25, blend = d < 7 ? 1 : 1 - (d - 7) / 5; if (tp.getY(v) > target) tp.setY(v, tp.getY(v) + (target - tp.getY(v)) * blend); }
        }
      }
      tp.needsUpdate = true; terrainGeo.computeVertexNormals();
    }
    if (!sky) clampUnderRoad(); // last word: the road always sits on top
    // Clear trees, rocks, shrubs, houses and lamps out of castles, caves, falls and lakes.
    const inZone = this.setPieces.inZone, mtx = new T.Matrix4(), pos = new T.Vector3(), zero = new T.Matrix4().makeScale(0, 0, 0);
    const details = [], grounded = []; this.world.traverse((o) => { if (o.isInstancedMesh && o.userData.detail) details.push(o); if (o.isInstancedMesh && o.userData.groundInst) grounded.push(o); });
    for (const inst of [trunk, foliage, rocks, shrubs, ...details]) {
      let changed = false;
      for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, mtx); pos.setFromMatrixPosition(mtx); if (inZone(pos.x, pos.z)) { inst.setMatrixAt(i, zero); changed = true; } }
      if (changed) inst.instanceMatrix.needsUpdate = true;
    }
    for (const o of [...this.world.children]) if (o.userData.scatter && inZone(o.position.x, o.position.z)) this.world.remove(o);
    // Settle everything onto the ground as it was finally shaped. The terrain mesh is a 96×96 grid of flat triangles that the
    // road clamp, zones and fey carves pushed around, so things placed on the smooth ground formula could float over a dip
    // or hover above the road edge. Each one moves by the gap between the real mesh and where it was planted.
    if (!sky) {
      const tp = terrainGeo.attributes.position, n = 97, x0 = tp.getX(0), z0 = tp.getZ(0), dx = tp.getX(1) - x0, dz = tp.getZ(n) - z0;
      const terrainY = (x, z) => {
        const fx = (x - x0) / dx, fz = (z - z0) / dz;
        if (!(fx >= 0 && fz >= 0 && fx < n - 1 && fz < n - 1)) return null;
        const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, y = (a, b) => tp.getY((j + b) * n + i + a);
        return u + w <= 1 ? y(0, 0) + u * (y(1, 0) - y(0, 0)) + w * (y(0, 1) - y(0, 0)) : y(1, 1) + (1 - u) * (y(0, 1) - y(1, 1)) + (1 - w) * (y(1, 0) - y(1, 1)); // PlaneGeometry's own triangle split
      };
      this.terrainY = terrainY;
      const gap = (x, z) => { const t = terrainY(x, z); return t === null ? 0 : t - groundHeight(x, z); };
      for (const inst of [trunk, foliage, rocks, shrubs, ...details, ...grounded]) {
        const parent = inst.parent?.isScene ? null : inst.parent; parent?.updateMatrixWorld?.(true);
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, mtx); pos.setFromMatrixPosition(mtx);
          if (mtx.elements[0] === 0 && mtx.elements[5] === 0) continue; // cleared out of a zone
          const g = gap(pos.x, pos.z); if (Math.abs(g) < 0.02) continue;
          mtx.elements[13] += g - (inst.userData.detail && g < -0.5 ? 0.2 : 0); inst.setMatrixAt(i, mtx);
        }
        inst.instanceMatrix.needsUpdate = true;
      }
      // Houses, lamps, crystals and mills: settle onto the lowest corner of the footprint so no edge hangs in the air.
      const box = new T.Box3();
      for (const o of this.world.children) {
        if (!o.userData.scatter) continue;
        box.setFromObject(o);
        const cx = o.position.x, cz = o.position.z, hx = Math.min(8, (box.max.x - box.min.x) * 0.4), hz = Math.min(8, (box.max.z - box.min.z) * 0.4);
        let lo = Infinity; for (const [ax, az] of [[0, 0], [hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]]) { const t = terrainY(cx + ax, cz + az); if (t !== null) lo = Math.min(lo, t); }
        if (lo < Infinity) o.position.y = Math.min(o.position.y + gap(cx, cz), lo) - 0.05;
      }
      // Set pieces planted on the ground ask to be settled too (stems, huts, posts, willows).
      for (const sn of this.setPieces.snaps || []) { const ty = (x, z) => terrainY(x, z) ?? -22; /* past the terrain's edge: the far ground skirt */ let t = ty(sn.x, sn.z); if (sn.r) for (let k = 0; k < 8; k++) t = Math.min(t, ty(sn.x + Math.cos(k * 0.785) * sn.r, sn.z + Math.sin(k * 0.785) * sn.r)); const d = t - sn.base + (sn.sink ?? -0.15); for (const o of sn.objs) o.position.y += d; }
    }
    // Performance: fold every static mesh that shares a material into one mesh (≈1500 draw calls → a few dozen).
    this.mergeStatic(new Set([...worldFxKids, ...this.pickupMeshes, ...this.hazardMeshes, ...(this.padMeshes || []), this.millWheel].filter(Boolean)));
    this.applyLights();
  }
  setHero(type, mount, cosmetics = {}) {
    this.tavern.setHero(type, mount, cosmetics);
  }
  // One rider's wisp, mount, drift flare and Fate die. Rebuilt mid-race if a party rider's pick arrives late.
  makeRiderMesh(r) {
    const g = createWisp(r.racer, r.mount, r.cosmetics);
    // Tier-coloured glow under the mount while drifting, readable from the chase camera.
    const flare = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), color: 0x5fb4ff, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
    flare.position.set(0, 0.25, -0.9); flare.visible = false; g.add(flare); g.userData.driftFlare = flare;
    const die = createD20(STAFF_FX[r.racer]?.dice ?? COSMETICS.dice.find((c) => c.id === r.cosmetics?.dice)?.color);
    g.add(die);
    g.userData.fateDie = die;
    g.userData.rollDisplay = 0;
    g.userData.racerId = r.racer;
    this.scene.add(g);
    return g;
  }
  // Riders climb the launch ramps' wedges instead of driving through them, then the lift eases off as the jump takes over.
  rampLift(r) {
    if (!this.rampSpots?.length) return 0;
    for (const q of this.rampSpots) {
      const s = ((r.progress % q.L) + q.L) % q.L;
      if (Math.abs(r.lane - q.lane) > 4.2) continue;
      const d = s - q.s, h = (t) => 0.06 + 1.45 * Math.pow(Math.max(0, Math.min(1, t)), 1.35);
      if (d >= -6 && d <= 0) return h((d + 6) / 7);
      if (d > 0 && d < 10 && r.y > 0) return h(6 / 7) * (1 - d / 10);
    }
    return 0;
  }
  startRace(race) {
    const palette = STAFF_FX[race.player.racer]?.dice ?? COSMETICS.dice.find((c) => c.id === race.player.cosmetics.dice)?.color;
    for (let i = 0; i < this.pickupMeshes.length; i++) {
      const old = this.pickupMeshes[i],
        die = createD20(palette);
      die.position.copy(old.position);
      die.scale.copy(old.scale);
      die.userData.baseY = old.userData.baseY;
      this.world.remove(old);
      this.world.add(die);
      this.pickupMeshes[i] = die;
    }
    this.riderMeshes.forEach((g) => {
      this.scene.remove(g);
      this.disposeGroup(g);
    });
    this.riderMeshes = race.riders.map((r) => this.makeRiderMesh(r));
    // hazards start where the race put them (it nudges any that land on a ramp, trick gate or boost pad), not the raw layout spot
    race.hazards?.forEach((h, i) => { const m = this.hazardMeshes[i]; if (!m) return; const p = basis(h.s, this.course); m.position.set(p.x + p.nx * h.lane, p.y + 0.5, p.z + p.nz * h.lane); m.rotation.y = Math.atan2(p.tx, p.tz); m.userData.moved = h.moved || 0; });
    this.trails.forEach((t) => {
      this.scene.remove(t.mesh);
      t.dispose();
    });
    this.trails = race.riders.map((r) => {
      const trailCos = COSMETICS.trails.find((c) => c.id === r.cosmetics?.trail)?.color;
      const sig = STAFF_FX[r.racer]?.trail, t = new Trail(sig ?? trailCos ?? RACERS[r.racer].color ?? 0xffd27a);
      t.hue = sig === undefined && !!COSMETICS.trails.find((c) => c.id === r.cosmetics?.trail)?.hue;
      this.scene.add(t.mesh);
      return t;
    });
    this.landed = race.riders.map(() => true);
    if (!this.leaderCrown) {
      // Floating golden crown over whoever leads the race.
      const c = new T.Group(), goldM = new T.MeshStandardMaterial({ color: 0xffcc3d, emissive: 0x8a5a08, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.25 });
      const band = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.22, 20, 1, true), goldM); band.material.side = T.DoubleSide; c.add(band);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, p = new T.Mesh(new T.ConeGeometry(0.11, 0.32, 6), goldM); p.position.set(Math.cos(a) * 0.42, 0.26, Math.sin(a) * 0.42); c.add(p); }
      const gem = new T.Mesh(new T.OctahedronGeometry(0.12), new T.MeshBasicMaterial({ color: 0xff3a5a })); gem.position.set(0, 0.02, 0.43); c.add(gem);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), color: 0xffd36a, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(2.2); c.add(halo);
      this.leaderCrown = c; this.scene.add(c);
    }
    this.chaseYaw = undefined;
    const start = basis(0, this.course),
      yaw = Math.atan2(start.tx, start.tz);
    this.camera.position.set(start.x - Math.sin(yaw) * 3.9, start.y + 1.95, start.z - Math.cos(yaw) * 3.9);
    this.focus.set(start.x + Math.sin(yaw) * 6.2, start.y + 0.95, start.z + Math.cos(yaw) * 6.2);
    this.race = race;
    this.rodMeshes?.forEach((m) => {
      this.scene.remove(m);
      this.disposeGroup(m);
    });
    this.rodMeshes = [];
    this.rodMap = new Map();
    this.flash = 0;
    this.effects?.forEach((m) => {
      this.scene.remove(m);
      this.disposeGroup(m);
    });
    this.effects = [];
    this.missileMeshes?.forEach((m) => {
      this.scene.remove(m);
      this.disposeGroup(m);
    });
    this.missileMeshes = [];
    if (!this.targetRing) {
      this.targetRing = new T.Mesh(
        new T.TorusGeometry(0.7, 0.035, 7, 36),
        new T.MeshBasicMaterial({ color: 0xffd36b, depthTest: false }),
      );
      this.targetRing.rotation.x = Math.PI / 2;
      this.scene.add(this.targetRing);
    }
  }
  effect(event) {
    const type = typeof event === "string" ? event : event.type;
    this.flash = type === "hit" ? -0.2 : type === "cast" || type === "pickup" ? 0.15 : 0;
    if (!this.race || typeof event === "string") return;
    const index = this.race.riders.findIndex((r) => r.id === (event.actor || "you")),
      g = this.riderMeshes[index];
    if (!g) return;
    if (type === "roll-result") g.userData.rollDisplay = 1.6;
    const at = this.tmpV.copy(g.position);
    at.y += 0.6;
    if (type === "pickup") this.sparks.burst(at, 0xffd36b, 30, 7, 0.55, 0.8);
    if (type === "hit") this.sparks.burst(at, 0xff6a4a, 36, 8, 0.6, 0.7);
    if (type === "boost") this.sparks.burst(at, (STAFF_FX[this.race.riders[index]?.racer]?.drift || TIER_COLORS)[event.tier || 1], 26 + (event.tier || 1) * 10, 6, 0.5, 0.6, 1);
    if (type === "cast" && event.item !== "Magic Missile") {
      const color =
          event.item === "Thunderwave"
            ? 0xb8e5ff
            : event.item === "Blink"
              ? 0xb1f6cf
              : event.item === "Wild Magic"
                ? 0xf0b86c
                : event.item === "Ward"
                  ? 0x96c7a0
                  : 0xdcb36f,
        m = spellSigil(event.item || "Haste", color);
      m.position.copy(g.position);
      m.position.y += 1.05;
      this.scene.add(m);
      this.effects.push(m);
    }
  }
  applyViewShift(target, dt) {
    const cur = (this.shift ||= [0, 0]), k = this.snapCamera ? 1 : Math.min(1, dt * 4);
    cur[0] += (target[0] - cur[0]) * k;
    cur[1] += (target[1] - cur[1]) * k;
    const W = innerWidth, H = innerHeight;
    if (Math.abs(cur[0]) + Math.abs(cur[1]) < 0.001) this.camera.clearViewOffset();
    else this.camera.setViewOffset(W, H, cur[0] * W, cur[1] * H, W, H);
    this.camera.updateProjectionMatrix();
  }
  followSun(target) {
    if (!this.sunDir) return;
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).addScaledVector(this.sunDir, 220);
  }
  riderFx(g, r, i, dt, riderScale) {
    const trail = this.trails[i];
    if (!trail) return;
    g.updateMatrixWorld(true);
    if (trail.hue) trail.material.uniforms.uColor.value.setHSL((performance.now() / 4000) % 1, 0.9, 0.6);
    const near = g.position.distanceToSquared(this.camera.position) < 90 * 90;
    const head = g.localToWorld(this.tmpV.set(0, 1.25, -0.7));
    const moving = Math.min(1, Math.abs(r.speed) / 18);
    trail.update(head, this.camera.position, moving * 0.42 + (r.boost > 0 ? 0.45 : 0), riderScale * (r.boost > 0 ? 0.85 : 0.5));
    if (!near) return;
    const flare = g.userData.driftFlare;
    if (r.drifting && r.y === 0) {
      const tier = driftTier(r), TC = STAFF_FX[r.racer]?.drift || TIER_COLORS;
      for (const side of [-1, 1]) {
        const at = g.localToWorld(this.tmpV.set(side * 1.15, 0.2, -1.2));
        // Sparks spray outward and back from both rear corners of the mount; more and bigger as the charge climbs.
        for (let k = 0; k < 2 + tier * 2; k++)
          this.sparks.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 5 + side * 2, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 5,
            TC[tier], 0.45 + tier * 0.22, 0.35 + Math.random() * 0.3, 14);
      }
      if (flare) {
        flare.visible = true;
        flare.material.color.setHex(TC[tier]);
        flare.scale.setScalar(2.6 + tier * 0.9 + Math.sin(performance.now() * 0.03) * 0.25);
      }
    } else if (flare) flare.visible = false;
    if (r.boost > 0 && Math.random() < 0.8) {
      const at = g.localToWorld(this.tmpV.set((Math.random() - 0.5) * 0.6, 0.6, -1.4));
      this.sparks.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 1.5, 0.5 + Math.random(), (Math.random() - 0.5) * 1.5,
        RACERS[r.racer].color, 0.35, 0.4, -1);
    }
    if (r.y > 0.05) this.landed[i] = false;
    else if (!this.landed[i]) {
      this.landed[i] = true;
      g.userData.squash = 0.22;
      this.sparks.burst(g.localToWorld(this.tmpV.set(0, 0.1, 0)), 0xe2d2ad, 18, 4.5, 0.45, 0.55, 6);
    }
    if (g.userData.squash > 0) {
      g.userData.squash = Math.max(0, g.userData.squash - dt);
      const k = Math.sin((g.userData.squash / 0.22) * Math.PI) * 0.22;
      g.userData.body.scale.set(g.userData.body.scale.x * (1 + k), g.userData.body.scale.y * (1 - k), g.userData.body.scale.z * (1 + k));
    }
  }
  update(time, screen, race, dt) {
    tickWisps(time);
    this.flash = (this.flash || 0) * Math.exp(-dt * 8);
    this.renderer.toneMappingExposure = 1.2 + this.flash;
    if (screen === "title") {
      this.exterior.update(time, dt);
      this.present(this.exterior.scene, this.exterior.camera, dt);
      return;
    }
    const shot = this.lounge && screen === "hub" ? "lounge" : TAVERN_SHOTS[screen];
    if (shot) {
      // Menus live in the tavern: its own scene and camera, same renderer and bloom.
      if (shot === "online") this.renderVision(time);
      this.tavern.update(time, dt, shot, { snap: this.snapCamera, heroIdle: this.heroIdle, gorrakTalk: this.gorrakTalking, marigoldTalk: this.marigoldTalking, ballTexture: shot === "online" && this.worldFx ? this.ballRT?.texture : null });
      this.present(this.tavern.scene, this.tavern.camera, dt);
      return;
    }
    if (this.renderPass) { this.renderPass.scene = this.scene; this.renderPass.camera = this.camera; }
    this.fireflies.rotation.y = Math.sin(time * 0.1) * 0.05;
    if (this.weatherPoints) {
      const a = this.weatherPoints.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - (this.course === "frost" ? dt * 7 : this.course === "ember" ? dt * 3 : dt * 1.5);
        if (y < 0) y = 110;
        a.setY(i, y);
        if (this.course === "ember") a.setX(i, a.getX(i) + dt * 0.35);
      }
      a.needsUpdate = true;
    }
    this.pickupMeshes.forEach((m, i) => {
      m.rotation.y = time + i;
      m.rotation.z = Math.sin(time * 1.3 + i) * 0.08;
      if (race && screen === "race") {
        const pickup = race.pickups[i],
          p = basis(pickup.s, this.course);
        m.position.set(p.x + p.nx * pickup.lane, p.y + 1.8 + Math.sin(time * 2 + i) * 0.25, p.z + p.nz * pickup.lane);
        m.visible = pickup.active;
      } else {
        m.position.y = m.userData.baseY + Math.sin(time * 2 + i) * 0.25;
        m.visible = true;
      }
    });
    if (screen === "race" && race) {
      this.trails.forEach((t) => (t.mesh.visible = true));
      this.rodMeshes?.forEach((m) => (m.visible = true));
      // One mesh per trap, removed the moment the trap is triggered or expires.
      this.rodMap ||= new Map();
      for (const [rod, m] of this.rodMap) if (!race.rods.includes(rod)) { this.scene.remove(m); this.disposeGroup(m); this.rodMap.delete(rod); this.rodMeshes = this.rodMeshes.filter((x) => x !== m); }
      for (const rod of race.rods) {
        if (this.rodMap.has(rod)) continue;
        const p = basis(rod.s, this.course),
          group = new T.Group();
        group.position.set(p.x + p.nx * rod.lane, p.y, p.z + p.nz * rod.lane);
        group.rotation.y = Math.atan2(p.tx, p.tz);
        if (rod.grease) {
          const puddle = new T.Mesh(
            new T.CircleGeometry(1.8, 24),
            new T.MeshStandardMaterial({
              color: 0x6c9b38,
              emissive: 0x304b13,
              emissiveIntensity: 0.25,
              transparent: true,
              opacity: 0.82,
              roughness: 0.25,
            }),
          );
          puddle.rotation.x = -Math.PI / 2;
          puddle.position.y = 0.06;
          group.add(puddle);
          for (let j = 0; j < 5; j++) {
            const blob = new T.Mesh(
              new T.SphereGeometry(0.3 + (j % 2) * 0.18, 10, 8),
              new T.MeshStandardMaterial({ color: 0x91bd4d, transparent: true, opacity: 0.82, roughness: 0.2 }),
            );
            blob.position.set(Math.sin(j * 1.3) * 1.2, 0.12, Math.cos(j * 1.3) * 1.2);
            blob.scale.y = 0.24;
            group.add(blob);
          }
        } else {
          const rodMat = new T.MeshStandardMaterial({
            color: 0xcad0bc,
            metalness: 0.78,
            roughness: 0.22,
            emissive: 0x604a20,
            emissiveIntensity: 0.16,
          });
          const stem = new T.Mesh(new T.CylinderGeometry(0.105, 0.14, 2.6, 12), rodMat);
          stem.position.y = 1.3;
          group.add(stem);
          for (const y of [0.45, 2.1, 2.65]) {
            const ring = new T.Mesh(
              new T.TorusGeometry(y === 2.65 ? 0.3 : 0.19, 0.045, 6, 16),
              new T.MeshStandardMaterial({ color: 0xdcb866, metalness: 0.65, roughness: 0.25 }),
            );
            ring.position.y = y;
            ring.rotation.x = Math.PI / 2;
            group.add(ring);
          }
          const tip = new T.Mesh(new T.OctahedronGeometry(0.2), new T.MeshBasicMaterial({ color: 0xffe59d }));
          tip.position.y = 2.85;
          group.add(tip);
        }
        this.scene.add(group);
        this.rodMeshes.push(group);
        this.rodMap.set(rod, group);
      }
      if (race.rosterChanged) {
        race.rosterChanged = false;
        this.riderMeshes = this.riderMeshes.map((g, i) => { const r = race.riders[i]; if (!r || g.userData.racerId === r.racer) return g; this.scene.remove(g); this.disposeGroup(g); return this.makeRiderMesh(r); });
      }
      this.riderMeshes.forEach((g, i) => {
        const r = race.riders[i],
          p = basis(r.progress, this.course);
        g.visible = true;
        if (r.sc) { const q = shortcutPoint(this.course, r.sc.i, r.sc.t), o = r.sc.off || 0; g.position.set(q.x - Math.cos(q.yaw) * o, q.y + 0.5 + r.y, q.z + Math.sin(q.yaw) * o); g.rotation.y = q.yaw + r.heading; }
        else { g.position.set(p.x + p.nx * r.lane, p.y + 0.5 + r.y + this.rampLift(r), p.z + p.nz * r.lane); g.rotation.y = Math.atan2(p.tx, p.tz) + r.heading; }
        g.rotation.x = 0; g.rotation.z = r.vx * 0.008; // every axis is set fresh each frame: no leftover tilt after a flip or spin
        const riderScale = 0.38 * (g.userData.raceSize ?? g.userData.size) * (r.enlarge > 0 ? 1.45 : r.enlarge < 0 ? 0.7 : 1);
        g.scale.setScalar(riderScale);
        if (r.squash > 0) { const k = Math.min(1, r.squash / 0.4); g.scale.set(riderScale * (1 + 0.6 * k), riderScale * (1 - 0.72 * k), riderScale * (1 + 0.6 * k)); } // flattened pancake
        // Tricks: once a rider pulls one off a ramp, the whole rider and mount completes one roll / flip / spin before landing.
        if (r.trickShown && r.y > 0.02) {
          const g0 = r.racer === "fairy" && r.vy < 0 ? 12 : 24, vy = r.vy || 0, toLand = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g0 * r.y))) / g0;
          const done = Math.max(0, (r.trickAir || 0) - (r.trickT0 || 0)), k = Math.min(1, done / Math.max(1e-3, done + toLand));
          const a = (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) * Math.PI * 2; // eases in and out, exactly one turn by touchdown
          if (r.trickKind === 1) g.rotateX(-a); else if (r.trickKind === 2) g.rotateY(a); else g.rotateZ(a);
        }
        animateWisp(g, time + i, r);
        g.userData.ward.visible = r.ward > 0;
        g.userData.ward.rotation.y = time;
        const die = g.userData.fateDie;
        if (g.userData.wasRolling && r.rollTimer === 0) g.userData.rollDisplay = 1.6;
        g.userData.wasRolling = r.rollTimer > 0;
        g.userData.rollDisplay = Math.max(0, g.userData.rollDisplay - dt);
        die.visible = r.rollTimer > 0 || g.userData.rollDisplay > 0;
        // Smaller, higher roll reveal so the die never blocks the road ahead.
        die.scale.setScalar(0.55 / riderScale);
        die.position.y = 4.1 + (1.25 + Math.sin(time * 3) * 0.08) / riderScale;
        if (r.rollTimer > 0) {
          die.userData.die.rotation.set(time * 9, time * 12, time * 7);
        } else if (die.visible) settleDie(die, r.roll, this.camera, g);
        this.riderFx(g, r, i, dt, riderScale);
        if (this.leaderCrown && r === race.standings()[0]) {
          this.leaderCrown.visible = race.phase === "race" && race.riders.length > 1; // no crown for a lone time-trialist
          this.leaderCrown.position.set(g.position.x, g.position.y + (g.userData.bodyY + g.userData.R * 2.2) * riderScale + 0.5 + Math.sin(time * 3) * 0.08, g.position.z);
          this.leaderCrown.rotation.y = time * 1.6;
          this.leaderCrown.scale.setScalar(Math.max(0.55, riderScale * 1.4));
        }
      });
      while (this.missileMeshes.length < race.projectiles.length) {
        const m = magicMissile(), bolt = new Bolt(0xff2a1a);
        const halo = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), color: 0xff3a2a, blending: T.AdditiveBlending, depthWrite: false }));
        halo.scale.setScalar(2.4); m.add(halo);
        m.userData.bolt = bolt;
        this.scene.add(m, bolt.group);
        this.missileMeshes.push(m);
      }
      race.projectiles.forEach((projectile, i) => {
        const m = this.missileMeshes[i],
          a = this.riderMeshes[race.riders.findIndex((r) => r.id === projectile.actor)],
          b = this.riderMeshes[race.riders.findIndex((r) => r.id === projectile.target)];
        m.visible = !projectile.hit;
        if (a) {
          const end = b?.position || new T.Vector3();
          if (!b) {
            const p = basis(projectile.end, this.course);
            end.set(p.x + p.nx * projectile.lane, p.y + 0.6, p.z + p.nz * projectile.lane);
          }
          m.position.lerpVectors(a.position, end, Math.min(1, 1 - projectile.life / projectile.duration));
          m.position.y += 1.6 + Math.sin((1 - projectile.life / projectile.duration) * Math.PI) * 2;
          m.rotation.z = time * 2.2;
          m.rotation.y = time * 3.1;
          // D&D-style bolt: a jagged red lightning ribbon from the caster's hand to the missile, fading after impact.
          // The bolt trails ~9 m behind the orb (from the caster's hand while it's still close).
          const hand = a.position.clone(); hand.y += 1.6;
          const from = this.tmpV.copy(m.position).lerp(hand, Math.min(1, 9 / Math.max(0.1, m.position.distanceTo(hand))));
          const fade = projectile.hit ? Math.max(0, (m.userData.fade = (m.userData.fade ?? 0.35) - dt) / 0.35) : ((m.userData.fade = 0.35), 1);
          m.userData.bolt.update(from, m.position, this.camera.position, fade);
          if (!projectile.hit && Math.random() < 0.6) this.sparks.emit(m.position.x, m.position.y, m.position.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0xff4a2a, 0.35, 0.3, 4);
        }
      });
      const target = race.riders.find((r) => r.id === race.targetId),
        targetMesh = target ? this.riderMeshes[race.riders.indexOf(target)] : null;
      this.targetRing.visible = !!targetMesh;
      if (targetMesh) {
        this.targetRing.position.copy(targetMesh.position);
        this.targetRing.position.y += 1.8;
        this.targetRing.rotation.z = time;
      }
      if (this.ghostModel) this.updateGhost(race, time);
      race.hazards?.forEach((h, i) => {
        const m = this.hazardMeshes[i]; if (!m) return;
        m.visible = !h.down;
        if ((m.userData.moved || 0) !== (h.moved || 0)) { m.userData.moved = h.moved || 0; const p = basis(h.s, this.course); m.position.set(p.x + p.nx * h.lane, p.y + 0.5, p.z + p.nz * h.lane); m.rotation.y = Math.atan2(p.tx, p.tz); m.userData.pop = 0; }
        if (m.userData.pop !== undefined && m.userData.pop < 1) { m.userData.pop = Math.min(1, m.userData.pop + dt * 2.5); const k = m.userData.pop; m.scale.setScalar(Math.max(0.01, 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2))); } // ease-out-back pop-in
      });
      const r = race.player,
        b0 = basis(r.progress - 3, this.course),
        b1 = basis(r.progress + 3, this.course),
        tx = b0.tx + b1.tx,
        tz = b0.tz + b1.tz,
        scq = r.sc ? shortcutPoint(this.course, r.sc.i, r.sc.t) : null,
        baseYaw = scq ? scq.yaw : Math.atan2(tx, tz),
        desiredYaw = baseYaw + r.travelAngle;
      if (this.chaseYaw === undefined) this.chaseYaw = desiredYaw;
      const yawDelta = Math.atan2(Math.sin(desiredYaw - this.chaseYaw), Math.cos(desiredYaw - this.chaseYaw));
      this.chaseYaw += this.snapCamera ? yawDelta : yawDelta * (1 - Math.exp(-dt * 2.7));
      const fx = Math.sin(this.chaseYaw),
        fz = Math.cos(this.chaseYaw),
        rightX = Math.cos(this.chaseYaw),
        rightZ = -Math.sin(this.chaseYaw),
        p = scq ? { ...basis(r.progress, this.course), y: scq.y } : basis(r.progress, this.course),
        rx = scq ? scq.x - Math.cos(scq.yaw) * (r.sc.off || 0) : p.x + p.nx * r.lane,
        rz = scq ? scq.z + Math.sin(scq.yaw) * (r.sc.off || 0) : p.z + p.nz * r.lane,
        camD = { close: [3.3, 1.7], normal: [3.9, 1.95], far: [4.9, 2.45] }[this.settings.camera] || [3.9, 1.95],
        cameraTarget = new T.Vector3(rx - fx * camD[0], p.y + camD[1] + r.y * 0.5, rz - fz * camD[0]),
        focusTarget = new T.Vector3(rx + fx * 6.2, p.y + 0.95 + r.y * 0.25, rz + fz * 6.2);
      // Follow harder at speed so the camera never drifts back during boosts.
      this.camera.position.lerp(cameraTarget, this.snapCamera ? 1 : 1 - Math.exp(-dt * (2.8 + Math.abs(r.speed) * 0.17)));
      this.focus.lerp(focusTarget, this.snapCamera ? 1 : 1 - Math.exp(-dt * (7 + Math.abs(r.speed) * 0.3)));
      this.camera.lookAt(this.focus);
      this.camera.fov = T.MathUtils.lerp(this.camera.fov, r.boost > 0 ? 63 : 55 + Math.min(4, r.speed * 0.11), dt * 3);
      this.applyViewShift([0, 0], 1);
      this.followSun(focusTarget);
      this.speedLines.update(dt, r.boost > 0 ? 1 : T.MathUtils.clamp((r.speed - 26) / 14, 0, 0.4), Math.abs(r.speed));
    } else {
      this.riderMeshes.forEach((g) => (g.visible = false));
      this.trails.forEach((t) => (t.mesh.visible = false));
      if (this.leaderCrown) this.leaderCrown.visible = false;
      if (this.targetRing) this.targetRing.visible = false;
      this.missileMeshes?.forEach((m) => { m.visible = false; if (m.userData.bolt) m.userData.bolt.group.visible = false; });
      this.rodMeshes?.forEach((m) => (m.visible = false));
      let cam, look;
      if (screen === "course" && this.worldFx) {
        // Slow orbit over the selected circuit, framed to sit above the course cards.
        const { center, radius } = this.worldFx,
          a = time * 0.045 + 0.6,
          narrow = innerWidth < 760,
          dist = radius * (narrow ? 2.6 : 1.85);
        // Lower, closer three-quarter view so the course reads as a place, not a map seen through haze.
        cam = new T.Vector3(center.x + Math.sin(a) * dist * 0.82, center.y + dist * 0.5, center.z + Math.cos(a) * dist * 0.82);
        look = new T.Vector3(center.x + Math.sin(a) * radius * 0.22, center.y - radius * 0.05, center.z + Math.cos(a) * radius * 0.22);
      } else {
        const t = time * 0.024 + 0.3,
          c = this.worldFx?.center || new T.Vector3();
        cam = new T.Vector3(c.x + Math.cos(t) * 190, c.y + 46, c.z + Math.sin(t) * 170);
        look = new T.Vector3(c.x, c.y + 14, c.z);
      }
      const k = this.snapCamera ? 1 : 1 - Math.exp(-dt * 2);
      this.camera.position.lerp(cam, k);
      this.focus.lerp(look, this.snapCamera ? 1 : 1 - Math.exp(-dt * 3));
      this.camera.lookAt(this.focus);
      this.camera.fov = T.MathUtils.lerp(this.camera.fov, 52, dt * 3);
      this.applyViewShift([0, 0], dt);
      this.followSun(this.focus);
      this.speedLines.update(dt, 0, 0);
    }
    if (this.millWheel) this.millWheel.rotation.z = time * 0.35;
    for (const m of this.effects || []) {
      m.userData.life -= dt;
      m.scale.setScalar(1 + (1 - m.userData.life / m.userData.total) * 4);
      const opacity = Math.max(0, m.userData.life / m.userData.total);
      m.traverse((o) => {
        if (o.material?.transparent) o.material.opacity = opacity;
      });
      if (m.userData.life <= 0) {
        this.scene.remove(m);
        this.disposeGroup(m);
      }
    }
    this.effects = (this.effects || []).filter((m) => m.userData.life > 0);
    if (this.cloudBank) this.cloudBank.visible = screen !== "course"; // low clouds veil the whole map from above
    // Course preview: shadows stop re-rendering (they don't change much from above), which keeps the flyover smooth.
    this.renderer.shadowMap.autoUpdate = screen !== "course";
    if (screen === "course" && (this.shadowTick = (this.shadowTick || 0) + 1) % 20 === 1) this.renderer.shadowMap.needsUpdate = true;
    this.worldFx?.update(time, this.camera, screen);
    this.setPieces?.update(time, this.camera);
    // Overview shots need to see the whole circuit; racing keeps the tighter atmospheric fog.
    if (this.scene.fog) {
      const [nearF, farF] = screen === "course" ? [900, 3400] : screen === "race" ? [80, 520] : [110, 760];
      const f = this.snapCamera ? 1 : 1 - Math.exp(-dt * 2.5);
      this.scene.fog.near += (nearF - this.scene.fog.near) * f;
      this.scene.fog.far += (farF - this.scene.fog.far) * f;
    }
    this.sparks.update(dt);
    this.present(this.scene, this.camera, dt);
    if (this.wizardRenderer && screen === "race") {
      const stand = this.callerId && this.callerId !== "gerald" ? this.callers[this.callerId] : null;
      if (stand) animateMarigoldCaller(stand, time, !!this.geraldTalking, this.callerId === "peggy");
      else animateWizard(this.wizard, time, !!this.geraldTalking, this.geraldMode || "idle");
      this.wizardRenderer.render(this.wizardScene, this.wizardCamera);
    }
  }
  // The crystal ball shows a slow flyover of the room's course, rendered into a small texture.
  renderVision(time) {
    if (!this.worldFx) return;
    if (!this.ballRT) { this.ballRT = new T.WebGLRenderTarget(256, 256); this.ballRT.texture.colorSpace = T.SRGBColorSpace; this.ballCam = new T.PerspectiveCamera(50, 1, 1, 3200); }
    const { center, radius } = this.worldFx, a = time * 0.08, d = radius * 2.3, cam = this.ballCam;
    cam.position.set(center.x + Math.sin(a) * d * 0.62, center.y + d * 0.74, center.z + Math.cos(a) * d * 0.62);
    cam.lookAt(center.x, center.y - radius * 0.1, center.z);
    if (this.scene.fog) { this.scene.fog.near = 520; this.scene.fog.far = 2400; }
    this.worldFx.update(time, cam, "course");
    this.setPieces?.update(time, this.camera);
    if (this.cloudBank) this.cloudBank.visible = false;
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.ballRT);
    this.renderer.render(this.scene, cam);
    this.renderer.setRenderTarget(prev);
  }
  setLobby(players) { this.tavern.setLobby(players); }
  prewarmLobby(p) { const m = this.tavern.prewarm?.(p); if (m) try { this.renderer.compile(m, this.camera, this.tavern.scene); } catch { /* compiles on first draw instead */ } }
  setStand(s) { this.tavern.setStand?.(s); }
  playEnter() { return this.exterior.enter(); }
  // Time Trial ghost: data = { racer, mount, cosmetics, samples: [t, progress, lane, y, heading, scIndex, scT, scOff, ...] }
  setGhost(data) {
    if (this.ghostModel) { this.scene.remove(this.ghostModel); this.ghostModel = null; }
    this.ghost = data;
    if (!data?.samples?.length) return;
    const g = createWisp(data.racer, data.mount, data.cosmetics || {}), ghostMat = new T.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.3, depthWrite: false });
    g.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } if (o.isSprite || o.isPoints) o.visible = false; });
    g.scale.setScalar(0.38 * (g.userData.size || 1));
    this.scene.add(g); this.ghostModel = g;
  }
  ghostAt(t) {
    const s = this.ghost?.samples, N = 8;
    if (!s?.length) return null;
    const n = s.length / N; let lo = 0, hi = n - 1;
    if (t >= s[(n - 1) * N]) return null; // the ghost has finished
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s[mid * N] <= t) lo = mid; else hi = mid; }
    const a = lo * N, b = hi * N, k = Math.max(0, Math.min(1, (t - s[a]) / Math.max(1e-6, s[b] - s[a]))), L = (i) => s[a + i] + (s[b + i] - s[a + i]) * k;
    return { progress: L(1), lane: L(2), y: L(3), heading: L(4), sc: s[a + 5] >= 0 ? { i: s[a + 5], t: L(6), off: L(7) } : null };
  }
  updateGhost(race, time) {
    const q = this.ghostAt(race.time), g = this.ghostModel;
    g.visible = !!q && race.phase !== "countdown";
    if (!q) return;
    if (q.sc) { const p = shortcutPoint(this.course, q.sc.i, Math.min(1, q.sc.t)); g.position.set(p.x - Math.cos(p.yaw) * q.sc.off, p.y + 0.5 + q.y, p.z + Math.sin(p.yaw) * q.sc.off); g.rotation.y = p.yaw + q.heading; }
    else { const p = basis(q.progress, this.course); g.position.set(p.x + p.nx * q.lane, p.y + 0.5 + q.y, p.z + p.nz * q.lane); g.rotation.y = Math.atan2(p.tx, p.tz) + q.heading; }
    animateWisp(g, time, { speed: 30, y: q.y });
  }
  playExit() { this.exterior.exit(); }
  setPodium(list) { this.tavern.setPodium(list); }
  present(scene, camera, dt) {
    if (this.composer) {
      this.renderPass.scene = scene;
      this.renderPass.camera = camera;
      this.composer.render(dt);
    } else this.renderer.render(scene, camera);
  }
}
