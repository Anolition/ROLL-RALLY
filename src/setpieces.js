// Roll & Rally 0.11 — set pieces you ride *through*, anchored to stretches of each track (fractions of a lap),
// plus a ring of tall terrain so every course feels enclosed and vertical.
// Visual only: the racing line is unchanged. All objects go into `world`, which the scene disposes per course.
import * as T from "./vendor/three.module.js";
import { basis, roadClearance } from "./core.js";
import { glow } from "./world.js";

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = T.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  return t;
}
const speckle = (x, w, h, n, a, rgb = "0,0,0") => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rgb},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } };

// ---------- textures ----------
const TEX = {
  stone: () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#3a342e"; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { const v = 105 + Math.random() * 45; x.fillStyle = `rgb(${v},${v - 6},${v - 14})`; x.beginPath(); x.roundRect(c * 54 - (r % 2) * 27 + 2, r * 43 + 2, 50, 39, 6); x.fill(); }
    speckle(x, w, h, 1800, 0.18);
  }),
  flag: () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#2e2a26"; x.fillRect(0, 0, w, h);
    const cells = [[0, 0, 120, 90], [124, 0, 132, 60], [124, 64, 60, 100], [188, 64, 68, 100], [0, 94, 120, 74], [0, 172, 80, 84], [84, 172, 100, 84], [188, 168, 68, 88], [124, 168, 60, 0]];
    for (const [a, b, c, d] of cells) { if (!d) continue; const v = 120 + Math.random() * 40; x.fillStyle = `rgb(${v},${v - 4},${v - 12})`; x.beginPath(); x.roundRect(a + 2, b + 2, c - 4, d - 4, 8); x.fill(); }
    speckle(x, w, h, 2000, 0.15);
  }),
  basalt: () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#1c1616"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const v = 40 + Math.random() * 25; x.fillStyle = `rgb(${v},${v - 5},${v - 6})`; x.beginPath(); const cx = Math.random() * w, cy = Math.random() * h; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; x.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); } x.fill(); }
    x.strokeStyle = "#ff7a2a"; x.lineWidth = 2.5; x.shadowColor = "#ff5a10"; x.shadowBlur = 8;
    for (let i = 0; i < 9; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 60; py += (Math.random() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); }
  }),
  marble: () => canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#e8e4dc"; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? "#ddd6ca" : "#f2eee6"; x.fillRect(c * 64 + 2, r * 64 + 2, 60, 60); }
    x.strokeStyle = "#d8a63a"; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); }
    x.strokeStyle = "rgba(120,110,100,.25)"; x.lineWidth = 1.2; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(Math.random() * w, Math.random() * h); x.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h); x.stroke(); }
  }),
  ice: () => canvasTex(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#bfe8f6"); g.addColorStop(1, "#86c4e4"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1.5; for (let i = 0; i < 26; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 3; k++) { px += (Math.random() - 0.5) * 80; py += (Math.random() - 0.5) * 80; x.lineTo(px, py); } x.stroke(); }
  }),
  water: () => canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = "rgba(160,215,255,.55)"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.55})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 20 + Math.random() * 90); }
  }),
  lava: () => canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = "#ff5a10"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${255},${180 + Math.random() * 75},60,${0.4 + Math.random() * 0.5})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 10 + Math.random() * 30, 0, 0, 7); x.fill(); }
    for (let i = 0; i < 30; i++) { x.fillStyle = "rgba(60,10,0,.55)"; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 10, 8 + Math.random() * 18, 0, 0, 7); x.fill(); }
  }),
  clouds: () => canvasTex(512, 512, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const r = 20 + Math.random() * 70, cx = Math.random() * w, cy = Math.random() * h, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  }),
};

export function buildSetPieces({ world, id, config, groundHeight, rand, createTower }) {
  const L = config.length, anims = [], at = (f) => basis(((f % 1) + 1) % 1 * L, id);
  const yaw = (p) => Math.atan2(p.tx, p.tz);
  const place = (o, p, side = 0, off = 0, dy = 0) => { o.position.set(p.x + p.nx * side * off, p.y + dy, p.z + p.nz * side * off); o.rotation.y = yaw(p); world.add(o); return o; };
  const samples = (f0, f1, step = 3) => { const out = [], n = Math.max(2, Math.ceil(((f1 - f0) * L) / step)); for (let i = 0; i <= n; i++) out.push(at(f0 + ((f1 - f0) * i) / n)); return out; };
  const mats = {};
  const mat = (k, make) => (mats[k] ||= make());

  // Road overlay: a new surface over a stretch of the base road (2 cm above it).
  function surface(f0, f1, material, half = 6.6, uvLen = 10) {
    const pts = samples(f0, f1, 2), pos = [], uv = [], idx = [];
    let s = 0;
    pts.forEach((p, i) => {
      if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      for (const side of [-1, 1]) { pos.push(p.x + p.nx * side * half, p.y + 0.04, p.z + p.nz * side * half); uv.push(side < 0 ? 0 : 1, s / uvLen); }
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.receiveShadow = true; world.add(m); return m;
  }
  // Arched shell over the road (tunnels, caves, halls). Rings from left ground over the top to right ground.
  function shell(f0, f1, { radius = 11, height = 11, material, jitter = 0, step = 2.5, k = 14, thickness = 0 }) {
    const pts = samples(f0, f1, step), pos = [], idx = [];
    pts.forEach((p, i) => {
      for (let j = 0; j <= k; j++) {
        const a = -0.12 + (j / k) * (Math.PI + 0.24), jx = jitter ? (rand() - 0.5) * jitter : 0, jy = jitter ? (rand() - 0.5) * jitter : 0;
        const lat = Math.cos(a) * (radius + jx), up = Math.sin(a) * (height + jy);
        pos.push(p.x + p.nx * lat, p.y - 0.6 + up, p.z + p.nz * lat);
        if (i && j < k) { const a0 = (i - 1) * (k + 1) + j, b0 = i * (k + 1) + j; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
      }
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; world.add(m);
    return { mesh: m, pts };
  }
  // Instanced boxes along a stretch (walls, merlons, balustrades).
  function boxesAlong(f0, f1, step, size, offset, sides, material, dy = 0, filter) {
    const pts = samples(f0, f1, step).filter((p, i) => !filter || filter(i)), inst = new T.InstancedMesh(new T.BoxGeometry(...size), material, pts.length * sides.length), d = new T.Object3D();
    let n = 0;
    for (const p of pts) for (const side of sides) { d.position.set(p.x + p.nx * side * offset, p.y + dy, p.z + p.nz * side * offset); d.rotation.set(0, yaw(p), 0); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix); }
    inst.castShadow = inst.receiveShadow = true; world.add(inst); return inst;
  }
  function curtain(f, width, top, bottom, tint = 0xffffff, opacity = 0.75) {
    const tex = TEX.water(); tex.repeat.set(width / 6, (top - bottom) / 14);
    const m = new T.Mesh(new T.PlaneGeometry(width, top - bottom), new T.MeshBasicMaterial({ map: tex, color: tint, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, fog: true }));
    const p = at(f); m.position.set(p.x, p.y + (top + bottom) / 2, p.z); m.rotation.y = yaw(p) + Math.PI / 2; world.add(m);
    anims.push((t) => (tex.offset.y = -t * 1.6));
    return m;
  }
  function mist(center, count = 26, spread = 8, color = 0xeaf6ff, size = 6) {
    const sprites = [];
    for (let i = 0; i < count; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: glow(), color, transparent: true, opacity: 0.35, depthWrite: false }));
      s.position.set(center.x + (rand() - 0.5) * spread, center.y + rand() * 3, center.z + (rand() - 0.5) * spread); s.scale.setScalar(size * (0.6 + rand())); s.userData.ph = rand() * 6; world.add(s); sprites.push(s);
    }
    anims.push((t) => sprites.forEach((s) => { s.material.opacity = 0.22 + Math.sin(t * 1.5 + s.userData.ph) * 0.12; s.position.y += Math.sin(t + s.userData.ph) * 0.005; }));
  }
  function light(p, color, intensity, dist, dy = 6) { const l = new T.PointLight(color, intensity, dist, 1.6); l.position.set(p.x, p.y + dy, p.z); world.add(l); return l; }
  function rockBlob(r, material, squash = 1) { const g = new T.DodecahedronGeometry(r, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * (0.8 + rand() * 0.4), a.getY(i) * squash * (0.8 + rand() * 0.4), a.getZ(i) * (0.8 + rand() * 0.4)); g.computeVertexNormals(); const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; }
  function gatehouse(f, { stone, roof, banner, width = 11, height = 15, towerR = 3.6 }) {
    const p = at(f), g = new T.Group(); place(g, p);
    for (const s of [-1, 1]) {
      const tw = new T.Mesh(new T.CylinderGeometry(towerR, towerR * 1.1, height, 12), stone); tw.position.set(s * width, height / 2 - 0.6, 0); tw.castShadow = true; g.add(tw);
      const rf = new T.Mesh(new T.ConeGeometry(towerR * 1.35, 7, 12), roof); rf.position.set(s * width, height + 3, 0); rf.castShadow = true; g.add(rf);
      for (let k = 0; k < 8; k++) { const mer = new T.Mesh(new T.BoxGeometry(1, 1.2, 1), stone); const a = (k / 8) * Math.PI * 2; mer.position.set(s * width + Math.cos(a) * towerR, height + 0.2, Math.sin(a) * towerR); g.add(mer); }
      if (banner) { const b = new T.Mesh(new T.PlaneGeometry(2.4, 6), banner); b.position.set(s * width - s * towerR * 0.2, height - 5, towerR + 0.05); g.add(b); }
    }
    const lintel = new T.Mesh(new T.BoxGeometry(width * 2, 4.2, 4.5), stone); lintel.position.y = 10.4; lintel.castShadow = true; g.add(lintel);
    const arch = new T.Mesh(new T.TorusGeometry(width - towerR, 1.2, 8, 24, Math.PI), stone); arch.position.y = 8.3 - (width - towerR) * 0.55; arch.scale.y = 0.55; g.add(arch);
    for (let k = -6; k <= 6; k++) { const bar = new T.Mesh(new T.BoxGeometry(0.22, 2.6, 0.22), mat("iron", () => std(0x2a2624, { metalness: 0.6 }))); bar.position.set(k * 1.15, 9.2, 0); g.add(bar); }
    for (let k = -4; k <= 4; k++) { const mer = new T.Mesh(new T.BoxGeometry(1.4, 1.4, 1.4), stone); mer.position.set(k * 2.5, 13.2, 1.5); g.add(mer); }
    return g;
  }
  function banner(color, emblem = "✦") {
    return new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1, map: canvasTex(128, 320, (x, w, h) => {
      x.fillStyle = color; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w / 2, h - 40); x.lineTo(0, h); x.fill();
      x.fillStyle = "#e9b84a"; x.fillRect(0, 10, w, 8); x.font = "bold 70px serif"; x.textAlign = "center"; x.fillText(emblem, w / 2, 150);
    }) });
  }

  // ---------- tall surroundings: cliffs, columns, peaks or floating spires ----------
  function surroundings(style) {
    const b = config.mapBounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, R = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    const rock = { wild: std(0x5a5246), ember: std(0x2a2020), frost: std(0x6f7f8c), sky: std(0x8a8478) }[style];
    const cap = { wild: std(0x3f6a34), ember: std(0x3a1a12, { emissive: 0x401004 }), frost: std(0xf4f8fb), sky: std(0x5c8a5a) }[style];
    let placed = 0;
    for (let tries = 0; tries < 900 && placed < 46; tries++) {
      const a = rand() * Math.PI * 2, d = R * (0.35 + rand() * 1.05), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const clear = roadClearance(x, z, id, 0);
      if (clear < (style === "sky" ? 28 : 34)) continue;
      const h = (style === "sky" ? 40 : 45) + rand() * (style === "ember" ? 70 : 95) * Math.min(1, clear / 70), r = 9 + rand() * 16;
      const y0 = style === "sky" ? -40 - rand() * 30 : groundHeight(x, z) - 2;
      const geo = style === "ember" ? new T.CylinderGeometry(r * 0.55, r * 0.75, h, 6, 4) : new T.CylinderGeometry(r * (style === "frost" ? 0.15 : 0.45), r, h, 9, 6);
      const ap = geo.attributes.position;
      for (let i = 0; i < ap.count; i++) { const k = 1 + (rand() - 0.5) * 0.35; ap.setX(i, ap.getX(i) * k); ap.setZ(i, ap.getZ(i) * k); }
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, rock); m.position.set(x, y0 + h / 2, z); m.rotation.y = rand() * 6; m.castShadow = m.receiveShadow = true; world.add(m);
      if (style === "sky") { m.rotation.x = Math.PI; const isle = new T.Mesh(new T.CylinderGeometry(r * 1.05, r, 3, 9), cap); isle.position.set(x, y0 + h + 1.5, z); world.add(isle); anims.push((t) => { const dy = Math.sin(t * 0.3 + x) * 0.04; m.position.y += dy; isle.position.y += dy; }); }
      else if (style === "frost" || style === "wild") { const c = new T.Mesh(new T.ConeGeometry(r * (style === "frost" ? 0.5 : 0.65), h * (style === "frost" ? 0.35 : 0.12), 9), cap); c.position.set(x, y0 + h * (style === "frost" ? 0.86 : 1.0), z); world.add(c); }
      else if (style === "ember" && rand() > 0.6) { const c = new T.Mesh(new T.CylinderGeometry(r * 0.5, r * 0.5, 1.2, 6), cap); c.position.set(x, y0 + h + 0.6, z); world.add(c); }
      placed++;
    }
  }

  // ================= LANTERNWOOD: the keep you ride through, and a waterfall grotto =================
  if (id === "wildwood") {
    const stone = mat("stone", () => new T.MeshStandardMaterial({ map: TEX.stone(), roughness: 0.95 })), roof = std(0x3a5d62), flags = banner("#7a1d24", "✦");
    const K0 = 0.035, K1 = 0.135;
    surface(K0, K1, new T.MeshStandardMaterial({ map: TEX.flag(), roughness: 0.95 }), 6.6, 8);
    boxesAlong(K0 + 0.004, K1 - 0.004, 3.2, [3.6, 9, 2], 10.6, [-1, 1], stone, 3.9);
    boxesAlong(K0 + 0.004, K1 - 0.004, 1.6, [1, 1.3, 2], 10.6, [-1, 1], stone, 9.0, (i) => i % 2 === 0);
    gatehouse(K0, { stone, roof, banner: flags });
    gatehouse(K1, { stone, roof, banner: flags, width: 10.6, height: 13 });
    // Great hall: a timbered stone vault you ride under, lit by chandeliers.
    const H0 = 0.068, H1 = 0.094;
    shell(H0, H1, { radius: 10.6, height: 11.5, material: mat("hallStone", () => new T.MeshStandardMaterial({ map: TEX.stone(), roughness: 0.95, side: T.DoubleSide })) });
    const beam = std(0x4a2a14);
    samples(H0, H1, 6).forEach((p, i) => {
      const arch = new T.Mesh(new T.TorusGeometry(10.1, 0.35, 6, 20, Math.PI), beam); arch.scale.y = 1.08; place(arch, p, 0, 0, -0.6); // torus lies in local XY: already spans across the road
      if (i % 2) {
        const ch = new T.Group(); place(ch, p, 0, 0, 7.6);
        const ring = new T.Mesh(new T.TorusGeometry(1.4, 0.12, 6, 18), mat("iron", () => std(0x2a2624, { metalness: 0.6 }))); ring.rotation.x = Math.PI / 2; ch.add(ring);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, s = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xffc46a, blending: T.AdditiveBlending, depthWrite: false })); s.scale.setScalar(1.2); s.position.set(Math.cos(a) * 1.4, 0.3, Math.sin(a) * 1.4); ch.add(s); }
        const chain = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 3.2, 4), beam); chain.position.y = 1.7; ch.add(chain);
      }
      const b = new T.Mesh(new T.PlaneGeometry(2, 4.4), flags); place(b, p, i % 2 ? 1 : -1, 9.6, 4.2); b.rotation.y += (i % 2 ? -1 : 1) * Math.PI / 2;
    });
    light(at((H0 + H1) / 2), 0xffb86a, 70, 34, 7);
    // Courtyard: banner poles and a well between hall and inner gate.
    samples(0.1, 0.128, 9).forEach((p, i) => {
      for (const s of [-1, 1]) { const pole = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 8, 6), beam); place(pole, p, s, 8.4, 3.4); const fl = new T.Mesh(new T.PlaneGeometry(1.6, 3.2), banner(i % 2 ? "#24406a" : "#7a1d24", i % 2 ? "☾" : "✦")); place(fl, p, s, 8.4, 5.4); fl.position.x += p.tx * 0.85; fl.position.z += p.tz * 0.85; }
    });
    // Waterfall grotto: a cliff on the outside of the bend, a rock overhang over the road, and a curtain to ride through.
    const W = 0.278, wp = at(W), side = 1, rockM = std(0x5a5246);
    const cliff = rockBlob(26, rockM, 1.6); cliff.position.set(wp.x + wp.nx * side * 34, wp.y + 22, wp.z + wp.nz * side * 34); world.add(cliff);
    shell(W - 0.012, W + 0.012, { radius: 11, height: 11, material: std(0x4f483e, { side: T.DoubleSide }), jitter: 2.4, step: 2 });
    for (let k = 0; k < 7; k++) { const b = rockBlob(5 + rand() * 4, rockM); const q = at(W - 0.012 + rand() * 0.024); b.position.set(q.x + q.nx * (rand() - 0.5) * 18, q.y + 11 + rand() * 4, q.z + q.nz * (rand() - 0.5) * 18); world.add(b); }
    curtain(W, 24, 11.5, -0.4, 0xdff4ff, 0.7);
    curtain(W + 0.003, 30, 46, -12, 0xdff4ff, 0.55).position.add(new T.Vector3(wp.nx * side * 22, 0, wp.nz * side * 22));
    const pool = new T.Mesh(new T.CircleGeometry(16, 24), new T.MeshStandardMaterial({ color: 0x4a8ab0, metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(wp.x + wp.nx * side * 22, wp.y - 1.2, wp.z + wp.nz * side * 22); world.add(pool);
    mist({ x: wp.x, y: wp.y, z: wp.z }, 22, 12);
    mist({ x: wp.x + wp.nx * side * 22, y: wp.y - 1, z: wp.z + wp.nz * side * 22 }, 18, 16);
    surroundings("wild");
  }

  // ================= SKYFALL: a sky road over a cloud sea =================
  if (id === "sky") {
    const marble = new T.MeshStandardMaterial({ map: TEX.marble(), roughness: 0.6 }), under = std(0x9a9488), rock = std(0x7a7066), grass = std(0x5c8a5a), gold = std(0xd8a63a, { metalness: 0.7, roughness: 0.3, flatShading: false });
    surface(0, 1, marble, 6.6, 6);
    // The bridge deck: thick underside plus balustrade posts and rails.
    {
      const pts = samples(0, 1, 3), pos = [], idx = [];
      pts.forEach((p, i) => {
        for (const [lat, dy] of [[-7.4, -0.05], [-7.4, -2.8], [7.4, -2.8], [7.4, -0.05]]) pos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat);
        if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const deck = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x9a9488, roughness: 0.9, side: T.DoubleSide, flatShading: true })); deck.castShadow = deck.receiveShadow = true; world.add(deck);
    }
    boxesAlong(0, 1, 3, [0.5, 1.3, 0.5], 7.2, [-1, 1], under, 0.6);
    boxesAlong(0, 1, 1.5, [1.6, 0.25, 0.5], 7.2, [-1, 1], gold, 1.3);
    // Floating islands carrying the road, with ruins and trees on the wider ones.
    samples(0, 1, 70).forEach((p, i) => {
      const r = 12 + rand() * 6, isle = new T.Group(); place(isle, p, 0, 0, -2.8);
      const cone = new T.Mesh(new T.ConeGeometry(r, r * 2.2, 8, 3), rock); cone.rotation.x = Math.PI; cone.position.y = -r * 1.1 - 1.4; cone.castShadow = true; isle.add(cone);
      const top = new T.Mesh(new T.CylinderGeometry(r * 1.02, r, 2.6, 8), grass); top.position.y = -1.3; isle.add(top);
      if (i % 2 === 0 && createTower) { const t = createTower(0x65d6ff, 0x3a5d62, 16 + rand() * 8); t.position.set((rand() > 0.5 ? 1 : -1) * (r - 2.5), 0, (rand() - 0.5) * 4); isle.add(t); }
      for (let k = 0; k < 3; k++) { const col = new T.Mesh(new T.CylinderGeometry(0.6, 0.7, 3 + rand() * 5, 8), under); col.position.set((rand() > 0.5 ? 1 : -1) * (8 + rand() * (r - 9)), 1.5, (rand() - 0.5) * r); isle.add(col); }
      anims.push((t) => (cone.rotation.y = t * 0.02 + i));
    });
    // Cloud sea far below.
    for (const [y, sc, sp, op] of [[-42, 1, 0.004, 0.95], [-30, 1.6, 0.007, 0.55]]) {
      const tex = TEX.clouds(); tex.repeat.set(4 * sc, 4 * sc);
      const sea = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: op, depthWrite: false, fog: true }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = y; world.add(sea);
      anims.push((t) => { tex.offset.x = t * sp; tex.offset.y = t * sp * 0.6; });
    }
    const floor = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.MeshBasicMaterial({ color: 0xd6e8f2, fog: true })); floor.rotation.x = -Math.PI / 2; floor.position.y = -46; world.add(floor);
    // The Starfall Cascade: an island above the road pours a waterfall straight through it.
    const F = 0.47, fp = at(F);
    const hi = new T.Group(); place(hi, fp, 0, 0, 32); hi.position.x += fp.nx * 9; hi.position.z += fp.nz * 9; // overhead but offset, tip stays ~20 m up
    const hc = new T.Mesh(new T.ConeGeometry(16, 12, 9, 3), rock); hc.rotation.x = Math.PI; hc.position.y = -6; hi.add(hc);
    const ht = new T.Mesh(new T.CylinderGeometry(18.5, 18, 3, 9), grass); ht.position.y = 1.5; hi.add(ht);
    if (createTower) { const t = createTower(0x65d6ff, 0x3a5d62, 22); t.position.set(-6, 3, 4); hi.add(t); }
    curtain(F, 12, 30, -70, 0xeaf8ff, 0.72);
    mist({ x: fp.x, y: fp.y, z: fp.z }, 24, 12);
    // Ruined Observatory: broken columns, a cracked dome rim, and a giant brass orrery spinning over the road.
    const O = 0.865, op = at(O), obs = new T.Group(); place(obs, op);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, h = 6 + rand() * 9, col = new T.Mesh(new T.CylinderGeometry(0.9, 1, h, 10), under); col.position.set(Math.cos(a) * 16, h / 2 - 0.5, Math.sin(a) * 16); if (Math.abs(Math.cos(a)) > 0.75 && Math.abs(Math.sin(a)) < 0.6) continue; obs.add(col); }
    const dome = new T.Mesh(new T.SphereGeometry(17, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), new T.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.8, side: T.DoubleSide, flatShading: true, wireframe: false })); dome.position.y = 4; dome.scale.y = 0.9; obs.add(dome);
    const orrery = new T.Group(); orrery.position.y = 16; obs.add(orrery);
    for (let k = 0; k < 4; k++) {
      const ring = new T.Group(); ring.rotation.set(k * 0.6, 0, k * 0.4); orrery.add(ring);
      const tor = new T.Mesh(new T.TorusGeometry(6 + k * 3, 0.22, 6, 48), gold); ring.add(tor);
      const planet = new T.Mesh(new T.SphereGeometry(0.9 + k * 0.35, 14, 10), std([0x65d6ff, 0xff8a42, 0xb8ff7a, 0xd36bff][k], { emissive: [0x2a6a8a, 0x8a3a10, 0x3a6a1a, 0x5a1a8a][k], flatShading: false })); planet.position.x = 6 + k * 3; ring.add(planet);
      anims.push((t) => (ring.rotation.y = t * (0.25 + k * 0.12)));
    }
    const sun = new T.Mesh(new T.SphereGeometry(2.4, 18, 14), new T.MeshBasicMaterial({ color: 0xffe08a })); orrery.add(sun);
    // Cloudspire Gate: two towering spires at the start.
    const sp0 = at(0.005);
    for (const s of [-1, 1]) { const sp = new T.Mesh(new T.ConeGeometry(4, 60, 8), under); place(sp, sp0, s, 13, 28); const tip = new T.Mesh(new T.OctahedronGeometry(2.4), new T.MeshBasicMaterial({ color: 0x9ff0ff })); place(tip, sp0, s, 13, 61); anims.push((t) => (tip.rotation.y = t)); }
    surroundings("sky");
  }

  // ================= CINDER CROWN: the underground lava cavern =================
  if (id === "ember") {
    const C0 = 0.17, C1 = 0.33, basalt = std(0x2a2220, { side: T.DoubleSide });
    surface(C0, C1, new T.MeshStandardMaterial({ map: TEX.basalt(), roughness: 0.85, emissive: 0xff5a10, emissiveMap: TEX.basalt(), emissiveIntensity: 0.6 }), 6.6, 9);
    const cave = shell(C0, C1, { radius: 13, height: 12.5, material: basalt, jitter: 3.4, step: 3, k: 16 });
    // The mountain on top, so it reads as going underground.
    cave.pts.forEach((p, i) => { if (i % 3) return; const b = rockBlob(12 + rand() * 10, std(0x2e2422), 0.7); b.position.set(p.x + p.nx * (rand() - 0.5) * 10, p.y + 16 + rand() * 8, p.z + p.nz * (rand() - 0.5) * 10); world.add(b); });
    for (const f of [C0, C1]) for (let k = 0; k < 10; k++) { const p = at(f), b = rockBlob(5 + rand() * 7, std(0x2e2422)); const a = (k / 10) * Math.PI; b.position.set(p.x + p.nx * Math.cos(a) * 15, p.y + Math.sin(a) * 14 - 1, p.z + p.nz * Math.cos(a) * 15); world.add(b); }
    // Lava channels beside the road.
    for (const s of [-1, 1]) {
      const tex = TEX.lava(); tex.repeat.set(1, 30);
      const lavaMat = new T.MeshBasicMaterial({ map: tex, color: 0xffffff });
      const pts = samples(C0, C1, 3), pos = [], uv = [], idx = [];
      pts.forEach((p, i) => { for (const lat of [8.2, 11]) { pos.push(p.x + p.nx * s * lat, p.y - 0.9, p.z + p.nz * s * lat); uv.push(lat === 8.2 ? 0 : 1, i / pts.length); } if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const lava = new T.Mesh(g, lavaMat); lava.material.side = T.DoubleSide; world.add(lava);
      anims.push((t) => (tex.offset.y = -t * 0.08 * s));
    }
    // Stalactites and glowing crystals.
    const drip = new T.InstancedMesh(new T.ConeGeometry(0.6, 3.6, 6), std(0x231b1a), 120), d = new T.Object3D();
    for (let i = 0; i < 120; i++) { const p = at(C0 + rand() * (C1 - C0)), lat = (rand() - 0.5) * 18; d.position.set(p.x + p.nx * lat, p.y + 10.5 - Math.abs(lat) * 0.25, p.z + p.nz * lat); d.rotation.set(Math.PI, 0, (rand() - 0.5) * 0.2); d.scale.set(1, 0.6 + rand() * 1.2, 1); d.updateMatrix(); drip.setMatrixAt(i, d.matrix); }
    world.add(drip);
    const crystal = new T.MeshStandardMaterial({ color: 0xff8a42, emissive: 0xff5a10, emissiveIntensity: 1.6, flatShading: true });
    for (let i = 0; i < 26; i++) { const p = at(C0 + rand() * (C1 - C0)), s = rand() > 0.5 ? 1 : -1, c = new T.Mesh(new T.OctahedronGeometry(0.7 + rand() * 0.8), crystal); c.scale.y = 2.2; place(c, p, s, 11.5, 1 + rand() * 4); c.rotation.z = s * 0.5; }
    for (let i = 0; i < 2; i++) light(at(C0 + ((i + 0.5) / 2) * (C1 - C0)), 0xff6a2a, 80, 45, 4);
    mist({ ...at((C0 + C1) / 2) }, 16, 40, 0xff8a42, 5);
    // Lavafall beside Caldera Crossing, pouring into a lava lake under the bridge.
    const Lf = 0.45, lp = at(Lf);
    const cliff = rockBlob(24, std(0x2a2020), 1.5); cliff.position.set(lp.x + lp.nx * 34, lp.y + 18, lp.z + lp.nz * 34); world.add(cliff);
    const fallTex = TEX.lava(); fallTex.repeat.set(2, 3);
    const fall = new T.Mesh(new T.PlaneGeometry(14, 52), new T.MeshBasicMaterial({ map: fallTex, side: T.DoubleSide })); fall.position.set(lp.x + lp.nx * 22, lp.y + 8, lp.z + lp.nz * 22); fall.rotation.y = yaw(lp); world.add(fall);
    anims.push((t) => (fallTex.offset.y = -t * 0.6));
    const lakeTex = TEX.lava(); lakeTex.repeat.set(6, 6);
    const lake = new T.Mesh(new T.CircleGeometry(20, 28), new T.MeshBasicMaterial({ map: lakeTex, color: 0xb06040 })); lake.rotation.x = -Math.PI / 2; lake.position.set(lp.x + lp.nx * 8, lp.y - 9, lp.z + lp.nz * 8); world.add(lake);
    anims.push((t) => { lakeTex.offset.x = t * 0.01; lakeTex.offset.y = t * 0.006; });
    light({ x: lp.x + lp.nx * 14, y: lp.y - 4, z: lp.z + lp.nz * 14 }, 0xff5a1a, 90, 60, 0);
    // Crown Foundry chimneys at the start, smoking.
    const fp = at(0.03);
    for (const s of [-1, 1]) {
      const ch = new T.Mesh(new T.CylinderGeometry(2.4, 3.4, 26, 8), std(0x3a2a24)); place(ch, fp, s, 15, 12.5);
      const puffs = [];
      for (let k = 0; k < 8; k++) { const p = new T.Mesh(new T.IcosahedronGeometry(2.4, 1), new T.MeshStandardMaterial({ color: 0x2a2224, transparent: true, opacity: 0.7, depthWrite: false })); world.add(p); puffs.push(p); }
      anims.push((t) => puffs.forEach((p, k) => { const u = (t * 0.15 + k / 8) % 1; p.position.set(fp.x + fp.nx * s * 15 + u * 8, fp.y + 26 + u * 30, fp.z + fp.nz * s * 15); p.scale.setScalar(0.6 + u * 2.2); p.material.opacity = 0.7 * (1 - u); }));
    }
    surroundings("ember");
  }

  // ================= FROSTVEIL: crystal ice cave, frozen falls, mirror lake =================
  if (id === "frost") {
    const I0 = 0.36, I1 = 0.47, ice = new T.MeshStandardMaterial({ color: 0x9fd8f0, emissive: 0x1a4a6a, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88, side: T.DoubleSide, flatShading: true });
    surface(I0, I1, new T.MeshStandardMaterial({ map: TEX.ice(), roughness: 0.08, metalness: 0.25 }), 6.6, 12);
    shell(I0, I1, { radius: 12.5, height: 12, material: ice, jitter: 3, step: 3, k: 16 });
    const icicle = new T.InstancedMesh(new T.ConeGeometry(0.4, 3, 6), new T.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x3a7aa0, roughness: 0.1, transparent: true, opacity: 0.9 }), 140), d = new T.Object3D();
    for (let i = 0; i < 140; i++) { const p = at(I0 + rand() * (I1 - I0)), lat = (rand() - 0.5) * 18; d.position.set(p.x + p.nx * lat, p.y + 10.2 - Math.abs(lat) * 0.25, p.z + p.nz * lat); d.rotation.set(Math.PI, 0, 0); d.scale.set(1, 0.6 + rand() * 1.4, 1); d.updateMatrix(); icicle.setMatrixAt(i, d.matrix); }
    world.add(icicle);
    const glowIce = new T.MeshStandardMaterial({ color: 0x8af0ef, emissive: 0x3ad0e0, emissiveIntensity: 1.4, flatShading: true });
    for (let i = 0; i < 30; i++) { const p = at(I0 + rand() * (I1 - I0)), s = rand() > 0.5 ? 1 : -1, c = new T.Mesh(new T.OctahedronGeometry(0.8 + rand()), glowIce); c.scale.y = 2.4; place(c, p, s, 10.5, 1 + rand() * 3); c.rotation.z = s * 0.4; }
    for (let i = 0; i < 2; i++) light(at(I0 + ((i + 0.5) / 2) * (I1 - I0)), 0x7fe8ff, 60, 38, 5);
    // Frozen cascade with an ice arch over the road.
    const Z = 0.615, zp = at(Z);
    for (let k = 0; k < 9; k++) { const b = rockBlob(7 + rand() * 5, ice, 1.8); b.position.set(zp.x + zp.nx * (24 + rand() * 6), zp.y + k * 5, zp.z + zp.nz * (24 + rand() * 6)); world.add(b); }
    shell(Z - 0.008, Z + 0.008, { radius: 11, height: 10.5, material: ice, jitter: 2.2, step: 2 });
    // Mirror Lake beside the road.
    const lp = at(0.22), lake = new T.Mesh(new T.CircleGeometry(48, 32), new T.MeshStandardMaterial({ color: 0xa8d4ea, metalness: 0.7, roughness: 0.06 }));
    lake.rotation.x = -Math.PI / 2; lake.position.set(lp.x + lp.nx * 58, lp.y - 0.8, lp.z + lp.nz * 58); lake.receiveShadow = true; world.add(lake);
    surroundings("frost");
  }

  return { update(t) { for (const a of anims) a(t); } };
}
