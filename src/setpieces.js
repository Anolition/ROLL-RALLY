// Roll & Rally 0.11 — set pieces you ride *through*, anchored to stretches of each track (fractions of a lap),
// plus a ring of tall terrain so every course feels enclosed and vertical.
// Visual only: the racing line is unchanged. All objects go into `world`, which the scene disposes per course.
import * as T from "./vendor/three.module.js";
import { basis, roadClearance, SHORTCUTS, shortcutPoint, shortcutGeom } from "./core.js";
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
    for (let i = 0; i < 55; i++) { const r = 18 + Math.random() * 55, cx = Math.random() * w, cy = Math.random() * h, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(0.6, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  }),
};

export function buildSetPieces({ world, id, config, groundHeight, rand, createTower }) {
  const L = config.length, anims = [], zones = [], at = (f) => basis(((f % 1) + 1) % 1 * L, id);
  // Keep-out zones: scenery (trees, rocks, houses, lamps) is culled inside these so nothing pokes through set pieces.
  const keepOut = (f0, f1, half, flatten = true) => zones.push({ pts: samples(f0, f1, 4), half, flatten });
  const keepOutPoint = (x, z, r, basinY) => zones.push({ pts: [{ x, z }], half: r, basin: basinY !== undefined, y: basinY });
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
  function curtain(f, width, top, bottom, tint = 0xffffff, opacity = 0.75, across = true) {
    const tex = TEX.water(); tex.repeat.set(width / 6, (top - bottom) / 14);
    const m = new T.Mesh(new T.PlaneGeometry(width, top - bottom), new T.MeshBasicMaterial({ map: tex, color: tint, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, fog: true }));
    // across: spans the road (you ride through it); otherwise it runs alongside the road, facing it.
    const p = at(f); m.position.set(p.x, p.y + (top + bottom) / 2, p.z); m.rotation.y = yaw(p) + (across ? 0 : Math.PI / 2); world.add(m);
    anims.push((t) => (tex.offset.y = t * 1.6)); // positive offset scrolls the streaks downward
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
  // Lights are requested, not created: the scene owns a fixed pool so the light count (and every shader) never changes between courses.
  const lights = [];
  function light(p, color, intensity, dist, dy = 6) { if (lights.length < 3) lights.push({ x: p.x, y: p.y + dy, z: p.z, color, intensity, dist }); }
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
    const rock = { wild: std(0x5a5246), ember: std(0x2a2020), frost: std(0x6f7f8c), sky: std(0x8a8478), fey: std(0xd8d0e8, { flatShading: false }), dune: std(0xc88e52) }[style];
    const cap = { wild: std(0x3f6a34), ember: std(0x3a1a12, { emissive: 0x401004 }), frost: std(0xf4f8fb), sky: std(0x5c8a5a), dune: std(0xe0b07a) }[style];
    let placed = 0;
    for (let tries = 0; tries < 900 && placed < 46; tries++) {
      const a = rand() * Math.PI * 2, d = R * (0.35 + rand() * 1.05), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const clear = roadClearance(x, z, id, 0);
      if (clear < (style === "sky" ? 28 : style === "fey" ? 48 : 34)) continue; // fey caps are wide: keep them off the road
      const h = (style === "sky" ? 150 : 45) + rand() * (style === "ember" ? 70 : 95) * Math.min(1, clear / 70), r = 9 + rand() * 16;
      const y0 = style === "sky" ? -150 - rand() * 40 : groundHeight(x, z) - 2;
      const geo = style === "ember" ? new T.CylinderGeometry(r * 0.55, r * 0.75, h, 6, 4) : new T.CylinderGeometry(r * (style === "frost" ? 0.15 : 0.45), r, h, 9, 6);
      const ap = geo.attributes.position;
      for (let i = 0; i < ap.count; i++) { const k = 1 + (rand() - 0.5) * 0.35; ap.setX(i, ap.getX(i) * k); ap.setZ(i, ap.getZ(i) * k); }
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, rock); m.position.set(x, y0 + h / 2, z); m.rotation.y = rand() * 6; m.castShadow = m.receiveShadow = true; world.add(m);
      if (style === "fey") { // giant glowing mushroom: slim stem, broad glowing cap
        m.scale.set(0.3, 1, 0.3);
        const c = new T.Mesh(new T.SphereGeometry(r * 1.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: [0xff7ad8, 0x6ff0e0, 0xb88aff, 0x8affa0][placed % 4] }));
        c.scale.y = 0.45; c.position.set(x, y0 + h, z); world.add(c);
      } else if (style === "dune") { // layered sandstone mesa with a flat top
        m.scale.set(1.3, 0.55, 1.3); m.position.y = y0 + h * 0.275;
        const c = new T.Mesh(new T.CylinderGeometry(r * 1.05, r * 1.1, 2.5, 9), cap); c.position.set(x, y0 + h * 0.55 + 1.2, z); world.add(c);
      } else if (style === "sky") { m.rotation.x = Math.PI; m.userData.dynamic = true; const isle = new T.Mesh(new T.CylinderGeometry(r * 1.05, r, 3, 9), cap); isle.userData.dynamic = true; isle.position.set(x, y0 + h + 1.5, z); world.add(isle); anims.push((t) => { const dy = Math.sin(t * 0.3 + x) * 0.04; m.position.y += dy; isle.position.y += dy; }); }
      else if (style === "frost" || style === "wild") { const c = new T.Mesh(new T.ConeGeometry(r * (style === "frost" ? 0.5 : 0.65), h * (style === "frost" ? 0.35 : 0.12), 9), cap); c.position.set(x, y0 + h * (style === "frost" ? 0.86 : 1.0), z); world.add(c); }
      else if (style === "ember" && rand() > 0.6) { const c = new T.Mesh(new T.CylinderGeometry(r * 0.5, r * 0.5, 1.2, 6), cap); c.position.set(x, y0 + h + 0.6, z); world.add(c); }
      placed++;
    }
  }

  // ================= LANTERNWOOD: the keep you ride through, and a waterfall grotto =================
  if (id === "wildwood") {
    const stone = mat("stone", () => new T.MeshStandardMaterial({ map: TEX.stone(), roughness: 0.95 })), roof = std(0x3a5d62), flags = banner("#7a1d24", "✦");
    const K0 = 0.035, K1 = 0.135;
    keepOut(K0 - 0.012, K1 + 0.012, 17);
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
    keepOut(W - 0.03, W + 0.03, 16); keepOutPoint(wp.x + wp.nx * side * 42, wp.z + wp.nz * side * 42, 30);
    const cliff = rockBlob(20, rockM, 1.9); cliff.position.set(wp.x + wp.nx * side * 44, wp.y + 22, wp.z + wp.nz * side * 44); world.add(cliff);
    shell(W - 0.012, W + 0.012, { radius: 11, height: 11, material: std(0x4f483e, { side: T.DoubleSide }), jitter: 2.4, step: 2 });
    for (let k = 0; k < 7; k++) { const r = 5 + rand() * 4, b = rockBlob(r, rockM); const q = at(W - 0.012 + rand() * 0.024); b.position.set(q.x + q.nx * (rand() - 0.5) * 18, q.y + 12 + r * 0.9, q.z + q.nz * (rand() - 0.5) * 18); world.add(b); }
    curtain(W, 24, 11.5, -0.4, 0xdff4ff, 0.7);
    curtain(W + 0.003, 26, 46, -12, 0xdff4ff, 0.55, false).position.add(new T.Vector3(wp.nx * side * 30, 0, wp.nz * side * 30));
    const pool = new T.Mesh(new T.CircleGeometry(13, 24), new T.MeshStandardMaterial({ color: 0x4a8ab0, metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(wp.x + wp.nx * side * 30, wp.y - 1.2, wp.z + wp.nz * side * 30); keepOutPoint(pool.position.x, pool.position.z, 12, pool.position.y); world.add(pool);
    mist({ x: wp.x, y: wp.y, z: wp.z }, 22, 12);
    mist({ x: wp.x + wp.nx * side * 30, y: wp.y - 1, z: wp.z + wp.nz * side * 30 }, 18, 16);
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
      cone.userData.dynamic = true; anims.push((t) => (cone.rotation.y = t * 0.02 + i));
    });
    // Cloud sea far below.
    for (const [y, sc, sp, op] of [[-150, 1, 0.003, 0.75], [-95, 1.6, 0.005, 0.5]]) {
      const tex = TEX.clouds(); tex.repeat.set(4 * sc, 4 * sc);
      const sea = new T.Mesh(new T.PlaneGeometry(2400, 2400), new T.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: op, depthWrite: false, fog: true }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = y; world.add(sea);
      anims.push((t) => { tex.offset.x = t * sp; tex.offset.y = t * sp * 0.6; });
    }
    const floor = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshBasicMaterial({ color: 0x5f93c4, fog: true })); floor.rotation.x = -Math.PI / 2; floor.position.y = -160; // deep blue void far below world.add(floor);
    // The Starfall Cascade: an island above the road pours a waterfall straight through it.
    const F = 0.47, fp = at(F);
    const hi = new T.Group(); place(hi, fp, 0, 0, 32); hi.position.x += fp.nx * 9; hi.position.z += fp.nz * 9; // overhead but offset, tip stays ~20 m up
    const hc = new T.Mesh(new T.ConeGeometry(16, 12, 9, 3), rock); hc.rotation.x = Math.PI; hc.position.y = -6; hi.add(hc);
    const ht = new T.Mesh(new T.CylinderGeometry(18.5, 18, 3, 9), grass); ht.position.y = 1.5; hi.add(ht);
    if (createTower) { const t = createTower(0x65d6ff, 0x3a5d62, 22); t.position.set(-6, 3, 4); hi.add(t); }
    curtain(F, 12, 30, -150, 0xeaf8ff, 0.72);
    mist({ x: fp.x, y: fp.y, z: fp.z }, 24, 12);
    // Ruined Observatory: broken columns, a cracked dome rim, and a giant brass orrery spinning over the road.
    const O = 0.865, op = at(O), obs = new T.Group(); place(obs, op);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, h = 6 + rand() * 9, col = new T.Mesh(new T.CylinderGeometry(0.9, 1, h, 10), under); col.position.set(Math.cos(a) * 16, h / 2 - 0.5, Math.sin(a) * 16); if (Math.abs(Math.cos(a)) > 0.75 && Math.abs(Math.sin(a)) < 0.6) continue; obs.add(col); }
    const dome = new T.Mesh(new T.SphereGeometry(17, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), new T.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.8, side: T.DoubleSide, flatShading: true, wireframe: false })); dome.position.y = 4; dome.scale.y = 0.9; obs.add(dome);
    const orrery = new T.Group(); orrery.position.y = 16; obs.add(orrery);
    for (let k = 0; k < 4; k++) {
      const ring = new T.Group(); ring.rotation.set(k * 0.6, 0, k * 0.4); ring.userData.dynamic = true; orrery.add(ring);
      const tor = new T.Mesh(new T.TorusGeometry(6 + k * 3, 0.22, 6, 48), gold); ring.add(tor);
      const planet = new T.Mesh(new T.SphereGeometry(0.9 + k * 0.35, 14, 10), std([0x65d6ff, 0xff8a42, 0xb8ff7a, 0xd36bff][k], { emissive: [0x2a6a8a, 0x8a3a10, 0x3a6a1a, 0x5a1a8a][k], flatShading: false })); planet.position.x = 6 + k * 3; ring.add(planet);
      anims.push((t) => (ring.rotation.y = t * (0.25 + k * 0.12)));
    }
    const sun = new T.Mesh(new T.SphereGeometry(2.4, 18, 14), new T.MeshBasicMaterial({ color: 0xffe08a })); orrery.add(sun);
    // Cloudspire Gate: two towering spires at the start.
    const sp0 = at(0.005);
    for (const s of [-1, 1]) { const sp = new T.Mesh(new T.ConeGeometry(4, 60, 8), under); place(sp, sp0, s, 13, 28); const tip = new T.Mesh(new T.OctahedronGeometry(2.4), new T.MeshBasicMaterial({ color: 0x9ff0ff })); place(tip, sp0, s, 13, 61); tip.userData.dynamic = true; anims.push((t) => (tip.rotation.y = t)); }
    surroundings("sky");
  }

  // ================= CINDER CROWN: the underground lava cavern =================
  if (id === "ember") {
    const C0 = 0.17, C1 = 0.33, basalt = std(0x2a2220, { side: T.DoubleSide });
    surface(C0, C1, new T.MeshStandardMaterial({ map: TEX.basalt(), roughness: 0.85, emissive: 0xff5a10, emissiveMap: TEX.basalt(), emissiveIntensity: 0.6 }), 6.6, 9);
    keepOut(C0 - 0.015, C1 + 0.015, 22);
    const cave = shell(C0, C1, { radius: 13, height: 12.5, material: basalt, jitter: 3.4, step: 3, k: 16 });
    // The mountain on top, so it reads as going underground.
    cave.pts.forEach((p, i) => { if (i % 3) return; const r = 12 + rand() * 10, b = rockBlob(r, std(0x2e2422), 0.7); b.position.set(p.x + p.nx * (rand() - 0.5) * 10, p.y + 14 + r * 0.85, p.z + p.nz * (rand() - 0.5) * 10); world.add(b); }); // sits on the ceiling, never through it
    for (const f of [C0, C1]) for (let k = 0; k < 10; k++) { const p = at(f), r = 5 + rand() * 6, b = rockBlob(r, std(0x2e2422)); const a = (k / 10) * Math.PI, d = 13.5 + r * 1.1; b.position.set(p.x + p.nx * Math.cos(a) * d, p.y + Math.sin(a) * (12 + r) - 1, p.z + p.nz * Math.cos(a) * d); world.add(b); } // ring the mouth, clear of the road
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
    keepOutPoint(lp.x + lp.nx * 40, lp.z + lp.nz * 40, 32);
    const cliff = rockBlob(19, std(0x2a2020), 1.8); cliff.position.set(lp.x + lp.nx * 44, lp.y + 18, lp.z + lp.nz * 44); world.add(cliff);
    const fallTex = TEX.lava(); fallTex.repeat.set(2, 3);
    const fall = new T.Mesh(new T.PlaneGeometry(14, 52), new T.MeshBasicMaterial({ map: fallTex, side: T.DoubleSide })); fall.position.set(lp.x + lp.nx * 28, lp.y + 8, lp.z + lp.nz * 28); fall.rotation.y = yaw(lp) + Math.PI / 2; world.add(fall);
    anims.push((t) => (fallTex.offset.y = t * 0.6));
    const lakeTex = TEX.lava(); lakeTex.repeat.set(6, 6);
    const lake = new T.Mesh(new T.CircleGeometry(20, 28), new T.MeshBasicMaterial({ map: lakeTex, color: 0xb06040 })); lake.rotation.x = -Math.PI / 2; lake.position.set(lp.x + lp.nx * 8, lp.y - 9, lp.z + lp.nz * 8); world.add(lake);
    anims.push((t) => { lakeTex.offset.x = t * 0.01; lakeTex.offset.y = t * 0.006; });
    light({ x: lp.x + lp.nx * 14, y: lp.y - 4, z: lp.z + lp.nz * 14 }, 0xff5a1a, 90, 60, 0);
    // Crown Foundry chimneys at the start, smoking.
    const fp = at(0.03);
    for (const s of [-1, 1]) keepOutPoint(fp.x + fp.nx * s * 15, fp.z + fp.nz * s * 15, 8);
    for (const s of [-1, 1]) {
      const ch = new T.Mesh(new T.CylinderGeometry(2.4, 3.4, 26, 8), std(0x3a2a24)); place(ch, fp, s, 15, 12.5);
      const puffs = [];
      for (let k = 0; k < 8; k++) { const p = new T.Mesh(new T.IcosahedronGeometry(2.4, 1), new T.MeshStandardMaterial({ color: 0x2a2224, transparent: true, opacity: 0.7, depthWrite: false })); p.userData.dynamic = true; world.add(p); puffs.push(p); }
      anims.push((t) => puffs.forEach((p, k) => { const u = (t * 0.15 + k / 8) % 1; p.position.set(fp.x + fp.nx * s * 15 + u * 8, fp.y + 26 + u * 30, fp.z + fp.nz * s * 15); p.scale.setScalar(0.6 + u * 2.2); p.material.opacity = 0.7 * (1 - u); }));
    }
    surroundings("ember");
  }

  // ================= FROSTVEIL: crystal ice cave, frozen falls, mirror lake =================
  if (id === "frost") {
    const I0 = 0.36, I1 = 0.47, ice = new T.MeshStandardMaterial({ color: 0x9fd8f0, emissive: 0x1a4a6a, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88, side: T.DoubleSide, flatShading: true });
    surface(I0, I1, new T.MeshStandardMaterial({ map: TEX.ice(), roughness: 0.08, metalness: 0.25 }), 6.6, 12);
    keepOut(I0 - 0.015, I1 + 0.015, 20);
    shell(I0, I1, { radius: 12.5, height: 12, material: ice, jitter: 3, step: 3, k: 16 });
    const icicle = new T.InstancedMesh(new T.ConeGeometry(0.4, 3, 6), new T.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x3a7aa0, roughness: 0.1, transparent: true, opacity: 0.9 }), 140), d = new T.Object3D();
    for (let i = 0; i < 140; i++) { const p = at(I0 + rand() * (I1 - I0)), lat = (rand() - 0.5) * 18; d.position.set(p.x + p.nx * lat, p.y + 10.2 - Math.abs(lat) * 0.25, p.z + p.nz * lat); d.rotation.set(Math.PI, 0, 0); d.scale.set(1, 0.6 + rand() * 1.4, 1); d.updateMatrix(); icicle.setMatrixAt(i, d.matrix); }
    world.add(icicle);
    const glowIce = new T.MeshStandardMaterial({ color: 0x8af0ef, emissive: 0x3ad0e0, emissiveIntensity: 1.4, flatShading: true });
    for (let i = 0; i < 30; i++) { const p = at(I0 + rand() * (I1 - I0)), s = rand() > 0.5 ? 1 : -1, c = new T.Mesh(new T.OctahedronGeometry(0.8 + rand()), glowIce); c.scale.y = 2.4; place(c, p, s, 10.5, 1 + rand() * 3); c.rotation.z = s * 0.4; }
    for (let i = 0; i < 2; i++) light(at(I0 + ((i + 0.5) / 2) * (I1 - I0)), 0x7fe8ff, 60, 38, 5);
    // Frozen cascade with an ice arch over the road.
    const Z = 0.615, zp = at(Z);
    keepOut(Z - 0.03, Z + 0.03, 18); keepOutPoint(zp.x + zp.nx * 32, zp.z + zp.nz * 32, 22);
    for (let k = 0; k < 9; k++) { const b = rockBlob(7 + rand() * 5, ice, 1.8); b.position.set(zp.x + zp.nx * (29 + rand() * 6), zp.y + k * 5, zp.z + zp.nz * (29 + rand() * 6)); world.add(b); }
    shell(Z - 0.008, Z + 0.008, { radius: 11, height: 10.5, material: ice, jitter: 2.2, step: 2 });
    // Mirror Lake beside the road.
    const lp = at(0.22), lake = new T.Mesh(new T.CircleGeometry(34, 32), new T.MeshStandardMaterial({ color: 0xa8d4ea, metalness: 0.7, roughness: 0.06 }));
    lake.rotation.x = -Math.PI / 2; lake.position.set(lp.x + lp.nx * 46, lp.y - 0.8, lp.z + lp.nz * 46); keepOutPoint(lake.position.x, lake.position.z, 33, lake.position.y); lake.receiveShadow = true; world.add(lake);
    surroundings("frost");
  }


  // ================= GLIMMERGLEN HOLLOW: glowing mushroom forest, fairy ring, hollow elder roots, glimmer lake =================
  if (id === "glimmer") {
    const shroomColors = [0xff7ad8, 0x6ff0e0, 0xb88aff, 0x8affa0, 0xffd27a];
    // Fairy ring + whole-course mushroom lining (instanced: stems lit, caps glowing per-instance colour)
    const N = 170, stems = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.32, 1, 8), std(0xe8e0f2, { flatShading: false }), N);
    const caps = new T.InstancedMesh(new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff }), N), d = new T.Object3D(), col = new T.Color();
    let n = 0;
    for (let k = 0; k < 400 && n < N; k++) {
      const ring = k < 200, f = ring ? 0.12 + rand() * 0.3 : rand(), p = at(f), side = rand() > 0.5 ? 1 : -1, off = ring ? 8.2 + rand() * 1.5 : 9 + rand() * 18;
      const x = p.x + p.nx * side * off, z = p.z + p.nz * side * off;
      if (roadClearance(x, z, id, 0.5) < 1.5) continue;
      const h = ring ? 1.2 + rand() * 2 : 1.5 + rand() * 5, r = h * (0.45 + rand() * 0.3), y = groundHeight(x, z);
      d.position.set(x, y + h / 2, z); d.scale.set(1 + h * 0.15, h, 1 + h * 0.15); d.rotation.set((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2); d.updateMatrix(); stems.setMatrixAt(n, d.matrix);
      d.position.set(x, y + h, z); d.scale.set(r, r * 0.55, r); d.rotation.set(0, 0, 0); d.updateMatrix(); caps.setMatrixAt(n, d.matrix);
      caps.setColorAt(n, col.setHex(shroomColors[n % shroomColors.length]));
      n++;
    }
    stems.count = caps.count = n; stems.castShadow = true; world.add(stems, caps);
    // Fairy lights drifting above the ring
    const fairies = [];
    for (let k = 0; k < 40; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: shroomColors[k % 5], blending: T.AdditiveBlending, depthWrite: false })); const p = at(0.12 + rand() * 0.3); s.position.set(p.x + p.nx * (rand() - 0.5) * 22, p.y + 2 + rand() * 5, p.z + p.nz * (rand() - 0.5) * 22); s.scale.setScalar(0.8); s.userData.base = s.position.clone(); s.userData.ph = rand() * 6; world.add(s); fairies.push(s); }
    anims.push((t) => fairies.forEach((s) => { s.position.y = s.userData.base.y + Math.sin(t * 1.3 + s.userData.ph) * 0.8; s.position.x = s.userData.base.x + Math.cos(t * 0.7 + s.userData.ph) * 0.6; }));
    // Moonpetal start arch: two giant mushrooms leaning together
    const sp = at(0.006);
    for (const s of [-1, 1]) { const stem = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 14, 10), std(0xe8e0f2)); place(stem, sp, s, 9, 6.5); stem.rotation.z = s * 0.25; const cap = new T.Mesh(new T.SphereGeometry(6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: s > 0 ? 0xff7ad8 : 0x6ff0e0 })); place(cap, sp, s, 6.5, 12.5); cap.scale.y = 0.5; }
    // Spore Bounce: a giant bounce-cap beside the trick ring
    const bp = at(0.36), bounce = new T.Mesh(new T.SphereGeometry(5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0xb88aff })); place(bounce, bp, 1, 13, 0); bounce.scale.y = 0.45;
    bounce.userData.dynamic = true; anims.push((t) => (bounce.scale.y = 0.45 + Math.abs(Math.sin(t * 2)) * 0.08));
    // Hollow Elder: a tunnel of colossal roots under a giant tree, lantern-lit
    const H0 = 0.44, H1 = 0.53;
    keepOut(H0 - 0.015, H1 + 0.015, 22);
    const bark = new T.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#3a2a2a"; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${20 + Math.random() * 30},${14 + Math.random() * 20},${20 + Math.random() * 30},.9)`; x.lineWidth = 3 + Math.random() * 6; x.beginPath(); const px = Math.random() * w; x.moveTo(px, 0); x.bezierCurveTo(px + 20, h / 3, px - 20, (2 * h) / 3, px + 10, h); x.stroke(); } x.strokeStyle = "#d36bff"; x.shadowColor = "#d36bff"; x.shadowBlur = 10; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); const px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); x.lineTo(px + 12, py + 18); x.lineTo(px - 6, py + 34); x.stroke(); } }), roughness: 0.95, side: T.DoubleSide, emissive: 0x2a1040, emissiveIntensity: 0.4 });
    shell(H0, H1, { radius: 12, height: 11.5, material: bark, jitter: 2.6, step: 3, k: 16 });
    samples(H0, H1, 9).forEach((p, k) => { const l = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: k % 2 ? 0xffc46a : 0xd36bff, blending: T.AdditiveBlending, depthWrite: false })); l.scale.setScalar(2.2); place(l, p, k % 2 ? 1 : -1, 5.5, 7.5); });
    const mid = at((H0 + H1) / 2), trunk = new T.Mesh(new T.CylinderGeometry(14, 22, 90, 14, 4), bark); trunk.position.set(mid.x + mid.nx * 34, mid.y + 40, mid.z + mid.nz * 34); world.add(trunk); keepOutPoint(trunk.position.x, trunk.position.z, 28);
    for (let k = 0; k < 7; k++) { const blob = rockBlob(26 + rand() * 14, std(0x2f6a5a, { emissive: 0x0a2a2a }), 0.6); blob.position.set(trunk.position.x + (rand() - 0.5) * 70, mid.y + 95 + rand() * 20, trunk.position.z + (rand() - 0.5) * 70); world.add(blob); }
    light(mid, 0xd36bff, 55, 40, 6);
    // Glimmer Lake with giant lily pads around the lily bridge
    const lk = at(0.74);
    for (const s of [-1, 1]) {
      const lake = new T.Mesh(new T.CircleGeometry(26, 32), new T.MeshStandardMaterial({ color: 0x2a6a8a, emissive: 0x1a6a7a, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.1 }));
      lake.rotation.x = -Math.PI / 2; lake.position.set(lk.x + lk.nx * s * 28, lk.y - 2.2, lk.z + lk.nz * s * 28); world.add(lake); keepOutPoint(lake.position.x, lake.position.z, 25, lake.position.y);
      for (let k = 0; k < 9; k++) { const pad = new T.Mesh(new T.CylinderGeometry(1.5 + rand() * 2.5, 1.5 + rand() * 2.5, 0.12, 14, 1, false, 0.3, Math.PI * 2 - 0.6), std(0x3f9a5a)); pad.position.set(lake.position.x + (rand() - 0.5) * 36, lk.y - 2.1, lake.position.z + (rand() - 0.5) * 36); world.add(pad); if (k % 3 === 0) { const lotus = new T.Mesh(new T.ConeGeometry(0.5, 0.9, 6), new T.MeshBasicMaterial({ color: 0xffb8e8 })); lotus.position.set(pad.position.x, pad.position.y + 0.45, pad.position.z); world.add(lotus); } }
    }
    surroundings("fey");
  }

  // ================= SUNSCAR BAZAAR: oasis gate, market run, dragon's ribs, tomb of the sun king =================
  if (id === "dune") {
    const sandstone = std(0xd8b07a), sandDark = std(0xb8885a), bone = std(0xf0e6d0, { flatShading: false, roughness: 0.7 }), goldM = std(0xffcc3d, { metalness: 0.8, roughness: 0.3, flatShading: false });
    // Oasis gate: obelisks, lintel with a sun disc, palms and a pool
    const og = at(0.012), gate = new T.Group(); place(gate, og);
    for (const s of [-1, 1]) { const ob = new T.Mesh(new T.CylinderGeometry(0.9, 1.6, 15, 4), sandstone); ob.position.set(s * 9.5, 7.5, 0); ob.rotation.y = Math.PI / 4; gate.add(ob); const tip = new T.Mesh(new T.ConeGeometry(1.2, 2.2, 4), goldM); tip.position.set(s * 9.5, 16, 0); tip.rotation.y = Math.PI / 4; gate.add(tip); }
    const lint = new T.Mesh(new T.BoxGeometry(22, 2, 2.4), sandstone); lint.position.y = 13; gate.add(lint);
    const sun = new T.Mesh(new T.CircleGeometry(2.4, 24), new T.MeshBasicMaterial({ color: 0xffcc3d, side: T.DoubleSide })); sun.position.set(0, 13, 1.25); gate.add(sun);
    const palm = (x, z, y, h) => { const g = new T.Group(); g.position.set(x, y, z); world.add(g); for (let k = 0; k < 6; k++) { const seg = new T.Mesh(new T.CylinderGeometry(0.32 - k * 0.03, 0.38 - k * 0.03, h / 6, 7), std(0x8a6a3a)); seg.position.set(Math.sin(k * 0.25) * k * 0.25, (k + 0.5) * (h / 6), 0); seg.rotation.z = -k * 0.05; g.add(seg); } for (let k = 0; k < 7; k++) { const fr = new T.Mesh(new T.PlaneGeometry(0.9, 4.2), std(0x4f8a3a, { side: T.DoubleSide })); const a = (k / 7) * Math.PI * 2; fr.position.set(1.6 + Math.cos(a) * 1.6, h + 0.2, Math.sin(a) * 1.6); fr.rotation.set(-0.9, -a + Math.PI / 2, 0); g.add(fr); } };
    const oasis = at(0.04), pool = new T.Mesh(new T.CircleGeometry(14, 24), new T.MeshStandardMaterial({ color: 0x3aa8c8, metalness: 0.4, roughness: 0.1 })); pool.rotation.x = -Math.PI / 2; pool.position.set(oasis.x + oasis.nx * 28, oasis.y - 0.6, oasis.z + oasis.nz * 28); world.add(pool); keepOutPoint(pool.position.x, pool.position.z, 13, pool.position.y);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, x = pool.position.x + Math.cos(a) * 16, z = pool.position.z + Math.sin(a) * 16; if (roadClearance(x, z, id, 0) > 3) palm(x, z, Math.min(groundHeight(x, z), pool.position.y + 0.9), 7 + rand() * 4); }
    for (let k = 0; k < 12; k++) { const p = at(0.05 + rand() * 0.06), s = rand() > 0.5 ? 1 : -1, x = p.x + p.nx * s * (10 + rand() * 8), z = p.z + p.nz * s * (10 + rand() * 8); palm(x, z, groundHeight(x, z), 6 + rand() * 4); }
    // Bazaar Run: stalls with striped awnings, crates and jars; bunting and lanterns strung across the road
    const B0 = 0.12, B1 = 0.28; keepOut(B0 - 0.01, B1 + 0.01, 15);
    surface(B0, B1, new T.MeshStandardMaterial({ map: TEX.flag(), color: 0xe8c89a, roughness: 0.95 }), 6.6, 8);
    const awnColors = [["#c4342a", "#f4e6c4"], ["#2a6ac2", "#f4e6c4"], ["#2f8a4a", "#ffcc3d"], ["#8a3ab0", "#f4e6c4"], ["#e07d12", "#2a1a10"]];
    const awnTex = awnColors.map(([a, b]) => canvasTex(128, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 16, 0, 16, h); } }));
    samples(B0, B1, 11).forEach((p, k) => {
      for (const s of [-1, 1]) {
        if ((k + (s > 0 ? 1 : 0)) % 3 === 0) continue;
        const stall = new T.Group(); place(stall, p, s, 10.5); if (s < 0) stall.rotation.y += Math.PI; world.add(stall);
        const wood = std(0x7a4a26);
        for (const [dx, dz] of [[-2.2, -1.2], [2.2, -1.2], [-2.2, 1.4], [2.2, 1.4]]) { const post = new T.Mesh(new T.BoxGeometry(0.2, 3.2, 0.2), wood); post.position.set(dx, 1.6, dz); stall.add(post); }
        const awn = new T.Mesh(new T.PlaneGeometry(5, 3.4), new T.MeshStandardMaterial({ map: awnTex[(k + (s > 0 ? 2 : 0)) % awnTex.length], side: T.DoubleSide, roughness: 1 })); awn.position.set(0, 3.25, 0.4); awn.rotation.x = -Math.PI / 2 + 0.28; stall.add(awn);
        const counter = new T.Mesh(new T.BoxGeometry(4.4, 1, 1), wood); counter.position.set(0, 0.5, 1.1); stall.add(counter);
        for (let j = 0; j < 4; j++) { const jar = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), std([0xc8743a, 0x2a6ac2, 0xd8b07a, 0x8a3ab0][j])); jar.position.set(-1.5 + j, 1.2, 1.1); jar.scale.y = 1.2; stall.add(jar); }
        const crate = new T.Mesh(new T.BoxGeometry(1, 1, 1), std(0x9a6232)); crate.position.set(2.8, 0.5, -0.4); stall.add(crate);
      }
      if (k % 2 === 0) { // bunting across the road
        const left = new T.Vector3(p.x - p.nx * 9.5, p.y + 6.5, p.z - p.nz * 9.5), right = new T.Vector3(p.x + p.nx * 9.5, p.y + 6.5, p.z + p.nz * 9.5);
        const curve = new T.QuadraticBezierCurve3(left, new T.Vector3(p.x, p.y + 4.8, p.z), right);
        world.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.04, 4), std(0x3a2a1a)));
        for (let j = 1; j < 12; j++) { const q = curve.getPoint(j / 12), flag = new T.Mesh(new T.ConeGeometry(0.35, 0.8, 3), new T.MeshBasicMaterial({ color: [0xc4342a, 0xffcc3d, 0x2a6ac2, 0x2f8a4a][j % 4] })); flag.position.set(q.x, q.y - 0.45, q.z); flag.rotation.x = Math.PI; world.add(flag); }
        const lan = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xffb04a, blending: T.AdditiveBlending, depthWrite: false })); lan.scale.setScalar(1.6); lan.position.copy(curve.getPoint(0.5)).add(new T.Vector3(0, -0.6, 0)); world.add(lan);
      }
    });
    // Dragon's Ribs: a colossal skeleton the road runs through
    const R0 = 0.32, R1 = 0.46; keepOut(R0 - 0.02, R1 + 0.01, 24);
    samples(R0 + 0.008, R1, 10).forEach((p, k, arr) => {
      const t = k / (arr.length - 1), H = 13 + Math.sin(t * Math.PI) * 9;
      const pts = []; for (let j = 0; j <= 12; j++) { const a = (j / 12) * Math.PI; pts.push(new T.Vector3(p.x + p.nx * Math.cos(a) * 12.5, p.y - 0.5 + Math.sin(a) * H, p.z + p.nz * Math.cos(a) * 12.5)); }
      world.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.55 + Math.sin(t * Math.PI) * 0.35, 7), bone));
      const v = new T.Mesh(new T.DodecahedronGeometry(1.4 + Math.sin(t * Math.PI), 0), bone); place(v, p, 0, 0, H + 0.4);
    });
    const sk = at(R0), skull = new T.Group(); place(skull, sk, -1, 16, 0); skull.rotation.y += Math.PI / 2; world.add(skull);
    const cranium = new T.Mesh(new T.DodecahedronGeometry(6, 1), bone); cranium.scale.set(1, 0.8, 1.5); cranium.position.y = 4; skull.add(cranium);
    const jaw = new T.Mesh(new T.BoxGeometry(6, 1.6, 9), bone); jaw.position.set(0, 0.8, 4); jaw.rotation.x = 0.25; skull.add(jaw);
    for (const s of [-1, 1]) { const horn = new T.Mesh(new T.ConeGeometry(1, 9, 8), bone); horn.position.set(s * 3.5, 9, -3); horn.rotation.set(-0.8, 0, s * 0.4); skull.add(horn); const eye = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff6a2a, blending: T.AdditiveBlending, depthWrite: false })); eye.scale.setScalar(2.4); eye.position.set(s * 2.2, 5, 5.5); skull.add(eye); }
    for (let k = 0; k < 12; k++) { const tooth = new T.Mesh(new T.ConeGeometry(0.3, 1.4, 5), bone); tooth.position.set(-2.4 + (k % 6) * 0.95, k < 6 ? 2.2 : 1.6, 7.5); tooth.rotation.x = k < 6 ? Math.PI : 0; skull.add(tooth); }
    keepOutPoint(skull.position.x, skull.position.z, 14);
    // Tomb of the Sun King: a pyramid you dive straight through, torch-lit hieroglyph halls
    const P0 = 0.575, P1 = 0.645; keepOut(P0 - 0.015, P1 + 0.015, 24);
    const glyphTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#c8a070"; x.fillRect(0, 0, w, h); x.strokeStyle = "#8a5a2a"; x.lineWidth = 3; for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 64 + 2); x.lineTo(w, r * 64 + 2); x.stroke(); for (let c = 0; c < 6; c++) { const cx = 20 + c * 40, cy = r * 64 + 34; x.beginPath(); const kind = (r * 7 + c * 3) % 4; if (kind === 0) x.arc(cx, cy, 10, 0, 7); else if (kind === 1) { x.moveTo(cx - 10, cy + 12); x.lineTo(cx, cy - 12); x.lineTo(cx + 10, cy + 12); } else if (kind === 2) { x.moveTo(cx, cy - 14); x.lineTo(cx, cy + 14); x.moveTo(cx - 8, cy - 6); x.lineTo(cx + 8, cy - 6); } else { x.ellipse(cx, cy, 12, 6, 0, 0, 7); x.moveTo(cx + 2, cy); x.arc(cx, cy, 2, 0, 7); } x.stroke(); } } speckle(x, w, h, 1500, 0.15); });
    // Torch-warmed walls: the hieroglyphs glow faintly so the tomb reads even in deep shadow.
    const glyphs = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.95, map: glyphTex, emissiveMap: glyphTex, emissive: 0xb07a3a, emissiveIntensity: 0.55 });
    shell(P0, P1, { radius: 11.5, height: 11, material: glyphs, step: 3, k: 12 });
    const pm = at((P0 + P1) / 2), pyramid = new T.Mesh(new T.ConeGeometry(58, 58, 4, 6), sandstone); pyramid.position.set(pm.x, pm.y + 22, pm.z); pyramid.rotation.y = Math.PI / 4; pyramid.castShadow = true; world.add(pyramid);
    const cap = new T.Mesh(new T.ConeGeometry(5, 5, 4), goldM); cap.position.set(pm.x, pm.y + 50, pm.z); cap.rotation.y = Math.PI / 4; world.add(cap);
    for (const f of [P0, P1]) { const p = at(f), face = new T.Group(); place(face, p); world.add(face); for (const s of [-1, 1]) { const col = new T.Mesh(new T.CylinderGeometry(1.1, 1.3, 12, 10), sandDark); col.position.set(s * 9, 6, 0); face.add(col); } const lin = new T.Mesh(new T.BoxGeometry(22, 2.4, 3), sandstone); lin.position.y = 12.6; face.add(lin); const disc = new T.Mesh(new T.CircleGeometry(2.2, 24), new T.MeshBasicMaterial({ color: 0xffcc3d, side: T.DoubleSide })); disc.position.set(0, 12.6, 1.6); face.add(disc); }
    samples(P0, P1, 12).forEach((p, k) => { const torch = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff8a2a, blending: T.AdditiveBlending, depthWrite: false })); torch.scale.setScalar(2.6); place(torch, p, k % 2 ? 1 : -1, 9.6, 5); torch.userData.k = k; anims.push((t) => torch.scale.setScalar(2.4 + Math.sin(t * 13 + torch.userData.k) * 0.25)); });
    for (let i = 0; i < 2; i++) light(at(P0 + ((i + 0.5) / 2) * (P1 - P0)), 0xff9a4a, 60, 40, 6);
    // Mirage dunes: rolling sand hills along the late straights
    for (let k = 0; k < 18; k++) { const p = at(0.74 + rand() * 0.2), s = rand() > 0.5 ? 1 : -1, d0 = 40 + rand() * 40, x = p.x + p.nx * s * d0, z = p.z + p.nz * s * d0, rr = 12 + rand() * 10; if (roadClearance(x, z, id, 0) < rr * 1.6 + 8 || inZone(x, z)) continue; const dune = new T.Mesh(new T.SphereGeometry(rr, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xe2b878, { flatShading: false })); dune.scale.set(1.6, 0.35, 1); dune.rotation.y = rand() * 6; dune.position.set(x, groundHeight(x, z) - 1, z); world.add(dune); }
    surroundings("dune");
  }

  // ================= FEY PATHS: boost-gated shortcuts (rune gate at each end, themed path between) =================
  const PATH_STYLE = {
    wildwood: { ground: ["#4a3a22", "#3f6a2a"], edge: 0x7a5a32, light: 0xb8ff7a, lightBody: 0xf2e6c8, rune: 0x9fff6a },
    sky: { ground: ["#d8d2c6", "#6fd8ff"], edge: 0xd8a63a, light: 0x8ff0ff, lightBody: 0x9a9488, rune: 0x6fe0ff, bridge: true },
    ember: { ground: ["#1e1616", "#ff6a1a"], edge: 0x2a1e1c, light: 0xff7a2a, lightBody: 0x2a2020, rune: 0xff8a3a },
    frost: { ground: ["#e8f2f6", "#8fd8f0"], edge: 0xbfe6f2, light: 0x9ffff0, lightBody: 0x9fd8f0, rune: 0x8ff0ef },
    glimmer: { ground: ["#2a2346", "#d36bff"], edge: 0x6a5a8a, light: 0xff7ad8, lightBody: 0xe8e0f2, rune: 0xd36bff },
    dune: { ground: ["#c89a5a", "#ffcc3d"], edge: 0xb8885a, light: 0xffb04a, lightBody: 0x8a6a3a, rune: 0xffcc3d },
  }[id] || { ground: ["#4a3a22", "#e9b84a"], edge: 0x7a5a32, light: 0xffd27a, lightBody: 0xf2e6c8, rune: 0xe9b84a };
  (SHORTCUTS[id] || []).forEach((sc, i) => {
    const N = 70, pts = Array.from({ length: N + 1 }, (_, k) => shortcutPoint(id, i, k / N));
    zones.push({ pts: pts.filter((_, k) => k % 3 === 0).map(({ x, y, z }) => ({ x, y: y - 0.25, z })), half: 7, flatten: true }); // ground sits just under the path
    const tex = canvasTex(128, 256, (x, w, h) => {
      x.fillStyle = PATH_STYLE.ground[0]; x.fillRect(0, 0, w, h);
      x.strokeStyle = PATH_STYLE.ground[1]; x.lineWidth = 3; x.globalAlpha = 0.65;
      for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(w / 2, k * 40 + 6); x.lineTo(w / 2 + 14, k * 40 + 20); x.lineTo(w / 2, k * 40 + 34); x.lineTo(w / 2 - 14, k * 40 + 20); x.closePath(); x.stroke(); }
      x.globalAlpha = 1; speckle(x, w, h, 900, 0.25);
    });
    tex.repeat.set(1, 1);
    const pos = [], uv = [], idx = [], half = 4.6; // wider: more room to wiggle
    pts.forEach((q, k) => {
      const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw);
      for (const s of [-1, 1]) { pos.push(q.x + nx * s * half, q.y + 0.06, q.z + nz * s * half); uv.push(s < 0 ? 0 : 1, k / 6); }
      if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const path = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: PATH_STYLE.rune, emissiveIntensity: 0.12, side: T.DoubleSide })); path.receiveShadow = true; world.add(path);
    if (PATH_STYLE.bridge) { // Skyfall: a floating rune bridge with an underside
      const under = new T.Mesh(g.clone(), std(0x9a9488, { side: T.DoubleSide })); under.position.y = -1.4; world.add(under);
      boxesOnPath(pts, 3, 0.25, 1.2, std(0xd8a63a, { metalness: 0.6, roughness: 0.35 }));
    }
    // lights along both edges
    const lightBody = std(PATH_STYLE.lightBody), glowMat = new T.MeshStandardMaterial({ color: PATH_STYLE.light, emissive: PATH_STYLE.light, emissiveIntensity: 1.5, flatShading: true });
    pts.forEach((q, k) => {
      if (k % 9 !== 4) return; // fewer lanterns
      const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw);
      for (const s of [-1, 1]) {
        const x0 = q.x + nx * s * (half - 0.35), z0 = q.z + nz * s * (half - 0.35); // standing ON the path edge, never floating beside it
        if (id === "wildwood" || id === "glimmer") { const stem = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 0.7, 6), lightBody); stem.position.set(x0, q.y + 0.35, z0); const cap = new T.Mesh(new T.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowMat); cap.position.set(x0, q.y + 0.68, z0); world.add(stem, cap); }
        else { const post = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, 1.3, 6), lightBody); post.position.set(x0, q.y + 0.65, z0); const orb = new T.Mesh(new T.OctahedronGeometry(0.3), glowMat); orb.position.set(x0, q.y + 1.5, z0); world.add(post, orb); orb.userData.dynamic = true; anims.push((t) => (orb.rotation.y = t + k)); }
      }
    });
    // chevrons painted on the road edge for the last 45 m before the gate, glowing in the path's colour
    { const g0 = shortcutGeom(id, i), chevMat = new T.MeshBasicMaterial({ color: PATH_STYLE.rune, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false });
      for (let k = 1; k <= 6; k++) { const q = basis(g0.s0 - k * 7.5, id), w = 6.5 - 1.6, chev = new T.Mesh(new T.ConeGeometry(1.1, 1.6, 3), chevMat); chev.rotation.set(-Math.PI / 2, 0, 0); chev.position.set(q.x + q.nx * g0.side * w, q.y + 0.08, q.z + q.nz * g0.side * w); chev.rotation.z = -Math.atan2(q.tx, q.tz) + Math.PI; chev.scale.z = 0.2; world.add(chev); anims.push((t) => (chev.material.opacity = 0.45 + Math.max(0, Math.sin(t * 6 - k)) * 0.5)); } }
    // rune gates at both ends
    for (const k of [0, N]) {
      const q = pts[k], gate = new T.Group(); gate.position.set(q.x, q.y, q.z); gate.rotation.y = q.yaw; world.add(gate);
      const stone = std(PATH_STYLE.edge);
      for (const s of [-1, 1]) { const pil = new T.Mesh(new T.BoxGeometry(1, 6, 1), stone); pil.position.set(s * 4, 3, 0); pil.castShadow = true; gate.add(pil); }
      const arch = new T.Mesh(new T.TorusGeometry(4, 0.32, 8, 28, Math.PI), new T.MeshStandardMaterial({ color: PATH_STYLE.rune, emissive: PATH_STYLE.rune, emissiveIntensity: 1.4 })); arch.position.y = 5.6; arch.scale.y = 0.55; gate.add(arch);
      if (k === 0) {
        const sign = new T.Mesh(new T.PlaneGeometry(4.2, 1.1), new T.MeshBasicMaterial({ side: T.DoubleSide, map: canvasTex(256, 64, (x, w, h) => { x.fillStyle = "#2a1a10"; x.fillRect(0, 0, w, h); x.fillStyle = "#" + new T.Color(PATH_STYLE.rune).getHexString(); x.font = "bold 26px Georgia"; x.textAlign = "center"; x.fillText(sc.name.toUpperCase(), w / 2, 28); x.font = "18px Georgia"; x.fillStyle = "#f2e6c8"; x.fillText("boost to enter", w / 2, 52); }) }));
        sign.position.set(0, 7.2, 0); gate.add(sign);
      }
      const veil = new T.Mesh(new T.PlaneGeometry(7, 5.4), new T.MeshBasicMaterial({ color: PATH_STYLE.rune, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); veil.position.y = 2.7; gate.add(veil);
      anims.push((t) => { veil.material.opacity = 0.08 + Math.sin(t * 2.5 + k) * 0.05; });
    }
  });
  function boxesOnPath(pts, every, w, h, material) {
    pts.forEach((q, k) => { if (k % every) return; const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw); for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(w, h, w), material); b.position.set(q.x + nx * s * 3.5, q.y + h / 2, q.z + nz * s * 3.5); world.add(b); } });
  }
  const pathPoints = (SHORTCUTS[id] || []).map((_, i) => Array.from({ length: 41 }, (_, k) => shortcutPoint(id, i, k / 40)));

  function inZone(x, z) { return zones.some((zn) => zn.pts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < zn.half * zn.half)); } // hoisted: set pieces query it while building
  return { zones, inZone, pathPoints, lights, update(t) { for (const a of anims) a(t); } };
}
