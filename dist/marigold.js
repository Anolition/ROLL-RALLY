// Marigold, the Lucky Lum's emo-goth barmaid and keeper of the scrying booth. Stylised like Gerald and Gorrak.
// Tall, leaning on the booth's backrest with her chin on one hand, tray balanced in the other. Blows a gum bubble now and then.
import * as T from "./vendor/three.module.js";
import { foldRig } from "./fold.js";

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, flatShading: false, ...o });
function m(geo, material, x, y, z, parent) { const o = new T.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
const lathe = (pts, segs = 28) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segs);
const DOWN = new T.Vector3(0, -1, 0), UPPER = 0.44, FORE = 0.42; // longer arms
// Two-bone arm IK in body space: the hand lands on target, the elbow bends toward pole.
function reach(arm, target, pole) {
  const a = UPPER, b = FORE, S = arm.sh.position, d = new T.Vector3().subVectors(target, S);
  const len = Math.min(a + b - 0.01, Math.max(0.12, d.length())); d.normalize();
  const bend = Math.acos(Math.max(-1, Math.min(1, (a * a + len * len - b * b) / (2 * a * len))));
  const upper = d.clone().applyAxisAngle(new T.Vector3().crossVectors(d, pole).normalize(), bend);
  arm.sh.quaternion.setFromUnitVectors(DOWN, upper);
  const elbow = S.clone().addScaledVector(upper, a), hand = S.clone().addScaledVector(d, len);
  arm.el.quaternion.setFromUnitVectors(DOWN, hand.sub(elbow).normalize().applyQuaternion(arm.sh.quaternion.clone().invert()));
}
function canvasTex(w, h, draw, rx = 1, ry = 1) { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext?.("2d"); if (!x) return null; draw(x, w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = T.SRGBColorSpace; return t; }

export function createMarigold() {
  const g = new T.Group(); g.name = "Marigold · barmaid";
  const skin = mat(0xf0ddd6), black = mat(0x1c1a22, { roughness: 0.85 }), top = mat(0x2e2a36), purple = mat(0x6a3aa8), hairM = mat(0x16141c, { roughness: 0.5 });
  const denim = mat(0x2a2a3e, { roughness: 0.9 }), lace = mat(0xe8e4f0), silver = mat(0xc8ccd8, { metalness: 0.8, roughness: 0.25 }), lip = mat(0x5a2a6a, { roughness: 0.4 });
  const stripes = new T.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(8, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#1c1a22" : "#6a3aa8"; x.fillRect(0, i * 8, 8, 8); } }, 1, 4) });
  const body = new T.Group(); g.add(body);
  // ---- legs: shaped calves, knees and thighs; thigh-high striped stockings; chunky platform boots ----
  for (const s of [-1, 1]) {
    const leg = new T.Group(); leg.position.x = s * 0.12; body.add(leg);
    m(lathe([[0.056, 0.14], [0.072, 0.3], [0.092, 0.45], [0.07, 0.64], [0.108, 0.82], [0.138, 0.98]]), stripes, 0, 0, 0, leg);
    m(new T.TorusGeometry(0.138, 0.016, 6, 16), black, 0, 0.98, 0, leg).rotation.x = Math.PI / 2; // stocking band
    m(lathe([[0.138, 0.98], [0.15, 1.06], [0.152, 1.12]]), skin, 0, 0, 0, leg); // thicker thighs // a little thigh between stocking and shorts
    m(new T.BoxGeometry(0.16, 0.2, 0.27), black, 0, 0.1, 0.04, leg);
    m(new T.BoxGeometry(0.17, 0.06, 0.29), mat(0x3a3540), 0, 0.02, 0.04, leg);
    for (let k = 0; k < 2; k++) m(new T.TorusGeometry(0.075, 0.012, 6, 12), silver, 0, 0.14 + k * 0.05, 0, leg).rotation.x = Math.PI / 2;
  }
  // ---- hips & shorts, front-only half apron ----
  m(lathe([[0.22, 1.1], [0.3, 1.13], [0.31, 1.22], [0.27, 1.34], [0.19, 1.42]]), denim, 0, 0, 0, body).scale.z = 0.78; // fitted shorts over fuller hips
  for (const s of [-1, 1]) m(new T.CylinderGeometry(0.155, 0.16, 0.07, 16, 1, true), denim, s * 0.12, 1.1, 0, body).material.side = T.DoubleSide;
  const apron = m(new T.PlaneGeometry(0.34, 0.3), new T.MeshStandardMaterial({ color: 0x1c1a22, roughness: 0.85, side: T.DoubleSide }), 0, 1.2, 0.235, body); apron.rotation.x = -0.12; // flat front half-apron
  m(new T.BoxGeometry(0.34, 0.025, 0.015), lace, 0, 1.055, 0.252, body);
  m(new T.BoxGeometry(0.12, 0.08, 0.01), mat(0x3a3540), 0, 1.18, 0.243, body);
  m(new T.TorusGeometry(0.26, 0.012, 6, 24), black, 0, 1.36, 0, body).rotation.x = Math.PI / 2; // apron tie at the waist
  // ---- waist, corset belt, fitted top: a squared upper body with a defined (covered) chest ----
  m(lathe([[0.2, 1.4], [0.165, 1.5], [0.17, 1.58], [0.21, 1.66]]), top, 0, 0, 0, body).scale.z = 0.82;
  m(new T.CylinderGeometry(0.175, 0.2, 0.12, 20), black, 0, 1.47, 0, body).scale.z = 0.84;
  for (let k = 0; k < 3; k++) { const lc = m(new T.BoxGeometry(0.07, 0.01, 0.01), purple, 0, 1.43 + k * 0.04, 0.17, body); lc.rotation.z = k % 2 ? 0.4 : -0.4; }
  const chestBox = m(new T.BoxGeometry(0.44, 0.3, 0.24, 2, 2, 2), top, 0, 1.79, 0, body);
  { const pa = chestBox.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setX(i, x * (1 - Math.max(0, -y) * 0.6)); } chestBox.geometry.computeVertexNormals(); } // tapers into the waist
  for (const s of [-1, 1]) { const b = m(new T.SphereGeometry(0.12, 18, 14), top, s * 0.095, 1.76, 0.1, body); b.scale.set(1, 0.92, 0.9); }
  const logo = m(new T.CircleGeometry(0.05, 3), mat(0xb8b0c8), 0, 1.89, 0.122, body); logo.rotation.z = Math.PI;
  for (const s of [-1, 1]) m(new T.SphereGeometry(0.075, 12, 10), top, s * 0.24, 1.92, 0, body); // shoulders
  // ---- neck & choker: the head sits on the neck, not floating ----
  m(new T.CylinderGeometry(0.055, 0.065, 0.16, 12), skin, 0, 2.01, 0, body);
  m(new T.TorusGeometry(0.062, 0.012, 6, 16), black, 0, 1.99, 0, body).rotation.x = Math.PI / 2;
  m(new T.TorusGeometry(0.016, 0.005, 6, 10), silver, 0, 1.97, 0.068, body);
  const head = new T.Group(); head.position.set(0, 2.2, 0.01); body.add(head);
  m(new T.SphereGeometry(0.17, 24, 18), skin, 0, 0, 0, head).scale.set(0.94, 1.1, 0.95);
  const eyes = [], pupils = [];
  for (const s of [-1, 1]) {
    const white = m(new T.SphereGeometry(0.036, 12, 10), mat(0xffffff), s * 0.065, 0.01, 0.14, head); white.scale.set(1.1, 0.9, 0.45);
    const iris = m(new T.SphereGeometry(0.022, 10, 8), mat(0x8a5ad8, { roughness: 0.3 }), 0, 0, 0.026, white); pupils.push(iris);
    m(new T.SphereGeometry(0.011, 6, 4), new T.MeshBasicMaterial({ color: 0x0a0a0a }), 0, 0, 0.016, iris);
    const liner = m(new T.ConeGeometry(0.012, 0.06, 4), new T.MeshBasicMaterial({ color: 0x0a0a0a }), s * 0.11, 0.025, 0.125, head); liner.rotation.z = s * -1.1;
    m(new T.TorusGeometry(0.036, 0.007, 4, 10, Math.PI), new T.MeshBasicMaterial({ color: 0x0a0a0a }), s * 0.065, 0.016, 0.148, head);
    eyes.push(white);
    const ear = m(new T.SphereGeometry(0.03, 8, 6), skin, s * 0.158, 0.0, -0.01, head); ear.scale.set(0.5, 1, 0.8);
    for (let k = 0; k < 3; k++) m(new T.TorusGeometry(0.01, 0.003, 4, 8), silver, s * 0.17, 0.03 - k * 0.025, 0, head);
  }
  m(new T.TorusGeometry(0.008, 0.0025, 4, 8), silver, 0.075, 0.06, 0.15, head).rotation.y = Math.PI / 2; // through the brow
  const brow = m(new T.CapsuleGeometry(0.006, 0.05, 3, 6), new T.MeshBasicMaterial({ color: 0x0a0a0a }), 0.068, 0.058, 0.152, head); brow.rotation.z = Math.PI / 2 - 0.25;
  const lips = m(new T.SphereGeometry(0.028, 12, 8), lip, 0, -0.075, 0.15, head); lips.scale.set(1.3, 0.55, 0.5);
  m(new T.TorusGeometry(0.009, 0.0025, 4, 8), silver, -0.02, -0.088, 0.162, head).rotation.y = Math.PI / 2; // through the lip
  const gum = m(new T.SphereGeometry(0.05, 14, 10), mat(0xff8ad8, { roughness: 0.2, transparent: true, opacity: 0.9 }), 0, -0.075, 0.18, head); gum.scale.setScalar(0.01);
  // ---- long hair: crown, a long back fall to mid-back, strands over the shoulders, side fringe, purple streak ----
  m(new T.SphereGeometry(0.2, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), hairM, 0, 0.012, -0.01, head).scale.set(1.0, 1.08, 1.06); // a full crown (no bald top)
  m(new T.SphereGeometry(0.205, 20, 14, Math.PI * 5 / 6, Math.PI * 4 / 3, 0, Math.PI * 0.62), hairM, 0, 0.012, -0.018, head).scale.set(1.0, 1.08, 1.06);
  const fall = m(new T.CylinderGeometry(0.19, 0.27, 0.64, 18, 3, true, Math.PI * 0.58, Math.PI * 0.84), hairM, 0, -0.24, -0.1, head); fall.material.side = T.DoubleSide; // starts higher: gives the back of the head shape
  { const pa = fall.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); pa.setZ(i, pa.getZ(i) - (0.31 - y) * 0.12); } fall.geometry.computeVertexNormals(); } // falls slightly back
  for (const s of [-1, 1]) { const strand = m(new T.CapsuleGeometry(0.035, 0.24, 4, 8), hairM, s * 0.165, -0.18, 0.03, head); strand.rotation.z = s * 0.12; strand.scale.z = 0.6; }
  const fringe = m(new T.SphereGeometry(0.09, 14, 10), hairM, -0.085, 0.055, 0.135, head); fringe.scale.set(0.95, 1.05, 0.55); fringe.rotation.z = -0.55; // a side swoop over her right eye only
  m(new T.CapsuleGeometry(0.018, 0.3, 4, 6), purple, 0.17, -0.2, 0.02, head).rotation.z = 0.1;
  // ---- arms in fitted long sleeves, attached at the shoulders ----
  const arm = (s) => {
    const sh = new T.Group(); sh.position.set(s * 0.25, 1.91, 0); body.add(sh);
    m(new T.CapsuleGeometry(0.045, UPPER - 0.08, 4, 8), top, 0, -UPPER / 2, 0, sh);
    const el = new T.Group(); el.position.y = -UPPER; sh.add(el);
    m(new T.CapsuleGeometry(0.038, FORE - 0.1, 4, 8), top, 0, -FORE / 2 + 0.02, 0, el);
    const hand = m(new T.SphereGeometry(0.046, 10, 8), skin, 0, -FORE, 0, el); hand.name = "hand"; // named: never folded away
    m(new T.TorusGeometry(0.032, 0.008, 4, 10), silver, 0, -FORE + 0.06, 0, el).rotation.x = Math.PI / 2;
    return { sh, el, hand };
  };
  const L = arm(-1), R = arm(1);
  const tray = new T.Group(); body.add(tray);
  m(new T.CylinderGeometry(0.24, 0.24, 0.02, 20), mat(0x2a2830, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0, tray);
  for (const [x, z] of [[-0.09, 0.05], [0.09, -0.04]]) { m(new T.CylinderGeometry(0.06, 0.055, 0.14, 12), mat(0x5a3a6a), x, 0.08, z, tray); m(new T.CylinderGeometry(0.058, 0.058, 0.02, 12), mat(0xc8a8ff, { emissive: 0x4a2a8a, emissiveIntensity: 0.4 }), x, 0.16, z, tray); }
  Object.assign(g.userData, { body, head, eyes, pupils, lips, gum, L, R, tray });
  g.userData.foldStats = foldRig(g, (t, i) => animateMarigold(g, t * 3, i % 2 === 1));
  return g;
}

export function animateMarigold(g, t, talking = false, riding = false) {
  const u = g.userData;
  if (riding) { u.body.rotation.set(0, 0, 0); }
  // the lean: hips cocked, body tipped toward the booth on her left
  u.body.rotation.set(0, Math.sin(t * 0.4) * 0.04, 0.12 + Math.sin(t * 0.8) * 0.01); // leaning her weight onto the booth
  u.head.rotation.set(-0.05 + Math.sin(t * 0.7) * 0.03, 0.15 + Math.sin(t * 0.3) * 0.12, 0.14 + (talking ? Math.sin(t * 5) * 0.06 : 0));
  u.eyes.forEach((e) => (e.scale.y = t % 5.3 < 0.13 ? 0.12 : 0.9));
  const roll = talking ? Math.sin(t * 2.5) * 0.5 + 0.5 : 0; // eye-roll while she talks
  u.pupils.forEach((p) => p.position.set(-0.008 + roll * 0.008, roll * 0.014, 0.026));
  u.lips.scale.y = talking ? 0.55 + Math.abs(Math.sin(t * 11)) * 0.35 : 0.55;
  const cycle = t % 9, k = !talking && cycle > 7 ? Math.sin(((cycle - 7) / 2) * Math.PI) : 0; // bubble gum
  u.gum.scale.setScalar(Math.max(0.01, k * 1.6));
  // left: elbow out toward the backrest, hand under her chin; right: tray at shoulder height
  const bob = Math.sin(t * 1.6) * 0.01;
  if (riding) reach(u.L, new T.Vector3(-0.3, 1.25, 0.55), new T.Vector3(-1, -0.4, 0.2)); // riding: one hand on the cart's push bar
  else reach(u.L, new T.Vector3(-0.18, 1.86, 0.36), new T.Vector3(-1, -0.15, -0.35)); // elbow out on the backrest, forearm across the front, hand in front of her
  reach(u.R, new T.Vector3(0.56, 1.98 + bob, 0.14), new T.Vector3(0.6, -1, -0.4));
  u.R.el.updateWorldMatrix(true, false);
  const rh = u.R.el.localToWorld(new T.Vector3(0, -FORE, 0)); u.body.worldToLocal(rh);
  u.tray.position.set(rh.x + 0.02, rh.y + 0.05, rh.z); u.tray.rotation.set(0, t * 0.05, -0.05);
}

// ---- Marigold on the mic: her announcer portrait (while Gerald is out racing) ----
// Same Marigold, standing square to the camera with a chrome ribbon mic in one hand and the other on her hip
// (it comes up to gesture when she talks). No tray, no leaning on the booth.
export function createMarigoldCaller() {
  const g = createMarigold(), u = g.userData;
  g.name = "Marigold · on the mic";
  const chrome = mat(0xd8dce6, { metalness: 0.9, roughness: 0.18 }), grille = mat(0x16141c, { roughness: 0.6 }), gold = mat(0xe8b84a, { metalness: 0.8, roughness: 0.3 });
  const mic = new T.Group(); mic.name = "mic"; u.body.add(mic);
  m(new T.CylinderGeometry(0.022, 0.028, 0.16, 12), grille, 0, -0.06, 0, mic); // handle
  m(new T.TorusGeometry(0.03, 0.008, 6, 14), gold, 0, 0.03, 0, mic).rotation.x = Math.PI / 2;
  const head = m(new T.CapsuleGeometry(0.045, 0.06, 6, 14), chrome, 0, 0.1, 0, mic);
  for (let k = 0; k < 5; k++) m(new T.TorusGeometry(0.046, 0.004, 4, 16), grille, 0, 0.07 + k * 0.015, 0, mic).rotation.x = Math.PI / 2; // the grille bands
  head.scale.z = 0.8;
  const cord = m(new T.CylinderGeometry(0.006, 0.006, 0.5, 6), grille, 0, -0.38, -0.02, mic); cord.rotation.x = 0.3;
  u.mic = mic; u.tray.visible = false;
  return g;
}
export function animateMarigoldCaller(g, t, talking = false, bubbly = false) {
  const u = g.userData, sway = Math.sin(t * 0.6), bounce = bubbly ? Math.abs(Math.sin(t * 3.2)) * 0.03 : 0;
  u.tray.visible = false;
  u.body.position.y = bounce;
  u.body.rotation.set(0, sway * 0.06, Math.sin(t * 0.45) * 0.025 + (bubbly ? Math.sin(t * 3.2) * 0.03 : 0));
  const nod = talking ? Math.sin(t * 6) * 0.05 : 0;
  u.head.rotation.set(-0.04 + nod + Math.sin(t * 0.8) * 0.02, -0.05 + Math.sin(t * 0.37) * 0.12, (bubbly ? 0.12 : 0.08) + Math.sin(t * 0.5) * 0.03);
  u.eyes.forEach((e) => (e.scale.y = t % 4.9 < 0.13 ? 0.12 : 0.9));
  const roll = talking && !bubbly && t % 7 < 1.2 ? Math.sin((t % 7) / 1.2 * Math.PI) : 0; // the occasional eye-roll mid-sentence
  u.pupils.forEach((p) => p.position.set(-0.004, roll * 0.016, 0.026));
  u.lips.scale.y = talking ? 0.55 + Math.abs(Math.sin(t * 11)) * 0.4 : 0.55;
  const cyc = t % 10, k = !talking && cyc > 8 ? Math.sin(((cyc - 8) / 2) * Math.PI) : 0;
  u.gum.scale.setScalar(Math.max(0.01, k * 1.6));
  // right hand: mic up to her lips when she talks, resting at her collarbone between lines
  const up = talking ? 1 : 0.35 + Math.sin(t * 0.9) * 0.05;
  const micHand = new T.Vector3(0.1 - up * 0.03, 1.74 + up * 0.13, 0.3);
  reach(u.R, micHand, new T.Vector3(0.5, -1, -0.2)); // elbow tucked down, not winged out
  u.R.el.updateWorldMatrix(true, false);
  const rh = u.R.el.localToWorld(new T.Vector3(0, -FORE, 0)); u.body.worldToLocal(rh);
  u.mic.position.set(rh.x - 0.01, rh.y + 0.04, rh.z + 0.01);
  u.mic.rotation.set(0.25 + 0.2 * up, 0, 0.2); // tilted toward her chin, below her lips
  // left hand: on her hip, or out talking with her hand
  const gest = talking ? Math.max(0, Math.sin(t * 2.4)) : 0;
  const leftHand = new T.Vector3(-0.3 - gest * 0.06, 1.42 + gest * 0.36, 0.1 + gest * 0.24);
  reach(u.L, leftHand, new T.Vector3(-0.7, -1, -0.3 + gest * 0.5));
}
