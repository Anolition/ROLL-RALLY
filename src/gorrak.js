// Gorrak, keeper of the Lucky Lum's bar and its shop. Stands behind the counter (bar top ≈ 1.06 m), facing +Z.
import * as T from "./vendor/three.module.js";

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });
function m(geo, material, x, y, z, parent) { const o = new T.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
const lathe = (pts, segs = 20, start = 0, len = Math.PI * 2) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segs, start, len);

export function createGorrak() {
  const g = new T.Group(); g.name = "Gorrak · bartender";
  const skin = mat(0x6f9a4a), skinDark = mat(0x557a38), leather = mat(0x5a3418), apron = mat(0xe8dcc0), iron = mat(0x4a4440, { metalness: 0.6, roughness: 0.45 });
  const gold = mat(0xe8b84a, { metalness: 0.7, roughness: 0.3, flatShading: false }), ivory = mat(0xf2e6c8, { flatShading: false }), hair = mat(0x1e1814);
  const body = new T.Group(); g.add(body);
  const torso = [[0.62, 0], [0.82, 0.5], [0.95, 1.0], [0.92, 1.45], [0.6, 1.72], [0.32, 1.82]];
  m(lathe(torso), skin, 0, 0, 0, body);
  m(lathe(torso.map(([r, y]) => [r * 1.035, y]), 20, 0.55, Math.PI * 2 - 1.1), leather, 0, 0, 0, body);
  const ap = m(new T.CylinderGeometry(0.99, 0.86, 1.15, 16, 1, true, -0.95, 1.9), apron, 0, 0.55, 0, body); ap.material.side = T.DoubleSide;
  for (let i = 0; i < 4; i++) { const st = m(new T.CircleGeometry(0.06 + (i % 2) * 0.04, 8), mat(0xb89a6a), Math.sin(-0.4 + i * 0.3) * 1.0, 0.3 + i * 0.18, Math.cos(-0.4 + i * 0.3) * 1.0, body); st.rotation.y = -0.4 + i * 0.3; }
  const belt = m(new T.TorusGeometry(0.92, 0.06, 6, 28), leather, 0, 1.08, 0, body); belt.rotation.x = Math.PI / 2;
  m(new T.BoxGeometry(0.22, 0.18, 0.06), gold, 0, 1.08, 0.94, body);
  // spiked pauldron on the left shoulder
  const pa = m(new T.SphereGeometry(0.38, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron, -0.88, 1.6, 0, body); pa.rotation.z = 0.5;
  for (let i = 0; i < 3; i++) { const sp = m(new T.ConeGeometry(0.06, 0.26, 6), iron, -0.95 - i * 0.06, 1.88 - i * 0.08, -0.12 + i * 0.12, body); sp.rotation.z = 0.6; }

  // Head: heavy brow, small fierce eyes, broad nose, hinged underbite jaw with tusks, pointed ears with hoops.
  const head = new T.Group(); head.position.set(0, 2.15, 0.05); body.add(head);
  const skull = m(new T.SphereGeometry(0.42, 22, 16), skin, 0, 0, 0, head); skull.scale.set(1.08, 1, 1);
  const brow = m(new T.SphereGeometry(0.3, 14, 8), skinDark, 0, 0.13, 0.25, head); brow.scale.set(1.35, 0.42, 0.65);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = m(new T.SphereGeometry(0.06, 10, 8), new T.MeshBasicMaterial({ color: 0xffd24a }), s * 0.15, 0.04, 0.37, head);
    m(new T.SphereGeometry(0.03, 8, 6), new T.MeshBasicMaterial({ color: 0x1a0d05 }), 0, 0, 0.04, e);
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
    const sh = new T.Group(); sh.position.set(s * 0.9, 1.5, 0.05); body.add(sh);
    m(new T.CylinderGeometry(0.2, 0.17, 0.62, 10), skin, 0, -0.3, 0, sh);
    const fore = new T.Group(); fore.position.y = -0.6; sh.add(fore);
    m(new T.CylinderGeometry(0.17, 0.14, 0.56, 10), skin, 0, -0.26, 0, fore);
    m(new T.TorusGeometry(0.16, 0.04, 6, 14), leather, 0, -0.42, 0, fore).rotation.x = Math.PI / 2;
    const fist = m(new T.SphereGeometry(0.17, 12, 10), skin, 0, -0.6, 0, fore);
    return { sh, fore, fist };
  };
  const L = arm(-1), R = arm(1);
  const mug = new T.Group(); R.fist.add(mug); mug.position.set(0, 0.05, 0.16);
  m(new T.CylinderGeometry(0.13, 0.12, 0.28, 12), mat(0x9a6232), 0, 0, 0, mug);
  m(new T.TorusGeometry(0.08, 0.025, 6, 10), iron, 0.15, 0, 0, mug).rotation.y = Math.PI / 2;
  const rag = m(new T.DodecahedronGeometry(0.12, 0), apron, 0, 0.02, 0.14, L.fist); rag.scale.set(1.2, 0.7, 0.9);
  Object.assign(g.userData, { body, head, jaw, eyes, L, R, mug });
  return g;
}

export function animateGorrak(g, t, talking = false) {
  const u = g.userData;
  u.body.position.y = Math.sin(t * 1.4) * 0.02;
  u.body.rotation.y = Math.sin(t * 0.3) * 0.08;
  u.head.rotation.y = Math.sin(t * 0.5) * 0.25 + (talking ? Math.sin(t * 4) * 0.08 : 0);
  u.head.rotation.x = talking ? Math.sin(t * 7) * 0.06 : Math.sin(t * 0.8) * 0.03;
  u.jaw.rotation.x = talking ? Math.max(0, Math.sin(t * 13)) * 0.35 : 0.02;
  u.eyes.forEach((e) => (e.scale.y = t % 3.7 < 0.12 ? 0.15 : 1));
  // Both forearms come forward; the rag hand circles the mug.
  u.R.sh.rotation.set(-0.9, 0, -0.35); u.R.fore.rotation.set(-0.7, 0, 0.4);
  u.L.sh.rotation.set(-0.85 + Math.sin(t * 4) * 0.12, 0, 0.3 + Math.cos(t * 4) * 0.12);
  u.L.fore.rotation.set(-0.8 + Math.cos(t * 4) * 0.15, 0, -0.45);
  u.mug.rotation.y = Math.sin(t * 2) * 0.3;
}
