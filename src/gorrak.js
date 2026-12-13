// Gorrak, keeper of the Lucky Lum's bar and its shop. Stands behind the counter (bar top ≈ 1.06 m), facing +Z.
import * as T from "./vendor/three.module.js";
import { foldRig } from "./fold.js";

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });
function m(geo, material, x, y, z, parent) { const o = new T.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
const lathe = (pts, segs = 20, start = 0, len = Math.PI * 2) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segs, start, len);

const MUG = new T.Vector3(-0.05, 1.42, 0.62), DOWN = new T.Vector3(0, -1, 0); // close to the chest, above the counter, so both elbows bend
// Two-bone IK in body space: points the upper arm and forearm so the fist lands on `target`, elbow bent toward `pole`.
function reach(arm, target, pole) {
  const a = 0.6, b = 0.6, S = arm.sh.position, d = new T.Vector3().subVectors(target, S);
  const len = Math.min(a + b - 0.02, Math.max(0.2, d.length()));
  d.normalize();
  const bend = Math.acos(Math.max(-1, Math.min(1, (a * a + len * len - b * b) / (2 * a * len))));
  const axis = new T.Vector3().crossVectors(d, pole).normalize();
  const upper = d.clone().applyAxisAngle(axis, bend);
  arm.sh.quaternion.setFromUnitVectors(DOWN, upper);
  const elbow = S.clone().addScaledVector(upper, a), hand = S.clone().addScaledVector(d, len);
  const fore = hand.sub(elbow).normalize().applyQuaternion(arm.sh.quaternion.clone().invert());
  arm.fore.quaternion.setFromUnitVectors(DOWN, fore);
}

export function createGorrak() {
  const g = new T.Group(); g.name = "Gorrak · bartender";
  const skin = mat(0x6f9a4a), skinDark = mat(0x557a38), leather = mat(0x5a3418), apron = mat(0xe8dcc0), iron = mat(0x4a4440, { metalness: 0.6, roughness: 0.45 });
  const gold = mat(0xe8b84a, { metalness: 0.7, roughness: 0.3, flatShading: false }), ivory = mat(0xf2e6c8, { flatShading: false }), hair = mat(0x1e1814);
  const body = new T.Group(); g.add(body);
  const torso = [[0.46, 0], [0.58, 0.5], [0.66, 1.0], [0.64, 1.42], [0.44, 1.72], [0.26, 1.82]]; // slimmer: arms sit outside the body
  m(lathe(torso), skin, 0, 0, 0, body);
  m(lathe(torso.map(([r, y]) => [r * 1.035, y]), 20, 0.55, Math.PI * 2 - 1.1), leather, 0, 0, 0, body);
  const ap = m(new T.CylinderGeometry(0.69, 0.6, 1.15, 16, 1, true, -0.95, 1.9), apron, 0, 0.55, 0, body); ap.material.side = T.DoubleSide;
  for (let i = 0; i < 4; i++) { const st = m(new T.CircleGeometry(0.06 + (i % 2) * 0.04, 8), mat(0xb89a6a), Math.sin(-0.4 + i * 0.3) * 0.7, 0.3 + i * 0.18, Math.cos(-0.4 + i * 0.3) * 0.7, body); st.rotation.y = -0.4 + i * 0.3; }
  const belt = m(new T.TorusGeometry(0.665, 0.05, 6, 28), leather, 0, 1.08, 0, body); belt.rotation.x = Math.PI / 2;
  m(new T.BoxGeometry(0.2, 0.16, 0.06), gold, 0, 1.08, 0.68, body);
  // spiked pauldron on the left shoulder
  const pa = m(new T.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron, -0.8, 1.52, 0.04, body); pa.rotation.z = 0.5;
  for (let i = 0; i < 3; i++) { const sp = m(new T.ConeGeometry(0.05, 0.22, 6), iron, -0.86 - i * 0.05, 1.74 - i * 0.07, -0.08 + i * 0.1, body); sp.rotation.z = 0.6; }

  // Head: heavy brow, small fierce eyes, broad nose, hinged underbite jaw with tusks, pointed ears with hoops.
  const head = new T.Group(); head.position.set(0, 2.15, 0.05); body.add(head);
  const skull = m(new T.SphereGeometry(0.42, 22, 16), skin, 0, 0, 0, head); skull.scale.set(1.08, 1, 1);
  const brow = m(new T.SphereGeometry(0.3, 14, 8), skinDark, 0, 0.16, 0.22, head); brow.scale.set(1.35, 0.38, 0.62);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = m(new T.SphereGeometry(0.075, 12, 10), new T.MeshBasicMaterial({ color: 0xe8d890 }), s * 0.15, 0.02, 0.405, head);
    m(new T.SphereGeometry(0.038, 10, 8), new T.MeshBasicMaterial({ color: 0x1a0d05 }), 0, 0, 0.055, e);
    eyes.push(e);
    const ear = m(new T.ConeGeometry(0.1, 0.42, 8), skin, s * 0.46, 0.08, -0.02, head); ear.rotation.z = s * -1.25; ear.scale.z = 0.4;
    const hoop = m(new T.TorusGeometry(0.06, 0.016, 6, 14), gold, s * 0.56, 0.0, 0.0, head); hoop.rotation.y = Math.PI / 2;
  }
  const nose = m(new T.SphereGeometry(0.11, 12, 10), skinDark, 0, -0.06, 0.4, head); nose.scale.set(1.3, 0.8, 0.9);
  m(new T.BoxGeometry(0.02, 0.22, 0.02), mat(0x9aba78), 0.2, 0.0, 0.39, head).rotation.z = 0.35;
  const jaw = new T.Group(); jaw.position.set(0, -0.14, 0.04); head.add(jaw);
  const chin = m(new T.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), skin, 0, 0.04, 0.05, jaw); chin.scale.set(1.12, 0.9, 1.05);
  m(new T.BoxGeometry(0.36, 0.05, 0.12), new T.MeshBasicMaterial({ color: 0x2a0d0d }), 0, -0.02, 0.32, jaw);
  for (const s of [-1, 1]) { const tusk = m(new T.ConeGeometry(0.045, 0.2, 8), ivory, s * 0.16, 0.06, 0.32, jaw); tusk.rotation.set(-0.2, 0, s * -0.15); }
  const knot = m(new T.SphereGeometry(0.15, 10, 8), hair, 0, 0.42, -0.08, head);
  m(new T.CylinderGeometry(0.06, 0.03, 0.5, 6), hair, 0, 0.3, -0.32, head).rotation.x = 0.9;
  m(new T.TorusGeometry(0.07, 0.025, 6, 12), gold, 0, 0.36, -0.12, head).rotation.x = Math.PI / 2;
  knot.scale.y = 1.3;

  // Arms: polishing a mug with a rag.
  const arm = (s) => {
    const sh = new T.Group(); sh.position.set(s * 0.74, 1.42, 0.1); body.add(sh); // just outside the slimmer torso
    m(new T.CylinderGeometry(0.2, 0.17, 0.62, 10), skin, 0, -0.3, 0, sh);
    const fore = new T.Group(); fore.position.y = -0.6; sh.add(fore);
    m(new T.CylinderGeometry(0.17, 0.14, 0.56, 10), skin, 0, -0.26, 0, fore);
    m(new T.TorusGeometry(0.16, 0.04, 6, 14), leather, 0, -0.42, 0, fore).rotation.x = Math.PI / 2;
    const fist = m(new T.SphereGeometry(0.17, 12, 10), skin, 0, -0.6, 0, fore);
    return { sh, fore, fist };
  };
  const L = arm(-1), R = arm(1);
  const mug = new T.Group(); body.add(mug); mug.position.copy(MUG); // held in front of him over the counter
  m(new T.CylinderGeometry(0.13, 0.12, 0.28, 12), mat(0x9a6232), 0, 0, 0, mug);
  m(new T.TorusGeometry(0.08, 0.025, 6, 10), iron, 0.15, 0, 0, mug).rotation.y = Math.PI / 2;
  const rag = m(new T.DodecahedronGeometry(0.12, 0), apron, 0, 0.02, 0.14, L.fist); rag.scale.set(1.2, 0.7, 0.9);
  Object.assign(g.userData, { body, head, jaw, eyes, L, R, mug });
  g.userData.foldStats = foldRig(g, (t, i) => animateGorrak(g, t, i % 2 === 1));
  return g;
}

export function animateGorrak(g, t, talking = false) {
  const u = g.userData;
  u.body.position.y = Math.sin(t * 1.4) * 0.02;
  u.body.rotation.y = Math.sin(t * 0.3) * 0.05; u.body.rotation.z = Math.sin(t * 0.6) * 0.025; // gentle side-to-side sway
  u.head.rotation.y = Math.sin(t * 0.5) * 0.25 + (talking ? Math.sin(t * 4) * 0.08 : 0);
  u.head.rotation.x = talking ? Math.sin(t * 7) * 0.06 : Math.sin(t * 0.8) * 0.03;
  u.jaw.rotation.x = talking ? Math.max(0, Math.sin(t * 13)) * 0.35 : 0.02;
  u.eyes.forEach((e) => (e.scale.y = t % 3.7 < 0.12 ? 0.15 : 1));
  // Right hand grips the mug's side; the rag hand polishes in little circles inside the rim.
  const bob = Math.sin(t * 1.4) * 0.015;
  u.mug.position.set(MUG.x, MUG.y + bob, MUG.z);
  u.mug.rotation.set(0, Math.sin(t * 0.9) * 0.25, Math.sin(t * 3) * 0.06);
  reach(u.R, new T.Vector3(MUG.x + 0.19, MUG.y - 0.05 + bob, MUG.z + 0.02), new T.Vector3(1, -0.8, -0.2));
  const spin = t * (talking ? 4 : 6.5);
  reach(u.L, new T.Vector3(MUG.x + Math.cos(spin) * 0.05, MUG.y + 0.19 + bob + Math.sin(spin * 2) * 0.015, MUG.z + Math.sin(spin) * 0.05), new T.Vector3(-1, -0.8, -0.2));
}
