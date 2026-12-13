// Gerald, race wizard — rebuilt for the talking portrait. Chest-up composition: the camera frames
// y ≈ 1.2–2.9. He talks (jaw + brows + head bob), and on "GO" raises his ram's horn and blows it.
import * as T from "./vendor/three.module.js";

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });
function m(geo, material, x, y, z, parent) {
  const o = new T.Mesh(geo, material);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
// Tapered tube along a curve (used for the ram's horn).
function taperedTube(curve, segs, radial, r0, r1, ridges = 0, flip = false) {
  const frames = curve.computeFrenetFrames(segs, false), pos = [], col = [], idx = [];
  const base = new T.Color(0xf1e2bd), tip = new T.Color(0x5a3a22), c = new T.Color();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, p = curve.getPointAt(u), N = frames.normals[i], B = frames.binormals[i];
    const r = r0 + (r1 - r0) * u + (ridges ? Math.sin(u * ridges * Math.PI * 2) * 0.006 : 0);
    c.copy(base).lerp(tip, Math.pow(flip ? 1 - u : u, 2.2));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
      pos.push(p.x + r * (cx * N.x + cy * B.x), p.y + r * (cx * N.y + cy * B.y), p.z + r * (cx * N.z + cy * B.z));
      col.push(c.r, c.g, c.b);
      if (i < segs && j < radial) { const a0 = i * (radial + 1) + j; idx.push(a0, a0 + radial + 1, a0 + 1, a0 + 1, a0 + radial + 1, a0 + radial + 2); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createWizard() {
  const g = new T.Group(); g.name = "Gerald · race wizard";
  const robe = mat(0x3a2a6e), robeDark = mat(0x271c4d), gold = mat(0xe8b84a, { metalness: 0.6, roughness: 0.35, flatShading: false });
  const skin = mat(0xf0b892, { flatShading: false }), rosy = mat(0xe08a78, { flatShading: false }), beardM = mat(0xf3f0e6), brow = mat(0xe8e4da);
  const star = new T.MeshBasicMaterial({ color: 0xffe27a });

  const body = new T.Group(); g.add(body);
  const prof = [[0.95, 0], [0.9, 0.6], [0.76, 1.1], [0.6, 1.4], [0.3, 1.6], [0.16, 1.68]].map(([r, y]) => new T.Vector2(r, y));
  m(new T.LatheGeometry(prof, 20), robe, 0, 0, 0, body);
  const collar = m(new T.TorusGeometry(0.36, 0.07, 8, 24), gold, 0, 1.6, 0.02, body); collar.rotation.x = Math.PI / 2 - 0.15;
  const sash = m(new T.CylinderGeometry(0.81, 0.83, 0.12, 24, 1, true), gold, 0, 1.0, 0, body); sash.material.side = T.DoubleSide;
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3, s = m(new T.OctahedronGeometry(0.045), star, Math.sin(a) * 0.72, 0.5 + (i % 3) * 0.28, Math.cos(a) * 0.72 + 0.05, body); s.rotation.y = a; }

  const head = new T.Group(); head.position.set(0, 2.0, 0.08); head.scale.setScalar(1.15); body.add(head);
  m(new T.SphereGeometry(0.34, 24, 18), skin, 0, 0, 0, head);
  for (const s of [-1, 1]) m(new T.SphereGeometry(0.08, 10, 8), skin, s * 0.33, 0, -0.02, head).scale.set(0.6, 1, 0.8);
  const nose = m(new T.SphereGeometry(0.1, 14, 10), rosy, 0, -0.03, 0.34, head); nose.scale.set(0.9, 1.1, 1.25);
  const cheeks = [-1, 1].map((s) => { const c = m(new T.SphereGeometry(0.1, 12, 10), rosy, s * 0.17, -0.07, 0.25, head); c.scale.set(1, 0.85, 0.7); return c; });
  const eyes = [], lids = [], brows = [];
  for (const s of [-1, 1]) {
    const e = m(new T.SphereGeometry(0.045, 12, 10), new T.MeshBasicMaterial({ color: 0x1b1430 }), s * 0.12, 0.07, 0.3, head);
    m(new T.SphereGeometry(0.014, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff }), 0.015, 0.018, 0.035, e);
    eyes.push(e); lids.push(e);
    const lens = m(new T.TorusGeometry(0.075, 0.012, 8, 20), gold, s * 0.12, 0.07, 0.33, head); lens.rotation.y = s * 0.15;
    const bw = new T.Group(); bw.position.set(s * 0.13, 0.2, 0.3); head.add(bw);
    for (let k = 0; k < 3; k++) m(new T.SphereGeometry(0.05 - k * 0.008, 8, 6), brow, s * (k * 0.05 - 0.03), k * 0.012, 0, bw).scale.set(1.3, 0.75, 0.8);
    bw.userData.side = s; brows.push(bw);
  }
  m(new T.CylinderGeometry(0.008, 0.008, 0.09, 5), gold, 0, 0.08, 0.35, head).rotation.z = Math.PI / 2;

  // Beard with a hinged jaw section so the mouth really opens.
  const beard = new T.Group(); beard.position.set(0, -0.12, 0.2); head.add(beard);
  const bprof = [[0.001, -0.95], [0.12, -0.8], [0.26, -0.45], [0.33, -0.12], [0.31, 0.05]].map(([r, y]) => new T.Vector2(r, y));
  const beardMesh = m(new T.LatheGeometry(bprof, 14), beardM, 0, 0, 0, beard); beardMesh.scale.set(1.05, 1.15, 0.62);
  for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; m(new T.SphereGeometry(0.1, 8, 6), beardM, Math.sin(a) * 0.26, -0.1 - (i % 2) * 0.12, Math.cos(a) * 0.17 + 0.03, beard); }
  const mouth = m(new T.SphereGeometry(0.07, 12, 8), new T.MeshBasicMaterial({ color: 0x3a0f12 }), 0, 0.02, 0.26, beard); mouth.scale.set(1.2, 0.35, 0.5);
  for (const s of [-1, 1]) { const mu = m(new T.TorusGeometry(0.1, 0.035, 8, 14, Math.PI * 0.8), beardM, s * 0.09, 0.1, 0.28, beard); mu.rotation.set(0, 0, s > 0 ? Math.PI * 1.05 : -Math.PI * 0.05 + Math.PI * 1.2); }

  // Floppy pointed hat.
  const hat = new T.Group(); hat.position.set(0, 0.22, -0.02); head.add(hat);
  m(new T.CylinderGeometry(0.62, 0.66, 0.06, 28), robeDark, 0, 0, 0, hat);
  m(new T.CylinderGeometry(0.36, 0.38, 0.12, 24), gold, 0, 0.07, 0, hat);
  const c1 = m(new T.CylinderGeometry(0.24, 0.36, 0.45, 18), robe, 0, 0.32, 0, hat);
  const c2 = m(new T.CylinderGeometry(0.12, 0.24, 0.4, 14), robe, 0.06, 0.68, -0.03, hat); c2.rotation.z = -0.35;
  const tip = m(new T.ConeGeometry(0.12, 0.38, 12), robe, 0.22, 0.96, -0.05, hat); tip.rotation.z = -1.0;
  m(new T.OctahedronGeometry(0.08), star, 0.4, 1.06, -0.05, hat);
  const moon = m(new T.TorusGeometry(0.09, 0.025, 6, 16, Math.PI * 1.3), star, -0.1, 0.36, 0.3, hat); moon.rotation.z = 0.6;
  c1.castShadow = c2.castShadow = true;

  // Arms: left holds the staff, right holds the ram's horn.
  const arms = [];
  const sleeve = (s) => {
    const sh = new T.Group(); sh.position.set(s * 0.62, 1.48, 0.05); body.add(sh);
    const sl = m(new T.CylinderGeometry(0.14, 0.24, 0.75, 12), robe, 0, -0.36, 0, sh);
    const cuff = m(new T.TorusGeometry(0.2, 0.04, 8, 16), gold, 0, -0.7, 0, sh); cuff.rotation.x = Math.PI / 2;
    const hand = m(new T.SphereGeometry(0.12, 12, 10), skin, 0, -0.8, 0.02, sh);
    sh.userData.hand = hand; arms.push(sh); sl.castShadow = true;
    return sh;
  };
  const armL = sleeve(-1), armR = sleeve(1);
  const staff = new T.Group(); staff.position.set(0, -0.8, 0.05); armL.add(staff);
  m(new T.CylinderGeometry(0.035, 0.045, 2.6, 8), mat(0x6b4020), 0, 0.6, 0, staff);
  const crystal = m(new T.OctahedronGeometry(0.16, 0), new T.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x3fd8ff, emissiveIntensity: 1.6, flatShading: true }), 0, 2.0, 0, staff);
  crystal.scale.y = 1.6;
  const prongs = new T.Group(); prongs.position.y = 1.86; staff.add(prongs);
  for (let i = 0; i < 4; i++) { const p = m(new T.CylinderGeometry(0.012, 0.02, 0.32, 5), gold, Math.cos(i * 1.57) * 0.1, 0.12, Math.sin(i * 1.57) * 0.1, prongs); p.rotation.set(Math.sin(i * 1.57) * 0.4, 0, -Math.cos(i * 1.57) * 0.4); }

  // Shofar: mouthpiece at the local origin, curling out to the right and up to a wide bell.
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new T.Vector3(0.62 * u + Math.sin(u * 4) * 0.05, 0.55 * u * u + Math.sin(u * 3.2) * 0.06, 0.06 + 0.32 * u - 0.12 * u * u)); }
  const horn = new T.Group(); body.add(horn);
  const hornMesh = m(taperedTube(new T.CatmullRomCurve3(pts), 48, 12, 0.03, 0.14, 9, true), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 0, 0, 0, horn);
  const end = pts[pts.length - 1];
  const bell = m(new T.TorusGeometry(0.14, 0.025, 8, 18), gold, end.x, end.y, end.z, horn); bell.lookAt(end.clone().add(end.clone().sub(pts[20]).normalize()).add(horn.position));
  hornMesh.castShadow = true;
  horn.userData.rest = new T.Vector3(0.78, 0.72, 0.42);
  horn.userData.mouth = new T.Vector3(0.02, 1.93, 0.6);
  Object.assign(g.userData, { body, head, beard, mouth, cheeks, eyes, lids, brows, hat, arms, armL, armR, staff, crystal, horn, blow: 0, raise: 0 });
  return g;
}

// mode: "idle" | "raise" (horn lifted, about to blow) | "blow"
export function animateWizard(g, time, speaking = false, mode = "idle") {
  const u = g.userData, { body, head, beard, mouth, cheeks, hat, arms, staff, crystal, horn, brows } = u;
  const target = mode === "blow" ? 1 : mode === "raise" ? 0.75 : 0;
  u.raise += (target - u.raise) * 0.12;
  const r = u.raise, blowing = mode === "blow";
  body.position.y = Math.sin(time * 1.7) * 0.03;
  body.rotation.z = Math.sin(time * 0.6) * 0.015;
  head.rotation.y = Math.sin(time * 0.8) * 0.12 * (1 - r) + (speaking ? Math.sin(time * 5) * 0.06 : 0);
  head.rotation.x = -r * 0.25 + (speaking ? Math.sin(time * 7.5) * 0.05 : Math.sin(time * 0.7) * 0.02);
  head.rotation.z = Math.sin(time * 0.9) * 0.04;
  // Jaw: open/close in a syllable rhythm while speaking; pursed while blowing.
  const syll = speaking && !blowing ? Math.max(0, Math.sin(time * 15) * 0.6 + Math.sin(time * 9.3) * 0.4) : 0;
  beard.rotation.x = syll * 0.18;
  mouth.scale.set(blowing ? 0.6 : 1.2, 0.35 + syll * 1.4, 0.5);
  cheeks.forEach((c) => c.scale.setScalar(blowing ? 1.45 + Math.sin(time * 30) * 0.04 : 1));
  brows.forEach((b) => { b.position.y = 0.2 + (speaking ? Math.abs(Math.sin(time * 4)) * 0.04 : 0) + (blowing ? -0.03 : 0); b.rotation.z = b.userData.side * (blowing ? -0.3 : speaking ? 0.15 * Math.sin(time * 3) : 0.05); });
  u.eyes.forEach((e) => (e.scale.y = blowing || time % 4.2 < 0.12 ? 0.15 : 1));
  hat.rotation.z = -0.08 + Math.sin(time * 0.9) * 0.03 + r * 0.1;
  // Left arm: staff, gestures while talking.
  arms[0].rotation.z = (speaking ? -0.42 : 0.12) + Math.sin(time * 3) * 0.08;
  arms[0].rotation.x = speaking ? -0.3 + Math.sin(time * 2.2) * 0.15 : -0.15;
  // Right arm: raises the horn to his mouth.
  arms[1].rotation.z = -0.05 - r * 1.9;
  arms[1].rotation.x = -0.2 - r * 0.7;
  horn.position.lerpVectors(horn.userData.rest, horn.userData.mouth, r);
  horn.rotation.set(-0.1 * r, -0.25 * r, (1 - r) * -1.2);
  if (blowing) horn.position.x += Math.sin(time * 40) * 0.008;
  staff.rotation.z = Math.sin(time * 1.1) * 0.04;
  crystal.rotation.y = time * 0.8;
  crystal.scale.set(1, 1.6 + Math.sin(time * 2.2) * 0.08, 1);
}
