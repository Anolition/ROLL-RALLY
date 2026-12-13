// Racing models for the staff riders (Gerald, Marigold, Gorrak): posed and proportioned for their rides,
// separate from their standing tavern models. Origin = the top of the ride (seat, deck or barrel top), +z forward.
// Each model knows its ride (signature or not) and has a sitting pose for the booth (state.mounted === false).
// userData.animate(t, s) takes the rider state: heading/steer, drifting, boost, y (air), stun, talk, idle, speed, mounted.
import * as T from "./vendor/three.module.js";

const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, flatShading: false, ...o });
const F = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });
const B = (color) => new T.MeshBasicMaterial({ color });
const V = (x, y, z) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);
function m(geo, mat, x, y, z, parent) { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
const lathe = (pts, segs = 20) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segs);
function segment(mat, r) { const o = new T.Mesh(new T.CylinderGeometry(r, r, 1, 10), mat); o.castShadow = true; o.name = "limb"; return o; }
function stretch(o, a, b) { const d = new T.Vector3().subVectors(b, a), len = Math.max(0.001, d.length()); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len)); o.scale.set(1, len, 1); }
// A bent limb: two segments with joint balls. set(a, b, bend) pushes the joint out along `bend`; via(a, joint, b) places it exactly.
function limb(parent, mat, r, joint = mat) {
  const s1 = segment(mat, r), s2 = segment(mat, r * 0.9), k = new T.Mesh(new T.SphereGeometry(r * 1.05, 10, 8), joint), e = new T.Mesh(new T.SphereGeometry(r * 1.02, 10, 8), mat);
  for (const o of [s1, s2, k, e]) { o.castShadow = true; o.name = "limb"; parent.add(o); }
  const via = (a, mid, b) => { stretch(s1, a, mid); stretch(s2, mid, b); k.position.copy(mid); e.position.copy(a); };
  return { via, set(a, b, bend, amount = 0.14) { via(a, a.clone().lerp(b, 0.5).addScaledVector(bend.clone().normalize(), amount), b); } };
}
function toLocal(to, from, p) { from.updateWorldMatrix(true, false); to.updateWorldMatrix(true, false); return to.worldToLocal(from.localToWorld(p.clone())); }
const stripes = (a, b) => { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); c.width = 8; c.height = 64; const x = c.getContext?.("2d"); if (!x) return null; for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(0, i * 8, 8, 8); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = T.SRGBColorSpace; return t; };
const steerOf = (s) => (s.steer !== undefined ? s.steer : Math.max(-1, Math.min(1, -(s.heading || 0) / 0.12)));
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const ease = (k) => k * k * (3 - 2 * k);
// common motion: lean into steering/drifts, stagger wobble, a jump tuck; returns the useful bits
function motion(t, s) {
  const st = steerOf(s), spd = Math.min(1, Math.abs(s.speed || 0) / 35), boost = s.boost > 0, air = (s.y || 0) > 0.05;
  const lean = -st * 0.12 + (s.drifting ? (s.driftSign || 0) * 0.13 : 0) + (s.stun > 0 ? Math.sin(t * 28) * 0.1 : 0);
  const ground = !!s.podium; // standing on their own feet (the results podium)
  return { st, spd, boost, air, lean: ground ? 0 : lean, ground, sit: s.mounted === false && !ground, idle: s.idle, cheer: s.idle === "cheer", wave: s.idle === "wave", dance: s.idle === "dance", talk: !!s.talk };
}

// ============================================================ Marigold: astride her motorcycle (or standing on other rides)
export function createMarigoldRacer(mount = "nightshade") {
  const g = new T.Group(); g.name = "Marigold · racing";
  const moto = mount === "nightshade";
  const skin = M(0xf0ddd6), black = M(0x1c1a22, { roughness: 0.85 }), purple = M(0x6a3aa8), hair = M(0x16141c, { roughness: 0.45 });
  const leather = M(0x17151d, { roughness: 0.3, metalness: 0.25 }), seam = M(0x2a2632, { roughness: 0.4, metalness: 0.2 }), silver = M(0xc8ccd8, { metalness: 0.85, roughness: 0.25 }), lip = M(0x5a2a6a, { roughness: 0.4 });
  const glow = M(0x9a6ae8, { emissive: 0x6a3aa8, emissiveIntensity: 0.9, roughness: 0.3 });
  const rig = new T.Group(); g.add(rig);
  // a full leather catsuit: shiny black, purple piping, zip to the collar; tall buckled boots
  const legs = [-1, 1].map((s) => ({ s, L: limb(rig, leather, 0.115, leather), boot: (() => { const b = new T.Group(); rig.add(b); m(new T.BoxGeometry(0.17, 0.16, 0.3), black, 0, 0.02, 0.05, b); m(new T.BoxGeometry(0.18, 0.06, 0.32), M(0x3a3540), 0, -0.07, 0.05, b); m(new T.CylinderGeometry(0.1, 0.09, 0.26, 12), black, 0, 0.18, 0, b); for (let k = 0; k < 3; k++) m(new T.TorusGeometry(0.1, 0.012, 6, 14), silver, 0, 0.08 + k * 0.08, 0, b).rotation.x = Math.PI / 2; return b; })() }));
  const torso = new T.Group(); rig.add(torso);
  // the curves follow her tavern model: full hips, a cinched waist, a defined bust, narrow shoulders
  m(lathe([[0.0, -0.14], [0.15, -0.12], [0.245, -0.04], [0.29, 0.07], [0.28, 0.19], [0.22, 0.29], [0.165, 0.37]], 24), leather, 0, 0, 0, torso).scale.z = 0.8; // round hips that close into the thighs (no skirt-like rim)
  m(lathe([[0.165, 0.37], [0.15, 0.42], [0.158, 0.47], [0.2, 0.55], [0.215, 0.6]], 24), leather, 0, 0, 0, torso).scale.z = 0.8;
  const chest = m(new T.BoxGeometry(0.42, 0.24, 0.24, 2, 2, 2), leather, 0, 0.67, 0, torso);
  { const pa = chest.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setX(i, x * (1 - Math.max(0, -y) * 0.7)); pa.setZ(i, pa.getZ(i) * (1 - Math.abs(x) * 0.6)); } chest.geometry.computeVertexNormals(); }
  for (const sx of [-1, 1]) { const b = m(new T.SphereGeometry(0.11, 18, 14), leather, sx * 0.088, 0.64, 0.085, torso); b.scale.set(1, 0.92, 0.88); }
  for (const sx of [-1, 1]) m(new T.SphereGeometry(0.075, 12, 10), leather, sx * 0.215, 0.76, 0, torso); // shoulders
  m(new T.TorusGeometry(0.155, 0.014, 6, 24), purple, 0, 0.42, 0, torso).rotation.x = Math.PI / 2; // purple belt at the waist
  m(new T.BoxGeometry(0.07, 0.05, 0.02), silver, 0, 0.42, 0.13, torso);
  { const zp = m(new T.BoxGeometry(0.012, 0.42, 0.012), silver, 0, 0.62, 0.0, torso); zp.position.z = 0.2; zp.rotation.x = -0.12; } // the zip
  for (const sx of [-1, 1]) { const pipe = m(new T.BoxGeometry(0.012, 0.5, 0.012), glow, sx * 0.2, 0.42, 0, torso); pipe.rotation.z = sx * 0.12; } // glowing purple piping down the sides
  m(new T.CylinderGeometry(0.07, 0.085, 0.1, 14), leather, 0, 0.81, 0, torso); // mock-neck collar
  m(new T.CylinderGeometry(0.055, 0.062, 0.12, 12), skin, 0, 0.87, 0, torso);
  const head = new T.Group(); head.position.set(0, 1.04, 0.02); torso.add(head);
  const R0 = 0.2;
  m(new T.SphereGeometry(R0, 24, 18), skin, 0, 0, 0, head).scale.set(0.92, 1.1, 0.95);
  const eyes = [];
  // big black cat-eye sunglasses: lenses sit ON the face (no eye pokes out), a bar across the nose, arms back to the ears
  const shadeM = M(0x101016, { metalness: 0.7, roughness: 0.08 }), frameM = M(0x1c1a22, { roughness: 0.3 });
  for (const sx of [-1, 1]) { const lens = m(new T.SphereGeometry(0.06, 16, 10), shadeM, sx * 0.07, 0.03, R0 * 0.86, head); lens.scale.set(1.3, 0.78, 0.4); lens.rotation.z = sx * -0.18; const rim = m(new T.TorusGeometry(0.068, 0.009, 6, 18), frameM, sx * 0.07, 0.035, R0 * 0.9, head); rim.scale.set(1.18, 0.74, 1); rim.rotation.z = sx * -0.18; const arm = m(new T.BoxGeometry(0.008, 0.012, 0.16), frameM, sx * 0.165, 0.04, 0.08, head); arm.rotation.y = sx * 0.2; const glint = m(new T.PlaneGeometry(0.03, 0.008), B(0xffffff), sx * 0.07 - 0.02, 0.06, R0 * 0.9 + 0.025, head); glint.rotation.z = 0.6; }
  m(new T.BoxGeometry(0.04, 0.01, 0.01), frameM, 0, 0.045, R0 * 0.93, head);
  m(new T.TorusGeometry(0.012, 0.0035, 4, 8), silver, -0.025, -0.1, R0 * 0.9, head).rotation.y = Math.PI / 2; // lip ring
  const lips = m(new T.SphereGeometry(0.034, 12, 8), lip, 0, -0.085, R0 * 0.88, head); lips.scale.set(1.3, 0.55, 0.5);
  const gum = m(new T.SphereGeometry(0.055, 12, 10), M(0xff8ad8, { roughness: 0.2, transparent: true, opacity: 0.9 }), 0, -0.085, R0 * 1.1, head); gum.scale.setScalar(0.01);
  // hair: full crown, the back all hair, a side swoop of fringe, long purple-streaked ponytail strands
  m(new T.SphereGeometry(R0 + 0.015, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hair, 0, 0.02, -0.01, head).scale.set(0.98, 1.08, 1.04);
  m(new T.SphereGeometry(R0 + 0.01, 18, 12), hair, 0, -0.02, -0.06, head).scale.set(0.98, 1.04, 0.92);
  const fringe = m(new T.SphereGeometry(0.11, 14, 10), hair, -0.07, 0.09, 0.13, head); fringe.scale.set(1.1, 0.9, 0.5); fringe.rotation.z = -0.55;
  // headphones: a band over the top, chunky cups over the ears with glowing purple rings
  { const band = m(new T.TorusGeometry(R0 + 0.035, 0.018, 6, 24, Math.PI), black, 0, 0.0, -0.01, head); band.scale.set(0.98, 1.12, 1); for (const sx of [-1, 1]) { const cup = m(new T.CylinderGeometry(0.075, 0.075, 0.06, 18), black, sx * (R0 * 0.93 + 0.02), -0.01, -0.005, head); cup.rotation.z = Math.PI / 2; const ring = m(new T.TorusGeometry(0.06, 0.012, 6, 18), glow, sx * (R0 * 0.93 + 0.053), -0.01, -0.005, head); ring.rotation.y = Math.PI / 2; m(new T.CylinderGeometry(0.035, 0.035, 0.012, 12), purple, sx * (R0 * 0.93 + 0.053), -0.01, -0.005, head).rotation.z = Math.PI / 2; } }
  const tail = new T.Group(); tail.position.set(0, 0.03, -0.17); head.add(tail);
  const strands = [-0.11, 0, 0.11].map((x, k) => { const p = new T.Group(); p.position.x = x; tail.add(p); m(new T.CapsuleGeometry(0.065 - Math.abs(x) * 0.15, 0.6, 4, 8), k === 2 ? purple : hair, 0, -0.34, 0, p).scale.z = 0.6; return p; });
  const armL = limb(torso, leather, 0.055, leather), armR = limb(torso, leather, 0.055, leather);
  const glove = M(0x16141c, { roughness: 0.6 });
  const handL = m(new T.SphereGeometry(0.065, 10, 8), glove, 0, 0, 0, torso), handR = m(new T.SphereGeometry(0.065, 10, 8), glove, 0, 0, 0, torso);
  const tray = new T.Group(); torso.add(tray);
  m(new T.CylinderGeometry(0.22, 0.22, 0.02, 20), M(0x2a2830, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0, tray);
  for (const [x, z] of [[-0.08, 0.05], [0.08, -0.04]]) { m(new T.CylinderGeometry(0.055, 0.05, 0.13, 12), M(0x5a3a6a), x, 0.075, z, tray); m(new T.CylinderGeometry(0.053, 0.053, 0.02, 12), M(0xc8a8ff, { emissive: 0x4a2a8a, emissiveIntensity: 0.4 }), x, 0.15, z, tray); }
  const BARS = [V(-0.42, 0.29, 0.6), V(0.42, 0.29, 0.6)]; // the motorcycle's grips, in model space
  const POSE = {
    moto: { hips: V(0, 0.05, -0.3), lean: 0.78, knee: (s) => V(s * 0.25, 0.22, 0.12), ankle: (s) => V(s * 0.28, -0.44, 0.04), legX: 0.13 },
    stand: { hips: V(0, 0.95, -0.02), lean: 0.28, knee: (s) => V(s * 0.17, 0.52, 0.12 + (s < 0 ? 0.05 : -0.05)), ankle: (s) => V(s * 0.16, 0.16, s < 0 ? 0.2 : -0.18), legX: 0.14 },
    sit: { hips: V(0, 0.07, 0), lean: 0.06, knee: (s) => V(s * 0.17, 0.09, 0.42), ankle: (s) => V(s * 0.17, -0.38, 0.47), legX: 0.14 },
  };
  g.userData.animate = (t, s) => {
    const mo = motion(t, s), mode = mo.sit ? "sit" : moto && !mo.ground ? "moto" : "stand", P = POSE[mode];
    const breathe = Math.sin(t * 2.1), buzz = mode === "moto" ? Math.sin(t * 47) * 0.006 * (0.3 + mo.spd) : 0;
    rig.rotation.z = mo.sit ? 0 : mo.lean + (mode === "stand" ? Math.sin(t * 0.9) * 0.03 : 0) + (mo.ground && mo.dance ? Math.sin(t * 4.2) * 0.1 : 0);
    rig.position.y = buzz + (mo.cheer ? Math.abs(Math.sin(t * 6)) * 0.1 : mo.ground && mo.dance ? Math.abs(Math.sin(t * 4.2)) * 0.06 : 0);
    torso.position.copy(P.hips);
    torso.rotation.set(P.lean + (mo.boost && !mo.sit ? 0.12 : 0) - (mo.air ? 0.15 : 0) + breathe * 0.012, mo.sit ? Math.sin(t * 0.5) * 0.1 : mo.st * 0.08, 0);
    torso.scale.set(1, 1 + breathe * 0.012, 1);
    // head: counters the lean, glances into turns and around the room
    head.rotation.set(-torso.rotation.x * (mode === "moto" ? 0.75 : 0.5) + Math.sin(t * 0.9) * 0.03, mo.st * 0.3 + Math.sin(t * 0.43) * (mo.sit || mo.idle ? 0.25 : 0.08), mo.talk ? Math.sin(t * 5) * 0.07 : Math.sin(t * 0.7) * 0.03);
    lips.scale.y = mo.talk ? 0.55 + Math.abs(Math.sin(t * 11)) * 0.35 : 0.55;
    const gc = t % 11, gk = !mo.talk && (mo.sit || mo.idle) && gc > 9 ? Math.sin(((gc - 9) / 2) * Math.PI) : 0; gum.scale.setScalar(Math.max(0.01, gk * 1.5)); // bubble gum when idle
    const flow = mo.sit ? 0.05 : 0.25 + mo.spd * (mode === "moto" ? 1.2 : 0.9) + (mo.boost ? 0.35 : 0);
    strands.forEach((p, k) => p.rotation.set(flow + Math.sin(t * (5 + k) + k) * 0.08 * (0.4 + mo.spd), 0, Math.sin(t * 2 + k) * 0.06));
    for (const { s: sx, L, boot } of legs) {
      const hip = V(sx * P.legX, P.hips.y, P.hips.z), tap = mode === "stand" && mo.idle && sx < 0 ? Math.max(0, Math.sin(t * 7)) * 0.05 : 0;
      const ank = P.ankle(sx).add(V(0, tap, 0)); L.via(hip, P.knee(sx), ank); boot.position.copy(ank); boot.rotation.set(tap * 3, 0, 0);
    }
    const shL = V(-0.22, 0.75, 0), shR = V(0.22, 0.75, 0);
    let hL, hR;
    if (mode === "moto") {
      hL = toLocal(torso, g, BARS[0]);
      hR = mo.cheer || mo.air ? V(0.36, 1.2 + Math.sin(t * 9) * 0.04, 0.1) : toLocal(torso, g, BARS[1]); // a fist up on jumps and cheers
      tray.visible = false;
    } else if (mode === "sit") {
      hL = V(-0.2, 0.36, 0.42); const sip = t % 7 > 5.6 ? ease(Math.min(1, (t % 7 - 5.6) * 2.5)) * (t % 7 < 6.6 ? 1 : 0) : 0;
      hR = lerpV(V(0.34, 0.42, 0.3), V(0.12, 0.92, 0.22), sip); tray.visible = true;
    } else {
      hL = mo.ground && mo.wave ? V(-0.46 + Math.sin(t * 8) * 0.08, 1.22, 0.16) : V(-0.3, 0.3 + Math.sin(t * 1.1) * 0.02, 0.12); // a wave from the podium, else a hand on her hip
      const lift = mo.boost || mo.cheer || mo.air ? 1 : 0; hR = V(0.58, 0.72 + lift * 0.45 + Math.sin(t * 2.4) * 0.03, 0.16 - lift * 0.05); tray.visible = true;
    }
    armL.set(shL, hL, V(-1, -0.4, -0.2)); handL.position.copy(hL);
    armR.set(shR, hR, V(1, -0.6, -0.3)); handR.position.copy(hR);
    tray.position.set(hR.x + 0.02, hR.y + 0.06, hR.z); tray.rotation.set(-torso.rotation.x, t * 0.3, Math.sin(t * 3) * 0.04);
  };
  g.userData.animate(0, {});
  return g;
}

// ============================================================ Gorrak: astride the keg (sits at the booth with his ale)
export function createGorrakRacer(mount = "keg") {
  const g = new T.Group(); g.name = "Gorrak · racing";
  const keg = mount === "keg";
  const skin = F(0x6f9a4a), skinDark = F(0x557a38), leather = F(0x5a3418), iron = F(0x4a4440, { metalness: 0.6, roughness: 0.45 }), hairM = F(0x1e1814);
  const rig = new T.Group(); g.add(rig);
  const legs = [-1, 1].map((s) => ({ s, L: limb(rig, leather, 0.15, leather), boot: m(new T.BoxGeometry(0.26, 0.24, 0.42), F(0x2a1a10), 0, 0, 0, rig) }));
  const torso = new T.Group(); rig.add(torso);
  m(lathe([[0.46, 0], [0.6, 0.28], [0.66, 0.6], [0.6, 0.9], [0.42, 1.1], [0.2, 1.18]], 14), skin, 0, 0, 0, torso).scale.z = 0.86;
  // shirtless (it's funnier): pecs, a proud belly, round green shoulders; just his belt and trousers
  for (const sx of [-1, 1]) { const pec = m(new T.SphereGeometry(0.24, 14, 10), skin, sx * 0.24, 0.84, 0.38, torso); pec.scale.set(1.15, 0.5, 0.32); m(new T.SphereGeometry(0.17, 12, 10), skin, sx * 0.6, 0.98, 0, torso); }
  { const belly = m(new T.SphereGeometry(0.46, 16, 12), skin, 0, 0.42, 0.18, torso); belly.scale.set(1.05, 0.8, 0.75); m(new T.SphereGeometry(0.03, 8, 6), skinDark, 0, 0.42, 0.53, torso).scale.z = 0.5; }
  m(new T.CylinderGeometry(0.62, 0.62, 0.2, 14), leather, 0, 0.08, 0, torso).scale.z = 0.86; // trouser top under the belt
  m(new T.TorusGeometry(0.62, 0.05, 6, 20), leather, 0, 0.18, 0, torso).rotation.x = Math.PI / 2;
  m(new T.BoxGeometry(0.2, 0.15, 0.06), M(0xe8b84a, { metalness: 0.7, roughness: 0.3 }), 0, 0.18, 0.6, torso);
  const head = new T.Group(); head.position.set(0, 1.42, 0.08); torso.add(head);
  m(new T.SphereGeometry(0.4, 16, 12), skin, 0, 0, 0, head).scale.set(1, 0.95, 0.95);
  const brow = m(new T.SphereGeometry(0.3, 14, 8), skinDark, 0, 0.14, 0.22, head); brow.scale.set(1.3, 0.36, 0.6);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = m(new T.SphereGeometry(0.065, 10, 8), B(0xe8d890), sx * 0.15, 0.03, 0.36, head); m(new T.SphereGeometry(0.032, 8, 6), B(0x1a0d05), 0, 0, 0.05, e); eyes.push(e);
    const ear = m(new T.ConeGeometry(0.09, 0.32, 6), skin, sx * 0.42, 0.06, -0.02, head); ear.rotation.z = sx * -1.25;
    for (const [ex, ey, er] of [[0.47, 0.035, 0.04], [0.53, 0.058, 0.03]]) { const hoop = m(new T.TorusGeometry(er, 0.011, 6, 12), M(0xe8b84a, { metalness: 0.7 }), sx * ex, ey, 0, head); hoop.rotation.y = Math.PI / 2; } // hoops through the lower edge of the ear
  }
  m(new T.SphereGeometry(0.08, 10, 8), skinDark, 0, -0.04, 0.4, head).scale.set(1.2, 0.8, 1);
  const jaw = new T.Group(); jaw.position.set(0, -0.2, 0.12); head.add(jaw);
  m(new T.BoxGeometry(0.42, 0.14, 0.34), skin, 0, -0.07, 0.1, jaw); // a jutting underbite jaw
  // an underbite of square, brown-stained teeth (no tusks): two big ones at the corners, smaller between
  { const toothM = M(0xb8955a, { roughness: 0.6 }), toothDark = M(0x9a7642, { roughness: 0.7 }); m(new T.BoxGeometry(0.3, 0.03, 0.05), M(0x2a0d0d), 0, 0.0, 0.25, jaw); for (const [x, w, h, d] of [[-0.13, 0.065, 0.075, 0], [-0.045, 0.05, 0.05, 1], [0.045, 0.05, 0.055, 0], [0.13, 0.065, 0.07, 1]]) { const tooth = m(new T.BoxGeometry(w, h, 0.04), d ? toothDark : toothM, x, 0.0 + h / 2, 0.255, jaw); tooth.rotation.z = x * 0.4; } }
  m(new T.CylinderGeometry(0.06, 0.1, 0.24, 8), hairM, 0, 0.42, -0.06, head);
  m(new T.TorusGeometry(0.06, 0.02, 6, 12), M(0xe8b84a, { metalness: 0.7 }), 0, 0.34, -0.06, head).rotation.x = Math.PI / 2;
  const armL = limb(torso, skin, 0.13, skinDark), armR = limb(torso, skin, 0.13, skinDark);
  const fistL = m(new T.SphereGeometry(0.15, 10, 8), skin, 0, 0, 0, torso), fistR = m(new T.SphereGeometry(0.15, 10, 8), skin, 0, 0, 0, torso);
  // the rein: a slack rope in three pieces from his fist to the brass ring on top of the keg's front
  const ropeM = F(0xc8a878), rope = [segment(ropeM, 0.022), segment(ropeM, 0.022), segment(ropeM, 0.022)]; rope.forEach((r) => rig.add(r));
  const mug = new T.Group(); torso.add(mug);
  m(new T.CylinderGeometry(0.17, 0.15, 0.34, 12), M(0x9a6232), 0, 0, 0, mug);
  m(new T.TorusGeometry(0.1, 0.035, 6, 12), iron, 0.2, 0, 0, mug).rotation.y = Math.PI / 2;
  const foam = m(new T.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xfff6e0), 0, 0.16, 0, mug);
  const RING = V(0, 0.27, 0.98); // the brass rein ring on the keg, in model space
  g.userData.animate = (t, s) => {
    const mo = motion(t, s), breathe = Math.sin(t * 1.7);
    rig.rotation.z = mo.sit ? 0 : mo.lean * 0.85 + (mo.ground && mo.dance ? Math.sin(t * 4.2) * 0.08 : 0);
    rig.position.y = mo.sit ? 0 : mo.ground ? (mo.cheer ? Math.abs(Math.sin(t * 5)) * 0.1 : mo.dance ? Math.abs(Math.sin(t * 4.2)) * 0.05 : 0) : Math.abs(Math.sin(t * 4.2)) * 0.035 * (0.5 + mo.spd); // the keg bounces him; the podium makes him jump
    torso.position.set(0, mo.ground ? 0.72 : mo.sit ? 0.12 : 0.25, mo.sit || mo.ground ? 0 : -0.08);
    torso.rotation.set((mo.sit ? 0.02 : 0.16) + (mo.boost && !mo.sit ? 0.12 : 0) + breathe * 0.015, mo.sit ? Math.sin(t * 0.4) * 0.08 : mo.st * 0.1, 0);
    torso.scale.set(1 + breathe * 0.01, 1, 1 + breathe * 0.01);
    head.rotation.set(-torso.rotation.x * 0.5, mo.st * 0.3 + Math.sin(t * 0.6) * (mo.sit ? 0.3 : 0.1), mo.talk ? Math.sin(t * 4) * 0.06 : 0);
    jaw.rotation.x = mo.ground && mo.cheer ? 0.35 + Math.sin(t * 9) * 0.06 : mo.talk ? Math.abs(Math.sin(t * 12)) * 0.35 : mo.boost && !mo.sit ? 0.3 + Math.sin(t * 20) * 0.05 : 0; // roars on boosts
    eyes.forEach((e) => (e.scale.y = t % 5.3 < 0.12 ? 0.15 : 1));
    for (const { s: sx, L, boot } of legs) {
      const hip = V(sx * 0.3, mo.ground ? 0.78 : mo.sit ? 0.14 : 0.32, mo.sit || mo.ground ? 0 : -0.05);
      const knee = mo.ground ? V(sx * 0.36, 0.44, 0.14) : mo.sit ? V(sx * 0.4, 0.16, 0.6) : V(sx * 0.82, -0.08, 0.28), ankle = mo.ground ? V(sx * 0.38, 0.16, 0.04) : mo.sit ? V(sx * 0.42, -0.62, 0.66) : V(sx * 0.78, -0.66, 0.36);
      L.via(hip, knee, ankle); boot.position.copy(ankle).add(V(0, -0.08, 0.04));
    }
    const shL = V(-0.62, 0.96, 0.05), shR = V(0.62, 0.96, 0.05);
    const hL = mo.ground ? (mo.wave ? V(-0.8 + Math.sin(t * 7) * 0.1, 1.7, 0.25) : mo.cheer ? V(-0.85, 1.85 + Math.sin(t * 5) * 0.08, 0.2) : V(-0.72, 0.4, 0.3)) : mo.sit ? V(-0.4, 0.5, 0.75) : V(-0.32, 0.55 + Math.sin(t * 4.2) * 0.02, 0.66);
    armL.set(shL, hL, V(-1, -0.4, 0)); fistL.position.copy(hL);
    const reins = keg && !mo.sit && !mo.ground; rope.forEach((r) => (r.visible = reins));
    if (reins) { const a = toLocal(rig, torso, hL), b = toLocal(rig, g, RING), sag = a.clone().lerp(b, 0.5).add(V(0, -0.1 - Math.sin(t * 4.2) * 0.03, 0)); const q1 = a.clone().lerp(sag, 0.55), q2 = sag.clone().lerp(b, 0.45); stretch(rope[0], a, q1); stretch(rope[1], q1, q2); stretch(rope[2], q2, b); }
    // the mug: raised on boosts, jumps and cheers; at the booth he sips every few seconds
    const sip = mo.sit && t % 6 > 4.6 ? ease(Math.min(1, (t % 6 - 4.6) * 2.2)) * (t % 6 < 5.6 ? 1 : 0) : 0;
    const raise = !mo.sit && (mo.boost || mo.air || mo.cheer || mo.ground) ? 1 : 0;
    const hR = mo.sit ? lerpV(V(0.55, 0.62, 0.62), V(0.2, 1.36, 0.42), sip) : V(0.82, 1.05 + raise * 0.6 + Math.sin(t * 3) * 0.04, 0.35 + raise * 0.1);
    armR.set(shR, hR, V(1, -0.5, -0.3)); fistR.position.copy(hR);
    mug.position.set(hR.x, hR.y + 0.12, hR.z + 0.1); mug.rotation.set(-torso.rotation.x - sip * 0.9, 0, -raise * 0.35 + Math.sin(t * 5) * 0.06 * (1 - sip));
    foam.scale.set(1, 1 + Math.abs(Math.sin(t * 6)) * 0.3 + raise * 0.4, 1);
  };
  g.userData.animate(0, {});
  return g;
}

// ============================================================ Gerald: behind the wheel of the hot rod
export function createGeraldRacer(mount = "hotrod") {
  const g = new T.Group(); g.name = "Gerald · racing";
  const car = mount === "hotrod";
  const robe = M(0x3a2a6e), robeDark = M(0x271c4d), gold = M(0xe8b84a, { metalness: 0.6, roughness: 0.35 }), skin = M(0xf0b892), rosy = M(0xe08a78), beardM = M(0xf3f0e6), star = B(0xffe27a), wood = M(0x6a4422);
  const rig = new T.Group(); g.add(rig);
  const torso = new T.Group(); rig.add(torso);
  m(lathe([[0.36, 0], [0.38, 0.3], [0.34, 0.6], [0.24, 0.82], [0.1, 0.9]]), robe, 0, 0, 0, torso);
  m(new T.TorusGeometry(0.37, 0.035, 6, 20), gold, 0, 0.32, 0, torso).rotation.x = Math.PI / 2;
  m(new T.BoxGeometry(0.14, 0.1, 0.05), gold, 0, 0.32, 0.36, torso); // belt buckle
  for (const [a, y] of [[0.3, 0.5], [-0.5, 0.62], [1.1, 0.2], [-1.2, 0.42], [2.6, 0.55]]) m(new T.OctahedronGeometry(0.035), star, Math.sin(a) * 0.36, y, Math.cos(a) * 0.36, torso); // robe stars
  const collar = m(new T.TorusGeometry(0.2, 0.05, 6, 18), robeDark, 0, 0.83, 0, torso); collar.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) m(new T.SphereGeometry(0.14, 12, 10), robeDark, sx * 0.3, 0.72, 0, torso);
  const head = new T.Group(); head.position.set(0, 1.08, 0.04); torso.add(head);
  m(new T.SphereGeometry(0.27, 20, 14), skin, 0, 0, 0, head);
  m(new T.SphereGeometry(0.08, 12, 10), rosy, 0, -0.02, 0.27, head);
  const eyes = [];
  for (const sx of [-1, 1]) {
    eyes.push(m(new T.SphereGeometry(0.035, 8, 6), B(0x2a1a10), sx * 0.1, 0.06, 0.24, head));
    const bw = m(new T.CapsuleGeometry(0.04, 0.13, 4, 6), beardM, sx * 0.11, 0.14, 0.23, head); bw.rotation.z = Math.PI / 2 + sx * 0.3; // bushy brows
    m(new T.SphereGeometry(0.065, 8, 6), rosy, sx * 0.16, -0.05, 0.21, head).scale.set(1, 0.7, 0.5);
    const ear = m(new T.SphereGeometry(0.06, 8, 6), skin, sx * 0.27, 0.0, 0, head); ear.scale.set(0.5, 1, 0.8);
    const stache = m(new T.CapsuleGeometry(0.045, 0.16, 4, 8), beardM, sx * 0.1, -0.09, 0.25, head); stache.rotation.z = Math.PI / 2 + sx * 0.5; // the moustache curls up
  }
  // the beard flows from his chin down over the FRONT of his robe (it used to sink into his chest, hiding most of it)
  const beard = new T.Group(); beard.position.set(0, -0.1, 0.16); head.add(beard);
  m(new T.SphereGeometry(0.22, 14, 10), beardM, 0, 0.0, 0.02, beard).scale.set(1.12, 0.85, 0.8);
  const beardLow = new T.Group(); beardLow.position.set(0, -0.12, 0.06); beard.add(beardLow);
  for (const [y, z, r] of [[-0.04, 0.03, 0.2], [-0.17, 0.08, 0.175], [-0.3, 0.12, 0.145], [-0.42, 0.15, 0.11], [-0.52, 0.17, 0.075]]) m(new T.SphereGeometry(r, 14, 10), beardM, 0, y, z, beardLow).scale.set(1.1, 0.95, 0.62);
  { const tip = m(new T.ConeGeometry(0.07, 0.2, 10), beardM, 0, -0.64, 0.18, beardLow); tip.rotation.x = Math.PI; }
  const mouth = m(new T.SphereGeometry(0.05, 10, 8), B(0x5a1a1a), 0, -0.13, 0.25, head); mouth.scale.set(1.3, 0.4, 0.5);
  m(new T.CylinderGeometry(0.46, 0.48, 0.05, 24), robe, 0, 0.2, 0, head);
  m(new T.TorusGeometry(0.29, 0.03, 6, 20), gold, 0, 0.24, 0, head).rotation.x = Math.PI / 2;
  // the hat: ONE solid cone that bends in the wind (it used to be three stacked pieces that opened slits as they swayed)
  const hatProf = [[0.29, 0], [0.28, 0.06], [0.25, 0.18], [0.22, 0.3], [0.2, 0.38], [0.18, 0.46], [0.155, 0.55], [0.13, 0.64], [0.105, 0.73], [0.08, 0.82], [0.055, 0.91], [0.03, 1.0], [0.0, 1.1]];
  const hatGeo = lathe(hatProf, 18), hatRest = hatGeo.attributes.position.array.slice(), hat = m(hatGeo, robe, 0, 0.22, 0, head);
  const hatBits = [[m(new T.SphereGeometry(0.035, 8, 6, 0, Math.PI * 2, 0, Math.PI), gold, 0, 0, 0, hat), 0, 0.08, 0.275], [m(new T.OctahedronGeometry(0.07), star, 0, 0, 0, hat), 0, 1.16, 0]];
  for (const [a2, y] of [[0.4, 0.12], [2.4, 0.22], [4.4, 0.08]]) hatBits.push([m(new T.OctahedronGeometry(0.045), star, 0, 0, 0, hat), Math.sin(a2) * 0.27, y, Math.cos(a2) * 0.27]);
  const HN = 22, hatC = Array.from({ length: HN + 1 }, () => ({ y: 0, z: 0, th: 0 }));
  const bendHat = (A) => {
    for (let i = 0, cy = 0, cz = 0; i <= HN; i++) { const yy = (i / HN) * 1.2, th = A * Math.pow(yy / 1.1, 1.5); hatC[i].y = cy; hatC[i].z = cz; hatC[i].th = th; cy += Math.cos(th) * (1.2 / HN); cz += Math.sin(th) * (1.2 / HN); }
    const at2 = (x, y, z, out) => { const f = Math.max(0, Math.min(HN - 0.001, (y / 1.2) * HN)), i = Math.floor(f), k = f - i, c0 = hatC[i], c1 = hatC[i + 1], th = c0.th + (c1.th - c0.th) * k, cy = c0.y + (c1.y - c0.y) * k, cz = c0.z + (c1.z - c0.z) * k; out.set(x, cy - z * Math.sin(th), cz + z * Math.cos(th)); return out; };
    const pa = hatGeo.attributes.position, v = new T.Vector3();
    for (let i = 0; i < pa.count; i++) { at2(hatRest[i * 3], hatRest[i * 3 + 1], hatRest[i * 3 + 2], v); pa.setXYZ(i, v.x, v.y, v.z); }
    pa.needsUpdate = true; hatGeo.computeVertexNormals();
    for (const [o, x, y, z] of hatBits) at2(x, y, z, o.position);
  };
  bendHat(-0.2);
  for (const sx of [-1, 1]) { const lens = m(new T.TorusGeometry(0.075, 0.025, 6, 14), M(0x6a4a2a), sx * 0.1, 0.32, 0.27, head); m(new T.CircleGeometry(0.07, 12), M(0x9fdcff, { metalness: 0.4, roughness: 0.1 }), 0, 0, 0.01, lens); }
  // his crystal staff, strapped upright behind the seat (it glows)
  const staff = new T.Group(); rig.add(staff);
  m(new T.CylinderGeometry(0.035, 0.045, 1.8, 8), wood, 0, 0.9, 0, staff);
  for (let k = 0; k < 3; k++) { const c = m(new T.ConeGeometry(0.04, 0.22, 5), wood, Math.sin(k * 2.1) * 0.08, 1.85, Math.cos(k * 2.1) * 0.08, staff); c.rotation.set(Math.cos(k * 2.1) * 0.5, 0, -Math.sin(k * 2.1) * 0.5); }
  const crystal = m(new T.OctahedronGeometry(0.11), new T.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x4ac8ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), 0, 1.95, 0, staff);
  // the steering wheel (turns with your steering)
  const wheel = new T.Group(); wheel.name = "steering-wheel"; wheel.position.set(0, 0.68, 0.18); wheel.rotation.x = -0.95; rig.add(wheel);
  const spin = new T.Group(); wheel.add(spin);
  m(new T.TorusGeometry(0.27, 0.035, 8, 24), M(0x1a1a1e), 0, 0, 0, spin).rotation.x = Math.PI / 2;
  for (let k = 0; k < 3; k++) { const sp = m(new T.BoxGeometry(0.025, 0.02, 0.27), M(0xdfe4ea, { metalness: 0.9, roughness: 0.15 }), 0, 0, 0, spin); sp.rotation.y = k * (Math.PI * 2 / 3); sp.position.set(Math.sin(k * 2.094) * 0.13, 0, Math.cos(k * 2.094) * 0.13); }
  m(new T.CylinderGeometry(0.05, 0.05, 0.03, 12), gold, 0, 0, 0, spin);
  m(new T.CylinderGeometry(0.03, 0.03, 0.45, 8), M(0x1a1a1e), 0, -0.22, 0, wheel);
  wheel.visible = car;
  const armL = limb(rig, robe, 0.07, robeDark), armR = limb(rig, robe, 0.07, robeDark);
  const hand = () => { const h = new T.Group(); rig.add(h); m(new T.SphereGeometry(0.075, 10, 8), skin, 0, 0, 0, h); m(new T.TorusGeometry(0.075, 0.025, 6, 14), gold, 0, 0.05, 0, h).rotation.x = Math.PI / 2; return h; };
  const handL = hand(), handR = hand();
  const shoes = new T.Group(); rig.add(shoes); // curly wizard slippers, only seen when he stands
  for (const sx of [-1, 1]) { const sh = m(new T.ConeGeometry(0.09, 0.36, 10), robeDark, sx * 0.15, 0.06, 0.32, shoes); sh.rotation.x = Math.PI / 2; sh.scale.y = 1; m(new T.SphereGeometry(0.035, 8, 6), gold, sx * 0.15, 0.12, 0.5, shoes); }
  const horn = new T.Group(); handR.add(horn); // the brass horn he honks on boosts
  m(new T.CylinderGeometry(0.02, 0.035, 0.32, 8), gold, 0, 0.16, 0, horn);
  m(new T.CylinderGeometry(0.1, 0.035, 0.12, 12, 1, true), gold, 0, 0.36, 0, horn).material.side = T.DoubleSide;
  m(new T.SphereGeometry(0.06, 8, 6), M(0xc4342a), 0, -0.03, 0, horn);
  g.userData.animate = (t, s) => {
    const mo = motion(t, s), breathe = Math.sin(t * 1.9), bump = Math.sin(t * 13) * 0.012 * mo.spd;
    rig.rotation.z = mo.sit ? 0 : mo.lean * 0.7;
    rig.position.y = bump + (mo.ground ? (mo.cheer ? Math.abs(Math.sin(t * 6)) * 0.08 : mo.dance ? Math.abs(Math.sin(t * 4.2)) * 0.05 : 0) : 0);
    shoes.visible = mo.ground;
    torso.position.set(0, mo.ground ? 0.02 : 0.12, mo.sit || mo.ground ? 0 : -0.38);
    torso.rotation.set(0.1 + (mo.boost && !mo.sit ? 0.08 : 0) + breathe * 0.012, mo.st * 0.08 + (mo.sit ? Math.sin(t * 0.45) * 0.12 : 0), Math.sin(t * 1.3) * 0.02 * (mo.sit ? 1 : 0.5) + (mo.ground && mo.dance ? Math.sin(t * 4.2) * 0.12 : 0));
    torso.scale.set(1 + breathe * 0.012, 1, 1 + breathe * 0.012);
    head.rotation.set(-0.05 + Math.sin(t * 2.6) * 0.02, mo.st * 0.25 + Math.sin(t * 0.7) * (mo.sit || mo.idle ? 0.25 : 0.06), mo.talk ? Math.sin(t * 6) * 0.06 : Math.sin(t * 0.9) * 0.03);
    mouth.scale.y = mo.talk ? 0.4 + Math.abs(Math.sin(t * 13)) * 0.8 : 0.4;
    eyes.forEach((e) => (e.scale.y = t % 4.3 < 0.12 ? 0.15 : 1));
    beard.rotation.x = (mo.talk ? Math.abs(Math.sin(t * 13)) * 0.1 : 0); beardLow.rotation.x = -(0.08 + mo.spd * 0.18 + (mo.boost ? 0.12 : 0)) * (mo.sit ? 0.3 : 1) + Math.sin(t * 7) * 0.04 * mo.spd; // the lower beard lifts off his chest in the wind
    const wind = mo.sit ? 0.05 : 0.25 + mo.spd * 0.4 + (mo.boost ? 0.25 : 0);
    bendHat(-wind * 1.3 + Math.sin(t * 9) * 0.06 * mo.spd + Math.sin(t * 1.7) * 0.08 + Math.sin(t * 2.3) * 0.05);
    spin.rotation.y = mo.st * 0.9;
    wheel.visible = car && !mo.sit && !mo.ground;
    const held = mo.sit || mo.ground;
    const hoist = mo.ground && mo.cheer; // first place: the staff goes up over his head
    if (hoist) { staff.position.set(0.5, 0.8 + Math.abs(Math.sin(t * 6)) * 0.12, 0.2); staff.rotation.set(0.05, 0, -0.18); }
    else { staff.position.set(held ? -0.55 : 0.32, mo.sit ? -0.1 : 0.0, held ? 0.15 : -0.7); staff.rotation.set(held ? 0.12 : -0.2, 0, held ? 0.15 : -0.12); }
    crystal.rotation.y = t * (hoist ? 4 : 1.5); crystal.material.emissiveIntensity = (hoist ? 3 : 1.2) + Math.sin(t * 3) * 0.4;
    const shL = toLocal(rig, torso, V(-0.3, 0.72, 0.05)), shR = toLocal(rig, torso, V(0.3, 0.72, 0.05));
    const onWheel = (a) => toLocal(rig, spin, V(Math.sin(a) * 0.27, 0, Math.cos(a) * 0.27));
    let gL, gR, honk = false;
    if (mo.ground) { // on the podium: staff hoisted for a win, else planted while he waves or pumps a fist
      if (hoist) { gR = toLocal(rig, staff, V(0, 0.75, 0)); gL = toLocal(rig, torso, V(-0.42, 1.45 + Math.sin(t * 9) * 0.06, 0.15)); }
      else { gL = toLocal(rig, staff, V(0, 1.0, 0)); gR = mo.wave ? toLocal(rig, torso, V(0.48 + Math.sin(t * 8) * 0.1, 1.3, 0.2)) : toLocal(rig, torso, V(0.42, 1.2 + Math.max(0, Math.sin(t * 4.2)) * 0.3, 0.15)); }
    } else if (mo.sit) { // at the booth: strokes his beard, other hand on the table
      gL = toLocal(rig, torso, V(-0.25, 0.42, 0.45)); gR = toLocal(rig, torso, V(0.08 + Math.sin(t * 2) * 0.04, 0.78, 0.3));
    } else {
      const free = !car;
      gL = free ? toLocal(rig, torso, V(-0.32, 0.3, 0.3)) : onWheel(-1.0);
      if (mo.boost) { gR = toLocal(rig, torso, V(0.14, 1.0, 0.32)); honk = true; } // the horn to his lips
      else if (mo.air || mo.cheer) gR = toLocal(rig, torso, V(0.42, 1.45 + Math.sin(t * 10) * 0.05, 0.15));
      else gR = free ? toLocal(rig, torso, V(0.32, 0.3, 0.3)) : onWheel(1.0 + Math.sin(t * 1.5) * 0.08);
    }
    armL.set(shL, gL, V(-1, -0.5, 0)); handL.position.copy(gL);
    armR.set(shR, gR, V(1, -0.5, 0)); handR.position.copy(gR);
    horn.visible = honk; horn.rotation.set(-1.3, 0, 0.3);
  };
  g.userData.animate(0, {});
  return g;
}

export const STAFF_RACERS = { gerald: createGeraldRacer, marigold: createMarigoldRacer, gorrak: createGorrakRacer };
