// Scenery props for the race courses. Wisps live in wisps.js and Gerald in gerald.js.
import * as T from "./vendor/three.module.js";
export { createWisp, animateWisp, tickWisps } from "./wisps.js";
export { createWizard, animateWizard } from "./gerald.js";
const gold = new T.MeshStandardMaterial({ color: 0xd8b16b, metalness: 0.65, roughness: 0.35 });
const dark = new T.MeshStandardMaterial({ color: 0x19333a, roughness: 0.55 });
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function createArch(accent = 0xe9b965) {
  const g = new T.Group();
  g.name = "Rally stone gateway";
  const stone = new T.MeshStandardMaterial({ color: 0x969285, roughness: 0.94 });
  for (const sign of [-1, 1]) {
    g.add(mesh(new T.BoxGeometry(1.7, 17, 1.8), stone, sign * 7, -1.5, 0)); // runs 10 m down: never floats where the ground falls away
    g.add(mesh(new T.BoxGeometry(2.4, 1.1, 2.5), stone, sign * 7, 0.35, 0));
    g.add(mesh(new T.BoxGeometry(2.3, 0.5, 2.2), gold, sign * 7, 6.6, 0));
  }
  g.add(mesh(new T.BoxGeometry(15.8, 1.2, 1.8), stone, 0, 7.6, 0));
  for (let i = -5; i <= 5; i += 2) {
    const banner = mesh(
      new T.BoxGeometry(0.8, 1.5, 0.1),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.2 }),
      i,
      6.4,
      0.95,
    );
    g.add(banner);
  }
  return g;
}
export function createCrystal(color = 0x65d6ff) {
  const g = new T.Group();
  g.name = "Arcane crystal";
  const mat = new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.2,
  });
  g.add(mesh(new T.OctahedronGeometry(1, 0), mat, 0, 1, 0));
  return g;
}
const WINDOW_MATS = new Map();
function towerWindowMats(accent) {
  if (!WINDOW_MATS.has(accent)) WINDOW_MATS.set(accent, { recess: new T.MeshStandardMaterial({ color: 0x1c1a22, roughness: 1 }), pane: new T.MeshBasicMaterial({ color: new T.Color(accent).lerp(new T.Color(0xfff2c8), 0.35) }), lead: new T.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.8 }), frame: new T.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.9 }) });
  return WINDOW_MATS.get(accent);
}
export function createTower(accent = 0xe9b965, roofColor = 0x3a5d62, height = 25, footing = 0) {
  const g = new T.Group();
  g.name = "Lanternwatch tower";
  const stone = new T.MeshStandardMaterial({ color: 0xb0aaa0, roughness: 0.9 });
  g.add(mesh(new T.CylinderGeometry(3, 3.6, height, 8), stone, 0, height / 2, 0));
  if (footing) g.add(mesh(new T.CylinderGeometry(3.7, 4.2, footing, 8), stone, 0, -footing / 2 + 0.3, 0)); // a plinth down into the ground
  g.add(
    mesh(
      new T.ConeGeometry(4.1, 8, 8),
      new T.MeshStandardMaterial({ color: roofColor, roughness: 0.8 }),
      0,
      height + 4,
      0,
    ),
  );
  // Proper windows: set flat on the tower's faces (not into its corners), each a dark recess with an arched lit pane,
  // a cross mullion, stone jambs, a hood and a sill; three storeys, staggered round the tower.
  const W = towerWindowMats(accent);
  [0.34, 0.6, 0.84].forEach((lv, row) => {
    const y = height * lv, apothem = (3.6 - 0.6 * lv) * Math.cos(Math.PI / 8);
    for (let k = row % 2; k < 8; k += 2) {
      const th = (k + 0.5) * (Math.PI / 4), w = new T.Group(); w.position.set(Math.sin(th) * apothem, y, Math.cos(th) * apothem); w.rotation.y = th; g.add(w);
      w.add(mesh(new T.BoxGeometry(1.0, 1.75, 0.12), W.recess, 0, -0.05, 0.0));
      w.add(mesh(new T.PlaneGeometry(0.72, 1.2), W.pane, 0, -0.12, 0.07));
      w.add(mesh(new T.CircleGeometry(0.36, 12, 0, Math.PI), W.pane, 0, 0.48, 0.07));
      w.add(mesh(new T.BoxGeometry(0.07, 1.6, 0.05), W.lead, 0, 0.0, 0.09));
      w.add(mesh(new T.BoxGeometry(0.72, 0.07, 0.05), W.lead, 0, 0.1, 0.09));
      for (const s of [-1, 1]) w.add(mesh(new T.BoxGeometry(0.16, 1.5, 0.22), W.frame, s * 0.46, -0.12, 0.08));
      const hood = mesh(new T.TorusGeometry(0.46, 0.09, 6, 14, Math.PI), W.frame, 0, 0.5, 0.1); w.add(hood);
      w.add(mesh(new T.BoxGeometry(1.25, 0.16, 0.36), W.frame, 0, -0.9, 0.12));
    }
  });
  return g;
}
export function createTree() {
  const g = new T.Group();
  g.name = "Lanternwood pine";
  const wood = new T.MeshStandardMaterial({ color: 0x56453a, roughness: 1 }),
    leaf = new T.MeshStandardMaterial({ color: 0x315c35, roughness: 1, flatShading: true });
  g.add(mesh(new T.CylinderGeometry(0.3, 0.55, 7, 5), wood, 0, 3.5, 0));
  g.add(mesh(new T.ConeGeometry(4, 9, 7), leaf, 0, 8, 0));
  g.add(mesh(new T.ConeGeometry(3, 7, 7), leaf, 0, 11, 0));
  return g;
}
export function createLantern(accent = 0xe9b965) {
  const g = new T.Group();
  g.name = "Arcane track lantern";
  g.add(mesh(new T.CylinderGeometry(0.08, 0.12, 3.5, 6), dark, 0, 1.7, 0));
  g.add(
    mesh(
      new T.OctahedronGeometry(0.43),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.4 }),
      0,
      3.7,
      0,
    ),
  );
  return g;
}

// Roadside houses come in five builds with their own colours and sizes, so a village never looks copy-pasted.
// v picks the build and palette; front faces +z (the road).
export function createHouse(accent = 0xe9b965, v = 0) {
  const g = new T.Group();
  g.name = "Roadside house";
  const pick = (arr, k = 0) => arr[(v * 7 + k * 3) % arr.length];
  const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 1, ...o });
  const plaster = M(pick([0xc7b38a, 0xd8cdb2, 0xb8a27a, 0xe0d4bc, 0xc9a98a])), wood = M(pick([0x49392b, 0x5a3a22, 0x3a2e24], 1)), stone = M(pick([0x8a8478, 0x9a9282, 0x7a7468], 2));
  const roofM = M(pick([0x6a2e22, 0x3a5d62, 0x4a3a2a, 0x7a5a2a, 0x2e3a4a], 3)), thatch = M(pick([0xc8a050, 0xb8903e, 0xa8843a], 4));
  const lit = M(accent, { emissive: accent, emissiveIntensity: 0.45 });
  const add = (o) => (g.add(o), o);
  const windows = (w, y, z, n = 2) => { for (let k = 0; k < n; k++) { const x = n === 1 ? 0 : -w / 2 + (w / (n - 1)) * k; add(mesh(new T.BoxGeometry(0.9, 1.1, 0.12), lit, x, y, z)); add(mesh(new T.BoxGeometry(1.1, 0.14, 0.3), wood, x, y - 0.62, z + 0.05)); } };
  const gable = (w, d, h, y, mat, ridgeX = false) => { const sh = new T.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.closePath(); const geo = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2); const r = add(mesh(geo, mat, 0, y, 0)); if (ridgeX) r.rotation.y = Math.PI / 2; return r; }; // a triangular roof, ridge front-to-back (or along x)
  const chimney = (x, y, z, h = 3) => { add(mesh(new T.BoxGeometry(0.9, h, 0.9), stone, x, y, z)); add(mesh(new T.BoxGeometry(1.1, 0.3, 1.1), stone, x, y + h / 2, z)); };
  const build = v % 5;
  if (build === 0) { // timbered cottage (the classic)
    add(mesh(new T.BoxGeometry(7, 6, 6), plaster, 0, 3, 0));
    const roof = add(mesh(new T.ConeGeometry(6, 4, 4), roofM, 0, 8, 0)); roof.rotation.y = Math.PI / 4;
    for (const x of [-3.4, 0, 3.4]) add(mesh(new T.BoxGeometry(0.2, 6, 0.2), wood, x, 3, 3.05));
    for (const y of [1, 3.5, 5.8]) add(mesh(new T.BoxGeometry(7, 0.2, 0.2), wood, 0, y, 3.05));
    add(mesh(new T.BoxGeometry(1.3, 2.4, 0.2), wood, 0, 1.2, 3.1)); windows(4, 4.4, 3.12);
    chimney(2.5, 8, -1);
  } else if (build === 1) { // tall two-storey townhouse with a jettied upper floor and a steep gable
    add(mesh(new T.BoxGeometry(5.5, 4.2, 5.5), stone, 0, 2.1, 0));
    add(mesh(new T.BoxGeometry(6.3, 4, 6.2), plaster, 0, 6.1, 0.3));
    for (const x of [-3.1, 3.1]) add(mesh(new T.BoxGeometry(0.25, 4, 0.25), wood, x, 6.1, 3.45));
    add(mesh(new T.BoxGeometry(6.4, 0.3, 0.3), wood, 0, 4.2, 3.45)); add(mesh(new T.BoxGeometry(0.2, 4, 0.2), wood, 0, 6.1, 3.45));
    gable(7.0, 6.9, 4.0, 8.1, roofM);
    add(mesh(new T.BoxGeometry(1.3, 2.5, 0.2), wood, 0, 1.25, 2.8)); windows(3.2, 6.4, 3.42); windows(0, 2.6, 2.82, 1);
    chimney(-2, 10.8, -1.5, 2.5);
  } else if (build === 2) { // round stone cottage with a fat thatched cone
    add(mesh(new T.CylinderGeometry(3.6, 3.9, 4.6, 14), stone, 0, 2.3, 0));
    const th = add(mesh(new T.ConeGeometry(4.9, 4.4, 14), thatch, 0, 6.6, 0)); th.scale.y = 1;
    add(mesh(new T.CylinderGeometry(4.95, 4.95, 0.3, 14), thatch, 0, 4.5, 0));
    add(mesh(new T.BoxGeometry(1.3, 2.4, 0.4), wood, 0, 1.2, 3.75)); add(mesh(new T.BoxGeometry(0.9, 1, 0.3), lit, 2.4, 2.9, 2.8)).rotation.y = 0.6; add(mesh(new T.BoxGeometry(0.9, 1, 0.3), lit, -2.4, 2.9, 2.8)).rotation.y = -0.6;
    add(mesh(new T.SphereGeometry(0.5, 8, 6), thatch, 0, 8.9, 0));
  } else if (build === 3) { // long barn: plank walls, big double door, a hay loft
    add(mesh(new T.BoxGeometry(9, 5, 6), M(pick([0x7a2e22, 0x6a4a2a, 0x5a3a2a], 5)), 0, 2.5, 0));
    for (let k = -4; k <= 4; k++) add(mesh(new T.BoxGeometry(0.12, 5, 0.12), wood, k, 2.5, 3.04));
    gable(6.8, 9.6, 3.4, 5, roofM, true);
    add(mesh(new T.BoxGeometry(3, 3.4, 0.25), wood, 0, 1.7, 3.1)); add(mesh(new T.BoxGeometry(3.2, 0.25, 0.3), M(0xe8dcc0), 0, 3.4, 3.15));
    for (const sx of [-1, 1]) add(mesh(new T.BoxGeometry(0.2, 3.6, 0.3), M(0xe8dcc0), sx * 1.5, 1.7, 3.15));
    add(mesh(new T.BoxGeometry(1.4, 1.2, 0.2), M(0x2a1e14), 0, 5.6, 3.05)); add(mesh(new T.BoxGeometry(1.1, 0.6, 0.6), thatch, 0, 5.3, 3.25));
  } else { // little round watchtower-house: stone drum, timbered top floor, a pointed slate cap and a lantern
    add(mesh(new T.CylinderGeometry(2.8, 3.1, 7, 12), stone, 0, 3.5, 0));
    add(mesh(new T.CylinderGeometry(3.3, 3.0, 3, 12), plaster, 0, 8.5, 0));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(mesh(new T.BoxGeometry(0.2, 3, 0.2), wood, Math.sin(a) * 3.25, 8.5, Math.cos(a) * 3.25)); }
    add(mesh(new T.ConeGeometry(3.9, 5, 12), roofM, 0, 12.5, 0));
    add(mesh(new T.BoxGeometry(1.2, 2.3, 0.4), wood, 0, 1.15, 2.95)); windows(0, 8.6, 3.3, 1); windows(0, 4.5, 2.95, 1);
    add(mesh(new T.SphereGeometry(0.35, 8, 6), lit, 0, 15.2, 0));
  }
  // a little yard detail on some: a woodpile or a barrel
  if (v % 3 === 1) { for (let k = 0; k < 3; k++) { const l = add(mesh(new T.CylinderGeometry(0.25, 0.25, 1.6, 6), wood, 3.9 + (k % 2) * 0.1, 0.3 + Math.floor(k / 2) * 0.45, 1.6 - k * 0.5 + (k > 1 ? 0.75 : 0))); l.rotation.x = Math.PI / 2; } }
  else if (v % 3 === 2) add(mesh(new T.CylinderGeometry(0.55, 0.5, 1.1, 10), M(0x7a5232), -3.9, 0.55, 2.2));
  return g;
}
export function createBulwark(accent) {
  const g = createTower(accent, 0x464d46, 16, 12);
  g.name = "Castle bulwark";
  const stone = new T.MeshStandardMaterial({ color: 0x8d8979, roughness: 1 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.add(mesh(new T.BoxGeometry(1, 1.5, 1), stone, Math.sin(a) * 3, 16, Math.cos(a) * 3));
  }
  return g;
}

// ---------- Cinder Crown: the ash-buried foundry town ----------
const ASH = { stucco: 0xa89a86, red: 0x8a2a1e, ochre: 0xb8862e, stone: 0x9a8e7e, dark: 0x2a2220, ash: 0x8a8480 };
const ashMat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true, ...o });
// An iron brazier on a stone post: big, burning, with a glowing bowl. Replaces the little lantern on Cinder Crown.
export function createBrazier(accent = 0xff8a42) {
  const g = new T.Group(); g.name = "Foundry brazier";
  const stone = ashMat(ASH.stone), iron = ashMat(0x2a2624, { metalness: 0.6, roughness: 0.5 });
  g.add(mesh(new T.BoxGeometry(1.1, 0.5, 1.1), stone, 0, 0.25, 0));
  g.add(mesh(new T.CylinderGeometry(0.32, 0.42, 4.6, 8), stone, 0, 2.7, 0));
  g.add(mesh(new T.BoxGeometry(0.9, 0.3, 0.9), stone, 0, 5.1, 0));
  const bowl = mesh(new T.CylinderGeometry(0.95, 0.5, 0.7, 10, 1, true), iron, 0, 5.6, 0); bowl.material.side = T.DoubleSide; g.add(bowl);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2, leg = mesh(new T.BoxGeometry(0.08, 0.9, 0.08), iron, Math.cos(a) * 0.6, 5.35, Math.sin(a) * 0.6); leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); g.add(leg); }
  g.add(mesh(new T.CylinderGeometry(0.85, 0.85, 0.1, 10), new T.MeshBasicMaterial({ color: 0xff7a2a }), 0, 5.85, 0));
  const flame = mesh(new T.ConeGeometry(0.6, 1.8, 8), new T.MeshStandardMaterial({ color: 0xffb04a, emissive: accent, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }), 0, 6.7, 0); flame.name = "flame"; g.add(flame);
  return g;
}
// A foundry tower: tall basalt drum banded in iron, lava glowing through its cracks, a battlemented crown with a fire on top.
export function createForgeTower(height = 34, footing = 14) {
  const g = new T.Group(); g.name = "Forge tower";
  const basalt = ashMat(0x2e2624), band = ashMat(0x3a3430, { metalness: 0.5 }), glow = new T.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.6 });
  g.add(mesh(new T.CylinderGeometry(4.2, 5.4, height, 10), basalt, 0, height / 2, 0));
  g.add(mesh(new T.CylinderGeometry(5.6, 6.4, footing, 10), basalt, 0, -footing / 2 + 0.4, 0));
  for (const y of [0.22, 0.5, 0.78]) g.add(mesh(new T.CylinderGeometry(5.4 - y * 1.2 + 0.15, 5.4 - y * 1.2 + 0.15, 0.7, 10), band, 0, height * y, 0));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3, crack = mesh(new T.BoxGeometry(0.25, height * 0.5, 0.1), glow, Math.sin(a) * (4.9 - 0.6), height * 0.45, Math.cos(a) * (4.9 - 0.6)); crack.rotation.set(0, a, 0.12 * (k % 2 ? 1 : -1)); g.add(crack); }
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, m = mesh(new T.BoxGeometry(1.4, 1.6, 1.0), basalt, Math.sin(a) * 4.4, height + 0.8, Math.cos(a) * 4.4); m.rotation.y = a; g.add(m); }
  g.add(mesh(new T.CylinderGeometry(4.6, 4.4, 0.6, 10), band, 0, height, 0));
  g.add(mesh(new T.CylinderGeometry(2.2, 1.4, 1.2, 10, 1, true), band, 0, height + 1.2, 0));
  const fire = mesh(new T.ConeGeometry(1.8, 4.5, 8), new T.MeshStandardMaterial({ color: 0xffb04a, emissive: 0xff6a1a, emissiveIntensity: 2.4, transparent: true, opacity: 0.88 }), 0, height + 3.4, 0); fire.name = "flame"; g.add(fire);
  for (const y of [0.35, 0.62]) for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + y * 4, r = 5.4 - y * 1.2; const w = mesh(new T.BoxGeometry(0.9, 1.6, 0.3), glow, Math.sin(a) * r, height * y, Math.cos(a) * r); w.rotation.y = a; g.add(w); }
  return g;
}
// Ash-buried town ruins (think Pompeii): stucco walls with red-panel frescoes, some columns standing and some broken,
// a roofless portico, ash drifted against the walls. v picks the layout; front faces +z.
export function createRuin(v = 0) {
  const g = new T.Group(); g.name = "Ash-buried ruin";
  const stucco = ashMat(ASH.stucco), red = ashMat(ASH.red), ochre = ashMat(ASH.ochre), stone = ashMat(ASH.stone), ash = ashMat(ASH.ash), dark = ashMat(ASH.dark);
  const add = (o) => (g.add(o), o);
  const wall = (w, h, x, z, ry = 0, fresco = true) => { const o = add(mesh(new T.BoxGeometry(w, h, 0.7), stucco, x, h / 2 - 0.5, z)); o.rotation.y = ry; if (fresco && h > 2.5) { const f = add(mesh(new T.BoxGeometry(w * 0.8, Math.min(2.2, h * 0.5), 0.05), (v + Math.round(x)) % 2 ? red : ochre, x + Math.sin(ry) * 0.38, Math.min(2.2, h * 0.5) / 2 + 0.6, z + Math.cos(ry) * 0.38)); f.rotation.y = ry; } return o; };
  const column = (x, z, h, y0 = 0) => { add(mesh(new T.BoxGeometry(1.2, 0.4, 1.2), stone, x, y0 - 0.3, z)); add(mesh(new T.CylinderGeometry(0.42, 0.48, h, 12), stucco, x, y0 + h / 2 - 0.1, z)); if (h > 5) add(mesh(new T.BoxGeometry(1.1, 0.4, 1.1), stone, x, y0 + h, z)); else { const top = add(mesh(new T.CylinderGeometry(0.42, 0.42, 0.6, 12), stucco, x + 0.6, -0.2, z + 0.4)); top.rotation.z = Math.PI / 2; } };
  const kind = v % 4;
  if (kind === 0) { // a house: three walls, one broken down, a doorway
    wall(8, 5, 0, -3.5, 0); wall(7, 4.2, -4, 0, Math.PI / 2); wall(7, 2.4, 4, 0, -Math.PI / 2, false);
    add(mesh(new T.BoxGeometry(3, 5, 0.75), stucco, -2.6, 2, 3.5)); add(mesh(new T.BoxGeometry(2.2, 3.2, 0.75), stucco, 3, 1.1, 3.5)); add(mesh(new T.BoxGeometry(2.4, 0.6, 0.8), stone, 0.15, 4.2, 3.5));
  } else if (kind === 1) { // a portico: a row of columns, two still carrying their beam
    for (let k = 0; k < 6; k++) column(-6 + k * 2.4, 1.5, [7, 7, 7, 3.2, 7, 2][k]);
    add(mesh(new T.BoxGeometry(5.4, 0.9, 1.4), stone, -4.8, 7.6, 1.5)); add(mesh(new T.BoxGeometry(2.6, 0.9, 1.4), stone, 3.6, 7.6, 1.5));
    wall(14, 3, 0, -2.5, 0);
  } else if (kind === 2) { // a little temple on a podium: columns carry a full beam and a gabled roof the length of the building
    add(mesh(new T.BoxGeometry(10.4, 1.6, 9), stone, 0, 0.3, -0.3));
    for (let k = 0; k < 4; k++) column(-3.6 + k * 2.4, 3.2, 5.4, 1.1); // standing on the podium, not the ground
    wall(9, 6.9, 0, -3.6, 0); for (const sx of [-1, 1]) { const sw = add(mesh(new T.BoxGeometry(0.7, 5.6, 6.6), stucco, sx * 4.2, 3.9, -0.6)); sw.castShadow = true; }
    add(mesh(new T.BoxGeometry(10.2, 0.8, 8.2), stone, 0, 7.0, -0.3)); // the beam (entablature) sits right on the capitals
    const ped = new T.Shape(); ped.moveTo(-5.3, 0); ped.lineTo(5.3, 0); ped.lineTo(0, 2.6); ped.closePath();
    const pg = new T.ExtrudeGeometry(ped, { depth: 8.6, bevelEnabled: false }); pg.translate(0, 0, -4.3); add(mesh(pg, ashMat(0x8a5a44), 0, 7.4, -0.3)); // terracotta roof, full length
    const tri = new T.ExtrudeGeometry(ped, { depth: 0.3, bevelEnabled: false }); add(mesh(tri, stucco, 0, 7.4, 4.0)); // the pediment face
    const fallen = add(mesh(new T.BoxGeometry(3.2, 0.8, 1.2), stone, 3.4, -0.1, 5.6)); fallen.rotation.set(0.1, 0.5, 0.15); // a chunk of cornice lying in the ash
  } else { // a shop row: low walls, a counter with sunken jars, an arch
    wall(10, 3.2, 0, -3, 0); wall(5, 2.2, -5, 0, Math.PI / 2, false);
    add(mesh(new T.BoxGeometry(4.2, 1.1, 1.2), stucco, 1.5, 0.05, 1.4));
    for (let k = 0; k < 3; k++) add(mesh(new T.CylinderGeometry(0.34, 0.26, 0.5, 10), ochre, 0.2 + k * 1.3, 0.75, 1.4));
    const arch = add(mesh(new T.TorusGeometry(1.6, 0.35, 6, 12, Math.PI), stucco, -3.2, 3.2, 2.6)); arch.rotation.y = 0;
    for (const sx of [-1, 1]) add(mesh(new T.BoxGeometry(0.7, 3.7, 0.7), stucco, -3.2 + sx * 1.6, 1.35, 2.6));
  }
  // ash drifts and a few glowing embers in the rubble
  for (let k = 0; k < 4; k++) { const d = add(mesh(new T.SphereGeometry(1.4 + (k % 2), 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), ash, -4 + k * 2.8, -0.5, -2.6 + (k % 2) * 4.5)); d.scale.y = 0.45; }
  for (let k = 0; k < 3; k++) add(mesh(new T.DodecahedronGeometry(0.45), k % 2 ? dark : new T.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff4a10, emissiveIntensity: 1.2 }), -2 + k * 2.2, -0.1, 2.2 - k));
  // foundations run into the ground so a ruin never floats on a slope
  add(mesh(new T.BoxGeometry(12, 6, 9), stone, 0, -3.6, 0));
  return g;
}
