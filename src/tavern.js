// "The Lucky Lum" — the tavern hub. All eight wisps hang out here; the one you pick hops onto the
// rune stage at the front with its mount. Units are metres; the room spans x −10..10, z −7..9.
import * as T from "./vendor/three.module.js";
import { RACERS } from "./core.js";
import { createWisp, animateWisp } from "./wisps.js";
import { createGorrak, animateGorrak } from "./gorrak.js";

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o });
function tex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const noise = (x, w, h, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } };
function glowTex() {
  return tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
}

// Hangout spots: position (surface the wisp stands on), idle behaviour, facing.
const SPOTS = [
  { p: [2.15, 0.22, 2.55], idle: null, ry: -0.2, s: 0.62, hero: true },
  { p: [6.45, 1.12, -4.05], idle: "chat", ry: 0.5, s: 0.42 },
  { p: [7.35, 1.12, -3.9], idle: "chat", ry: -0.6, s: 0.42 },
  { p: [-2.1, 0.02, -4.4], idle: "sleep", ry: 0.5, s: 0.44 },
  { p: [5.0, 0.86, -0.5], idle: "juggle", ry: -0.45, s: 0.42 },
  { p: [7.6, 1.2, 1.5], idle: "sit", ry: -0.8, s: 0.42 },
  { p: [2.9, 4.62, -2.2], idle: "sit", ry: 0.15, s: 0.4 },
  { p: [0.4, 0.02, -2.2], idle: "dance", ry: 0.25, s: 0.44 },
];
const SHOP_SPOT = { p: [3.05, 1.14, -3.95], ry: 0.4, s: 0.44 }; // on the counter beside Gorrak

export function buildTavern() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x140b07);
  scene.fog = new T.Fog(0x1a0f0a, 16, 34);
  const camera = new T.PerspectiveCamera(42, 1, 0.1, 80);
  const room = new T.Group(); scene.add(room);
  const glow = glowTex();
  const add = (geo, mat, x, y, z, parent = room) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // ---- materials ----
  const planks = tex(512, 512, (x, w, h) => {
    for (let i = 0; i < 8; i++) { const v = 90 + Math.random() * 30; x.fillStyle = `rgb(${v + 30},${v - 10},${v - 50})`; x.fillRect(0, i * 64, w, 62); x.fillStyle = "#2a160b"; x.fillRect(0, i * 64 + 62, w, 2); const off = Math.random() * w; x.fillRect(off, i * 64, 2, 62); }
    for (let i = 0; i < 400; i++) { x.strokeStyle = `rgba(40,20,8,${Math.random() * 0.25})`; x.beginPath(); const y = Math.random() * h; x.moveTo(0, y); x.bezierCurveTo(w / 3, y + 4, (2 * w) / 3, y - 4, w, y); x.stroke(); }
    noise(x, w, h, 3000, 0.15);
  }, [5, 5]);
  const stone = tex(512, 256, (x, w, h) => {
    x.fillStyle = "#2b2420"; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const v = 70 + Math.random() * 40; x.fillStyle = `rgb(${v + 8},${v},${v - 6})`; const ox = (r % 2) * 42; x.beginPath(); x.roundRect(c * 86 - ox + 3, r * 52 + 3, 80, 46, 10); x.fill(); }
    noise(x, w, h, 2500, 0.2);
  }, [6, 1]);
  const plaster = tex(256, 256, (x, w, h) => { x.fillStyle = "#b99d7a"; x.fillRect(0, 0, w, h); noise(x, w, h, 4000, 0.12); for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(90,60,30,${Math.random() * 0.08})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 0, 7); x.fill(); } }, [4, 2]);
  const wood = std(0x7a4a26), woodDark = std(0x4a2a14), woodWarm = std(0x9a6232), iron = std(0x3a3532, { metalness: 0.6, roughness: 0.5 }), brass = std(0xd9a648, { metalness: 0.7, roughness: 0.35, flatShading: false });

  // ---- shell ----
  const floor = add(new T.PlaneGeometry(22, 18), new T.MeshStandardMaterial({ map: planks, roughness: 0.9 }), 0, 0, 1); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const back = new T.Group(); back.position.z = -7; room.add(back);
  add(new T.PlaneGeometry(22, 2.4), new T.MeshStandardMaterial({ map: stone, roughness: 1 }), 0, 1.2, 0, back);
  const backTop = new T.MeshStandardMaterial({ map: plaster, roughness: 1 });
  add(new T.PlaneGeometry(22, 5), backTop, 0, 4.9, 0, back);
  for (const side of [-1, 1]) {
    const w = add(new T.PlaneGeometry(18, 7.4), new T.MeshStandardMaterial({ map: plaster, roughness: 1 }), side * 10, 3.7, 1);
    w.rotation.y = -side * Math.PI / 2;
    add(new T.BoxGeometry(0.3, 2.4, 18), new T.MeshStandardMaterial({ map: stone, roughness: 1 }), side * 9.9, 1.2, 1);
  }
  add(new T.PlaneGeometry(22, 18), std(0x24150c), 0, 7.2, 1).rotation.x = Math.PI / 2;
  for (let i = -3; i <= 3; i++) add(new T.BoxGeometry(22, 0.45, 0.45), woodDark, 0, 6.8, i * 2.6);
  add(new T.BoxGeometry(22, 0.35, 0.4), woodDark, 0, 4.5, -2.2); // the rafter a wisp sits on
  for (const x of [-9.6, -5, 9.6]) add(new T.BoxGeometry(0.5, 7.2, 0.5), woodDark, x, 3.6, -6.8);
  add(new T.BoxGeometry(22, 0.4, 0.4), woodDark, 0, 2.4, -6.85);

  // ---- fireplace ----
  const fp = new T.Group(); fp.position.set(-2.4, 0, -6.6); room.add(fp);
  const fstone = std(0x6a5f55);
  add(new T.BoxGeometry(3.6, 0.5, 1.0), fstone, 0, 0.25, 0.2, fp);
  for (const s of [-1, 1]) add(new T.BoxGeometry(0.8, 2.6, 1.0), fstone, s * 1.4, 1.3, 0.2, fp);
  add(new T.BoxGeometry(3.8, 0.7, 1.2), fstone, 0, 2.9, 0.2, fp);
  add(new T.BoxGeometry(4.2, 0.18, 1.4), woodDark, 0, 3.32, 0.25, fp);
  add(new T.BoxGeometry(2.0, 2.1, 0.2), std(0x120a07), 0, 1.4, -0.2, fp);
  for (const s of [-0.35, 0.35]) { const l = add(new T.CylinderGeometry(0.12, 0.14, 1.4, 8), woodDark, s * 0.6, 0.62, 0.15, fp); l.rotation.z = Math.PI / 2; l.rotation.y = s; }
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const f = add(new T.ConeGeometry(0.22 + (i % 2) * 0.08, 0.9, 8, 1, true), new T.MeshBasicMaterial({ color: i % 2 ? 0xffb43a : 0xff6a1a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), (i - 2) * 0.28, 1.1, 0.2, fp);
    f.castShadow = false; flames.push(f);
  }
  const fireGlow = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xff8a3a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  fireGlow.scale.set(4, 3, 1); fireGlow.position.set(0, 1.2, 0.6); fp.add(fireGlow);
  const fireLight = new T.PointLight(0xff7a2a, 55, 16, 1.8); fireLight.position.set(0, 1.3, 1.4); fp.add(fireLight);
  const pots = [[-1.2, 0.95], [1.2, 1.0]]; pots.forEach(([x]) => add(new T.CylinderGeometry(0.16, 0.12, 0.32, 10), brass, x, 3.58, 0.3, fp));
  // banner over the mantel
  const banner = tex(512, 160, (x, w, h) => {
    x.fillStyle = "#6b1d24"; x.fillRect(0, 0, w, h); x.fillStyle = "#e7b54a"; x.fillRect(0, 8, w, 6); x.fillRect(0, h - 14, w, 6);
    x.font = "bold 66px Georgia, serif"; x.textAlign = "center"; x.fillStyle = "#ffe7b0"; x.strokeStyle = "#2a0d10"; x.lineWidth = 8;
    x.strokeText("The Lucky Lum", w / 2, 92); x.fillText("The Lucky Lum", w / 2, 92);
    x.font = "italic 26px Georgia, serif"; x.fillStyle = "#f3d28a"; x.fillText("ale · dice · questionable racing", w / 2, 132);
  });
  add(new T.PlaneGeometry(3.8, 1.2), new T.MeshStandardMaterial({ map: banner, roughness: 1, side: T.DoubleSide }), -2.4, 4.6, -6.9);

  // ---- bar ----
  const bar = new T.Group(); bar.position.set(5, 0, -4.4); room.add(bar);
  add(new T.BoxGeometry(5.2, 1.0, 1.0), woodWarm, 0, 0.5, 0, bar);
  add(new T.BoxGeometry(5.5, 0.14, 1.25), woodDark, 0, 1.06, 0.05, bar);
  for (let i = 0; i < 4; i++) add(new T.BoxGeometry(0.1, 0.9, 0.06), woodDark, -2 + i * 1.33, 0.5, 0.52, bar);
  add(new T.BoxGeometry(5.2, 0.12, 0.5), woodDark, 0, 2.2, -2.2, bar);
  add(new T.BoxGeometry(5.2, 0.12, 0.5), woodDark, 0, 3.0, -2.2, bar);
  const bottleColors = [0x2f7a4a, 0x7a2f3a, 0x3a4a8a, 0xb8862a, 0x5a2a7a, 0x2a6a7a];
  for (let i = 0; i < 16; i++) {
    const c = bottleColors[i % 6], y = i < 8 ? 2.48 : 3.28, x = -2.2 + (i % 8) * 0.62;
    add(new T.CylinderGeometry(0.1, 0.12, 0.42, 8), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.1 }), x, y, -2.2, bar);
    add(new T.CylinderGeometry(0.035, 0.05, 0.16, 6), woodDark, x, y + 0.28, -2.2, bar);
  }
  const mugs = [];
  for (const x of [-1.6, 1.8]) { const mg = add(new T.CylinderGeometry(0.13, 0.12, 0.28, 10), woodWarm, x, 1.27, 0.15, bar); add(new T.TorusGeometry(0.08, 0.025, 6, 10), iron, 0.14, 0, 0, mg).rotation.y = Math.PI / 2; mugs.push(mg); }
  const keg = add(new T.CylinderGeometry(0.5, 0.5, 0.9, 14), woodWarm, 2.0, 1.6, -0.1, bar); keg.rotation.z = Math.PI / 2;
  for (const dx of [-0.3, 0.3]) add(new T.TorusGeometry(0.51, 0.04, 6, 20), iron, 2.0 + dx, 1.6, -0.1, bar).rotation.y = Math.PI / 2;

  const gorrak = createGorrak(); gorrak.position.set(5.0, 0, -5.45); room.add(gorrak);

  // ---- tables, barrels, stools ----
  const table = (x, z, r = 0.9) => { add(new T.CylinderGeometry(r, r, 0.12, 18), woodWarm, x, 0.8, z); add(new T.CylinderGeometry(0.12, 0.2, 0.8, 8), woodDark, x, 0.4, z); add(new T.CylinderGeometry(0.5, 0.6, 0.06, 12), woodDark, x, 0.03, z); };
  table(5.0, -0.5); table(-5.6, 0.8, 1.0);
  for (const [x, z] of [[3.9, 0.3], [6.1, 0.2], [-4.4, 1.6], [-6.8, 1.6], [-6.4, -0.3]]) { add(new T.CylinderGeometry(0.34, 0.3, 0.08, 10), woodWarm, x, 0.55, z); for (let i = 0; i < 3; i++) { const a = i * 2.1, l = add(new T.CylinderGeometry(0.04, 0.05, 0.55, 5), woodDark, x + Math.cos(a) * 0.22, 0.27, z + Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); } }
  const barrel = (x, y, z) => { add(new T.CylinderGeometry(0.52, 0.52, 1.15, 14), woodWarm, x, y + 0.58, z); for (const dy of [0.18, 0.95]) add(new T.TorusGeometry(0.53, 0.035, 6, 20), iron, x, y + dy, z).rotation.x = Math.PI / 2; };
  barrel(7.6, 0, 1.5); barrel(8.7, 0, 0.6); barrel(8.6, 0, 2.4); barrel(8.65, 1.15, 1.5);
  const dice = [];
  for (let i = 0; i < 3; i++) { const d = add(new T.IcosahedronGeometry(0.09, 0), std([0xc23a2a, 0x2a6ac2, 0xe8c048][i]), 5.0, 1.3, -0.4); dice.push(d); }
  for (const [x, z] of [[-5.6, 0.8], [5.4, -0.9]]) { add(new T.CylinderGeometry(0.06, 0.07, 0.25, 8), std(0xf4ecd6), x, 0.99, z); const cg = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc46a, blending: T.AdditiveBlending, depthWrite: false })); cg.scale.setScalar(0.7); cg.position.set(x, 1.2, z); room.add(cg); }

  // ---- wall decor: course posters, shield & crossed brooms, window ----
  const posters = [["Lanternwood", "#2f5a34", "#f2c76a"], ["Skyfall", "#2a5a8a", "#bff3ff"], ["Cinder Crown", "#6a2414", "#ffb05a"], ["Frostveil", "#24406a", "#d8f6ff"]];
  posters.forEach(([name, bg, fg], i) => {
    const t = tex(200, 280, (x, w, h) => {
      x.fillStyle = "#e8d2a0"; x.fillRect(0, 0, w, h); x.fillStyle = bg; x.fillRect(14, 14, w - 28, h - 80);
      x.fillStyle = fg; x.beginPath(); x.moveTo(30, 170); x.quadraticCurveTo(100, 40, 170, 170); x.lineWidth = 10; x.strokeStyle = fg; x.stroke();
      x.font = "bold 28px Georgia"; x.textAlign = "center"; x.fillStyle = "#2a160b"; x.fillText(name, w / 2, h - 40); x.font = "16px Georgia"; x.fillText("GRAND PRIX", w / 2, h - 18);
      noise(x, w, h, 900, 0.12);
    });
    const p = add(new T.PlaneGeometry(1.0, 1.4), new T.MeshStandardMaterial({ map: t, roughness: 1 }), 9.85, 3.4, -3.2 + i * 1.3); p.rotation.y = -Math.PI / 2; p.rotation.z = (i % 2 ? 1 : -1) * 0.04; p.castShadow = false;
  });
  const shield = add(new T.CylinderGeometry(0.75, 0.75, 0.1, 20), std(0x7a1d24), 6.8, 4.4, -6.85); shield.rotation.x = Math.PI / 2;
  add(new T.TorusGeometry(0.75, 0.06, 8, 24), brass, 6.8, 4.4, -6.78);
  for (const s of [-1, 1]) { const b = add(new T.CylinderGeometry(0.04, 0.04, 2.6, 6), wood, 6.8, 4.4, -6.75); b.rotation.z = s * 0.7; }
  const win = new T.Group(); win.position.set(-7.2, 3.8, -6.95); room.add(win);
  add(new T.PlaneGeometry(1.8, 2.4), new T.MeshBasicMaterial({ color: 0x3a5aa8 }), 0, 0, 0, win);
  const moon = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xcfe0ff, blending: T.AdditiveBlending, depthWrite: false })); moon.scale.setScalar(1.1); moon.position.set(0.3, 0.5, 0.05); win.add(moon);
  for (const [w, h, x, y] of [[1.95, 0.1, 0, 1.25], [1.95, 0.1, 0, -1.25], [0.1, 2.5, -0.95, 0], [0.1, 2.5, 0.95, 0], [0.06, 2.4, 0, 0], [1.8, 0.06, 0, 0]]) add(new T.BoxGeometry(w, h, 0.12), woodDark, x, y, 0.05, win);

  // ---- chandelier ----
  const chand = new T.Group(); chand.position.set(1.5, 5.2, -0.8); room.add(chand);
  add(new T.TorusGeometry(1.0, 0.07, 8, 28), iron, 0, 0, 0, chand).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const c = add(new T.CylinderGeometry(0.015, 0.015, 1.7, 4), iron, Math.cos(i * 2.1) * 0.5, 0.8, Math.sin(i * 2.1) * 0.5, chand); c.rotation.set(Math.sin(i * 2.1) * 0.5, 0, -Math.cos(i * 2.1) * 0.5); }
  const candleGlows = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    add(new T.CylinderGeometry(0.05, 0.05, 0.22, 8), std(0xf4ecd6), Math.cos(a), 0.15, Math.sin(a), chand);
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc46a, blending: T.AdditiveBlending, depthWrite: false })); s.scale.setScalar(0.45); s.position.set(Math.cos(a), 0.36, Math.sin(a)); chand.add(s); candleGlows.push(s);
  }
  const chandLight = new T.PointLight(0xffc27a, 45, 18, 1.8); chandLight.position.y = 0.1; chand.add(chandLight);

  // ---- lighting ----
  scene.add(new T.HemisphereLight(0xffd2a0, 0x2a160c, 0.65));
  const moonFill = new T.DirectionalLight(0x7f9cff, 0.55); moonFill.position.set(-8, 6, -4); scene.add(moonFill);
  const spot = new T.SpotLight(0xfff0d0, 120, 16, 0.42, 0.55, 1.6);
  spot.position.set(4.5, 6.6, 6.5); spot.target.position.set(...SPOTS[0].p); spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0008;
  scene.add(spot, spot.target);

  // ---- hero stage: rune rug + glow ring ----
  const rug = tex(512, 512, (x, w) => {
    x.fillStyle = "#4a1a3a"; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill();
    x.strokeStyle = "#e9b84a"; x.lineWidth = 14; x.beginPath(); x.arc(256, 256, 226, 0, 7); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.arc(256, 256, 176, 0, 7); x.stroke();
    x.fillStyle = "#e9b84a"; x.font = "bold 34px serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; x.save(); x.translate(256 + Math.cos(a) * 201, 256 + Math.sin(a) * 201); x.rotate(a + Math.PI / 2); x.fillText("ᚱᚨᛚᛚᚤᛞᛁᚲᛖ✦ᛟᚹᛁᛋ"[i], 0, 0); x.restore(); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2, b = ((i + 2) / 5) * Math.PI * 2 - Math.PI / 2; x.beginPath(); x.moveTo(256 + Math.cos(a) * 170, 256 + Math.sin(a) * 170); x.lineTo(256 + Math.cos(b) * 170, 256 + Math.sin(b) * 170); x.stroke(); }
    noise(x, w, w, 3000, 0.15);
  });
  const stage = add(new T.CircleGeometry(1.7, 48), new T.MeshStandardMaterial({ map: rug, roughness: 1, transparent: true }), SPOTS[0].p[0], 0.012, SPOTS[0].p[2]);
  stage.rotation.x = -Math.PI / 2; stage.castShadow = false;
  const ring = add(new T.RingGeometry(1.45, 1.75, 64), new T.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }), SPOTS[0].p[0], 0.03, SPOTS[0].p[2]);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false;

  // ---- dust / lums in the air ----
  const lumCount = 120, lumPos = new Float32Array(lumCount * 3), lumSeed = [];
  for (let i = 0; i < lumCount; i++) { lumPos.set([(Math.random() - 0.5) * 16, Math.random() * 6, -6 + Math.random() * 12], i * 3); lumSeed.push(Math.random() * 6); }
  const lums = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(lumPos, 3)),
    new T.PointsMaterial({ map: glow, color: 0xffd98a, size: 0.09, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  scene.add(lums);

  // ---- wisps ----
  const types = Object.keys(RACERS);
  const cast = new Map(); // type -> { model, spot, from, t }
  let hero = null, heroKey = "";
  const placeOf = (spot, model) => {
    const sp = SPOTS[spot], u = model.userData, s = sp.s * (u.size || 1);
    const y = sp.hero ? sp.p[1] : sp.p[1] - (u.mountTop - 0.0) * s;
    return { pos: new T.Vector3(sp.p[0], y, sp.p[2]), scale: s, ry: sp.ry };
  };
  function spawn(type, spot, mount, cosmetics) {
    const prev = cast.get(type);
    if (prev) { scene.remove(prev.model); prev.model.traverse((o) => o.geometry?.dispose()); }
    const model = createWisp(type, SPOTS[spot].hero ? mount : "shield", SPOTS[spot].hero ? cosmetics : {});
    model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(model);
    const pl = placeOf(spot, model);
    model.position.copy(pl.pos); model.scale.setScalar(pl.scale); model.rotation.y = pl.ry;
    const entry = { model, spot, from: null, t: 1, pop: 0 };
    cast.set(type, entry);
    return entry;
  }
  function setHero(type, mount, cosmetics) {
    const key = `${type}|${mount}|${JSON.stringify(cosmetics || {})}`;
    if (key === heroKey) return;
    if (!cast.size) {
      let k = 1;
      for (const t of types) spawn(t, t === type ? 0 : k++, mount, cosmetics);
      hero = type; heroKey = key; return;
    }
    if (type === hero) { // same wisp, new mount or cosmetics: rebuild in place with a pop
      const e = spawn(type, 0, mount, cosmetics); e.pop = 1; heroKey = key; return;
    }
    const incoming = cast.get(type), outgoing = cast.get(hero), freed = incoming.spot;
    const fromIn = incoming.model.position.clone(), fromOut = outgoing.model.position.clone();
    const a = spawn(type, 0, mount, cosmetics), b = spawn(hero, freed, mount, cosmetics);
    a.from = fromIn; a.t = 0; b.from = fromOut; b.t = 0;
    hero = type; heroKey = key;
  }

  // ---- camera shots per screen ----
  const SHOTS = {
    title: { pos: [-0.6, 3.3, 11.5], look: [0.6, 2.0, -2.5], fov: 46, shift: [0, 0] },
    hub: { pos: [1.2, 2.0, 8.4], look: [2.15, 1.05, 2.55], fov: 40, shift: [0, 0.04] },
    cosmetics: { pos: [1.7, 1.9, 7.6], look: [2.15, 1.15, 2.55], fov: 38, shift: [-0.2, 0.02] },
    results: { pos: [1.6, 1.8, 6.9], look: [2.15, 1.1, 2.55], fov: 38, shift: [-0.2, 0.03] },
    shop: { pos: [2.6, 2.4, 3.0], look: [4.3, 1.7, -4.6], fov: 42, shift: [-0.17, 0.02] },
  };
  const camPos = new T.Vector3(...SHOTS.title.pos), camLook = new T.Vector3(...SHOTS.title.look), shift = [0, 0];

  function update(time, dt, screen, opts = {}) {
    const k = opts.snap ? 1 : 1 - Math.exp(-dt * 2.2);
    const shot = SHOTS[screen] || SHOTS.hub, narrow = innerWidth < 760;
    const pos = new T.Vector3(...shot.pos), look = new T.Vector3(...shot.look);
    if (narrow && screen === "shop") { pos.set(3.6, 2.2, 1.6); look.set(4.3, 1.5, -4.4); }
    else if (narrow && screen !== "title") { pos.set(2.0, 2.3, 9.4); look.set(2.15, 0.75, 2.55); }
    pos.x += Math.sin(time * 0.21) * 0.12; pos.y += Math.sin(time * 0.17) * 0.06;
    camPos.lerp(pos, k); camLook.lerp(look, k);
    camera.position.copy(camPos); camera.lookAt(camLook);
    camera.fov += (shot.fov - camera.fov) * k;
    const target = narrow ? [0, 0] : shot.shift;
    shift[0] += (target[0] - shift[0]) * k; shift[1] += (target[1] - shift[1]) * k;
    camera.aspect = innerWidth / innerHeight;
    if (Math.abs(shift[0]) + Math.abs(shift[1]) > 0.001) camera.setViewOffset(innerWidth, innerHeight, shift[0] * innerWidth, shift[1] * innerHeight, innerWidth, innerHeight);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    // fire & candles
    const flick = 0.85 + Math.sin(time * 13) * 0.07 + Math.sin(time * 23.7) * 0.05 + Math.sin(time * 5.3) * 0.05;
    fireLight.intensity = 55 * flick; fireGlow.material.opacity = 0.65 + flick * 0.2;
    flames.forEach((f, i) => { f.scale.set(1, 0.7 + Math.abs(Math.sin(time * (7 + i) + i)) * 0.6, 1); f.rotation.y = time * (i % 2 ? 1 : -1); });
    candleGlows.forEach((c, i) => c.scale.setScalar(0.4 + Math.sin(time * 9 + i * 2) * 0.05));
    chandLight.intensity = 45 * (0.95 + Math.sin(time * 7) * 0.03);
    chand.rotation.y = Math.sin(time * 0.3) * 0.05;
    ring.rotation.z = time * 0.3; ring.material.opacity = 0.3 + Math.sin(time * 2) * 0.08;
    const lp = lums.geometry.attributes.position;
    for (let i = 0; i < lumCount; i++) { let y = lp.getY(i) + dt * 0.12; if (y > 6.5) y = 0.2; lp.setY(i, y); lp.setX(i, lp.getX(i) + Math.sin(time * 0.6 + lumSeed[i]) * dt * 0.08); }
    lp.needsUpdate = true;
    dice.forEach((d, i) => { const ph = (time * 2.5 + i / 3) % 1; d.position.set(5.0 + Math.sin(ph * Math.PI * 2) * 0.3, 1.35 + Math.sin(ph * Math.PI) * 0.7, -0.45); d.rotation.set(time * 5 + i, time * 4, 0); });

    // wisps
    animateGorrak(gorrak, time, !!opts.gorrakTalk);
    for (const [type, e] of cast) {
      const isHero = e.spot === 0, atShop = isHero && screen === "shop";
      const pl = atShop ? { pos: new T.Vector3(...SHOP_SPOT.p), scale: SHOP_SPOT.s * (e.model.userData.size || 1), ry: SHOP_SPOT.ry } : placeOf(e.spot, e.model);
      const key = atShop ? "shop" : "spot" + e.spot;
      if (e.key && e.key !== key && e.t >= 1) { e.from = e.model.position.clone(); e.t = 0; }
      e.key = key;
      if (e.t < 1) {
        e.t = opts.snap ? 1 : Math.min(1, e.t + dt * 1.25);
        const s = e.t * e.t * (3 - 2 * e.t);
        e.model.position.lerpVectors(e.from, pl.pos, s);
        e.model.position.y += Math.sin(s * Math.PI) * 1.6;
        e.model.rotation.y = pl.ry + (1 - s) * Math.PI * 2;
      } else { e.model.position.copy(pl.pos); e.model.rotation.y = pl.ry + (isHero ? Math.sin(time * 0.5) * 0.18 : 0); }
      e.pop = Math.max(0, e.pop - dt * 3);
      e.model.scale.setScalar(pl.scale * (1 + Math.sin(e.pop * Math.PI) * 0.18));
      const idle = isHero ? (screen === "results" ? "cheer" : e.t < 1 ? "cheer" : opts.heroIdle || null) : SPOTS[e.spot].idle;
      animateWisp(e.model, time, { idle, mounted: isHero, speed: 0, talk: false });
    }
  }
  return { scene, camera, setHero, update, spots: SPOTS };
}
