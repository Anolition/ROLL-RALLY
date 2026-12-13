// Roll & Rally 0.11 — set pieces you ride *through*, anchored to stretches of each track (fractions of a lap),
// plus a ring of tall terrain so every course feels enclosed and vertical.
// Visual only: the racing line is unchanged. All objects go into `world`, which the scene disposes per course.
import * as T from "./vendor/three.module.js";
import { basis, roadClearance, SHORTCUTS, shortcutPoint, shortcutGeom, widthAt } from "./core.js";
import { glow, lumpNoise } from "./world.js";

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
  rock: () => canvasTex(256, 256, (x, w, h) => { // cave rock: broad mottled plates, cracks, damp moss
    x.fillStyle = "#4e4840"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const v = 62 + Math.random() * 38, cx = Math.random() * w, cy = Math.random() * h, r = 14 + Math.random() * 30; x.fillStyle = `rgba(${v},${v - 6},${v - 14},.55)`; x.beginPath(); x.ellipse(cx, cy, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, 7); x.fill(); }
    x.strokeStyle = "rgba(20,16,12,.55)"; x.lineWidth = 2; for (let i = 0; i < 18; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (Math.random() - 0.5) * 50; py += Math.random() * 40; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(70,${110 + Math.random() * 40},50,${0.25 + Math.random() * 0.3})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 22, 4 + Math.random() * 8, 0, 0, 7); x.fill(); }
    speckle(x, w, h, 1600, 0.2);
  }),
  bark: () => canvasTex(256, 256, (x, w, h) => { // deep furrowed bark; furrows run along the trunk (v)
    x.fillStyle = "#3a2a1c"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const cx = (i / 22) * w + Math.random() * 6, bw = 6 + Math.random() * 8, v = 80 + Math.random() * 30; x.fillStyle = `rgb(${v},${v * 0.72},${v * 0.48})`; x.beginPath(); x.moveTo(cx, 0); for (let y = 0; y <= h; y += 16) x.lineTo(cx + Math.sin(y * 0.05 + i) * 4, y); for (let y = h; y >= 0; y -= 16) x.lineTo(cx + bw + Math.sin(y * 0.05 + i) * 4, y); x.fill(); }
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(80,${120 + Math.random() * 50},50,${0.2 + Math.random() * 0.35})`; x.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 6 + Math.random() * 30); }
    speckle(x, w, h, 1400, 0.25);
  }),
  rot: () => canvasTex(256, 256, (x, w, h) => { // the rotted heartwood inside: fibrous, punky orange-brown, pale fungus
    x.fillStyle = "#6a4426"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = 90 + Math.random() * 60; x.strokeStyle = `rgba(${v},${v * 0.62},${v * 0.36},.5)`; x.lineWidth = 1 + Math.random() * 3; const px = Math.random() * w; x.beginPath(); x.moveTo(px, Math.random() * h); x.lineTo(px + (Math.random() - 0.5) * 6, Math.random() * h); x.stroke(); }
    for (let i = 0; i < 16; i++) { x.fillStyle = "rgba(30,18,10,.45)"; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 24, 16 + Math.random() * 40, 0, 0, 7); x.fill(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(230,220,190,${0.3 + Math.random() * 0.4})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 0, 7); x.fill(); }
  }),
  endgrain: () => canvasTex(256, 64, (x, w, h) => { // a cut log end: growth rings
    x.fillStyle = "#b8864e"; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4 + Math.random() * 3) { x.fillStyle = `rgba(90,52,24,${0.35 + Math.random() * 0.3})`; x.fillRect(0, y, w, 1.5); }
    speckle(x, w, h, 600, 0.25);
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
  // Ground-planted pieces: once the terrain is finally shaped, the scene moves these by (real ground at x,z − base).
  const snaps = [], snap = (objs, x, z, base, sink, r = 0) => { snaps.push({ objs: [].concat(objs), x, z, base, sink, r }); return objs; };
  const place = (o, p, side = 0, off = 0, dy = 0) => { o.position.set(p.x + p.nx * side * off, p.y + dy, p.z + p.nz * side * off); o.rotation.y = yaw(p); world.add(o); return o; };
  const samples = (f0, f1, step = 3) => { const out = [], n = Math.max(2, Math.ceil(((f1 - f0) * L) / step)); for (let i = 0; i <= n; i++) out.push(at(f0 + ((f1 - f0) * i) / n)); return out; };
  const mats = {};
  const mat = (k, make) => (mats[k] ||= make());

  // Road overlay: a new surface over a stretch of the base road (2 cm above it).
  function surface(f0, f1, material, half = 6.6, uvLen = 10, uRepeat = 1) {
    const pts = samples(f0, f1, 2), pos = [], uv = [], idx = [];
    let s = 0;
    pts.forEach((p, i) => {
      if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      for (const side of [-1, 1]) { pos.push(p.x + p.nx * side * half, p.y + 0.04, p.z + p.nz * side * half); uv.push(side < 0 ? 0 : uRepeat, s / uvLen); }
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } // wound to face up (these overlays used to face down and never drew)
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.receiveShadow = true; world.add(m); return m;
  }
  // Arched shell over the road (tunnels, caves, halls). Rings from left ground over the top to right ground.
  function shell(f0, f1, { radius = 11, height = 11, material, jitter = 0, step = 2.5, k = 14, thickness = 0, smooth = false, uvScale = 4 }) {
    const pts = samples(f0, f1, step), pos = [], uv = [], idx = [], rings = [], sd = rand() * 100, arc = (Math.PI * (radius + height)) / 2;
    let dist = 0;
    pts.forEach((p, i) => {
      if (i) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      const ring = [];
      for (let j = 0; j <= k; j++) {
        const a = -0.12 + (j / k) * (Math.PI + 0.24);
        // smooth: rock that bulges in broad lumps (no spikes); otherwise the old per-vertex scatter
        const jx = !jitter ? 0 : smooth ? lumpNoise(i * 0.45, j * 0.8, dist * 0.05, sd) * jitter : (rand() - 0.5) * jitter, jy = !jitter ? 0 : smooth ? lumpNoise(j * 0.7, i * 0.35, 1, sd + 5) * jitter : (rand() - 0.5) * jitter;
        const lat = Math.cos(a) * (radius + jx), up = Math.sin(a) * (height + jy), v = [p.x + p.nx * lat, p.y - 0.6 + up, p.z + p.nz * lat];
        pos.push(...v); ring.push(v); uv.push(((j / k) * arc) / uvScale, dist / uvScale);
        if (i && j < k) { const a0 = (i - 1) * (k + 1) + j, b0 = i * (k + 1) + j; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
      }
      rings.push(ring);
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; world.add(m);
    return { mesh: m, pts, rings };
  }
  // The face that closes the gap between an inner and an outer shell at one end (cave mouths, a log's cut end).
  function rim(inner, outer, end, material) {
    const a = end ? inner.rings.at(-1) : inner.rings[0], b = end ? outer.rings.at(-1) : outer.rings[0], pos = [], uv = [], idx = [], n = Math.min(a.length, b.length);
    for (let j = 0; j < n; j++) {
      const o = b[Math.round((j / (n - 1)) * (b.length - 1))];
      pos.push(...a[j], ...o); uv.push(j / 3, 0, j / 3, 1);
      if (j) { const q = (j - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; world.add(m); return m;
  }
  // Instanced boxes along a stretch (walls, merlons, balustrades).
  function boxesAlong(f0, f1, step, size, offset, sides, material, dy = 0, filter, skipAt) {
    const pts = samples(f0, f1, step).filter((p, i) => !filter || filter(i, p)), inst = new T.InstancedMesh(new T.BoxGeometry(...size), material, pts.length * sides.length), d = new T.Object3D();
    let n = 0;
    for (const p of pts) for (const side of sides) { const x = p.x + p.nx * side * offset, z = p.z + p.nz * side * offset; if (skipAt && skipAt(x, z)) continue; d.position.set(x, p.y + dy, z); d.rotation.set(0, yaw(p), 0); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix); }
    inst.count = n;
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
  function rockBlob(r, material, squash = 1) { const g = new T.DodecahedronGeometry(r, 1), a = g.attributes.position, sd = rand() * 100; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / r, y = a.getY(i) / r, z = a.getZ(i) / r, k = 1 + lumpNoise(x * 2.2, y * 2.2, z * 2.2, sd) * 0.22; a.setXYZ(i, a.getX(i) * k, a.getY(i) * squash * k, a.getZ(i) * k); } g.computeVertexNormals(); /* one solid lump, never loose triangles */ const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; }
  function gatehouse(f, { stone, roof, banner, width = 11, height = 15, towerR = 3.6 }) {
    const p = at(f), g = new T.Group(); place(g, p);
    for (const s of [-1, 1]) {
      const tw = new T.Mesh(new T.CylinderGeometry(towerR, towerR * 1.1, height, 12), stone); tw.position.set(s * width, height / 2 - 0.6, 0); tw.castShadow = true; g.add(tw);
      const plinth = new T.Mesh(new T.CylinderGeometry(towerR * 1.12, towerR * 1.3, 14, 12), stone); plinth.position.set(s * width, -7.4, 0); g.add(plinth); // footings down into the ground, so towers never float over a dip
      const rf = new T.Mesh(new T.ConeGeometry(towerR * 1.35, 7, 12), roof); rf.position.set(s * width, height + 3, 0); rf.castShadow = true; g.add(rf);
      for (let k = 0; k < 8; k++) { const mer = new T.Mesh(new T.BoxGeometry(1, 1.2, 1), stone); const a = (k / 8) * Math.PI * 2; mer.position.set(s * width + Math.cos(a) * towerR, height + 0.2, Math.sin(a) * towerR); g.add(mer); }
      if (banner) { const b = new T.Mesh(new T.PlaneGeometry(2.4, 6), banner); b.position.set(s * width - s * towerR * 0.2, height - 5, towerR + 0.05); g.add(b); }
    }
    const lintel = new T.Mesh(new T.BoxGeometry(width * 2, 4.2, 4.5), stone); lintel.position.y = 10.4; lintel.castShadow = true; g.add(lintel);
    const arch = new T.Mesh(new T.TorusGeometry(width - towerR, 1.2, 8, 24, Math.PI), stone); arch.position.y = 8.3 - (width - towerR) * 0.55; arch.scale.y = 0.55; g.add(arch);
    { const r = width - towerR, jh = arch.position.y; for (const s of [-1, 1]) { const jamb = new T.Mesh(new T.BoxGeometry(2.2, jh + 3, 4.5), stone); jamb.position.set(s * (r + 0.4), (jh - 3) / 2, 0); jamb.castShadow = true; g.add(jamb); const cap = new T.Mesh(new T.BoxGeometry(2.8, 0.6, 5), stone); cap.position.set(s * (r + 0.4), jh, 0); g.add(cap); } } // the arch springs from solid jambs, tied into the towers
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
  // A floating island: a craggy earth-and-rock underside, a grassy top with a tree or a ruin, vines trailing beneath.
  let skyMats = null, avgY = null;
  function skyIsle(x, z, r) {
    skyMats ||= { rock: std(0x8a735a), dark: std(0x5e4e3e), grass: std(0x6a9a5a), leaf: std(0x4f8a5a), trunk: std(0x6a4a2e), vine: std(0x3f6a3a), stone: std(0xd8d2c6) };
    avgY ??= samples(0, 1, 40).reduce((a, p) => a + p.y, 0) / samples(0, 1, 40).length;
    const g = new T.Group(), depth = r * (1.3 + rand() * 0.9), top = avgY + (rand() - 0.35) * 70; g.position.set(x, top, z); world.add(g); // static, so it folds into a few draw calls
    const under = rockBlob(r, skyMats.rock, 1); { const a = under.geometry.attributes.position; for (let k = 0; k < a.count; k++) if (a.getY(k) > 0) a.setY(k, 0); under.geometry.computeVertexNormals(); } // flat-topped, so it never pokes up through the grass
    under.scale.set(1, depth / r, 1); under.position.y = -0.4; g.add(under);
    const tip = new T.Mesh(new T.ConeGeometry(r * 0.55, depth * 0.9, 7), skyMats.dark); tip.rotation.x = Math.PI; tip.position.y = -depth * 1.15; g.add(tip);
    const cap = new T.Mesh(new T.CylinderGeometry(r * 1.3, r * 1.24, 2.4, 12), skyMats.grass); cap.position.y = 0.2; g.add(cap);
    if (rand() > 0.45) for (let k = 0; k < 1 + Math.floor(rand() * 3); k++) { const tx = (rand() - 0.5) * r, tz = (rand() - 0.5) * r, h = 4 + rand() * 4; const tr = new T.Mesh(new T.CylinderGeometry(0.3, 0.45, h, 6), skyMats.trunk); tr.position.set(tx, 1.4 + h / 2, tz); const lf = new T.Mesh(new T.ConeGeometry(2 + rand(), h * 1.1, 7), skyMats.leaf); lf.position.set(tx, 1.4 + h * 1.15, tz); g.add(tr, lf); }
    else for (let k = 0; k < 3; k++) { const h = 2 + rand() * 5, col = new T.Mesh(new T.CylinderGeometry(0.55, 0.65, h, 8), skyMats.stone); col.position.set((k - 1) * r * 0.4, 1.4 + h / 2, (rand() - 0.5) * r * 0.5); g.add(col); }
    for (let k = 0; k < 5; k++) { const a = rand() * Math.PI * 2, len = 3 + rand() * 6, v = new T.Mesh(new T.ConeGeometry(0.25, len, 4), skyMats.vine); v.rotation.x = Math.PI; v.position.set(Math.cos(a) * r * 0.9, -1 - len / 2, Math.sin(a) * r * 0.9); g.add(v); }
  }
  function surroundings(style) {
    const b = config.mapBounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, R = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    const rock = { wild: std(0x5a5246), ember: std(0x2a2020), frost: std(0x6f7f8c), sky: std(0x8a8478), fey: std(0xd8d0e8, { flatShading: false }), dune: std(0xc88e52) }[style];
    const cap = { wild: std(0x3f6a34), ember: std(0x3a1a12, { emissive: 0x401004 }), frost: std(0xf4f8fb), sky: std(0x5c8a5a), dune: std(0xe0b07a) }[style];
    let placed = 0;
    const fey = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 31 }, (_, k) => shortcutPoint(id, i, k / 30)));
    for (let tries = 0; tries < 900 && placed < 46; tries++) {
      const a = rand() * Math.PI * 2, d = R * (0.35 + rand() * 1.05), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const clear = roadClearance(x, z, id, 0);
      if (clear < (style === "sky" ? 28 : style === "fey" ? 48 : 34)) continue; // fey caps are wide: keep them off the road
      if (fey.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (style === "fey" ? 46 : 40) ** 2)) continue; // and off the Fey Paths: no riding through a mountain
      const h = (style === "sky" ? 150 : 45) + rand() * (style === "ember" ? 70 : 95) * Math.min(1, clear / 70), r = 9 + rand() * 16;
      if (style === "sky") { skyIsle(x, z, r); placed++; continue; } // floating islands, not pillars rising out of the cloud sea
      const y0 = groundHeight(x, z) - 2, kids0 = world.children.length;
      const geo = style === "ember" ? new T.CylinderGeometry(r * 0.55, r * 0.75, h, 6, 4) : new T.CylinderGeometry(r * (style === "frost" ? 0.15 : 0.45), r, h, 9, 6);
      const ap = geo.attributes.position;
      const sd = rand() * 100; for (let i = 0; i < ap.count; i++) { const a = Math.atan2(ap.getZ(i), ap.getX(i)), yy = ap.getY(i) / h, k = 1 + Math.sin(a * 3 + sd) * 0.12 + Math.sin(a * 7 + yy * 4 + sd * 1.7) * 0.06; ap.setX(i, ap.getX(i) * k); ap.setZ(i, ap.getZ(i) * k); } // keyed on angle, so the seam stays closed (no sky line through the peak)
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
      else if (style === "frost" || style === "wild") {
        // the cap is a sleeve fitted to the peak (wider than the rock's widest bump), so no rock ever pokes through the snow or grass
        const rTop = r * (style === "frost" ? 0.15 : 0.45), c = style === "frost" ? 0.32 : 0.16, rBase = rTop + (r - rTop) * c, K = 1.24;
        const sleeve = new T.Mesh(new T.CylinderGeometry(rTop * K, rBase * K, h * c, 9), cap); sleeve.position.set(x, y0 + h * (1 - c / 2) + 0.05, z); sleeve.rotation.y = m.rotation.y; world.add(sleeve);
        const tip = style === "frost" ? new T.Mesh(new T.ConeGeometry(rTop * K, h * 0.07, 9), cap) : new T.Mesh(new T.SphereGeometry(rTop * K, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), cap);
        tip.position.set(x, y0 + h + (style === "frost" ? h * 0.035 : 0), z); if (style === "wild") tip.scale.y = 0.35; tip.rotation.y = m.rotation.y; world.add(tip);
      }
      else if (style === "ember" && rand() > 0.6) { const c = new T.Mesh(new T.CylinderGeometry(r * 0.5, r * 0.5, 1.2, 6), cap); c.position.set(x, y0 + h + 0.6, z); world.add(c); }
      if (style !== "sky") snap(world.children.slice(kids0), x, z, y0 + 2, -3, r); // seated on the lowest ground under the whole footprint
      placed++;
    }
  }

  // ================= LANTERNWOOD: the keep you ride through, and a waterfall grotto =================
  if (id === "wildwood") {
    const stone = mat("stone", () => new T.MeshStandardMaterial({ map: TEX.stone(), roughness: 0.95 })), roof = std(0x3a5d62), flags = banner("#7a1d24", "✦");
    const K0 = 0.035, K1 = 0.135;
    keepOut(K0 - 0.012, K1 + 0.012, 17);
    surface(K0, K1, new T.MeshStandardMaterial({ map: TEX.flag(), roughness: 0.95 }), 6.6, 2.4, 5.5); // small cobbles: ~0.7 m stones
    boxesAlong(K0 + 0.004, K1 - 0.004, 3.2, [3.6, 21, 2], 10.6, [-1, 1], stone, -2.1); // walls run 12 m into the ground: no gaps under them where the land dips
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
    // Waterfall grotto: a cliff on the outside of the bend and a solid rock hill you ride through, with a curtain at its mouth.
    const W = 0.278, wp = at(W), side = 1, rockM = std(0x5a5246);
    keepOut(W - 0.03, W + 0.03, 19); keepOutPoint(wp.x + wp.nx * side * 42, wp.z + wp.nz * side * 42, 30);
    const cliff = rockBlob(20, rockM, 1.9); cliff.position.set(wp.x + wp.nx * side * 44, wp.y + 22, wp.z + wp.nz * side * 44); world.add(cliff);
    const caveMat = new T.MeshStandardMaterial({ map: TEX.rock(), roughness: 0.95, side: T.DoubleSide, flatShading: true });
    const c0 = W - 0.014, c1 = W + 0.014;
    const cin = shell(c0, c1, { radius: 11, height: 10.5, material: caveMat, jitter: 1.3, step: 2, k: 16, smooth: true });
    const cout = shell(c0, c1, { radius: 16, height: 15.5, material: caveMat, jitter: 2.4, step: 2, k: 16, smooth: true });
    rim(cin, cout, 0, caveMat); rim(cin, cout, 1, caveMat); // solid mouths: the hill has thickness, no paper-thin edges
    const moss = std(0x4a6e34);
    cout.pts.forEach((p, i) => {
      if (i % 3) return;
      const r = 3.5 + rand() * 3, top = rockBlob(r, rockM, 0.6); top.position.set(p.x + p.nx * (rand() - 0.5) * 12, p.y - 0.6 + 15 - r * 0.25, p.z + p.nz * (rand() - 0.5) * 12); world.add(top);
      const cap = rockBlob(r * 1.4, moss, 0.25); cap.position.set(p.x + p.nx * (rand() - 0.5) * 8, p.y - 0.6 + 15.3, p.z + p.nz * (rand() - 0.5) * 8); world.add(cap);
      for (const sd of [-1, 1]) { const fr = 3 + rand() * 3, foot = rockBlob(fr, rockM, 0.8); foot.position.set(p.x + p.nx * sd * (16 + fr * 0.3), p.y - 0.6 + fr * 0.35, p.z + p.nz * sd * (16 + fr * 0.3)); world.add(foot); } // bedded into the ground at the hill's feet
    });
    // stalactites inside, and a ring of boulders framing each mouth
    for (let k = 0; k < 18; k++) { const q = at(c0 + 0.002 + rand() * (c1 - c0 - 0.004)), lat = (rand() - 0.5) * 12, dr = new T.Mesh(new T.ConeGeometry(0.35 + rand() * 0.4, 1.4 + rand() * 1.8, 6), caveMat); dr.rotation.x = Math.PI; const up = Math.sqrt(Math.max(0, 1 - (lat / 11) ** 2)) * 10.5; dr.position.set(q.x + q.nx * lat, q.y - 0.6 + up - 0.6, q.z + q.nz * lat); world.add(dr); }
    for (const f of [c0, c1]) { const q = at(f); for (let j = 1; j < 8; j++) { const a = (j / 8) * Math.PI, br = 2 + rand() * 1.6, b = rockBlob(br, rockM, 0.9); b.position.set(q.x + q.nx * Math.cos(a) * 13.5, q.y - 0.6 + Math.sin(a) * 13, q.z + q.nz * Math.cos(a) * 13.5); world.add(b); } }
    light(at(W), 0x9fd8ff, 26, 26, 5);
    curtain(c0 + 0.0015, 24, 11, -0.4, 0xdff4ff, 0.7);
    curtain(W + 0.003, 26, 46, -12, 0xdff4ff, 0.55, false).position.add(new T.Vector3(wp.nx * side * 30, 0, wp.nz * side * 30));
    const pool = new T.Mesh(new T.CircleGeometry(13, 24), new T.MeshStandardMaterial({ color: 0x4a8ab0, metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(wp.x + wp.nx * side * 30, wp.y - 1.2, wp.z + wp.nz * side * 30); keepOutPoint(pool.position.x, pool.position.z, 12, pool.position.y); world.add(pool);
    mist({ x: wp.x, y: wp.y, z: wp.z }, 22, 12);
    mist({ x: wp.x + wp.nx * side * 30, y: wp.y - 1, z: wp.z + wp.nz * side * 30 }, 18, 16);
    // Fallen Giant: a colossal trunk lying along the road, rotted hollow, that you ride straight through.
    // Bark outside, punky heartwood inside, growth rings on the cut faces, roots splayed at one end and a splintered break at the other.
    {
      const TF = 0.64, dl = 27 / L, L0 = TF - dl, L1 = TF + dl;
      keepOut(L0 - 0.014, L1 + 0.014, 16);
      const barkM = new T.MeshStandardMaterial({ map: TEX.bark(), roughness: 1, side: T.DoubleSide, flatShading: true });
      const rotM = new T.MeshStandardMaterial({ map: TEX.rot(), roughness: 1, side: T.DoubleSide, flatShading: true });
      const grainM = new T.MeshStandardMaterial({ map: TEX.endgrain(), roughness: 0.9, side: T.DoubleSide });
      const lin = shell(L0, L1, { radius: 8.8, height: 9.6, material: rotM, jitter: 0.45, step: 2, k: 20, smooth: true, uvScale: 5 });
      const lout = shell(L0, L1, { radius: 10.6, height: 11.4, material: barkM, jitter: 0.3, step: 2, k: 20, smooth: true, uvScale: 6 });
      rim(lin, lout, 0, grainM); rim(lin, lout, 1, grainM);
      const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
      const rod = (a, b, r0, r1, mat) => { const d = new T.Vector3().subVectors(b, a), o = new T.Mesh(new T.CylinderGeometry(r1, r0, d.length(), 7), mat); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); o.castShadow = true; world.add(o); return o; };
      const ringPt = (ring, j) => V(...ring[j]);
      // roots splayed out of the near end, gripping the ground
      { const p = lout.pts[0], ring = lout.rings[0]; for (let j = 1; j < 20; j += 2) { const a = ringPt(ring, j), out = V(a.x - p.x, 0, a.z - p.z).normalize(), lat = Math.sign(out.x * p.nx + out.z * p.nz) || 1, foot = V(a.x + out.x * (5 + rand() * 3) - p.tx * (3 + rand() * 4), p.y - 0.8, a.z + out.z * (5 + rand() * 3) - p.tz * (3 + rand() * 4)); if (Math.abs(a.x - p.x) + Math.abs(a.z - p.z) < 3 && a.y > p.y + 6) foot.y = p.y + 2; rod(a, foot, 1.1, 0.35, barkM); } }
      // a jagged, splintered break at the far end
      { const p = lout.pts.at(-1), rings = [lout.rings.at(-1), lin.rings.at(-1)]; for (const ring of rings) for (let j = 1; j < ring.length - 1; j++) { if (rand() < 0.55) continue; const a = ringPt(ring, j), len = 0.7 + rand() * 1.8, tip = V(a.x + p.tx * len, a.y + (rand() - 0.5) * 0.5, a.z + p.tz * len); rod(a, tip, 0.32, 0.03, ring === rings[0] ? barkM : grainM); } }
      // moss along the top, shelf fungus on the flanks, broken branch stubs
      const mossM = std(0x4f7a38), fungus = std(0xd8b878), glowCap = new T.MeshStandardMaterial({ color: 0xb8ff7a, emissive: 0x7aff4a, emissiveIntensity: 1.3 });
      lout.pts.forEach((p, i) => {
        const top = ringPt(lout.rings[i], 10);
        if (i % 2 === 0) { const mb = rockBlob(2 + rand() * 1.5, mossM, 0.3); mb.position.set(top.x + p.nx * (rand() - 0.5) * 5, top.y - 0.2, top.z + p.nz * (rand() - 0.5) * 5); world.add(mb); }
        if (i % 4 === 1) for (const j of [4, 16]) { const f = ringPt(lout.rings[i], j + Math.floor(rand() * 2)), sh = new T.Mesh(new T.CylinderGeometry(0.9 + rand() * 0.6, 0.9 + rand() * 0.6, 0.22, 12, 1, false, 0, Math.PI), fungus); sh.position.copy(f); sh.rotation.y = Math.atan2(p.tx, p.tz) + (j < 10 ? Math.PI / 2 : -Math.PI / 2); world.add(sh); }
        if (i === 6 || i === 15) { const b = ringPt(lout.rings[i], 8 + (i % 3)); rod(b, V(b.x + p.nx * 3 - p.tx * 2, b.y + 5, b.z + p.nz * 3 - p.tz * 2), 1.0, 0.6, barkM); }
        // glowing mushrooms along both inner bases light the way through
        if (i % 3 === 0) for (const j of [1, 19]) { const q = ringPt(lin.rings[i], j), stem = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 0.6, 6), fungus), cap = new T.Mesh(new T.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowCap); stem.position.set(q.x, Math.max(q.y, p.y - 0.3) + 0.3, q.z); cap.position.set(q.x, Math.max(q.y, p.y - 0.3) + 0.6, q.z); world.add(stem, cap); }
      });
      // hanging moss strands from the rotted ceiling
      const strandM = new T.MeshStandardMaterial({ color: 0x6a9a4a, side: T.DoubleSide, roughness: 1 });
      for (let k = 0; k < 26; k++) { const i = 1 + Math.floor(rand() * (lin.pts.length - 2)), j = 7 + Math.floor(rand() * 7), q = ringPt(lin.rings[i], j), p = lin.pts[i], h = 1.2 + rand() * 2.2, st = new T.Mesh(new T.PlaneGeometry(0.5, h), strandM); st.position.set(q.x, q.y - h / 2, q.z); st.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI / 2; world.add(st); }
      light(at(TF), 0xa8ff7a, 34, 30, 5);
    }
    // Old Mill Bridge: big windmills on the slopes either side, sails turning, hay bales and stacks round their feet.
    {
      const white = std(0xe8e0cc), roofM = std(0x5a3a2a), wood = std(0x6b4e36), sailM = new T.MeshStandardMaterial({ color: 0xf2e8d0, roughness: 0.9, side: T.DoubleSide }), hay = std(0xd8b858), hayDark = std(0xc09a40);
      const spots = [[0.395, -1, 30], [0.43, 1, 34], [0.455, -1, 40], [0.47, 1, 27]];
      spots.forEach(([f, sd, off], n) => {
        const p = at(f), x = p.x + p.nx * sd * off, z = p.z + p.nz * sd * off;
        if (roadClearance(x, z, id, 4) < 3) return;
        keepOutPoint(x, z, 6); const base = groundHeight(x, z), mill = new T.Group(), sc = 1.25 + (n % 2) * 0.25; mill.position.set(x, base - 0.4, z); mill.rotation.y = Math.atan2(p.x - x, p.z - z) + (n % 2 ? 0.5 : -0.5); mill.scale.setScalar(sc);
        const body = new T.Mesh(new T.CylinderGeometry(2.4, 3.4, 12, 10), white); body.position.y = 6; mill.add(body);
        const band = new T.Mesh(new T.CylinderGeometry(2.55, 2.55, 0.4, 10), wood); band.position.y = 8.5; mill.add(band);
        const cap = new T.Mesh(new T.ConeGeometry(3.1, 3.6, 10), roofM); cap.position.y = 13.8; mill.add(cap);
        const door = new T.Mesh(new T.BoxGeometry(1.3, 2.3, 0.3), wood); door.position.set(0, 1.15, 3.25); mill.add(door);
        for (const wy of [5, 9.5]) { const win = new T.Mesh(new T.BoxGeometry(0.8, 1, 0.3), std(0x2a2018)); win.position.set(0, wy, 3.4 - (wy - 1) * 0.08); mill.add(win); }
        const hub = new T.Group(); hub.position.set(0, 11.2, 3.0); mill.add(hub); hub.userData.dynamic = true;
        hub.add(new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 0.8, 8).rotateX(Math.PI / 2), wood));
        for (let a = 0; a < 4; a++) {
          const arm = new T.Group(); arm.rotation.z = (a * Math.PI) / 2; hub.add(arm);
          const spar = new T.Mesh(new T.BoxGeometry(0.3, 9.5, 0.22), wood); spar.position.y = 4.9; arm.add(spar);
          const sail = new T.Mesh(new T.BoxGeometry(1.9, 7.2, 0.05), sailM); sail.position.set(1.15, 5.6, 0.08); arm.add(sail);
          for (let r = 0; r < 5; r++) { const rung = new T.Mesh(new T.BoxGeometry(2.1, 0.08, 0.12), wood); rung.position.set(1.1, 2.4 + r * 1.6, 0.12); arm.add(rung); }
        }
        mill.traverse((o) => { if (o.isMesh) o.castShadow = true; }); world.add(mill);
        anims.push((t) => (hub.rotation.z = t * (0.55 + n * 0.12)));
        snap(mill, x, z, base, -0.5, 3.4 * sc);
        // hay round the mill's feet: round bales lying on their sides, and two tall stacks
        for (let h = 0; h < 6; h++) {
          const a = n + h * 1.05, rr = 6 + (h % 3) * 1.6, hx = x + Math.cos(a) * rr * sc * 0.8, hz = z + Math.sin(a) * rr * sc * 0.8;
          if (roadClearance(hx, hz, id, 1.5) < 1.5) continue;
          const hb = groundHeight(hx, hz);
          if (h < 4) { const bale = new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 1.5, 14), h % 2 ? hay : hayDark); bale.rotation.set(0, a, Math.PI / 2); bale.position.set(hx, hb + 0.85, hz); world.add(bale); snap(bale, hx, hz, hb, -0.1); }
          else { const stack = new T.Mesh(new T.ConeGeometry(2.2, 3.6, 10), hay); stack.position.set(hx, hb + 1.7, hz); world.add(stack); const top = new T.Mesh(new T.ConeGeometry(0.5, 0.9, 6), hayDark); top.position.set(hx, hb + 3.7, hz); world.add(top); snap([stack, top], hx, hz, hb, -0.2); }
        }
      });
    }
    surroundings("wild");
  }

  // ================= SKYFALL: a sky road over a cloud sea =================
  if (id === "sky") {
    const marble = new T.MeshStandardMaterial({ map: TEX.marble(), color: 0xaaa49a, roughness: 0.7 }), /* toned down: full-white marble glared out the riders */ under = std(0x9a9488), rock = std(0x7a7066), grass = std(0x5c8a5a), gold = std(0xd8a63a, { metalness: 0.7, roughness: 0.3, flatShading: false });
    // The Skyglass Bridge (around the bridge feature) is all glass: no marble, no stone deck, no balustrade there.
    const BF = config.features.find((x) => x.type === "bridge")?.f ?? 0.56, G0 = BF - 0.05, G1 = BF + 0.05, inGlass = (f) => Math.abs(((f % 1) + 1) % 1 - BF) < 0.05;
    const feyPts = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 61 }, (_, k) => shortcutPoint(id, i, k / 60)));
    const nearFey = (x, z, r) => feyPts.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r);
    surface(0, G0, marble, 6.6, 6); surface(G1, 1, marble, 6.6, 6);
    // The stone deck: thick underside, plus balustrade posts and rails (with a gap wherever a Fey Path leaves or rejoins).
    for (const [f0, f1] of [[0, G0], [G1, 1]]) {
      const pts = samples(f0, f1, 3), pos = [], idx = [];
      pts.forEach((p, i) => {
        for (const [lat, dy] of [[-7.4, -0.05], [-7.4, -2.8], [7.4, -2.8], [7.4, -0.05]]) pos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat);
        if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const deck = new T.Mesh(g, mat("deck", () => new T.MeshStandardMaterial({ color: 0x9a9488, roughness: 0.9, side: T.DoubleSide, flatShading: true }))); deck.castShadow = deck.receiveShadow = true; world.add(deck);
      boxesAlong(f0, f1, 3, [0.5, 1.3, 0.5], 7.2, [-1, 1], under, 0.6, null, (x, z) => nearFey(x, z, 5.5));
      boxesAlong(f0, f1, 1.5, [1.6, 0.25, 0.5], 7.2, [-1, 1], gold, 1.3, null, (x, z) => nearFey(x, z, 5.5));
    }
    // Glass deck: an etched, see-through floor over the void, carried on gold ribs.
    {
      const tex = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "rgba(170,230,255,.28)"; x.fillRect(0, 0, w, h); x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); x.strokeStyle = "rgba(255,255,255,.3)"; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); });
      const pts = samples(G0, G1, 2), pos = [], uv = [], idx = [];
      let dist = 0;
      pts.forEach((p, i) => {
        if (i) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
        const w = widthAt(((G0 + ((G1 - G0) * i) / (pts.length - 1)) % 1) * L, id) + 0.7;
        for (const side of [-1, 1]) { pos.push(p.x + p.nx * side * w, p.y + 0.03, p.z + p.nz * side * w); uv.push(side < 0 ? 0 : w / 2.2, dist / 4.4); }
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        if (i % 3 === 0) { const rib = new T.Mesh(new T.BoxGeometry(w * 2, 0.18, 0.22), gold); rib.position.set(p.x, p.y - 0.12, p.z); rib.rotation.y = yaw(p); world.add(rib); }
      });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const glassFloor = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, color: 0xe8fbff, transparent: true, roughness: 0.05, metalness: 0.25, emissive: 0x2a7aa0, emissiveIntensity: 0.18, depthWrite: false, side: T.DoubleSide }));
      glassFloor.receiveShadow = true; glassFloor.renderOrder = 2; world.add(glassFloor);
      for (const side of [-1, 1]) { const edge = samples(G0, G1, 3); for (let i = 1; i < edge.length; i++) { const a = edge[i - 1], b = edge[i], wa = widthAt(((G0 + ((G1 - G0) * (i - 1)) / (edge.length - 1)) % 1) * L, id) + 0.7, wb = widthAt(((G0 + ((G1 - G0) * i) / (edge.length - 1)) % 1) * L, id) + 0.7, A = new T.Vector3(a.x + a.nx * side * wa, a.y - 0.12, a.z + a.nz * side * wa), B = new T.Vector3(b.x + b.nx * side * wb, b.y - 0.12, b.z + b.nz * side * wb), tube = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, A.distanceTo(B) + 0.1, 8), gold); tube.position.copy(A).add(B).multiplyScalar(0.5); tube.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); world.add(tube); } }
    }
    // Floating islands carrying the road, with ruins and trees on the wider ones. They sit under the lowest bit of road
    // they span (never poking up through it), and leave the glass bridge and the Fey Path clear.
    samples(0, 1, 70).forEach((p, i) => {
      const f = i / Math.max(2, Math.ceil(L / 70)), r = 12 + rand() * 6;
      if (inGlass(f) || inGlass(f + 0.012) || inGlass(f - 0.012) || nearFey(p.x, p.z, r + 10)) return;
      let low = p.y; for (let k = -6; k <= 6; k++) { const q = basis((((f * L + (k * r) / 6) % L) + L) % L, id); if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (r + 8) ** 2) low = Math.min(low, q.y); }
      const isle = new T.Group(); place(isle, p, 0, 0, -2.8); isle.position.y = low - 2.8;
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
    // columns all reach a stone ring beam; the dome sits on the ring and has an open oculus; the orrery turns inside, clear of the roof
    const RIM = 12.6;
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, lx = Math.cos(a) * 16, lz = Math.sin(a) * 16, th = yaw(op); if (roadClearance(op.x + lx * Math.cos(th) + lz * Math.sin(th), op.z - lx * Math.sin(th) + lz * Math.cos(th), id, 0) < 2.5) continue; /* never a column in the road */ const col = new T.Mesh(new T.CylinderGeometry(0.85, 1, RIM + 0.5, 12), under); col.position.set(Math.cos(a) * 16, RIM / 2 - 0.5, Math.sin(a) * 16); obs.add(col); for (const y of [0.1, RIM - 0.2]) { const cap = new T.Mesh(new T.BoxGeometry(2.4, 0.6, 2.4), under); cap.position.set(Math.cos(a) * 16, y, Math.sin(a) * 16); obs.add(cap); } }
    const ring = new T.Mesh(new T.TorusGeometry(16, 1.1, 8, 48), under); ring.rotation.x = Math.PI / 2; ring.position.y = RIM + 0.5; obs.add(ring);
    const domeR = 17.2, theta0 = 0.11 * Math.PI, theta1 = Math.asin(16 / domeR); // from the oculus down to where the shell meets the ring
    const dome = new T.Mesh(new T.SphereGeometry(domeR, 32, 12, 0, Math.PI * 2, theta0, theta1 - theta0), new T.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.8, side: T.DoubleSide, flatShading: true }));
    dome.position.y = RIM + 0.9 - domeR * Math.cos(theta1); obs.add(dome);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, rib = new T.Mesh(new T.TorusGeometry(domeR + 0.1, 0.22, 4, 16, theta1 - theta0), gold); rib.position.y = dome.position.y; rib.rotation.set(0, a, Math.PI / 2 - theta1); obs.add(rib); }
    const oc = new T.Mesh(new T.TorusGeometry(domeR * Math.sin(theta0), 0.45, 6, 24), gold); oc.rotation.x = Math.PI / 2; oc.position.y = dome.position.y + domeR * Math.cos(theta0); obs.add(oc);
    const orrery = new T.Group(); orrery.position.y = 11.5; obs.add(orrery);
    for (let k = 0; k < 4; k++) {
      const ring = new T.Group(); ring.rotation.set([0, 0.35, 0.5, 0.25][k], 0, [0.15, 0.3, -0.2, 0.1][k]); ring.userData.dynamic = true; orrery.add(ring);
      const rr = 3.4 + k * 1.7, tor = new T.Mesh(new T.TorusGeometry(rr, 0.16, 6, 48), gold); tor.rotation.x = Math.PI / 2; ring.add(tor);
      const planet = new T.Mesh(new T.SphereGeometry(0.6 + k * 0.22, 14, 10), std([0x65d6ff, 0xff8a42, 0xb8ff7a, 0xd36bff][k], { emissive: [0x2a6a8a, 0x8a3a10, 0x3a6a1a, 0x5a1a8a][k], flatShading: false })); planet.position.x = rr; ring.add(planet);
      anims.push((t) => (ring.rotation.y = t * (0.25 + k * 0.12)));
    }
    const axle = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, (dome.position.y + domeR * Math.cos(theta0)) - 11.5, 8), gold); axle.position.y = 11.5 + ((dome.position.y + domeR * Math.cos(theta0)) - 11.5) / 2; obs.add(axle); // hung from the oculus ring
    const sun = new T.Mesh(new T.SphereGeometry(1.6, 18, 14), new T.MeshBasicMaterial({ color: 0xffe08a })); orrery.add(sun);
    // Cloudspire Gate: two towering spires at the start.
    const sp0 = at(0.005);
    for (const s of [-1, 1]) { const sp = new T.Mesh(new T.ConeGeometry(4, 60, 8), under); place(sp, sp0, s, 13, 28); const tip = new T.Mesh(new T.OctahedronGeometry(2.4), new T.MeshBasicMaterial({ color: 0x9ff0ff })); place(tip, sp0, s, 13, 61); tip.userData.dynamic = true; anims.push((t) => (tip.rotation.y = t)); }
    // Stormcrown: a towering cumulonimbus parked over a stretch after the glass bridge. A dark, flat base you ride under,
    // a column boiling up into an anvil, rain sheeting down past the road, and lightning cracking out of the base.
    {
      const S0 = 0.645, S1 = 0.735, Sc = (S0 + S1) / 2, cp = at(Sc), baseY = cp.y + 30;
      const puffM = new T.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 1, emissive: 0xbfd8ff, emissiveIntensity: 0 });
      const puffs = [];
      for (let k = 0; k < 70; k++) { const q = at(S0 - 0.015 + rand() * (S1 - S0 + 0.03)), lat = (rand() - 0.5) * 110, sc = 12 + rand() * 12; puffs.push([q.x + q.nx * lat, baseY + 4 + rand() * 10, q.z + q.nz * lat, sc, sc * 0.55, sc]); } // the flat-bottomed base
      for (let k = 0; k < 55; k++) { const h = rand(), lat = (rand() - 0.5) * 70 * (1 - h * 0.4), along = (rand() - 0.5) * 80, sc = 30 - h * 12 + rand() * 8; puffs.push([cp.x + cp.nx * lat + cp.tx * along, baseY + 20 + h * 150, cp.z + cp.nz * lat + cp.tz * along, sc, sc, sc]); } // the boiling column
      for (let k = 0; k < 45; k++) { const a = rand() * Math.PI * 2, d = rand() * 150, sc = 24 + rand() * 18; puffs.push([cp.x + Math.cos(a) * d, baseY + 172 + rand() * 14, cp.z + Math.sin(a) * d * 0.7, sc * 1.4, sc * 0.35, sc * 1.4]); } // the anvil, sheared out flat
      const cloud = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), puffM, puffs.length), d = new T.Object3D();
      puffs.forEach(([x, y, z, sx, sy, sz], i) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, rand() * 6, 0); d.updateMatrix(); cloud.setMatrixAt(i, d.matrix); });
      world.add(cloud);
      // the dark underside: a layer of heavy, rain-dark puffs under the white ones
      const darkM = new T.MeshStandardMaterial({ color: 0x6a7484, roughness: 1, emissive: 0xbfd8ff, emissiveIntensity: 0 }), low = [];
      for (let k = 0; k < 80; k++) { const q = at(S0 - 0.012 + rand() * (S1 - S0 + 0.024)), lat = (rand() - 0.5) * 100, sc = 13 + rand() * 10; low.push([q.x + q.nx * lat, baseY - 1 + rand() * 4, q.z + q.nz * lat, sc, sc * 0.32, sc]); }
      const under = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), darkM, low.length);
      low.forEach(([x, y, z, sx, sy, sz], i) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(0, rand() * 6, 0); d.updateMatrix(); under.setMatrixAt(i, d.matrix); });
      world.add(under);
      // rain: streaks falling through the stretch, past the road and on down into the void
      const N = 1400, rpos = new Float32Array(N * 6), seeds = [];
      for (let i = 0; i < N; i++) { const q = at(S0 + rand() * (S1 - S0)), lat = (rand() - 0.5) * 70; seeds.push({ x: q.x + q.nx * lat, z: q.z + q.nz * lat, y0: baseY, span: 70, ph: rand() * 70, sp: 38 + rand() * 12 }); }
      const rain = new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(rpos, 3)), new T.LineBasicMaterial({ color: 0xc8d8ec, transparent: true, opacity: 0.55, depthWrite: false }));
      rain.frustumCulled = false; rain.userData.dynamic = true; world.add(rain);
      // lightning: a jagged bolt out of the base every few seconds, and the cloud lights up from inside
      const boltPos = new Float32Array(12 * 3), bolt = new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(boltPos, 3)), new T.LineBasicMaterial({ color: 0xf2f8ff }));
      bolt.frustumCulled = false; bolt.visible = false; bolt.userData.dynamic = true; world.add(bolt);
      let next = 2, until = 0;
      anims.push((t) => {
        for (let i = 0; i < N; i++) { const sd = seeds[i], y = sd.y0 - ((t * sd.sp + sd.ph) % sd.span); rpos.set([sd.x, y, sd.z, sd.x + 0.15, y - 1.6, sd.z], i * 6); }
        rain.geometry.attributes.position.needsUpdate = true;
        if (t > next) {
          next = t + 2.5 + Math.random() * 4; until = t + 0.16;
          const q = at(S0 + Math.random() * (S1 - S0)), lat = (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 30); let x = q.x + q.nx * lat, z = q.z + q.nz * lat, y = baseY;
          for (let k = 0; k < 12; k++) { boltPos.set([x, y, z], k * 3); x += (Math.random() - 0.5) * 6; z += (Math.random() - 0.5) * 6; y -= 5 + Math.random() * 3; }
          bolt.geometry.attributes.position.needsUpdate = true;
        }
        const on = t < until; bolt.visible = on && Math.sin(t * 90) > -0.3;
        puffM.emissiveIntensity = on ? 0.9 : Math.max(0, puffM.emissiveIntensity - 0.05);
        darkM.emissiveIntensity = on ? 0.6 : Math.max(0, darkM.emissiveIntensity - 0.04);
      });
    }
    surroundings("sky");
  }

  // ================= CINDER CROWN: the underground lava cavern =================
  if (id === "ember") {
    const C0 = 0.17, C1 = 0.33, basalt = std(0x2a2220, { side: T.DoubleSide });
    surface(C0, C1, new T.MeshStandardMaterial({ map: TEX.basalt(), roughness: 0.85, emissive: 0xff5a10, emissiveMap: TEX.basalt(), emissiveIntensity: 0.6 }), 6.6, 9);
    keepOut(C0 - 0.015, C1 + 0.015, 22);
    // The cavern: a solid basalt mountain with thickness, closed mouths, boulders bedded at its feet, a craggy ridge on top.
    const caveTex = TEX.rock(); caveTex.repeat.set(1, 1);
    const caveM = new T.MeshStandardMaterial({ color: 0x5a4a44, map: caveTex, roughness: 0.95, side: T.DoubleSide, flatShading: true });
    const cave = shell(C0, C1, { radius: 13, height: 12.5, material: caveM, jitter: 1.6, step: 3, k: 16, smooth: true });
    const caveOut = shell(C0, C1, { radius: 19, height: 19, material: caveM, jitter: 3, step: 3, k: 16, smooth: true });
    rim(cave, caveOut, 0, caveM); rim(cave, caveOut, 1, caveM);
    const crag = std(0x2e2422);
    caveOut.pts.forEach((p, i) => {
      if (i % 3) return;
      const r = 6 + rand() * 6, b = rockBlob(r, crag, 0.7); b.position.set(p.x + p.nx * (rand() - 0.5) * 14, p.y - 0.6 + 19 - r * 0.3, p.z + p.nz * (rand() - 0.5) * 14); world.add(b); // a ridge along the top, bedded into it
      for (const sd of [-1, 1]) { const fr = 4 + rand() * 4, foot = rockBlob(fr, crag, 0.8); foot.position.set(p.x + p.nx * sd * (19 + fr * 0.3), p.y - 0.6 + fr * 0.3, p.z + p.nz * sd * (19 + fr * 0.3)); world.add(foot); }
    });
    for (const f of [C0, C1]) { const q = at(f); for (let j = 1; j < 9; j++) { const a = (j / 9) * Math.PI, br = 2.6 + rand() * 2, b = rockBlob(br, crag, 0.9); b.position.set(q.x + q.nx * Math.cos(a) * 16, q.y - 0.6 + Math.sin(a) * 15.5, q.z + q.nz * Math.cos(a) * 16); world.add(b); } } // a rocky frame round each mouth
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
    // Basalt Ridge bridge: a river of lava runs right under the whole span (the ground is cut away beneath it),
    // and the deck is a thick basalt slab.
    {
      const BF = config.features.find((x) => x.type === "bridge")?.f ?? 0.45, B0 = BF - 0.052, B1 = BF + 0.052;
      samples(B0, B1, 5).forEach((p) => keepOutPoint(p.x, p.z, 17, p.y - 9.6));
      const rtex = TEX.lava(); rtex.repeat.set(3, 18);
      const pts = samples(B0 - 0.01, B1 + 0.01, 3), pos = [], uv = [], idx = [];
      pts.forEach((p, i) => { for (const lat of [-21, 21]) { pos.push(p.x + p.nx * lat, p.y - 9.2, p.z + p.nz * lat); uv.push(lat < 0 ? 0 : 1, i / pts.length); } if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      world.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: rtex, color: 0xffffff, side: T.DoubleSide })));
      anims.push((t) => (rtex.offset.y = -t * 0.05));
      // the slab under the road
      const dk = samples(B0, B1, 3), dpos = [], didx = [];
      dk.forEach((p, i) => { const w = widthAt(((B0 + ((B1 - B0) * i) / (dk.length - 1)) % 1) * L, id) + 0.9; for (const [lat, dy] of [[-w, -0.06], [-w, -1.6], [w, -1.6], [w, -0.06]]) dpos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat); if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; didx.push(a, b, a + 1, a + 1, b, b + 1); } });
      const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dpos, 3)); dg.setIndex(didx); dg.computeVertexNormals();
      world.add(new T.Mesh(dg, std(0x2a2220, { side: T.DoubleSide })));
      light(at(BF), 0xff5a1a, 70, 50, -6);
    }
    // Caldera Crossing: a run of natural obsidian arches (glassy black rock veined with lava) over the caldera floor,
    // jagged obsidian spires, and lava geysers bursting out of vents either side.
    {
      const R0 = 0.585, R1 = 0.625, obsidian = std(0x1c1618, { metalness: 0.35, roughness: 0.22 }), vein = new T.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff4a10, emissiveIntensity: 1.5, flatShading: true });
      keepOut(R0 - 0.02, R1 + 0.02, 16);
      samples(R0, R1, 9).forEach((p, i) => {
        const r = 10.5 + (i % 3) * 1.6, tube = 1.1 + (i % 2) * 0.5, arch = new T.Mesh(new T.TorusGeometry(r, tube, 7, 18, Math.PI), obsidian);
        { const a = arch.geometry.attributes.position, sd = rand() * 50; for (let k = 0; k < a.count; k++) { const x = a.getX(k), y = a.getY(k), z = a.getZ(k), n = 1 + lumpNoise(x * 0.3, y * 0.3, z * 0.3, sd) * 0.18; a.setXYZ(k, x * n, y * n, z * n); } arch.geometry.computeVertexNormals(); }
        place(arch, p, 0, 0, -1.2); arch.rotation.z = (rand() - 0.5) * 0.12; arch.castShadow = true;
        const glow = new T.Mesh(new T.TorusGeometry(r, tube * 0.18, 4, 18, Math.PI), vein); place(glow, p, 0, 0, -1.2); glow.position.addScaledVector(new T.Vector3(p.tx, 0, p.tz), tube * 0.95); glow.rotation.z = arch.rotation.z; // a lava vein down the face
        for (let k = 0; k < 3; k++) { const sp = new T.Mesh(new T.ConeGeometry(0.5 + rand() * 0.5, 2 + rand() * 2.5, 5), obsidian); place(sp, p, 0, 0, r - 0.5 + tube); sp.position.x += p.nx * (k - 1) * 1.6; sp.position.z += p.nz * (k - 1) * 1.6; sp.rotation.z = (k - 1) * 0.35; } // shards along the crest
      });
      for (let k = 0; k < 14; k++) { const q = at(R0 - 0.03 + rand() * (R1 - R0 + 0.06)), sd = rand() > 0.5 ? 1 : -1, d0 = 18 + rand() * 22, h = 8 + rand() * 18, sp = new T.Mesh(new T.ConeGeometry(1.4 + rand() * 1.8, h, 5), obsidian); sp.position.set(q.x + q.nx * sd * d0, q.y + h / 2 - 1, q.z + q.nz * sd * d0); sp.rotation.set((rand() - 0.5) * 0.3, rand() * 3, (rand() - 0.5) * 0.3); world.add(sp); keepOutPoint(sp.position.x, sp.position.z, 3); } // a field of obsidian spires
      // lava geysers: glowing vents that erupt in turns
      const vents = [];
      for (let k = 0; k < 6; k++) {
        const q = at(R0 - 0.02 + (k / 5) * (R1 - R0 + 0.04)), sd = k % 2 ? 1 : -1, x = q.x + q.nx * sd * (17 + (k % 3) * 4), z = q.z + q.nz * sd * (17 + (k % 3) * 4);
        keepOutPoint(x, z, 5);
        const cone = new T.Mesh(new T.ConeGeometry(3.2, 2.4, 9, 1, true), std(0x2a2020, { side: T.DoubleSide })); cone.position.set(x, q.y + 0.4, z); world.add(cone);
        const pool = new T.Mesh(new T.CircleGeometry(1.4, 12), new T.MeshBasicMaterial({ color: 0xff7a2a })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, q.y + 1.5, z); world.add(pool);
        const jet = new T.Mesh(new T.CylinderGeometry(0.5, 1.3, 1, 10, 1, true), new T.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
        jet.position.set(x, q.y + 1.5, z); jet.userData.dynamic = true; world.add(jet); vents.push({ jet, y0: q.y + 1.5, ph: k * 1.3 });
      }
      anims.push((t) => vents.forEach((v) => { const c = (t * 0.32 + v.ph) % 4, h = c < 1 ? Math.sin(c * Math.PI) * 16 : 0.01; v.jet.scale.set(1, Math.max(0.01, h), 1); v.jet.position.y = v.y0 + h / 2; v.jet.visible = h > 0.05; }));
    }
    // Ember Launch: the Phoenix Gate. Two great stone wings rise over the boost pad, their feathers burning,
    // and fire jets roar up on both sides of the road.
    {
      const PF = config.features.find((x) => x.type === "boost" && x.f > 0.8)?.f ?? 0.87, pp = at(PF), gate = new T.Group(); place(gate, pp);
      keepOut(PF - 0.012, PF + 0.012, 14);
      const stone = std(0x3a302c), gold = std(0xd8a03a, { metalness: 0.6, roughness: 0.35, flatShading: false }), fireM = new T.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff5a10, emissiveIntensity: 2, flatShading: true });
      const wingM = std(0x7a5444), flames = [];
      for (const sd of [-1, 1]) {
        const plinth = new T.Mesh(new T.BoxGeometry(3, 18, 3), stone); plinth.position.set(sd * 10, 1, 0); gate.add(plinth); // down into the ground
        const wing = new T.Shape(); wing.moveTo(0, 0); wing.quadraticCurveTo(2, 7, 9.5, 14); wing.lineTo(8, 11.5); wing.lineTo(10.5, 11); wing.lineTo(7.5, 8.5); wing.lineTo(9.5, 7.6); wing.lineTo(6, 5.4); wing.lineTo(7.4, 4.2); wing.lineTo(3.4, 2.4); wing.lineTo(3, 0); wing.closePath();
        const wg = new T.ExtrudeGeometry(wing, { depth: 1.2, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 1 });
        const w = new T.Mesh(wg, wingM); w.position.set(sd * 9, 10, -0.6); w.scale.x = -sd; gate.add(w); // wings sweep up and in over the road
        const edge = new T.Mesh(wg, gold); edge.position.set(sd * 9, 10, -0.75); edge.scale.set(-sd * 1.05, 1.04, 1.25); gate.add(edge); // a gilded rim behind the stone
        for (const [fx, fy] of [[9.5, 14], [10.5, 11], [9.5, 7.6], [7.4, 4.2]]) { const fl = new T.Mesh(new T.ConeGeometry(0.7, 2.6, 7), fireM); fl.position.set(sd * 9 - sd * fx, 10 + fy + 1.1, 0); fl.rotation.z = sd * 0.5; fl.userData.dynamic = true; gate.add(fl); flames.push(fl); } // burning feather tips
      }
      anims.push((t) => flames.forEach((f, k) => f.scale.set(1, 0.8 + Math.abs(Math.sin(t * 7 + k)) * 0.5, 1)));
      const head = new T.Mesh(new T.ConeGeometry(1.4, 3.2, 6), gold); head.position.set(0, 25.6, 0); head.rotation.z = Math.PI; gate.add(head);
      const crest = new T.Mesh(new T.OctahedronGeometry(1.2), fireM); crest.position.set(0, 27.6, 0); gate.add(crest);
      const beam = new T.Mesh(new T.BoxGeometry(22, 1.2, 1.6), gold); beam.position.y = 10; gate.add(beam);
      light(pp, 0xff7a2a, 60, 40, 8);
      // fire jets along the launch, roaring higher while anyone is boosting through
      const jets = [];
      for (let k = 0; k < 8; k++) { const q = at(PF - 0.02 + (k >> 1) * 0.012), sd = k % 2 ? 1 : -1, j = new T.Mesh(new T.ConeGeometry(0.9, 1, 10, 1, true), new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); const base = new T.Mesh(new T.CylinderGeometry(1.1, 1.4, 1.2, 8), std(0x2a2422, { metalness: 0.5 })); place(base, q, sd, 8.6, 0.6); place(j, q, sd, 8.6, 1.2); j.userData.dynamic = true; jets.push({ j, y0: j.position.y, ph: k * 0.7 }); }
      anims.push((t) => jets.forEach((o) => { const h = 4 + Math.abs(Math.sin(t * 3 + o.ph)) * 6 + Math.sin(t * 23 + o.ph) * 0.6; o.j.scale.set(1, h, 1); o.j.position.y = o.y0 + h / 2; }));
    }
    surroundings("ember");
  }

  // ================= FROSTVEIL: crystal ice cave, frozen falls, mirror lake =================
  if (id === "frost") {
    const feyF = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 41 }, (_, k) => shortcutPoint(id, i, k / 40))), nearFeyFrost = (x, z) => feyF.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 144);
    const I0 = 0.36, I1 = 0.47, ice = new T.MeshStandardMaterial({ color: 0x9fd8f0, emissive: 0x1a4a6a, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88, side: T.DoubleSide, flatShading: true });
    surface(I0, I1, new T.MeshStandardMaterial({ map: TEX.ice(), roughness: 0.08, metalness: 0.25 }), 6.6, 12);
    keepOut(I0 - 0.015, I1 + 0.015, 20);
    // the cave is a glacier with real thickness: smooth ice inside, a snow-and-ice hill outside, closed mouths, a snowy top
    const iceIn = shell(I0, I1, { radius: 12.5, height: 12, material: ice, jitter: 1.4, step: 3, k: 16, smooth: true });
    const glacierM = std(0xcfe6f0, { side: T.DoubleSide, roughness: 0.4 }), snowM = std(0xf4f8fb);
    const iceOut = shell(I0, I1, { radius: 18, height: 17.5, material: glacierM, jitter: 2.6, step: 3, k: 16, smooth: true });
    rim(iceIn, iceOut, 0, glacierM); rim(iceIn, iceOut, 1, glacierM);
    iceOut.pts.forEach((p, i) => {
      if (i % 2) return;
      const r = 4 + rand() * 4, cap = rockBlob(r, snowM, 0.45); cap.position.set(p.x + p.nx * (rand() - 0.5) * 16, p.y - 0.6 + 17.5 - r * 0.15, p.z + p.nz * (rand() - 0.5) * 16); world.add(cap);
      for (const sd of [-1, 1]) { const fr = 3 + rand() * 3, foot = rockBlob(fr, i % 4 ? snowM : glacierM, 0.7); foot.position.set(p.x + p.nx * sd * (18 + fr * 0.3), p.y - 0.6 + fr * 0.3, p.z + p.nz * sd * (18 + fr * 0.3)); world.add(foot); }
    });
    for (const f of [I0, I1]) { const q = at(f); for (let j = 1; j < 9; j++) { const a = (j / 9) * Math.PI, b = rockBlob(2.2 + rand() * 1.6, j % 2 ? glacierM : snowM, 0.9); b.position.set(q.x + q.nx * Math.cos(a) * 15.2, q.y - 0.6 + Math.sin(a) * 14.8, q.z + q.nz * Math.cos(a) * 15.2); world.add(b); } } // a frosted frame round each mouth
    const icicle = new T.InstancedMesh(new T.ConeGeometry(0.4, 3, 6), new T.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x3a7aa0, roughness: 0.1, transparent: true, opacity: 0.9 }), 140), d = new T.Object3D();
    for (let i = 0; i < 140; i++) { const p = at(I0 + rand() * (I1 - I0)), lat = (rand() - 0.5) * 18; d.position.set(p.x + p.nx * lat, p.y + 10.2 - Math.abs(lat) * 0.25, p.z + p.nz * lat); d.rotation.set(Math.PI, 0, 0); d.scale.set(1, 0.6 + rand() * 1.4, 1); d.updateMatrix(); icicle.setMatrixAt(i, d.matrix); }
    world.add(icicle);
    const glowIce = new T.MeshStandardMaterial({ color: 0x8af0ef, emissive: 0x3ad0e0, emissiveIntensity: 1.4, flatShading: true });
    for (let i = 0; i < 30; i++) { const p = at(I0 + rand() * (I1 - I0)), s = rand() > 0.5 ? 1 : -1, c = new T.Mesh(new T.OctahedronGeometry(0.8 + rand()), glowIce); c.scale.y = 2.4; place(c, p, s, 10.5, 1 + rand() * 3); c.rotation.z = s * 0.4; }
    for (let i = 0; i < 2; i++) light(at(I0 + ((i + 0.5) / 2) * (I1 - I0)), 0x7fe8ff, 60, 38, 5);
    // Aurora Descent: the bridge crosses a frozen gorge (the ground is cut away under it, a frozen river at the bottom),
    // icicles hang from the deck, runestones glow at both ends, and the aurora hangs low overhead.
    {
      const BF = config.features.find((x) => x.type === "bridge")?.f ?? 0.62, B0 = BF - 0.05, B1 = BF + 0.05;
      samples(B0, B1, 5).forEach((p) => keepOutPoint(p.x, p.z, 16, p.y - 8));
      const river = []; { const pts = samples(B0 - 0.01, B1 + 0.01, 3), pos = [], uv = [], idx = []; pts.forEach((p, i) => { for (const lat of [-20, 20]) { pos.push(p.x + p.nx * lat, p.y - 7.6, p.z + p.nz * lat); uv.push(lat < 0 ? 0 : 3, i / 4); } if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const tx = TEX.ice(); tx.repeat.set(1, 1); world.add(new T.Mesh(g, new T.MeshStandardMaterial({ map: tx, roughness: 0.05, metalness: 0.3, side: T.DoubleSide }))); }
      const deck = samples(B0, B1, 3), dpos = [], didx = [];
      deck.forEach((p, i) => { const w = widthAt(((B0 + ((B1 - B0) * i) / (deck.length - 1)) % 1) * L, id) + 0.9; for (const [lat, dy] of [[-w, -0.06], [-w, -1.4], [w, -1.4], [w, -0.06]]) dpos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat); if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; didx.push(a, b, a + 1, a + 1, b, b + 1); } });
      { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(dpos, 3)); g.setIndex(didx); g.computeVertexNormals(); world.add(new T.Mesh(g, std(0x5a4636, { side: T.DoubleSide }))); }
      const icM = new T.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x3a7aa0, roughness: 0.1, transparent: true, opacity: 0.9 });
      deck.forEach((p, i) => { if (i % 2) return; const w = widthAt(((B0 + ((B1 - B0) * i) / (deck.length - 1)) % 1) * L, id) + 0.8; for (const sd of [-1, 1]) { const h = 0.8 + rand() * 1.8, ic = new T.Mesh(new T.ConeGeometry(0.18, h, 5), icM); ic.rotation.x = Math.PI; ic.position.set(p.x + p.nx * sd * w, p.y - 1.4 - h / 2, p.z + p.nz * sd * w); world.add(ic); } });
      // runestones at both ends of the bridge
      const stoneM = std(0x6a7480), runeM = new T.MeshStandardMaterial({ color: 0x8affd0, emissive: 0x4affb0, emissiveIntensity: 1.6 });
      for (const f of [B0 - 0.012, B1 + 0.012]) for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) {
        const q = at(f + (k ? 0.006 : 0) * (f < BF ? -1 : 1)), h = 6 + rand() * 4, st = new T.Mesh(new T.BoxGeometry(1.6, h + 6, 0.9), stoneM); place(st, q, sd, 9.5 + k * 3, h / 2 - 3); st.rotation.z = (rand() - 0.5) * 0.12;
        for (let r = 0; r < 3; r++) { const rn = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.08), runeM); place(rn, q, sd, 9.5 + k * 3, 1.5 + r * 1.5); rn.position.x -= q.nx * sd * 0.5; rn.position.z -= q.nz * sd * 0.5; rn.rotation.y += Math.PI / 2; rn.rotation.z = Math.PI / 4; }
      }
      // the aurora, low over this stretch: wide glowing ribbons that ripple
      const aur = [];
      for (let k = 0; k < 3; k++) {
        const pts = samples(B0 - 0.04, B1 + 0.04, 8), pos = [], idx = [];
        pts.forEach((p, i) => { const lat = (k - 1) * 30 + Math.sin(i * 0.5 + k) * 12; for (const dy of [0, 22]) pos.push(p.x + p.nx * lat, p.y + 38 + k * 10 + dy, p.z + p.nz * lat); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
        const cols = [0x6affc8, 0x7ab8ff, 0xc88aff];
        const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: cols[k], transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.userData.dynamic = true; world.add(m); aur.push({ m, base: Float32Array.from(pos) });
      }
      anims.push((t) => aur.forEach(({ m, base }, k) => { const a = m.geometry.attributes.position; for (let v = 0; v < a.count; v++) a.setY(v, base[v * 3 + 1] + Math.sin(t * 0.6 + v * 0.35 + k) * 2.5); a.needsUpdate = true; m.material.opacity = 0.24 + Math.sin(t * 0.8 + k) * 0.1; }));
      light(at(BF), 0x7affd0, 40, 40, 6);
    }
    // Mirror Lake beside the road.
    const lp = at(0.22), lake = new T.Mesh(new T.CircleGeometry(34, 32), new T.MeshStandardMaterial({ color: 0xa8d4ea, metalness: 0.7, roughness: 0.06 }));
    lake.rotation.x = -Math.PI / 2; lake.position.set(lp.x + lp.nx * 46, lp.y - 0.8, lp.z + lp.nz * 46); keepOutPoint(lake.position.x, lake.position.z, 33, lake.position.y); lake.receiveShadow = true; world.add(lake);
    // Frostwatch Fort: a timber stockade the road runs straight through. Sharpened-log palisades both sides, log gatehouses
    // at each end, corner watchtowers, stacked woodpiles and a campfire, all under snow.
    {
      const F0 = 0.235, F1 = 0.285, logM = std(0x6a4a32), logDark = std(0x4a3424), snowM = std(0xf4f8fb), bannerM = banner("#24406a", "❄");
      keepOut(F0 - 0.01, F1 + 0.01, 18);
      const wallPts = samples(F0 + 0.0008, F1 - 0.0008, 0.9); // runs right into the gate towers: no gap at either end
      const logs = new T.InstancedMesh(new T.CylinderGeometry(0.42, 0.45, 1, 7), logM, wallPts.length * 2), tips = new T.InstancedMesh(new T.ConeGeometry(0.44, 1.1, 7), logDark, wallPts.length * 2), caps = new T.InstancedMesh(new T.SphereGeometry(0.46, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), snowM, wallPts.length * 2), d = new T.Object3D();
      let n = 0;
      wallPts.forEach((p, i) => { for (const sd of [-1, 1]) { const h = 4.6 + ((i * 7 + (sd > 0 ? 3 : 0)) % 5) * 0.25, x = p.x + p.nx * sd * 10.5, z = p.z + p.nz * sd * 10.5; d.rotation.set(0, 0, 0); d.scale.set(1, h + 4, 1); d.position.set(x, p.y + (h - 4) / 2, z); d.updateMatrix(); logs.setMatrixAt(n, d.matrix); d.scale.set(1, 1, 1); d.position.set(x, p.y + h + 0.55, z); d.updateMatrix(); tips.setMatrixAt(n, d.matrix); d.position.set(x, p.y + h + 0.2, z); d.scale.set(1, 0.6, 1); d.updateMatrix(); caps.setMatrixAt(n, d.matrix); n++; } });
      for (const im of [logs, tips, caps]) { im.count = n; im.castShadow = true; world.add(im); }
      // a walkway rail along the inside of each wall
      for (const sd of [-1, 1]) boxesAlong(F0 + 0.0015, F1 - 0.0015, 2.2, [0.3, 0.3, 2.4], 9.6, [sd], logDark, 3.4);
      // tall torches down both sides of the yard, flames flickering, plus barrels, crates and spear racks between them
      { const ironM = std(0x2a2624, { metalness: 0.5, roughness: 0.5 }), flameM = new T.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff6a1a, emissiveIntensity: 2.2, transparent: true, opacity: 0.92 }), flames = [];
        samples(F0 + 0.004, F1 - 0.004, 9).forEach((q, k) => { const sd = k % 2 ? 1 : -1, tq = new T.Group(); place(tq, q, sd, 8.7); const pole = new T.Mesh(new T.CylinderGeometry(0.14, 0.2, 6.5, 6), logDark); pole.position.y = 3.25 - 0.4; tq.add(pole); const basket = new T.Mesh(new T.CylinderGeometry(0.55, 0.3, 0.6, 8, 1, true), ironM); basket.material.side = T.DoubleSide; basket.position.y = 6.3; tq.add(basket); const coal = new T.Mesh(new T.CircleGeometry(0.5, 8), new T.MeshBasicMaterial({ color: 0xff7a2a })); coal.rotation.x = -Math.PI / 2; coal.position.y = 6.5; tq.add(coal); const fl = new T.Mesh(new T.ConeGeometry(0.45, 1.4, 7), flameM); fl.position.y = 7.2; fl.userData.dynamic = true; tq.add(fl); flames.push(fl);
          if (k % 3 === 1) { const st = new T.Group(); place(st, q, -sd, 8.4); for (let b = 0; b < 3; b++) { const barrel = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.05, 10), b % 2 ? logM : logDark); barrel.position.set((b - 1) * 0.95, 0.52, (b % 2) * 0.6); st.add(barrel); } const crate = new T.Mesh(new T.BoxGeometry(1, 1, 1), logM); crate.position.set(0.3, 1.55, 0.2); crate.rotation.y = 0.4; st.add(crate); const sn = new T.Mesh(new T.BoxGeometry(1.05, 0.15, 1.05), snowM); sn.position.set(0.3, 2.1, 0.2); sn.rotation.y = 0.4; st.add(sn); }
          if (k % 3 === 2) { const rk = new T.Group(); place(rk, q, -sd, 9.2); const bar = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 2.6), logDark); bar.position.y = 1.6; rk.add(bar); for (let j = 0; j < 5; j++) { const sp = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 3.4, 4), logM); sp.position.set(0.12, 1.7, -1 + j * 0.5); sp.rotation.x = 0.12; rk.add(sp); const tip = new T.Mesh(new T.ConeGeometry(0.09, 0.4, 4), ironM); tip.position.set(0.12, 3.55, -1 + j * 0.5 + 0.2); rk.add(tip); } } });
        light(at((F0 + F1) / 2), 0xff9a4a, 30, 34, 7);
        anims.push((t) => flames.forEach((fl, k) => fl.scale.set(1, 0.8 + Math.abs(Math.sin(t * 8 + k * 1.7)) * 0.45, 1))); }
      // gatehouses at both ends: two log towers, a lintel with the fort's banner, snow on the roofs
      const tower = (q, sd, off, h) => { const tw = new T.Group(); place(tw, q, sd, off); const body = new T.Mesh(new T.BoxGeometry(3.4, h + 4, 3.4), logM); body.position.y = h / 2 - 2; tw.add(body); for (let k = 0; k < 4; k++) { const band = new T.Mesh(new T.BoxGeometry(3.6, 0.3, 3.6), logDark); band.position.y = 1 + k * (h / 4); tw.add(band); } const roof = new T.Mesh(new T.ConeGeometry(3.1, 2.8, 4), logDark); roof.position.y = h + 1.6; roof.rotation.y = Math.PI / 4; tw.add(roof); const sn = new T.Mesh(new T.ConeGeometry(3.2, 1.3, 4), snowM); sn.position.y = h + 2.4; sn.rotation.y = Math.PI / 4; tw.add(sn); const win = new T.Mesh(new T.BoxGeometry(0.8, 0.9, 0.1), new T.MeshBasicMaterial({ color: 0xffd27a })); win.position.set(0, h - 1.2, 1.75); tw.add(win); return tw; };
      for (const f of [F0, F1]) { const q = at(f); for (const sd of [-1, 1]) tower(q, sd, 10.5, 9); const lintel = new T.Mesh(new T.BoxGeometry(24, 1.2, 1.4), logM); place(lintel, q, 0, 0, 8.4); const sn = new T.Mesh(new T.BoxGeometry(24, 0.4, 1.5), snowM); place(sn, q, 0, 0, 9.2); const b = new T.Mesh(new T.PlaneGeometry(3.4, 4.6), bannerM); place(b, q, 0, 0, 5.6); b.position.x += q.tx * 0.75; b.position.z += q.tz * 0.75; }
      // a watchtower on stilts at the middle, woodpiles and a campfire
      const mq = at((F0 + F1) / 2); { const wt = new T.Group(); place(wt, mq, 1, 16); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const leg = new T.Mesh(new T.CylinderGeometry(0.3, 0.35, 12, 6), logM); leg.position.set(x, 5, z); wt.add(leg); } const deckM = new T.Mesh(new T.BoxGeometry(4.4, 0.4, 4.4), logDark); deckM.position.y = 10; wt.add(deckM); const hut = new T.Mesh(new T.BoxGeometry(3.6, 2.2, 3.6), logM); hut.position.y = 11.3; wt.add(hut); const rf = new T.Mesh(new T.ConeGeometry(3.4, 2.4, 4), snowM); rf.position.y = 13.6; rf.rotation.y = Math.PI / 4; wt.add(rf); }
      for (let k = 0; k < 4; k++) { const q = at(F0 + 0.008 + k * 0.011), sd = k % 2 ? 1 : -1, pile = new T.Group(); place(pile, q, sd, 8.2); for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) { const lg = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 3, 7), c % 2 ? logM : logDark); lg.rotation.x = Math.PI / 2; lg.position.set(0, 0.32 + r * 0.56, (c - (3 - r) / 2) * 0.66); pile.add(lg); } const sn = new T.Mesh(new T.BoxGeometry(0.9, 0.25, 2.6), snowM); sn.position.y = 1.85; pile.add(sn); }
      { const q = at((F0 + F1) / 2 + 0.006), fire = new T.Group(); place(fire, q, -1, 7.8); for (let k = 0; k < 6; k++) { const st = new T.Mesh(new T.DodecahedronGeometry(0.35), std(0x6a6a70)); st.position.set(Math.cos(k) * 0.9, 0.2, Math.sin(k) * 0.9); fire.add(st); } const fl = new T.Mesh(new T.ConeGeometry(0.6, 1.6, 7), new T.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff6a1a, emissiveIntensity: 2 })); fl.position.y = 0.8; fl.userData.dynamic = true; fire.add(fl); anims.push((t) => fl.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9)) * 0.4, 1)); }
    }
    // Mirror Lake crossing: just before the ice cave the road gives way to the frozen lake itself. You race across
    // open ice between flag poles, past ice-fishing huts, with cracks and snow drifts round the shore.
    {
      const M0 = 0.292, M1 = 0.352;
      keepOut(M0 - 0.005, M1 + 0.005, 34); // the shore falls away flat under the ice
      const tex = canvasTex(256, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#5f9cc0"); g.addColorStop(0.5, "#4a86ad"); g.addColorStop(1, "#6aaccc"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 1.4; for (let i = 0; i < 18; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 70; py += (Math.random() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); } x.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 40; i++) x.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 2); }, [1, 1]);
      const pts = samples(M0, M1, 2), pos = [], uv = [], idx = [];
      pts.forEach((p, i) => { for (const lat of [-30, 30]) { pos.push(p.x + p.nx * lat, p.y + 0.03, p.z + p.nz * lat); uv.push((lat + 30) / 12, i * 2 / 12); } if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const iceSheet = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.12, metalness: 0.05, emissive: 0x0a2a3a, emissiveIntensity: 0.4 })); /* clear dark-blue lake ice, not snow */ iceSheet.receiveShadow = true; world.add(iceSheet);
      // the course across the ice: flag poles at the edges, alternating red and blue
      samples(M0, M1, 12).forEach((p, i) => { for (const sd of [-1, 1]) { const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 2.6, 6), std(0x3a3a40)); place(pole, p, sd, 7.4, 1.3); const fl = new T.Mesh(new T.PlaneGeometry(0.9, 0.55), new T.MeshStandardMaterial({ color: (i + (sd > 0 ? 1 : 0)) % 2 ? 0xd83a3a : 0x3a6ad8, side: T.DoubleSide })); place(fl, p, sd, 7.4, 2.3); fl.position.x += p.tx * 0.45; fl.position.z += p.tz * 0.45; fl.rotation.y += Math.PI / 2; } });
      // ice-fishing huts and holes, snow drifts at the shore
      for (let k = 0; k < 5; k++) { const q = at(M0 + 0.008 + k * 0.011), sd = k % 2 ? 1 : -1, hut = new T.Group(); place(hut, q, sd, 16 + (k % 3) * 4); hut.rotation.y += rand(); const body = new T.Mesh(new T.BoxGeometry(2.4, 2, 2), std([0xb83a2a, 0x3a6a8a, 0xd8a03a][k % 3])); body.position.y = 1; hut.add(body); const rf = new T.Mesh(new T.ConeGeometry(1.9, 1, 4), std(0xf4f8fb)); rf.position.y = 2.5; rf.rotation.y = Math.PI / 4; hut.add(rf); const hole = new T.Mesh(new T.CircleGeometry(0.5, 12), std(0x1a3a4a)); hole.rotation.x = -Math.PI / 2; hole.position.set(2, 0.05, 0); hut.add(hole); }
      for (const f of [M0, M1]) for (const sd of [-1, 1]) { const q = at(f), dr = rockBlob(6, std(0xf4f8fb), 0.3); place(dr, q, sd, 22); dr.position.y = q.y - 0.4; }
      for (let k = 0; k < 6; k++) { const q = at(M0 + rand() * (M1 - M0)), sd = rand() > 0.5 ? 1 : -1, b = rockBlob(1.5 + rand() * 2, std(0x7a8490), 0.6); place(b, q, sd, 12 + rand() * 14); b.position.y = q.y - 0.2; }
    }
    // Snowy woods after the ice cave: big, heavily snowed pines both sides.
    {
      const N = 150, trunkI = new T.InstancedMesh(new T.CylinderGeometry(0.35, 0.55, 1, 6), std(0x4a3626), N), tierM = std(0x2f4a3e), snowT = std(0xf2f7fa);
      const tiers = [0, 1, 2].map((k) => new T.InstancedMesh(new T.ConeGeometry(1, 1, 8), tierM, N)), snows = [0, 1, 2].map((k) => new T.InstancedMesh(new T.ConeGeometry(1, 1, 8), snowT, N)), d = new T.Object3D();
      let n = 0;
      for (let k = 0; k < 700 && n < N; k++) {
        const p = at(0.475 + rand() * 0.125), sd = rand() > 0.5 ? 1 : -1, off = 11 + Math.pow(rand(), 0.8) * 40, x = p.x + p.nx * sd * off, z = p.z + p.nz * sd * off;
        if (roadClearance(x, z, id, 3) < 2 || nearFeyFrost(x, z)) continue;
        const h = 12 + rand() * 10, y = groundHeight(x, z) - 0.5;
        d.rotation.set(0, rand() * 6, 0); d.position.set(x, y + h * 0.15, z); d.scale.set(1, h * 0.3, 1); d.updateMatrix(); trunkI.setMatrixAt(n, d.matrix);
        for (let t = 0; t < 3; t++) { const r = (3.6 - t * 0.9) * (h / 18), th = h * 0.38, ty = y + h * (0.3 + t * 0.22) + th / 2; d.position.set(x, ty, z); d.scale.set(r, th, r); d.updateMatrix(); tiers[t].setMatrixAt(n, d.matrix); d.position.set(x, ty + th * 0.22, z); d.scale.set(r * 0.78, th * 0.6, r * 0.78); d.updateMatrix(); snows[t].setMatrixAt(n, d.matrix); }
        n++;
      }
      for (const im of [trunkI, ...tiers, ...snows]) { im.count = n; im.castShadow = true; world.add(im); }
    }
    // Snowbell Straight: clusters of tall ice spikes along both sides (kept off the road, the ramp and Wolf Pass)
    {
      const iceM = new T.MeshStandardMaterial({ color: 0xbfeaf4, emissive: 0x2a7a9a, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9, flatShading: true });
      const iceDeep = new T.MeshStandardMaterial({ color: 0x8ad0e8, emissive: 0x1a5a7a, emissiveIntensity: 0.4, roughness: 0.1, flatShading: true });
      const wolf = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 31 }, (_, k) => shortcutPoint(id, i, k / 30)));
      for (let k = 0; k < 26; k++) {
        const f = 0.79 + k * 0.0078 + rand() * 0.004, p = at(f), sd = k % 2 ? 1 : -1, off = 11 + rand() * 14, x = p.x + p.nx * sd * off, z = p.z + p.nz * sd * off;
        if (roadClearance(x, z, id, 3) < 3 || wolf.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 15 ** 2)) continue;
        const base = groundHeight(x, z), cl = new T.Group(); cl.position.set(x, base - 0.6, z); cl.rotation.y = rand() * 6; world.add(cl);
        const n = 3 + Math.floor(rand() * 4);
        for (let j = 0; j < n; j++) { const h = (j ? 3 + rand() * 5 : 7 + rand() * 6), r = h * 0.16, sp = new T.Mesh(new T.ConeGeometry(r, h, 5), j % 2 ? iceDeep : iceM), a = (j / n) * Math.PI * 2, d = j ? 1 + rand() * 1.6 : 0; sp.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); sp.rotation.set(j ? Math.sin(a) * 0.35 : 0, 0, j ? -Math.cos(a) * 0.35 : 0); sp.castShadow = true; cl.add(sp); }
        snap(cl, x, z, base, -0.6, 2.5);
      }
    }
    surroundings("frost");
  }


  // ================= GLIMMERGLEN HOLLOW: glowing mushroom forest, fairy ring, hollow elder roots, glimmer lake =================
  if (id === "glimmer") {
    const shroomColors = [0xff7ad8, 0x6ff0e0, 0xb88aff, 0x8affa0, 0xffd27a];
    // Fairy ring + whole-course mushroom lining (instanced: stems lit, caps glowing per-instance colour)
    const N = 170, stems = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.32, 1, 8), std(0xe8e0f2, { flatShading: false }), N);
    const caps = new T.InstancedMesh(new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff }), N), d = new T.Object3D(), col = new T.Color();
    let n = 0;
    const feyLine = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 61 }, (_, k) => shortcutPoint(id, i, k / 60)));
    for (let k = 0; k < 400 && n < N; k++) {
      const ring = k < 200, f = ring ? 0.12 + rand() * 0.3 : rand(), p = at(f), side = rand() > 0.5 ? 1 : -1, off = ring ? 8.2 + rand() * 1.5 : 9 + rand() * 18;
      const x = p.x + p.nx * side * off, z = p.z + p.nz * side * off;
      if (roadClearance(x, z, id, 0.5) < 1.5 || feyLine.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 49)) continue; // never on the Moonwell Path
      const h = ring ? 1.2 + rand() * 2 : 1.5 + rand() * 5, r = h * (0.45 + rand() * 0.3), y = groundHeight(x, z);
      d.position.set(x, y + h / 2, z); d.scale.set(1 + h * 0.15, h, 1 + h * 0.15); d.rotation.set((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2); d.updateMatrix(); stems.setMatrixAt(n, d.matrix);
      d.position.set(x, y + h, z); d.scale.set(r, r * 0.55, r); d.rotation.set(0, 0, 0); d.updateMatrix(); caps.setMatrixAt(n, d.matrix);
      caps.setColorAt(n, col.setHex(shroomColors[n % shroomColors.length]));
      n++;
    }
    stems.count = caps.count = n; stems.castShadow = true; stems.userData.groundInst = caps.userData.groundInst = true; /* the scene settles them on the real ground */ world.add(stems, caps);
    // Fairy lights drifting above the ring
    const fairies = [];
    for (let k = 0; k < 40; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: shroomColors[k % 5], blending: T.AdditiveBlending, depthWrite: false })); const p = at(0.12 + rand() * 0.3); s.position.set(p.x + p.nx * (rand() - 0.5) * 22, p.y + 2 + rand() * 5, p.z + p.nz * (rand() - 0.5) * 22); s.scale.setScalar(0.8); s.userData.base = s.position.clone(); s.userData.ph = rand() * 6; world.add(s); fairies.push(s); }
    anims.push((t) => fairies.forEach((s) => { s.position.y = s.userData.base.y + Math.sin(t * 1.3 + s.userData.ph) * 0.8; s.position.x = s.userData.base.x + Math.cos(t * 0.7 + s.userData.ph) * 0.6; }));
    // Moonpetal start arch: two giant mushrooms leaning together
    const sp = at(0.006);
    for (const s of [-1, 1]) { const stem = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 14, 10), std(0xe8e0f2)); place(stem, sp, s, 9, 6.5); stem.rotation.z = s * 0.25; const cap = new T.Mesh(new T.SphereGeometry(6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: s > 0 ? 0xff7ad8 : 0x6ff0e0 })); place(cap, sp, s, 6.5, 12.5); cap.scale.y = 0.5; }
    const glowCapM = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.6 });
    const mossM = std(0x2f6a4a, { emissive: 0x0a2a1a }), stoneM = std(0x4a4a62), stemM = std(0xe8e0f2, { flatShading: false });
    // Moonpetal falls: a long mossy rock wall on each side of the opening straight (like a cliff drainage wall in the
    // hills), with several cascades pouring into a stone-lipped channel. The ground is raised flat to the water's level
    // (it used to sink into a basin, leaving the pools floating).
    for (const [f0, f1, sd] of [[0.062, 0.104, -1], [0.088, 0.13, 1]]) {
      const run = samples(f0, f1, 3), WL = 25, wall = 32, chan = [];
      run.forEach((q) => { const x = q.x + q.nx * sd * WL, z = q.z + q.nz * sd * WL; chan.push({ x, z, y: q.y }); });
      zones.push({ pts: chan.map((c) => ({ x: c.x, z: c.z, y: c.y + 0.05 })), half: 10, flatten: true, lowerOnly: false }); // ground up to the water, never above the road
      zones.push({ pts: chan, half: 4, flatten: false }); // and no trees in the channel
      // the water: a ribbon down the channel, scrolling toward the far end
      const tex = TEX.water(); tex.repeat.set(1, (f1 - f0) * L / 10);
      { const pos = [], uv = [], idx = []; run.forEach((q, i) => { for (const lat of [WL - 3.6, WL + 3.6]) pos.push(q.x + q.nx * sd * lat, q.y - 0.12, q.z + q.nz * sd * lat); uv.push(0, i / run.length, 1, i / run.length); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const water = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, color: 0x6ad8e8, emissive: 0x2ab0c8, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.3, side: T.DoubleSide })); water.userData.dynamic = true; world.add(water); anims.push((t) => (tex.offset.y = -t * 0.35)); }
      // stone and moss lips along both banks of the channel
      run.forEach((q, i) => { for (const lat of [WL - 4.4, WL + 4.4]) { const r = 1.1 + rand() * 0.8, st = rockBlob(r, (i + (lat > WL ? 1 : 0)) % 3 ? stoneM : mossM, 0.55); st.position.set(q.x + q.nx * sd * lat, q.y - 0.2, q.z + q.nz * sd * lat); world.add(st); } });
      // the cliff: three courses of big rock blobs, mossy along the top, set back behind the channel
      run.forEach((q, i) => { if (i % 2) return; for (let tier = 0; tier < 3; tier++) { const r = 5 + rand() * 3 - tier * 0.8, b2 = rockBlob(r, tier === 2 || rand() > 0.7 ? mossM : stoneM, 1.1); b2.position.set(q.x + q.nx * sd * (wall + tier * 1.5 + rand() * 2), q.y - 1 + tier * 6.2, q.z + q.nz * sd * (wall + tier * 1.5 + rand() * 2)); world.add(b2); } const top = rockBlob(4 + rand() * 2, mossM, 0.35); top.position.set(q.x + q.nx * sd * (wall + 3), q.y + 17.5, q.z + q.nz * sd * (wall + 3)); world.add(top); const foot = rockBlob(7, stoneM, 1); foot.position.set(q.x + q.nx * sd * (wall + 1), q.y - 7, q.z + q.nz * sd * (wall + 1)); world.add(foot); }); // a deep footing: the wall never shows a gap where the hillside dips
      // cascades spilling off the wall into the channel, with mist where they land
      for (let c = 0; c < 3; c++) {
        const f = f0 + ((f1 - f0) * (c + 0.5)) / 3, q = at(f), w = 6 + rand() * 3;
        curtain(f, w, 17 - c * 1.5, -0.2, 0x9ff8ff, 0.72, false).position.add(new T.Vector3(q.nx * sd * (wall - 3), 0, q.nz * sd * (wall - 3)));
        mist({ x: q.x + q.nx * sd * WL, y: q.y, z: q.z + q.nz * sd * WL }, 8, 8, 0xbff8ff, 4.5);
      }
      // glowing shrooms on the near bank
      run.forEach((q, i) => { if (i % 3) return; const lat = WL - 6.2 - rand() * 1.5, x = q.x + q.nx * sd * lat, z = q.z + q.nz * sd * lat; if (roadClearance(x, z, id, 0.5) < 1.5) return; const h = 1 + rand() * 2.5, st = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, h, 6), stemM), cp = new T.Mesh(new T.SphereGeometry(h * 0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowCapM(shroomColors[i % 5])); st.position.set(x, q.y - 0.3 + h / 2, z); cp.position.set(x, q.y - 0.3 + h, z); cp.scale.y = 0.55; world.add(st, cp); snap([st, cp], x, z, q.y - 0.35, -0.2); });
    }
    // Pixie Hollow: a village of mushroom houses along the run-up to the fairy ring, lantern strings over the road.
    {
      const V0 = 0.235, V1 = 0.32;
      keepOut(V0 - 0.005, V1 + 0.005, 11, false);
      const spotM = std(0xfff6e8), doorM = std(0x5a3a2a), winM = new T.MeshBasicMaterial({ color: 0xffd27a });
      samples(V0, V1, 13).forEach((p, k) => {
        const sd = k % 2 ? 1 : -1, off = 14 + (k % 3) * 3, x = p.x + p.nx * sd * off, z = p.z + p.nz * sd * off;
        if (roadClearance(x, z, id, 4) < 2) return;
        const h = 4 + (k % 4) * 1.2, r = 2 + (k % 3) * 0.5, hut = new T.Group(); hut.position.set(x, groundHeight(x, z) - 0.2, z); hut.rotation.y = Math.atan2(-sd * p.nx, -sd * p.nz); world.add(hut); keepOutPoint(x, z, r * 2.2);
        const body = new T.Mesh(new T.CylinderGeometry(r * 0.85, r, h, 14), stemM); body.position.y = h / 2; hut.add(body);
        const capM = glowCapM(shroomColors[k % 5]); capM.emissiveIntensity = 0.45;
        const cap = new T.Mesh(new T.SphereGeometry(r * 2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capM); cap.position.y = h - 0.2; cap.scale.y = 0.6; hut.add(cap);
        for (let j = 0; j < 7; j++) { const a = rand() * Math.PI * 2, el = 0.25 + rand() * 0.9, dot = new T.Mesh(new T.SphereGeometry(0.28 + rand() * 0.25, 8, 6), spotM); dot.position.set(Math.cos(a) * Math.cos(el) * r * 2, h - 0.2 + Math.sin(el) * r * 1.2, Math.sin(a) * Math.cos(el) * r * 2); dot.scale.y = 0.4; hut.add(dot); }
        const door = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.2, 14, 1, false, 0, Math.PI), doorM); door.rotation.set(Math.PI / 2, 0, Math.PI / 2); door.position.set(0, 0.05, r * 0.95); door.scale.set(1, 1, 1.9); hut.add(door);
        for (const wx of [-0.8, 0.8]) { const w = new T.Mesh(new T.CircleGeometry(0.35, 12), winM); w.position.set(wx * r * 0.6, h * 0.62, r * 0.9 + 0.02); hut.add(w); }
        if (k % 2 === 0) { const lamp = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: shroomColors[(k + 2) % 5], blending: T.AdditiveBlending, depthWrite: false })); lamp.scale.setScalar(1.4); lamp.position.set(r + 0.8, 1.6, r); hut.add(lamp); }
        if (k % 3 === 0) { // a light string over the road, tied to two tall mushroom-stalk poles; each bulb hangs on its own short drop
          const left = new T.Vector3(p.x - p.nx * 10, p.y + 7, p.z - p.nz * 10), right = new T.Vector3(p.x + p.nx * 10, p.y + 7, p.z + p.nz * 10), curve = new T.QuadraticBezierCurve3(left, new T.Vector3(p.x, p.y + 5.4, p.z), right);
          const wireM = std(0x3a5a3a); world.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.05, 5), wireM));
          for (const end of [left, right]) { const gy = Math.min(p.y, groundHeight(end.x, end.z)) - 1.5, ph = end.y - gy, pole = new T.Mesh(new T.CylinderGeometry(0.16, 0.28, ph, 7), stemM); pole.position.set(end.x, gy + ph / 2, end.z); /* reaches well into the ground */ const knob = new T.Mesh(new T.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowCapM(shroomColors[(k + 1) % 5])); knob.position.set(end.x, end.y + 0.15, end.z); knob.scale.y = 0.6; world.add(pole, knob); }
          for (let j = 1; j < 8; j++) { const at2 = curve.getPoint(j / 8), drop = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.35, 3), wireM); drop.position.copy(at2).add(new T.Vector3(0, -0.17, 0)); const bulb = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), new T.MeshBasicMaterial({ color: shroomColors[j % 5] })); bulb.position.copy(at2).add(new T.Vector3(0, -0.42, 0)); const sp = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: shroomColors[j % 5], blending: T.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(0.9); sp.position.copy(bulb.position); world.add(drop, bulb, sp); }
        }
      });
    }
    // Hollow Elder: the road runs through the root-hollow under a colossal tree. Bark outside and in, thick closed mouths,
    // roots arching over both entrances and gripping the ground, moss on top, glowing fungus lighting the way.
    const H0 = 0.44, H1 = 0.53;
    keepOut(H0 - 0.015, H1 + 0.015, 24);
    const bark = new T.MeshStandardMaterial({ map: TEX.bark(), color: 0x8a6a8a, roughness: 1, side: T.DoubleSide, flatShading: true });
    const hin = shell(H0, H1, { radius: 12, height: 11.5, material: bark, jitter: 1.2, step: 3, k: 18, smooth: true, uvScale: 5 });
    const hout = shell(H0, H1, { radius: 17, height: 16, material: bark, jitter: 1.8, step: 3, k: 18, smooth: true, uvScale: 6 });
    rim(hin, hout, 0, bark); rim(hin, hout, 1, bark);
    const UPV = new T.Vector3(0, 1, 0), rootRod = (a, b, r0, r1) => { const d = new T.Vector3().subVectors(b, a), o = new T.Mesh(new T.CylinderGeometry(r1, r0, d.length(), 7), bark); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UPV, d.normalize()); world.add(o); };
    for (const f of [H0, H1]) { const q = at(f), dir = f === H0 ? -1 : 1; for (let k = 0; k < 4; k++) { const pts = []; for (let j = 0; j <= 10; j++) { const a = (j / 10) * Math.PI, lat = Math.cos(a) * (15.5 + k * 0.8), up = Math.sin(a) * (15 + k * 0.8); pts.push(new T.Vector3(q.x + q.nx * lat + q.tx * dir * (k * 1.6 + Math.sin(j * 0.9) * 0.6), q.y - 0.8 + up, q.z + q.nz * lat + q.tz * dir * (k * 1.6 + Math.sin(j * 0.9) * 0.6))); } world.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.9 - k * 0.12, 7), bark)); } } // roots arch over each mouth
    hout.pts.forEach((p, i) => { if (i % 2) return; const mb = rockBlob(3 + rand() * 2.5, mossM, 0.35); mb.position.set(p.x + p.nx * (rand() - 0.5) * 14, p.y - 0.6 + 16, p.z + p.nz * (rand() - 0.5) * 14); world.add(mb); for (const sd of [-1, 1]) { const a = new T.Vector3(p.x + p.nx * sd * 16, p.y + 6 + rand() * 4, p.z + p.nz * sd * 16), b = new T.Vector3(p.x + p.nx * sd * (24 + rand() * 6) + p.tx * (rand() - 0.5) * 6, p.y - 1, p.z + p.nz * sd * (24 + rand() * 6) + p.tz * (rand() - 0.5) * 6); if (i % 4 === 0) rootRod(a, b, 1.4, 0.5); } });
    hin.pts.forEach((p, i) => { if (i % 2) return; for (const j of [1, 17]) { const q = hin.rings[i][j], h = 0.8 + rand() * 1.4, st = new T.Mesh(new T.CylinderGeometry(0.12, 0.18, h, 6), stemM), cp = new T.Mesh(new T.SphereGeometry(0.5 + rand() * 0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowCapM(shroomColors[i % 5])); st.position.set(q[0], Math.max(q[1], p.y - 0.4) + h / 2, q[2]); cp.position.set(q[0], Math.max(q[1], p.y - 0.4) + h, q[2]); cp.scale.y = 0.6; world.add(st, cp); } });
    samples(H0, H1, 9).forEach((p, k) => { const l = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: k % 2 ? 0xffc46a : 0xd36bff, blending: T.AdditiveBlending, depthWrite: false })); l.scale.setScalar(2.2); place(l, p, k % 2 ? 1 : -1, 5.5, 7.5); });
    // the great trunk stands right on top of the hollow, its flared base becoming the hill you ride through
    const mid = at((H0 + H1) / 2), trunk = new T.Mesh(new T.CylinderGeometry(12, 19, 90, 16, 4), bark); trunk.position.set(mid.x, mid.y + 14 + 45, mid.z); world.add(trunk);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, lat = Math.cos(a), along = Math.sin(a); if (Math.abs(along) > 0.75) continue; const top = new T.Vector3(mid.x + (mid.nx * lat + mid.tx * along) * 16, mid.y + 22, mid.z + (mid.nz * lat + mid.tz * along) * 16), foot = new T.Vector3(mid.x + (mid.nx * lat + mid.tx * along) * 30, mid.y - 1, mid.z + (mid.nz * lat + mid.tz * along) * 30); rootRod(top, foot, 3.2, 1.2); } // buttress roots, never across the road
    for (let k = 0; k < 7; k++) { const blob = rockBlob(26 + rand() * 14, std(0x2f6a5a, { emissive: 0x0a2a2a }), 0.6); blob.position.set(trunk.position.x + (rand() - 0.5) * 70, mid.y + 100 + rand() * 20, trunk.position.z + (rand() - 0.5) * 70); world.add(blob); }
    light(mid, 0xd36bff, 55, 40, 6);
    // Spore Bounce: a giant spongy cap over the bounce ramp (it launches you), giant bounce-shrooms either side puffing spores.
    {
      const SF = config.features.find((x) => x.type === "ramp" && x.f < 0.8)?.f ?? 0.655, sq = at(SF);
      keepOut(SF - 0.02, SF + 0.02, 16);
      /* the launch ramp itself is the spongy spotted cap now (scene.js): no flat pad under it */
      const puffs = [];
      for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) {
        const q = at(SF + (k - 0.5) * 0.02), h = 7 + k * 3, st = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, h, 10), stemM); place(st, q, sd, 12 + k * 4, h / 2);
        const cp = new T.Mesh(new T.SphereGeometry(5.5 + k, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glowCapM(shroomColors[(k + (sd > 0 ? 2 : 0)) % 5])); place(cp, q, sd, 12 + k * 4, h - 0.3); cp.scale.y = 0.45; cp.userData.dynamic = true;
        snap([st, cp], st.position.x, st.position.z, q.y, -0.5); // stems stand on the real ground, not the road's height
        for (let j = 0; j < 3; j++) { const a = j * 2.1 + k, gill = new T.Mesh(new T.SphereGeometry(1.2 + j * 0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowCapM(shroomColors[(j + k + 1) % 5])); gill.position.set(st.position.x + Math.cos(a) * (3 + j), q.y + 0.4, st.position.z + Math.sin(a) * (3 + j)); gill.scale.y = 0.55; world.add(gill); snap(gill, gill.position.x, gill.position.z, q.y, -0.3); } // little shrooms at the foot
        const base = cp.position; anims.push((t) => cp.scale.set(1 + Math.sin(t * 2.2 + k + sd) * 0.04, 0.45 - Math.sin(t * 2.2 + k + sd) * 0.06, 1 + Math.sin(t * 2.2 + k + sd) * 0.04));
        for (let j = 0; j < 8; j++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xe8d0ff, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); sp.userData = { base, ph: j / 8 + k * 0.3 }; world.add(sp); puffs.push(sp); }
      }
      anims.push((t) => { puffs.forEach((sp) => { const u = (t * 0.25 + sp.userData.ph) % 1; sp.position.set(sp.userData.base.x + Math.sin(sp.userData.ph * 20) * u * 4, sp.userData.base.y + 2 + u * 9, sp.userData.base.z + Math.cos(sp.userData.ph * 20) * u * 4); sp.scale.setScalar(0.6 + u * 1.6); sp.material.opacity = 0.8 * (1 - u); }); });
    }
    // Glimmer Lake: a glowing lake under the whole lily bridge (the ground is cut away), lily pads and lotus all around it.
    {
      const BF = config.features.find((x) => x.type === "bridge")?.f ?? 0.74, B0 = BF - 0.055, B1 = BF + 0.055;
      samples(B0, B1, 5).forEach((p) => keepOutPoint(p.x, p.z, 26, p.y - 3.6));
      const wpts = samples(B0 - 0.01, B1 + 0.01, 3), pos = [], idx = [];
      // the shore: ground raised to just above the water along both banks, so the lake meets land instead of floating over a pit
      for (const sd of [-1, 1]) zones.push({ pts: samples(B0 - 0.01, B1 + 0.01, 4).map((p) => ({ x: p.x + p.nx * sd * 25, z: p.z + p.nz * sd * 25, y: p.y - 3.2 + 0.6 })), half: 2.5, flatten: true });
      wpts.forEach((p, i) => { for (const lat of [-27, 27]) pos.push(p.x + p.nx * lat, p.y - 3.2, p.z + p.nz * lat); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      world.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x2a6a8a, emissive: 0x1a6a7a, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.1, side: T.DoubleSide })));
      const dk = samples(B0, B1, 3), dpos = [], didx = [];
      dk.forEach((p, i) => { const w = widthAt(((B0 + ((B1 - B0) * i) / (dk.length - 1)) % 1) * L, id) + 0.9; for (const [lat, dy] of [[-w, -0.06], [-w, -1.1], [w, -1.1], [w, -0.06]]) dpos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat); if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; didx.push(a, b, a + 1, a + 1, b, b + 1); } });
      { const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dpos, 3)); dg.setIndex(didx); dg.computeVertexNormals(); world.add(new T.Mesh(dg, std(0x4a3a5a, { side: T.DoubleSide }))); }
      // reeds, ferns and mossy stones along the waterline
      { const reedM = std(0x4a8a5a), fernM = std(0x3a7a4a, { side: T.DoubleSide }), mossStone = std(0x3f6a4a, { emissive: 0x0a2a1a });
        samples(B0 - 0.005, B1 + 0.005, 3.2).forEach((q, i) => { for (const sd of [-1, 1]) { const lat = 21.5 + rand() * 2.5, x = q.x + q.nx * sd * lat, z = q.z + q.nz * sd * lat, y = q.y - 3.2;
          if (i % 2 === 0) { const st = rockBlob(0.9 + rand() * 0.9, mossStone, 0.5); st.position.set(x, y, z); world.add(st); }
          for (let r = 0; r < 4; r++) { const h = 1.2 + rand() * 1.4, reed = new T.Mesh(new T.ConeGeometry(0.06, h, 3), reedM); reed.position.set(x + (rand() - 0.5) * 1.6, y + h / 2 - 0.2, z + (rand() - 0.5) * 1.6); reed.rotation.set((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3); world.add(reed); if (r === 0 && i % 3 === 0) { const tip = new T.Mesh(new T.CapsuleGeometry(0.08, 0.3, 2, 5), std(0x6a4a2a)); tip.position.set(reed.position.x, y + h - 0.3, reed.position.z); world.add(tip); } }
          if (i % 2) { const fx = q.x + q.nx * sd * (lat + 2.5), fz = q.z + q.nz * sd * (lat + 2.5); for (let j = 0; j < 5; j++) { const fr = new T.Mesh(new T.PlaneGeometry(0.5, 1.8), fernM); fr.position.set(fx, y + 0.8, fz); fr.rotation.set(-0.6, (j / 5) * Math.PI * 2, 0, "YXZ"); world.add(fr); } } } }); }
      for (let k = 0; k < 40; k++) { const q = at(B0 + rand() * (B1 - B0)), sd = rand() > 0.5 ? 1 : -1, off = 7 + rand() * 13, r = 1.2 + rand() * 2.4, pad = new T.Mesh(new T.CylinderGeometry(r, r, 0.12, 14, 1, false, 0.3, Math.PI * 2 - 0.6), std(0x3f9a5a)); pad.position.set(q.x + q.nx * sd * off, q.y - 3.1, q.z + q.nz * sd * off); pad.rotation.y = rand() * 6; world.add(pad); if (k % 3 === 0) { const lotus = new T.Mesh(new T.ConeGeometry(0.5, 0.8, 6), glowCapM(shroomColors[k % 5])); lotus.position.set(pad.position.x, q.y - 2.7, pad.position.z); world.add(lotus); } }
    }
    // Moonwillow End: huge glowing willows lining the last stretch, their crowns reaching right over the road and curtains
    // of glowing strands hanging above the riders (always high enough to ride under).
    { const trunkM = new T.MeshStandardMaterial({ map: TEX.bark(), color: 0xa898b0, roughness: 1, flatShading: true, emissive: 0x1a1024 }), crownM = std(0x3a6a6a, { emissive: 0x1a4a4a }), crownM2 = std(0x2f5a62, { emissive: 0x143a40 });
      const strandMs = shroomColors.map((c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false }));
      for (let k = 0; k < 11; k++) {
        const q = at(0.895 + k * 0.0085), sd = k % 2 ? 1 : -1, off = 10.5 + (k % 3) * 1.2, x = q.x + q.nx * sd * off, z = q.z + q.nz * sd * off;
        if (roadClearance(x, z, id, 2.5) < 1.5) continue;
        const y = groundHeight(x, z), H = 13 + (k % 3) * 2, tree = [];
        const tr = new T.Mesh(new T.CylinderGeometry(1.0, 1.9, H + 5, 9), trunkM); tr.position.set(x, y + H / 2 - 2.5, z); world.add(tr); tree.push(tr); /* rooted 5 m down: never floats where the bank dips */
        // the trunk leans out over the road: a thick bough from the top toward the centre line
        const top = new T.Vector3(x, y + H, z), over = new T.Vector3(q.x + q.nx * sd * 1.5, Math.max(y + H + 1, q.y + 12.5), q.z + q.nz * sd * 1.5), bough = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(top, new T.Vector3((top.x + over.x) / 2, top.y + 3, (top.z + over.z) / 2), over), 10, 0.55, 6), trunkM); world.add(bough); tree.push(bough);
        // crowns: one over the trunk, two along the bough so the canopy covers most of the road
        for (const [t, r] of [[0, 7.5], [0.55, 6], [1, 5]]) { const c = new T.Mesh(new T.SphereGeometry(r, 14, 9), t === 0.55 ? crownM2 : crownM); c.position.lerpVectors(top, over, t).add(new T.Vector3(0, 2.2 - t * 0.8, 0)); c.scale.y = 0.6; world.add(c); tree.push(c);
          // hanging strands round each crown's rim; over the road they stop 6 m above it
          for (let j = 0; j < 16; j++) { const a2 = (j / 16) * Math.PI * 2 + k, sx = c.position.x + Math.cos(a2) * r * 0.92, sz = c.position.z + Math.sin(a2) * r * 0.92, rimY = c.position.y - r * 0.25, overRoad = roadClearance(sx, sz, id, 0) < 2.5, floor = overRoad ? q.y + 6.2 : y + 0.8, len = Math.max(1.5, Math.min(rimY - floor, 4 + rand() * 6)), st = new T.Mesh(new T.PlaneGeometry(0.35, len), strandMs[j % 5]); st.position.set(sx, rimY - len / 2, sz); st.rotation.y = -a2; world.add(st); tree.push(st); } }
      }
    }
    surroundings("fey");
  }

  // ================= SUNSCAR BAZAAR: oasis gate, market run, dragon's ribs, tomb of the sun king =================
  if (id === "dune") {
    const sandstone = std(0xd8b07a), sandDark = std(0xb8885a), bone = std(0xf0e6d0, { flatShading: false, roughness: 0.7 }), goldM = std(0xffcc3d, { metalness: 0.8, roughness: 0.3, flatShading: false });
    // Oasis gate: obelisks, lintel with a sun disc, palms and a pool
    const og = at(0.012), gate = new T.Group(); place(gate, og);
    for (const s of [-1, 1]) { const ob = new T.Mesh(new T.CylinderGeometry(0.9, 1.6, 15, 4), sandstone); ob.position.set(s * 9.5, 7.5, 0); ob.rotation.y = Math.PI / 4; gate.add(ob); const pl = new T.Mesh(new T.BoxGeometry(3.6, 12, 3.6), sandDark); pl.position.set(s * 9.5, -5.6, 0); gate.add(pl); const pc = new T.Mesh(new T.BoxGeometry(4, 0.6, 4), sandstone); pc.position.set(s * 9.5, 0.3, 0); gate.add(pc); const tip = new T.Mesh(new T.ConeGeometry(1.2, 2.2, 4), goldM); tip.position.set(s * 9.5, 16, 0); tip.rotation.y = Math.PI / 4; gate.add(tip); }
    const lint = new T.Mesh(new T.BoxGeometry(22, 2, 2.4), sandstone); lint.position.y = 13; gate.add(lint);
    const sun = new T.Mesh(new T.CircleGeometry(2.4, 24), new T.MeshBasicMaterial({ color: 0xffcc3d, side: T.DoubleSide })); sun.position.set(0, 13, 1.25); gate.add(sun);
    // Date palms: tall ringed trunks that curve as they rise, a full crown of long arching fronds with leaflets, a cluster of dates.
    // lean = { x, z, amt } bends the whole palm that way (the ones by the road arch out over the track).
    const palmMats = { trunk: std(0x8a6a3a), ring: std(0x6a4e2a), frond: new T.MeshStandardMaterial({ color: 0x4f8a3a, side: T.DoubleSide, roughness: 0.9 }), frondDark: new T.MeshStandardMaterial({ color: 0x3a6e2c, side: T.DoubleSide, roughness: 0.9 }), date: std(0x8a4a1e) };
    function frondGeo(len, droop) { const pos = [], idx = [], N = 12; for (let i = 0; i <= N; i++) { const t = i / N, x = t * len, y = Math.sin(t * Math.PI * 0.5) * len * 0.22 - t * t * len * droop, w = Math.sin(t * Math.PI) * 0.7 + 0.05; for (const sd of [-1, 1]) pos.push(x, y - Math.abs(sd) * 0.05, sd * w * (i % 2 ? 1.25 : 0.85)); pos.push(x, y + 0.04, 0); if (i) { const a = (i - 1) * 3, b = i * 3; idx.push(a, b, a + 2, a + 2, b, b + 2, a + 2, b + 2, a + 1, a + 1, b + 2, b + 1); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
    const palm = (x, z, y, h, lean = null) => {
      const g = new T.Group(); g.position.set(x, y, z); world.add(g);
      const lx = lean ? lean.x : (rand() - 0.5), lz = lean ? lean.z : (rand() - 0.5), ln = Math.hypot(lx, lz) || 1, amt = lean ? lean.amt : 0.12 + rand() * 0.15;
      const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8, bend = Math.pow(t, 1.8) * h * amt; pts.push(new T.Vector3((lx / ln) * bend, t * h, (lz / ln) * bend)); }
      const curve = new T.CatmullRomCurve3(pts);
      g.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.38, 8), palmMats.trunk));
      for (let k = 1; k < 14; k++) { const q = curve.getPoint(k / 14), r = new T.Mesh(new T.TorusGeometry(0.4 - k * 0.006, 0.07, 5, 10), palmMats.ring); r.position.copy(q); r.rotation.x = Math.PI / 2; g.add(r); }
      const top = curve.getPoint(1), crown = new T.Group(); crown.position.copy(top); g.add(crown);
      for (let k = 0; k < 11; k++) { const fr = new T.Mesh(frondGeo(h * 0.42 + rand() * 1.2, 0.5 + rand() * 0.35), k % 2 ? palmMats.frond : palmMats.frondDark); fr.rotation.set(0, (k / 11) * Math.PI * 2 + rand() * 0.2, (k % 3) * 0.12 - 0.05); crown.add(fr); }
      for (let k = 0; k < 9; k++) { const dt = new T.Mesh(new T.SphereGeometry(0.22, 6, 5), palmMats.date); dt.position.set(Math.cos(k) * 0.5, -0.4 - (k % 3) * 0.2, Math.sin(k) * 0.5); crown.add(dt); }
      return g;
    };
    const oasis = at(0.04), pool = new T.Mesh(new T.CircleGeometry(14, 24), new T.MeshStandardMaterial({ color: 0x3aa8c8, metalness: 0.4, roughness: 0.1 })); pool.rotation.x = -Math.PI / 2; pool.position.set(oasis.x + oasis.nx * 28, oasis.y - 0.6, oasis.z + oasis.nz * 28); world.add(pool); keepOutPoint(pool.position.x, pool.position.z, 13, pool.position.y);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, x = pool.position.x + Math.cos(a) * 16, z = pool.position.z + Math.sin(a) * 16; if (roadClearance(x, z, id, 0) > 3) palm(x, z, Math.min(groundHeight(x, z), pool.position.y + 0.9), 10 + rand() * 5); }
    for (let k = 0; k < 16; k++) { const p = at(0.04 + k * 0.0055), s = k % 2 ? 1 : -1, near = k % 3 !== 2, off = near ? 9.2 + rand() * 1.5 : 14 + rand() * 8, x = p.x + p.nx * s * off, z = p.z + p.nz * s * off; if (roadClearance(x, z, id, 0.5) < 1.5) continue; palm(x, z, groundHeight(x, z) - 0.2, near ? 13 + rand() * 4 : 10 + rand() * 4, near ? { x: -p.nx * s, z: -p.nz * s, amt: 0.32 + rand() * 0.12 } : null); } // tall palms, the near ones arching out over the road
    // Bazaar Run: stalls with striped awnings, crates and jars; bunting and lanterns strung across the road
    const B0 = 0.12, B1 = 0.28; keepOut(B0 - 0.01, B1 + 0.01, 24);
    const clays = [0xd8b07a, 0xc89a64, 0xe8d0a8, 0xb87a4a, 0xf0e2c4], adM = clays.map((c) => std(c)), darkDoor = std(0x3a2414), beamM = std(0x6a4426);
    function adobe(x, z, y, ry, v, tall = 0) {
      const g = new T.Group(); g.position.set(x, y - 0.3, z); g.rotation.y = ry; world.add(g);
      const w = 6 + (v % 3) * 1.6 + tall * 0.25, h = 7.5 + (v % 4) * 1.5 + tall, d = 5 + tall * 0.3, m = adM[v % adM.length]; // two storeys at least: the street reads as a town
      snap(g, x, z, y, -0.3, w * 0.45);
      if (tall && v % 3 === 1) { const tw = new T.Mesh(new T.CylinderGeometry(1.1, 1.3, 7, 10), adM[(v + 1) % adM.length]); tw.position.set(w * 0.3, h + 3.5, 0); g.add(tw); const td = new T.Mesh(new T.SphereGeometry(1.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), goldM); td.position.set(w * 0.3, h + 7, 0); g.add(td); const tsp = new T.Mesh(new T.ConeGeometry(0.15, 1.2, 6), goldM); tsp.position.set(w * 0.3, h + 8.6, 0); g.add(tsp); } // a minaret on some of the back row
      const body = new T.Mesh(new T.BoxGeometry(w, h + 3, d), m); body.position.y = (h - 3) / 2; g.add(body);
      if (v % 3 === 0) { const dome = new T.Mesh(new T.SphereGeometry(Math.min(w, d) * 0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), adM[(v + 2) % adM.length]); dome.position.y = h; g.add(dome); }
      else for (let k = 0; k < 6; k++) { const pp = new T.Mesh(new T.BoxGeometry(w / 6 - 0.15, 0.6, 0.4), m); pp.position.set(-w / 2 + (k + 0.5) * (w / 6), h + 0.3, d / 2 - 0.2); if (k % 2 === 0) g.add(pp); }
      const door = new T.Mesh(new T.BoxGeometry(1.4, 2.4, 0.2), darkDoor); door.position.set(-w * 0.18, 1.2, d / 2 + 0.02); g.add(door);
      const arch = new T.Mesh(new T.CircleGeometry(0.7, 12, 0, Math.PI), darkDoor); arch.position.set(-w * 0.18, 2.4, d / 2 + 0.03); g.add(arch);
      for (const wx of [0.2, 0.36]) { const win = new T.Mesh(new T.BoxGeometry(0.7, 0.8, 0.1), darkDoor); win.position.set(w * wx, h * 0.62, d / 2 + 0.02); g.add(win); }
      for (let k = 0; k < 4; k++) { const vg = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.9, 6), beamM); vg.rotation.x = Math.PI / 2; vg.position.set(-w / 2 + 0.8 + k * (w - 1.6) / 3, h - 0.6, d / 2 + 0.35); g.add(vg); }
      if (v % 2) { const cloth = new T.Mesh(new T.PlaneGeometry(1.6, 1.2), new T.MeshStandardMaterial({ color: [0xc4342a, 0x2a6ac2, 0xe07d12][v % 3], side: T.DoubleSide })); cloth.position.set(w * 0.28, h * 0.4, d / 2 + 0.6); cloth.rotation.x = -0.5; g.add(cloth); }
    }
    surface(B0, B1, new T.MeshStandardMaterial({ map: TEX.flag(), color: 0xe8c89a, roughness: 0.95 }), 6.6, 8);
    const awnColors = [["#c4342a", "#f4e6c4"], ["#2a6ac2", "#f4e6c4"], ["#2f8a4a", "#ffcc3d"], ["#8a3ab0", "#f4e6c4"], ["#e07d12", "#2a1a10"]];
    const awnTex = awnColors.map(([a, b]) => canvasTex(128, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 16, 0, 16, h); } }));
    samples(B0, B1, 11).forEach((p, k) => {
      for (const s of [-1, 1]) {
        if ((k + (s > 0 ? 1 : 0)) % 3 === 0) continue;
        const stall = new T.Group(); place(stall, p, s, 10.5); stall.rotation.y = Math.atan2(-s * p.nx, -s * p.nz); world.add(stall); // the counter faces the road
        const wood = std(0x7a4a26);
        for (const [dx, dz] of [[-2.2, -1.2], [2.2, -1.2], [-2.2, 1.4], [2.2, 1.4]]) { const ph = 3.72 - (dz + 1.23) * 0.288; const post = new T.Mesh(new T.BoxGeometry(0.2, ph, 0.2), wood); post.position.set(dx, ph / 2, dz); stall.add(post); } // each post meets the sloped awning exactly
        const awn = new T.Mesh(new T.PlaneGeometry(5, 3.4), new T.MeshStandardMaterial({ map: awnTex[(k + (s > 0 ? 2 : 0)) % awnTex.length], side: T.DoubleSide, roughness: 1 })); awn.position.set(0, 3.25, 0.4); awn.rotation.x = -Math.PI / 2 + 0.28; stall.add(awn);
        const counter = new T.Mesh(new T.BoxGeometry(4.4, 1, 1), wood); counter.position.set(0, 0.5, 1.1); stall.add(counter);
        for (let j = 0; j < 4; j++) { const jar = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), std([0xc8743a, 0x2a6ac2, 0xd8b07a, 0x8a3ab0][j])); jar.position.set(-1.5 + j, 1.2, 1.1); jar.scale.y = 1.2; stall.add(jar); }
        const crate = new T.Mesh(new T.BoxGeometry(1, 1, 1), std(0x9a6232)); crate.position.set(2.8, 0.5, -0.4); stall.add(crate);
      }
      // the street behind the stalls: mud-brick and clay houses, domes, parapets, vigas, arched doorways
      for (const s of [-1, 1]) { const off = 17 + ((k * 3 + (s > 0 ? 1 : 0)) % 3) * 1.6, x = p.x + p.nx * s * off, z = p.z + p.nz * s * off; if (roadClearance(x, z, id, 4) < 2) continue; adobe(x, z, groundHeight(x, z), Math.atan2(-s * p.nx, -s * p.nz), k * 2 + (s > 0 ? 1 : 0)); }
      // a second, taller row behind (offset half a house along the street), so the town has depth
      { const pb = at(B0 + (B1 - B0) * Math.min(1, (k + 0.5) / Math.ceil(((B1 - B0) * L) / 11))); for (const s of [-1, 1]) { const off = 26 + ((k + (s > 0 ? 2 : 0)) % 3) * 2, x = pb.x + pb.nx * s * off, z = pb.z + pb.nz * s * off; if (roadClearance(x, z, id, 5) < 3) continue; adobe(x, z, groundHeight(x, z), Math.atan2(-s * pb.nx, -s * pb.nz), k * 2 + 5 + (s > 0 ? 1 : 0), 4 + (k % 3) * 2); } }
      if (true) { // bunting across the road, tied to tall striped masts at both ends (between the stalls, not on them)
        const pm = at(B0 + (B1 - B0) * Math.min(1, (k + 0.5) / Math.ceil(((B1 - B0) * L) / 11))), mastM = std(0x6a4426);
        const left = new T.Vector3(pm.x - pm.nx * 9.4, pm.y + 6.8, pm.z - pm.nz * 9.4), right = new T.Vector3(pm.x + pm.nx * 9.4, pm.y + 6.8, pm.z + pm.nz * 9.4), p = pm;
        for (const end of [left, right]) { const gy = Math.min(pm.y, groundHeight(end.x, end.z)) - 1.2, mh = end.y + 0.6 - gy, mast = new T.Mesh(new T.CylinderGeometry(0.12, 0.18, mh, 7), mastM); mast.position.set(end.x, gy + mh / 2, end.z); world.add(mast); const fin = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), goldM); fin.position.set(end.x, end.y + 0.75, end.z); world.add(fin); }
        const curve = new T.QuadraticBezierCurve3(left, new T.Vector3(p.x, p.y + 4.8, p.z), right);
        world.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.04, 4), std(0x3a2a1a)));
        for (let j = 1; j < 16; j++) { const q = curve.getPoint(j / 16), flag = new T.Mesh(new T.ConeGeometry(0.35, 0.8, 3), new T.MeshBasicMaterial({ color: [0xc4342a, 0xffcc3d, 0x2a6ac2, 0x2f8a4a, 0xe07d12, 0x8a3ab0][(j + k) % 6], side: T.DoubleSide })); flag.position.set(q.x, q.y - 0.45, q.z); flag.rotation.x = Math.PI; world.add(flag); }
        const lan = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xffb04a, blending: T.AdditiveBlending, depthWrite: false })); lan.scale.setScalar(1.6); lan.position.copy(curve.getPoint(0.5)).add(new T.Vector3(0, -0.6, 0)); world.add(lan);
      }
    });
    // Dragon's Ribs: a colossal skeleton the road runs through
    const R0 = 0.32, R1 = 0.46; keepOut(R0 - 0.02, R1 + 0.01, 24);
    const boneDark = std(0xd8ccb0, { flatShading: false, roughness: 0.8 }), spineTop = [];
    samples(R0 + 0.008, R1, 10).forEach((p, k, arr) => {
      const t = k / (arr.length - 1), H = 13 + Math.sin(t * Math.PI) * 9, thick = 0.55 + Math.sin(t * Math.PI) * 0.35;
      for (const side of [-1, 1]) { // each rib: thick at the spine, curving out, tapering to a knobbed tip half-buried in the sand
        const pts = []; for (let j = 0; j <= 8; j++) { const a = Math.PI / 2 + side * (j / 8) * (Math.PI / 2 + 0.1), sw = 1 + Math.sin((j / 8) * Math.PI) * 0.08; pts.push(new T.Vector3(p.x + p.nx * Math.cos(a) * 12.5 * sw - p.tx * j * 0.25, p.y - 0.5 + Math.sin(a) * H, p.z + p.nz * Math.cos(a) * 12.5 * sw - p.tz * j * 0.25)); }
        const c = new T.CatmullRomCurve3(pts), rib = new T.Mesh(new T.TubeGeometry(c, 20, thick, 8), bone);
        world.add(rib);
        const tip = new T.Mesh(new T.SphereGeometry(thick * 1.5, 10, 8), boneDark); tip.position.copy(pts[8]); world.add(tip);
        const head = new T.Mesh(new T.SphereGeometry(thick * 1.3, 10, 8), boneDark); head.position.copy(pts[1]); world.add(head);
      }
      const v = new T.Mesh(new T.DodecahedronGeometry(1.4 + Math.sin(t * Math.PI), 1), bone); place(v, p, 0, 0, H + 0.4); spineTop.push(v.position.clone());
      const spike = new T.Mesh(new T.ConeGeometry(0.5 + Math.sin(t * Math.PI) * 0.3, 3 + Math.sin(t * Math.PI) * 2.5, 6), boneDark); place(spike, p, 0, 0, H + 2.6 + Math.sin(t * Math.PI)); spike.rotation.x = -0.35; // a dorsal spine on every vertebra
      for (const sd of [-1, 1]) { const tr = new T.Mesh(new T.ConeGeometry(0.3, 2.4, 5), boneDark); place(tr, p, sd, 1.8, H); tr.rotation.z = -sd * 1.2; }
    });
    world.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(spineTop), 40, 0.7, 8), boneDark)); // the spine joining the vertebrae
    // spine detail: a small vertebra between each big one, and the transverse processes either side
    for (let k = 1; k < spineTop.length; k++) { const m = spineTop[k - 1].clone().lerp(spineTop[k], 0.5), v2 = new T.Mesh(new T.DodecahedronGeometry(0.95, 0), bone); v2.position.copy(m); world.add(v2); const sp2 = new T.Mesh(new T.ConeGeometry(0.32, 1.8, 5), boneDark); sp2.position.copy(m).add(new T.Vector3(0, 1.3, 0)); world.add(sp2); }
    // the wings: two giant bone wings folded down along the OUTSIDE of the ribs, arm bones and long finger bones fanned
    // back toward the tail, tattered membrane hanging between them
    {
      const memM = new T.MeshStandardMaterial({ color: 0x9a6a46, roughness: 0.95, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false });
      const boneTube = (pts, r0, r1) => { const c = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(c, 18, 1, 7), ps = g.attributes.position, segs = 19, ring = 8; for (let i = 0; i < ps.count; i++) { const ri = Math.floor(i / ring), t = Math.min(1, ri / (segs - 1)), cp = c.getPoint(t), k2 = r0 + (r1 - r0) * t; ps.setXYZ(i, cp.x + (ps.getX(i) - cp.x) * k2, cp.y + (ps.getY(i) - cp.y) * k2, cp.z + (ps.getZ(i) - cp.z) * k2); } g.computeVertexNormals(); const m = new T.Mesh(g, bone); m.castShadow = true; world.add(m); return c; };
      const knob = (v, r) => { const k2 = new T.Mesh(new T.SphereGeometry(r, 10, 8), boneDark); k2.position.copy(v); world.add(k2); };
      const P = (f, lat, dy, sd) => { const q = at(f); return new T.Vector3(q.x + q.nx * sd * lat, q.y + dy, q.z + q.nz * sd * lat); };
      for (const sd of [-1, 1]) {
        const fS = R0 + 0.035, S = P(fS, 3, 19, sd), E = P(fS + 0.012, 15.5, 8, sd), W = P(fS + 0.05, 16, 13, sd);
        boneTube([S, P(fS + 0.004, 9, 15, sd), E], 1.6, 1.1); knob(E, 1.9);
        boneTube([E, P(fS + 0.03, 16.2, 11, sd), W], 1.15, 0.85); knob(W, 1.5); if (sd < 0) { const mk = new T.Object3D(); mk.name = "Wing marker"; mk.position.copy(W); world.add(mk); }
        const tips = [];
        for (let j = 0; j < 4; j++) { const ft = fS + 0.06 + j * 0.022, tip = P(ft, 16.5 + j * 0.6, -0.4, sd), mid = W.clone().lerp(tip, 0.5).add(new T.Vector3(0, 3 - j * 0.4, 0)).add(P(ft, 17.5 + j * 0.6, 0, sd).sub(P(ft, 16.5 + j * 0.6, 0, sd))); boneTube([W, mid, tip], 0.8, 0.35); knob(tip, 0.6); tips.push({ mid, tip }); }
        // membrane panels between the arm and each finger, ragged along the lower edge
        const panels = [[S, E, tips[0].tip], [E, W, tips[0].mid], [E, tips[0].mid, tips[0].tip]];
        for (let j = 0; j < 3; j++) panels.push([W, tips[j].mid, tips[j + 1].mid], [tips[j].mid, tips[j].tip, tips[j + 1].mid], [tips[j + 1].mid, tips[j].tip, tips[j + 1].tip]);
        const pos = []; panels.forEach(([a1, b1, c1], i) => { const sag = 0.82 + ((i * 37) % 10) * 0.012; const c2 = a1.clone().lerp(c1, sag); pos.push(a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, (i % 3 === 2 ? c2 : c1).x, (i % 3 === 2 ? c2 : c1).y, (i % 3 === 2 ? c2 : c1).z); });
        const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); mg.computeVertexNormals(); world.add(new T.Mesh(mg, memM));
      }
    }
    // the skull: a big dragon skull half-sunk in the sand at the entrance, jaw half open, turned partly away from the road
    const sk = at(R0 - 0.006), sd0 = -1, skull = new T.Group(); skull.name = "Dragon skull"; place(skull, sk, sd0, 23, -0.8); world.add(skull);
    { const dx = -sk.tx * 0.8 + sk.nx * sd0 * 0.6, dz = -sk.tz * 0.8 + sk.nz * sd0 * 0.6; skull.rotation.set(0, Math.atan2(dx, dz), 0.1); skull.scale.setScalar(1.45); } // looking back up the road, but off to the side
    const dark = std(0x1a120c), sandM = std(0xe2b878, { flatShading: false });
    const cranium = new T.Mesh(new T.DodecahedronGeometry(5, 2), bone); cranium.scale.set(1.05, 0.78, 1.3); cranium.position.set(0, 4.8, -2.6); skull.add(cranium);
    const snout = new T.Mesh(new T.CylinderGeometry(1.5, 3.3, 11, 7), bone); snout.rotation.x = Math.PI / 2; snout.scale.set(1, 1, 0.6); snout.position.set(0, 4.3, 5.2); skull.add(snout);
    for (let k = 0; k < 6; k++) { const nr = new T.Mesh(new T.ConeGeometry(0.35 - k * 0.03, 1.2 - k * 0.1, 5), boneDark); nr.position.set(0, 6.1 - k * 0.22, 0.8 + k * 1.6); nr.rotation.x = -0.5; skull.add(nr); } // ridge along the nose
    for (const s2 of [-1, 1]) {
      const brow = new T.Mesh(new T.BoxGeometry(3.2, 1.1, 3), boneDark); brow.position.set(s2 * 2.5, 7, 0.4); brow.rotation.set(0.15, s2 * 0.25, s2 * -0.3); skull.add(brow);
      const socket = new T.Mesh(new T.SphereGeometry(1.5, 12, 10), dark); socket.position.set(s2 * 2.7, 5.6, 1.0); socket.scale.set(0.8, 0.7, 1); skull.add(socket);
      const eye = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff6a2a, blending: T.AdditiveBlending, depthWrite: false })); eye.scale.setScalar(2.2); eye.position.set(s2 * 2.9, 5.6, 1.8); skull.add(eye);
      const fen = new T.Mesh(new T.SphereGeometry(1.1, 10, 8), dark); fen.position.set(s2 * 3.6, 4.2, -3.2); fen.scale.set(0.5, 1, 1.4); skull.add(fen); // the hole behind the eye
      const nostril = new T.Mesh(new T.SphereGeometry(0.55, 8, 6), dark); nostril.position.set(s2 * 0.7, 4.7, 10.4); nostril.scale.set(1, 0.6, 1.4); skull.add(nostril);
      for (let c = 0; c < 3; c++) { const cheek = new T.Mesh(new T.ConeGeometry(0.6 - c * 0.12, 3.2 - c * 0.6, 6), boneDark); cheek.position.set(s2 * (4.4 - c * 0.2), 3.6 + c * 0.9, -1.5 - c * 1.6); cheek.rotation.set(-1.3, 0, s2 * -0.9); skull.add(cheek); } // cheek frills
      for (const [len, r, yy, xo] of [[1, 0.95, 7.2, 3.1], [0.6, 0.55, 5.8, 4.2]]) { const hp = []; for (let j = 0; j <= 6; j++) { const t = j / 6; hp.push(new T.Vector3(s2 * (xo + t * 3.4 * len), yy + t * 4.5 * len - t * t * 2.6 * len, -4 - t * 8.5 * len)); } skull.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hp), 14, r, 7), boneDark)); const ht = new T.Mesh(new T.ConeGeometry(r, 2.6 * len, 7), boneDark); ht.position.copy(hp[6]); ht.rotation.set(-1.75, 0, s2 * 0.35); skull.add(ht); }
      for (let k = 0; k < 9; k++) { const z = 1.6 + k * 1.0, tooth = new T.Mesh(new T.ConeGeometry(0.26 + (k === 1 ? 0.18 : 0), 1.3 + (k === 1 ? 1 : 0), 5), bone); tooth.position.set(s2 * (2.65 - k * 0.17), 2.45, z); tooth.rotation.x = Math.PI; skull.add(tooth); } // upper teeth, fangs at the front
    }
    for (let k = 0; k < 7; k++) { const a2 = -1.1 + (k / 6) * 2.2, fr = new T.Mesh(new T.ConeGeometry(0.5, 4.2 - Math.abs(a2) * 1.2, 5), boneDark); fr.position.set(Math.sin(a2) * 3.8, 7.6 + Math.cos(a2) * 2.2, -7.4); fr.rotation.set(-1.0, 0, -a2); skull.add(fr); } // a crest frill fanned round the back of the head
    // lower jaw on its own hinge, dropped half open
    const jaw = new T.Group(); jaw.position.set(0, 3.0, -2.4); jaw.rotation.x = 0.42; skull.add(jaw);
    for (const s2 of [-1, 1]) { const mp = [new T.Vector3(s2 * 3.0, 0, -0.6), new T.Vector3(s2 * 2.7, -0.7, 4), new T.Vector3(s2 * 1.9, -0.4, 8.2), new T.Vector3(s2 * 0.9, -0.1, 11.2)]; jaw.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mp), 16, 0.6, 7), boneDark)); for (let k = 0; k < 7; k++) { const t = 0.3 + k * 0.1, q = new T.CatmullRomCurve3(mp).getPoint(t), tooth = new T.Mesh(new T.ConeGeometry(0.22, 1 + (k === 6 ? 0.6 : 0), 5), bone); tooth.position.set(q.x, q.y + 0.85, q.z); jaw.add(tooth); } } // curved mandibles meeting at the chin
    { const chin = new T.Mesh(new T.SphereGeometry(1.1, 10, 8), boneDark); chin.position.set(0, -0.1, 11.4); chin.scale.set(1.4, 0.7, 1); jaw.add(chin); }
    for (let k = 0; k < 6; k++) { const nv = new T.Mesh(new T.DodecahedronGeometry(1.5 - k * 0.12, 0), boneDark); nv.position.set(0, 2.6 - k * 0.55, -8.6 - k * 2.5); skull.add(nv); const ns = new T.Mesh(new T.ConeGeometry(0.3, 1.6, 5), boneDark); ns.position.set(0, 3.9 - k * 0.55, -8.6 - k * 2.5); ns.rotation.x = -0.4; skull.add(ns); } // neck bones sinking into the sand
    keepOutPoint(skull.position.x, skull.position.z, 20);
    // Tomb of the Sun King: a pyramid you dive straight through, torch-lit hieroglyph halls
    const P0 = 0.575, P1 = 0.645; keepOut(P0 - 0.015, P1 + 0.015, 24);
    const glyphTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#c8a070"; x.fillRect(0, 0, w, h); x.strokeStyle = "#8a5a2a"; x.lineWidth = 3; for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 64 + 2); x.lineTo(w, r * 64 + 2); x.stroke(); for (let c = 0; c < 6; c++) { const cx = 20 + c * 40, cy = r * 64 + 34; x.beginPath(); const kind = (r * 7 + c * 3) % 4; if (kind === 0) x.arc(cx, cy, 10, 0, 7); else if (kind === 1) { x.moveTo(cx - 10, cy + 12); x.lineTo(cx, cy - 12); x.lineTo(cx + 10, cy + 12); } else if (kind === 2) { x.moveTo(cx, cy - 14); x.lineTo(cx, cy + 14); x.moveTo(cx - 8, cy - 6); x.lineTo(cx + 8, cy - 6); } else { x.ellipse(cx, cy, 12, 6, 0, 0, 7); x.moveTo(cx + 2, cy); x.arc(cx, cy, 2, 0, 7); } x.stroke(); } } speckle(x, w, h, 1500, 0.15); });
    // Torch-warmed walls: the hieroglyphs glow faintly so the tomb reads even in deep shadow.
    const glyphs = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.95, map: glyphTex, emissiveMap: glyphTex, emissive: 0xb07a3a, emissiveIntensity: 0.55 });
    shell(P0, P1, { radius: 11.5, height: 11, material: glyphs, step: 3, k: 12 });
    // The pyramid is laid out along the tomb itself: the road goes in through the middle of one face and out the opposite one,
    // so no sloped face ever cuts across the road outside. A stepped portal block with a sun disc frames each entrance.
    {
      const e0 = at(P0), e1 = at(P1), dx = e1.x - e0.x, dz = e1.z - e0.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      // Smuggler's Run passes beside the tomb: slide the pyramid 14 m away from it (the road still enters through the doors)
      const feyQ = (SHORTCUTS[id] || []).flatMap((_, i) => Array.from({ length: 81 }, (_, k) => shortcutPoint(id, i, k / 80)));
      const mx = (e0.x + e1.x) / 2, mz = (e0.z + e1.z) / 2, feySide = Math.sign(feyQ.reduce((a, q) => a + ((q.x - mx) * uz + (q.z - mz) * -ux) / Math.max(1, Math.hypot(q.x - mx, q.z - mz)), 0)) || 1;
      const cx = mx - uz * feySide * 14, cz = mz + ux * feySide * 14;
      let dev = 0, low = Infinity; samples(P0, P1, 4).forEach((q) => { dev = Math.max(dev, Math.abs((q.x - cx) * -uz + (q.z - cz) * ux)); low = Math.min(low, q.y); });
      let along = len / 2 * 0.97, cross = Math.max(along, dev + 18), H = Math.min(along, cross) * 0.95;
      // shrink until no stretch of road outside the tomb passes under a face (the road may curve in at an angle)
      const rot = Math.atan2(ux, uz), cr = Math.cos(rot), sr = Math.sin(rot), outside = [...samples(P0 - 0.09, P0 - 0.002, 3), ...samples(P1 + 0.002, P1 + 0.09, 3)];
      const doorX = (q) => (q.x - cx) * uz + (q.z - cz) * -ux, d0x = doorX(e0), d1x = doorX(e1);
      const feyCovers = () => feyQ.some((q) => { const lx = (q.x - cx) * uz + (q.z - cz) * -ux, lz = (q.x - cx) * ux + (q.z - cz) * uz, m = Math.max(Math.abs(lx) / (cross + 8), Math.abs(lz) / (along + 8)); return m < 1 && low - 1 + H * (1 - m) > q.y - 1; }); // the Fey Path never runs through a face
      const covers = () => feyCovers() || outside.some((q) => { const lx = (q.x - cx) * uz + (q.z - cz) * -ux, lz = (q.x - cx) * ux + (q.z - cz) * uz; if (Math.abs(lx - (lz < 0 ? d0x : d1x)) < 12 && Math.abs(lz) > along - 4) return false; /* the road in and out goes through the doorways */ const m = Math.max(Math.abs(lx) / (cross + 8), Math.abs(lz) / (along + 8)); return m < 1 && low - 1 + H * (1 - m) > q.y - 0.5; });
      for (let k = 0; k < 30 && covers(); k++) { along *= 0.95; cross *= 0.95; H *= 0.95; }
      // four faces built by hand; the two the road passes through have a doorway notched out where the tomb hall goes in,
      // so no face ever slices through the hall
      const by = low - 1, C = new T.Vector3(cx, by + H, cz), F = new T.Vector3(ux, 0, uz), R = new T.Vector3(uz, 0, -ux), slopeIn = (11.5 * along) / H;
      const face = (mid, eu, hb, door) => { const M = mid.clone(), ev = C.clone().sub(M), slant = ev.length(); ev.normalize(); const sh = Math.hypot(slopeIn, 11.5) + 1.5; const shp = new T.Shape(); shp.moveTo(-hb, 0); if (door !== null) { shp.lineTo(door - 16, 0); shp.lineTo(door - 16, sh); shp.lineTo(door + 16, sh); shp.lineTo(door + 16, 0); /* wide enough that no sliver of face shows past the portal */ } shp.lineTo(hb, 0); shp.lineTo(0, slant); shp.closePath(); const g2 = new T.ShapeGeometry(shp), a = g2.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), w = M.clone().addScaledVector(eu, x).addScaledVector(ev, y); a.setXYZ(i, w.x, w.y, w.z); } g2.computeVertexNormals(); const out = mid.clone().setY(0).sub(new T.Vector3(cx, 0, cz)); if (new T.Vector3().crossVectors(eu, ev).dot(out) < 0) { const ix = g2.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g2.computeVertexNormals(); } const m = new T.Mesh(g2, sandstone); m.castShadow = m.receiveShadow = true; world.add(m); };
      const lat = (q) => (q.x - cx) * R.x + (q.z - cz) * R.z;
      face(new T.Vector3(cx, by, cz).addScaledVector(F, along), R, cross, lat(e1)); // exit face
      face(new T.Vector3(cx, by, cz).addScaledVector(F, -along), R, cross, lat(e0)); // entry face
      face(new T.Vector3(cx, by, cz).addScaledVector(R, cross), F, along, null); face(new T.Vector3(cx, by, cz).addScaledVector(R, -cross), F, along, null);
      const capG = new T.ConeGeometry(5, 5, 4); capG.rotateY(Math.PI / 4); const cap = new T.Mesh(capG, goldM); cap.position.set(cx, by + H + 1.2, cz); cap.rotation.y = Math.atan2(ux, uz); world.add(cap);
      for (const [f, dir] of [[P0, 1], [P1, -1]]) { const q = at(f), blk = new T.Group(); place(blk, q);
        for (let st = 0; st < 3; st++) { const b = new T.Mesh(new T.BoxGeometry(30 - st * 4, 4.5, 8 - st * 1.5), st % 2 ? sandDark : sandstone); b.position.set(0, 11.2 + st * 4.5, dir * st * 0.8); blk.add(b); }
        for (const sd of [-1, 1]) { const pier = new T.Mesh(new T.BoxGeometry(5, 26, 8), sandstone); pier.position.set(sd * 14, 2, 0); blk.add(pier); const col = new T.Mesh(new T.CylinderGeometry(1.1, 1.3, 20, 10), sandDark); col.position.set(sd * 9, 2, -dir * 4.4); blk.add(col); }
        const disc = new T.Mesh(new T.CircleGeometry(2.6, 24), new T.MeshBasicMaterial({ color: 0xffcc3d, side: T.DoubleSide })); disc.position.set(0, 13.4, -dir * 4.1); blk.add(disc); }
    }
    // the approach: an avenue of sphinxes and obelisks leading to the tomb door
    { const sph = std(0xd8b07a), nem = std(0x2a6ac2); samples(P0 - 0.032, P0 - 0.006, 9).forEach((q, k) => { for (const sd of [-1, 1]) { const g = new T.Group(); place(g, q, sd, 10.5); g.rotation.y = Math.atan2(-sd * q.nx, -sd * q.nz); if (k % 2) { const ob = new T.Mesh(new T.CylinderGeometry(0.5, 0.9, 9, 4), sph); ob.position.y = 4.5; ob.rotation.y = Math.PI / 4; g.add(ob); const tip = new T.Mesh(new T.ConeGeometry(0.7, 1.4, 4), goldM); tip.position.y = 9.7; tip.rotation.y = Math.PI / 4; g.add(tip); const pl = new T.Mesh(new T.BoxGeometry(2, 6, 2), sandDark); pl.position.y = -2.8; g.add(pl); } else { const pl = new T.Mesh(new T.BoxGeometry(2.6, 6, 5), sandDark); pl.position.y = -2.2; g.add(pl); const body = new T.Mesh(new T.BoxGeometry(2, 1.6, 4), sph); body.position.set(0, 1.6, -0.4); g.add(body); for (const px of [-0.6, 0.6]) { const paw = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 1.6), sph); paw.position.set(px, 1.05, 2.2); g.add(paw); } const head = new T.Mesh(new T.BoxGeometry(1.1, 1.3, 1.1), sph); head.position.set(0, 3, 1.3); g.add(head); const cloth = new T.Mesh(new T.CylinderGeometry(0.7, 1.2, 1.6, 4), nem); cloth.position.set(0, 3.1, 1.0); cloth.rotation.y = Math.PI / 4; g.add(cloth); } } }); }
    // gold inside the tomb: gilded kerbs along both road edges, and treasure, urns and gilded statues against the walls
    { const goldGlow = std(0xffcc3d, { metalness: 0.85, roughness: 0.25, flatShading: false, emissive: 0x6a4a08, emissiveIntensity: 0.35 }), lapis = std(0x2a4aa8, { metalness: 0.3, roughness: 0.4 });
      for (const sd of [-1, 1]) { const pts = samples(P0 + 0.002, P1 - 0.002, 2), pos = [], idx = []; pts.forEach((q, i) => { const w = widthAt(((P0 + 0.002 + ((P1 - P0 - 0.004) * i) / (pts.length - 1)) % 1) * L, id); for (const [lat, dy] of [[w + 0.15, 0.04], [w + 0.15, 0.32], [w + 0.75, 0.32], [w + 0.75, 0.04]]) pos.push(q.x + q.nx * sd * lat, q.y + dy, q.z + q.nz * sd * lat); if (i) for (let f = 0; f < 3; f++) { const a2 = (i - 1) * 4 + f, b2 = i * 4 + f; idx.push(a2, b2, a2 + 1, a2 + 1, b2, b2 + 1); } }); const kg = new T.BufferGeometry(); kg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); kg.setIndex(idx); kg.computeVertexNormals(); world.add(new T.Mesh(kg, new T.MeshStandardMaterial({ color: 0xffcc3d, metalness: 0.85, roughness: 0.25, emissive: 0x6a4a08, emissiveIntensity: 0.35, side: T.DoubleSide }))); }
      samples(P0 + 0.006, P1 - 0.006, 7).forEach((q, k) => { const sd = k % 2 ? 1 : -1, g = new T.Group(); place(g, q, sd, 9.6); g.rotation.y = Math.atan2(-sd * q.nx, -sd * q.nz);
        if (k % 3 === 0) { const heap = new T.Mesh(new T.SphereGeometry(1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), goldGlow); heap.scale.y = 0.5; g.add(heap); for (let c = 0; c < 6; c++) { const coin = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.05, 10), goldGlow); coin.position.set(Math.cos(c * 1.3) * (1.6 + c * 0.1), 0.05, Math.sin(c * 1.3) * (1.4 + c * 0.1)); coin.rotation.set(c * 0.4, 0, c * 0.3); g.add(coin); } const chest = new T.Mesh(new T.BoxGeometry(1.4, 0.9, 0.9), std(0x6a4426)); chest.position.set(0.9, 0.45, -0.6); g.add(chest); const lid = new T.Mesh(new T.BoxGeometry(1.45, 0.25, 0.95), goldGlow); lid.position.set(0.9, 1.0, -0.6); g.add(lid); }
        else if (k % 3 === 1) { for (const [ux2, h2] of [[-0.9, 1.6], [0.3, 2.1], [1.3, 1.3]]) { const urn = new T.Mesh(new T.LatheGeometry([[0, 0], [0.35, 0.05], [0.55, 0.5], [0.5, h2 * 0.7], [0.25, h2 * 0.85], [0.32, h2]].map(([a2, b2]) => new T.Vector2(a2, b2)), 12), ux2 > 0 ? goldGlow : lapis); urn.position.set(ux2, 0, 0); g.add(urn); } }
        else { const plinth = new T.Mesh(new T.BoxGeometry(1.6, 1.2, 1.6), std(0x8a6a4a)); plinth.position.y = 0.6; g.add(plinth); const body = new T.Mesh(new T.CylinderGeometry(0.45, 0.6, 2.6, 8), goldGlow); body.position.y = 2.5; g.add(body); const head = new T.Mesh(new T.BoxGeometry(0.7, 0.8, 0.7), goldGlow); head.position.y = 4.2; g.add(head); const nemes = new T.Mesh(new T.CylinderGeometry(0.5, 0.9, 1.1, 4), lapis); nemes.position.y = 4.1; nemes.rotation.y = Math.PI / 4; g.add(nemes); const staff = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 3.8, 6), goldGlow); staff.position.set(0.6, 2.6, 0.2); g.add(staff); const ankh = new T.Mesh(new T.TorusGeometry(0.22, 0.06, 6, 12), goldGlow); ankh.position.set(0.6, 4.65, 0.2); g.add(ankh); } }); }
    samples(P0, P1, 12).forEach((p, k) => { const torch = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff8a2a, blending: T.AdditiveBlending, depthWrite: false })); torch.scale.setScalar(2.6); place(torch, p, k % 2 ? 1 : -1, 9.6, 5); torch.userData.k = k; anims.push((t) => torch.scale.setScalar(2.4 + Math.sin(t * 13 + torch.userData.k) * 0.25)); });
    for (let i = 0; i < 2; i++) light(at(P0 + ((i + 0.5) / 2) * (P1 - P0)), 0xff9a4a, 60, 40, 6);
    // Mirage dunes: rolling sand hills along the late straights
    for (let k = 0; k < 18; k++) { const p = at(0.74 + rand() * 0.2), s = rand() > 0.5 ? 1 : -1, d0 = 40 + rand() * 40, x = p.x + p.nx * s * d0, z = p.z + p.nz * s * d0, rr = 12 + rand() * 10; if (roadClearance(x, z, id, 0) < rr * 1.6 + 8 || inZone(x, z)) continue; const dune = new T.Mesh(new T.SphereGeometry(rr, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xe2b878, { flatShading: false })); dune.scale.set(1.6, 0.35, 1); dune.rotation.y = rand() * 6; dune.position.set(x, groundHeight(x, z) - 1, z); world.add(dune); }
    // Mirage oases: from a distance, cool blue water ringed with palms. Ride close and the water is gone, only sand.
    const mirage = (cx, cz, y, r) => {
      const m = new T.MeshStandardMaterial({ color: 0x3aa8c8, emissive: 0x1a6a8a, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.85, depthWrite: false });
      const w = new T.Mesh(new T.CircleGeometry(r, 36), m); w.rotation.x = -Math.PI / 2; w.position.set(cx, y, cz); w.renderOrder = 1; w.userData.dynamic = true; world.add(w);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + rand() * 0.3, x = cx + Math.cos(a) * (r + 2), z = cz + Math.sin(a) * (r + 2); if (roadClearance(x, z, id, 0.5) > 1.5) palm(x, z, groundHeight(x, z) - 0.2, 10 + rand() * 5); }
      anims.push((t, cam) => { if (!cam) return; const d = Math.hypot(cam.position.x - cx, cam.position.z - cz) - r; m.opacity = Math.max(0, Math.min(0.85, (d - 6) / 25)) * (0.92 + Math.sin(t * 3) * 0.08); w.visible = m.opacity > 0.01; });
    };
    { // under the bridge: the ground falls into a dry gully and the "lake" sits in it
      const BF = config.features.find((x) => x.type === "bridge")?.f ?? 0.78, bq = at(BF);
      samples(BF - 0.05, BF + 0.05, 5).forEach((q) => keepOutPoint(q.x, q.z, 22, q.y - 5));
      mirage(bq.x, bq.z, bq.y - 6.2, 24);
      { const B0 = BF - 0.05, B1 = BF + 0.05, dk = samples(B0, B1, 3), dpos = [], didx = []; dk.forEach((p, i) => { const w = widthAt(((B0 + ((B1 - B0) * i) / (dk.length - 1)) % 1) * L, id) + 0.9; for (const [lat, dy] of [[-w, -0.06], [-w, -1.5], [w, -1.5], [w, -0.06]]) dpos.push(p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat); if (i) for (let f = 0; f < 3; f++) { const a = (i - 1) * 4 + f, b = i * 4 + f; didx.push(a, b, a + 1, a + 1, b, b + 1); } }); const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dpos, 3)); dg.setIndex(didx); dg.computeVertexNormals(); world.add(new T.Mesh(dg, std(0xb8885a, { side: T.DoubleSide }))); } // a sandstone deck slab
      const end = at(0.955); mirage(end.x + end.nx * 46, end.z + end.nz * 46, groundHeight(end.x + end.nx * 46, end.z + end.nz * 46) + 0.1, 34); keepOutPoint(end.x + end.nx * 46, end.z + end.nz * 46, 36);
      const end2 = at(0.915); mirage(end2.x - end2.nx * 40, end2.z - end2.nz * 40, groundHeight(end2.x - end2.nx * 40, end2.z - end2.nz * 40) + 0.1, 22); keepOutPoint(end2.x - end2.nx * 40, end2.z - end2.nz * 40, 24);
    }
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
    zones.push({ pts: pts.filter((_, k) => k % 3 === 0).map(({ x, y, z }) => ({ x, y: y - 0.25, z })), half: 7, flatten: true, lowerOnly: true }); // ground sits just under the path (never raised into a ridge)
    // where the path passes over another part of the road it becomes a bridge (no embankment there, a deck and piers instead)
    const g0p = shortcutGeom(id, i), roadAll = []; for (let s = 0; s < L; s += 3) { const ds = Math.min(Math.abs(s - g0p.s0), Math.abs(s - g0p.s1), L - Math.abs(s - g0p.s0), L - Math.abs(s - g0p.s1)); if (ds > 60) roadAll.push(basis(s, id)); }
    const over = pts.map((q) => roadAll.some((r) => (r.x - q.x) ** 2 + (r.z - q.z) ** 2 < 16 * 16 && q.y - r.y > 4));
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
    if (!PATH_STYLE.bridge) { // an embankment under both edges, down into the ground, so the path never hangs in the air over a dip
      const epos = [], eidx = [];
      pts.forEach((q, k) => { const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw); for (const sd of [-1, 1]) for (const dy of [0.04, over[k] ? -1.2 : -7]) epos.push(q.x + nx * sd * half, q.y + dy, q.z + nz * sd * half); if (k) { for (let sd = 0; sd < 2; sd++) { const a = (k - 1) * 4 + sd * 2, b = k * 4 + sd * 2; eidx.push(a, b, a + 1, a + 1, b, b + 1); } } });
      // the overpass: a deck under the path, low parapets, and piers either side of the road below
      pts.forEach((q, k) => { if (!over[k]) return; const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw); const slab = new T.Mesh(new T.BoxGeometry(half * 2, 1.2, 2.4), std(PATH_STYLE.edge)); slab.position.set(q.x, q.y - 0.6, q.z); slab.rotation.y = q.yaw; world.add(slab); for (const sd of [-1, 1]) { const wall = new T.Mesh(new T.BoxGeometry(0.4, 0.9, 2.4), std(PATH_STYLE.edge)); wall.position.set(q.x + nx * sd * (half - 0.2), q.y + 0.45, q.z + nz * sd * (half - 0.2)); wall.rotation.y = q.yaw; world.add(wall); } if (!over[k - 1] || !over[k + 1]) { const below = Math.min(...roadAll.filter((r) => (r.x - q.x) ** 2 + (r.z - q.z) ** 2 < 400).map((r) => r.y)); const h = q.y - below + 4; const pier = new T.Mesh(new T.BoxGeometry(half * 1.6, h, 2.6), std(PATH_STYLE.edge)); pier.position.set(q.x, q.y - 1.2 - h / 2, q.z); pier.rotation.y = q.yaw; world.add(pier); } });
      const eg = new T.BufferGeometry(); eg.setAttribute("position", new T.Float32BufferAttribute(epos, 3)); eg.setIndex(eidx); eg.computeVertexNormals();
      world.add(new T.Mesh(eg, std(PATH_STYLE.edge, { side: T.DoubleSide })));
    }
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
      const g0 = shortcutGeom(id, i), sAt = k ? g0.s1 : g0.s0, rp = basis(sAt, id), sd = k ? g0.exitSide : g0.side, wd = widthAt(sAt, id);
      // the exit gate stands where the path actually meets the road edge (not out on the road where the path has already merged)
      let ki = k;
      if (k) { const road = []; for (let s = g0.s1 - 160; s <= g0.s1 + 6; s += 3) road.push(basis(((s % L) + L) % L, id)); for (let kk = N; kk > N * 0.5; kk--) { const q = pts[kk]; let bd = 1e9; for (const r of road) bd = Math.min(bd, (r.x - q.x) ** 2 + (r.z - q.z) ** 2); if (Math.sqrt(bd) > wd + 1) { ki = Math.min(N, kk + 1); break; } } }
      const q = pts[ki], gate = new T.Group();
      // the entry doorway: inner pillar just inside the hitbox line, sized to the road so it never covers most of it
      const half = Math.min(3.6, wd * 0.55), shift = k ? 0 : half - 2.4;
      gate.position.set(q.x + rp.nx * sd * shift, q.y, q.z + rp.nz * sd * shift); gate.rotation.y = q.yaw; world.add(gate);
      const stone = std(PATH_STYLE.edge), runeM = new T.MeshStandardMaterial({ color: PATH_STYLE.rune, emissive: PATH_STYLE.rune, emissiveIntensity: 1.2 });
      for (const s of [-1, 1]) {
        const pil = new T.Mesh(new T.BoxGeometry(0.9, 15, 0.9), stone); pil.position.set(s * half, -1.5, 0); pil.castShadow = true; gate.add(pil); // footed 9 m down: never floats off the road edge
        const foot = new T.Mesh(new T.BoxGeometry(1.4, 0.5, 1.4), stone); foot.position.set(s * half, 0.25, 0); gate.add(foot);
        for (let r = 0; r < 3; r++) { const rune = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.06), runeM); rune.position.set(s * half, 1.4 + r * 1.4, 0.48); rune.rotation.z = Math.PI / 4; gate.add(rune); } // glowing runes up each pillar
      }
      const arch = new T.Mesh(new T.TorusGeometry(half, 0.3, 8, 28, Math.PI), new T.MeshStandardMaterial({ color: PATH_STYLE.rune, emissive: PATH_STYLE.rune, emissiveIntensity: 1.4 })); arch.position.y = 5.6; arch.scale.y = 0.55; gate.add(arch);
      if (k === 0) {
        const sign = new T.Mesh(new T.PlaneGeometry(4.2, 1.1), new T.MeshBasicMaterial({ side: T.DoubleSide, map: canvasTex(256, 64, (x, w, h) => { x.fillStyle = "#2a1a10"; x.fillRect(0, 0, w, h); x.fillStyle = "#" + new T.Color(PATH_STYLE.rune).getHexString(); x.font = "bold 26px Georgia"; x.textAlign = "center"; x.fillText(sc.name.toUpperCase(), w / 2, 28); x.font = "18px Georgia"; x.fillStyle = "#f2e6c8"; x.fillText("boost to enter", w / 2, 52); }) }));
        // hung ABOVE the arch on two rune chains, facing the riders coming up to it (it used to sit inside the arch's crown)
        const top = 5.6 + half * 0.55 + 1.55; sign.scale.set(1.25, 1.25, 1); sign.material.side = T.FrontSide; sign.position.set(0, top, -0.18); sign.rotation.y = Math.PI; gate.add(sign);
        const board = new T.Mesh(new T.BoxGeometry(5.5, 1.6, 0.16), std(0x2a1a10)); board.position.set(0, top, 0); gate.add(board);
        for (const s2 of [-1, 1]) { const chain = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.5, 5), runeM); chain.position.set(s2 * 1.9, top - 1.2, 0); gate.add(chain); }
      }
      const veil = new T.Mesh(new T.PlaneGeometry(half * 1.75, 5.4), new T.MeshBasicMaterial({ color: PATH_STYLE.rune, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); veil.position.y = 2.7; gate.add(veil);
      anims.push((t) => { veil.material.opacity = 0.08 + Math.sin(t * 2.5 + k) * 0.05; });
    }
  });
  function boxesOnPath(pts, every, w, h, material) {
    pts.forEach((q, k) => { if (k % every) return; const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw); for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(w, h, w), material); b.position.set(q.x + nx * s * 3.5, q.y + h / 2, q.z + nz * s * 3.5); world.add(b); } });
  }
  const pathPoints = (SHORTCUTS[id] || []).map((_, i) => Array.from({ length: 41 }, (_, k) => shortcutPoint(id, i, k / 40)));

  function inZone(x, z) { return zones.some((zn) => zn.pts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < zn.half * zn.half)); } // hoisted: set pieces query it while building
  return { zones, inZone, pathPoints, lights, snaps, update(t, cam) { for (const a of anims) a(t, cam); } };
}
