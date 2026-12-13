// Outside the Lucky Lum: a low, snowy night shot of the tavern's front door (the title screen).
// "Enter the tavern" pushes the camera to the door as it swings open in warm light; "Step outside" plays it backwards.
import * as T from "./vendor/three.module.js";
import { foldStatic } from "./fold.js";

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return t;
}
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function buildExterior() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b1020);
  scene.fog = new T.FogExp2(0x121a2c, 0.06);
  const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.05, 120);
  const root = new T.Group(); scene.add(root);
  const add = (geo, mat, x, y, z, parent = root) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // ---- light: cold moonlight, a dim blue sky fill, warm light spilling from the door ----
  scene.add(new T.HemisphereLight(0x6f86c8, 0x14141e, 0.75));
  const moon = new T.DirectionalLight(0xa8c0ff, 0.9); moon.position.set(-6, 10, 8); scene.add(moon);
  const doorLight = new T.PointLight(0xffa050, 14, 9, 1.6); doorLight.position.set(0.6, 1.8, 1.1); scene.add(doorLight);

  // ---- textures ----
  const stone = tex(256, 128, (x, w, h) => { x.fillStyle = "#3a3634"; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const v = 90 + Math.random() * 40; x.fillStyle = `rgb(${v},${v - 4},${v - 10})`; x.beginPath(); x.roundRect(c * 44 - (r % 2) * 22 + 2, r * 32 + 2, 40, 28, 6); x.fill(); } }, 4, 1);
  const plaster = tex(128, 128, (x, w, h) => { x.fillStyle = "#cdbb98"; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(80,60,40,${Math.random() * 0.08})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, 6, 3);
  const planks = tex(128, 256, (x, w, h) => { for (let i = 0; i < 5; i++) { const v = 70 + Math.random() * 25; x.fillStyle = `rgb(${v + 30},${v + 8},${v - 18})`; x.fillRect(i * 26, 0, 25, h); } x.strokeStyle = "rgba(30,15,5,.6)"; x.lineWidth = 2; for (let i = 0; i < 40; i++) { x.beginPath(); const px = Math.random() * w; x.moveTo(px, Math.random() * h); x.lineTo(px + (Math.random() - 0.5) * 4, Math.random() * h); x.stroke(); } });
  const cobbles = tex(256, 256, (x, w, h) => { x.fillStyle = "#e8eef6"; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const v = 70 + Math.random() * 40; x.fillStyle = `rgba(${v},${v},${v + 8},${0.25 + Math.random() * 0.4})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 9, 6 + Math.random() * 6, Math.random() * 3, 0, 7); x.fill(); } }, 3, 3);
  const snowM = std(0xeef4ff, { flatShading: false, roughness: 1 });

  // ---- ground: rolling snow, cobbles peeking through in front of the door ----
  const ground = new T.PlaneGeometry(90, 60, 70, 46); ground.rotateX(-Math.PI / 2);
  { const p = ground.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, z < -0.3 ? -0.6 : Math.sin(x * 0.35) * 0.08 + Math.cos(z * 0.5 + x * 0.2) * 0.07 + (z < 1.6 ? 0.25 * Math.min(1, (1.6 - z) * 0.5) : 0)); } /* the snow stops at the wall */ ground.computeVertexNormals(); }
  add(ground, snowM, 0, 0, 0);
  const path = add(new T.CircleGeometry(2.2, 24), new T.MeshStandardMaterial({ map: cobbles, roughness: 1, transparent: true, opacity: 0.85 }), 0.6, 0.06, 2.4); path.rotation.x = -Math.PI / 2; path.scale.set(1, 1.6, 1);
  add(new T.BoxGeometry(2.0, 0.22, 0.9), std(0x7a7470), 0.6, 0.1, 0.55); // door step
  add(new T.BoxGeometry(2.0, 0.05, 0.9), snowM, 0.6, 0.235, 0.55);

  // ---- the tavern front: stone base, plaster and timber, snowy roof with icicles ----
  // Wall with a real doorway cut through it (so the door can swing in without the wall inside it).
  const D0 = -0.14, D1 = 1.34, DTOP = 2.98, stoneM = new T.MeshStandardMaterial({ map: stone, roughness: 1 }), plasterM = new T.MeshStandardMaterial({ map: plaster, roughness: 1 });
  const wallPart = (x0, x1, y0, y1, depth, z, m) => add(new T.BoxGeometry(x1 - x0, y1 - y0, depth), m, (x0 + x1) / 2, (y0 + y1) / 2, z);
  wallPart(-7, D0, 0, 1.2, 0.6, -0.3, stoneM); wallPart(D1, 9, 0, 1.2, 0.6, -0.3, stoneM);
  wallPart(-7, D0, 1.2, 5.6, 0.4, -0.3, plasterM); wallPart(D1, 9, 1.2, 5.6, 0.4, -0.3, plasterM);
  wallPart(D0, D1, DTOP, 5.6, 0.4, -0.3, plasterM);
  const inner = std(0x4a2a18, { flatShading: false }); // the warm entry beyond the door
  add(new T.BoxGeometry(1.5, 0.08, 2.3), std(0x6a4022), 0.6, 0.2, -1.55); // wooden entry floor (above the snow, which dips under the building)
  for (const x of [D0 + 0.05, D1 - 0.05]) add(new T.BoxGeometry(0.1, 3.0, 2.3), inner, x, 1.6, -1.55); // inside the opening: no overlap with the wall
  add(new T.BoxGeometry(1.48, 0.1, 2.3), inner, 0.6, DTOP + 0.06, -1.55);
  const beam = std(0x3a2414);
  for (const x of [-6.6, -4.2, -1.0, 2.2, 5.2, 8.6]) add(new T.BoxGeometry(0.26, 4.4, 0.08), beam, x, 3.4, -0.08);
  for (const y of [1.25, 3.5, 5.55]) { if (y < DTOP) { wallPart(-7, D0, y - 0.12, y + 0.12, 0.08, -0.07, beam); wallPart(D1, 9, y - 0.12, y + 0.12, 0.08, -0.07, beam); } else wallPart(-7, 9, y - 0.12, y + 0.12, 0.08, -0.07, beam); }
  for (const [x, s] of [[-5.4, 1], [6.9, -1]]) { const d = add(new T.BoxGeometry(0.2, 2.6, 0.06), beam, x, 2.4, -0.06); d.rotation.z = s * 0.72; }
  const roof = add(new T.BoxGeometry(17, 0.35, 2.4), std(0x2a2226), 1, 5.95, 0.55); roof.rotation.x = 0.32;
  const roofSnow = add(new T.BoxGeometry(17.2, 0.3, 2.5), snowM, 1, 6.18, 0.5); roofSnow.rotation.x = 0.32;
  const iceM = new T.MeshStandardMaterial({ color: 0xd8f0ff, roughness: 0.15, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 30; i++) { const ic = add(new T.ConeGeometry(0.05 + Math.random() * 0.04, 0.25 + Math.random() * 0.45, 5), iceM, -7 + i * 0.55 + Math.random() * 0.2, 5.5, 1.7); ic.rotation.x = Math.PI; }
  for (const [x, s] of [[-5, 1.6], [3.2, 1.2], [-2.2, 1.0], [6.5, 1.8]]) { const drift = add(new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowM, x, 0, 0.15); drift.scale.set(s * 1.6, 0.45, 0.7); }

  // ---- the door: plank door on a hinge, stone arch, warm room behind it ----
  const doorGlow = add(new T.PlaneGeometry(1.5, 3.0), new T.MeshBasicMaterial({ color: 0xffb060 }), 0.6, 1.5, -2.55); // the tavern beyond
  const frameM = std(0x7a726a);
  const arch = add(new T.TorusGeometry(0.8, 0.16, 8, 24, Math.PI), frameM, 0.6, 2.32, 0.12); arch.scale.z = 2.2; // stone arch sits exactly on the door's round top
  for (const x of [-0.24, 1.44]) add(new T.BoxGeometry(0.3, 2.55, 0.5), frameM, x, 1.3, 0.05);
  add(new T.BoxGeometry(0.42, 0.24, 0.55), frameM, 0.6, 3.18, 0.08); // keystone
  const hinge = new T.Group(); hinge.position.set(-0.08, 0.22, -0.06); root.add(hinge);
  const plankM = new T.MeshStandardMaterial({ map: planks, roughness: 0.85 });
  const door = add(new T.BoxGeometry(1.36, 2.1, 0.12), plankM, 0.68, 1.05, 0, hinge);
  // the round top: a half-disc extruded to the door's thickness, flat edge sitting exactly on the door
  const topShape = new T.Shape(); topShape.moveTo(-0.68, 0); topShape.absarc(0, 0, 0.68, 0, Math.PI, false); topShape.lineTo(-0.68, 0);
  const topGeo = new T.ExtrudeGeometry(topShape, { depth: 0.12, bevelEnabled: false, curveSegments: 24 }); topGeo.translate(0, 0, -0.06);
  { const uv = topGeo.attributes.uv, pa = topGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pa.getX(i) + 0.68) / 1.36, 0.85 + pa.getY(i) / 4.5); }
  add(topGeo, plankM, 0.68, 2.1, 0, hinge);
  const iron = std(0x2a2622, { metalness: 0.6, roughness: 0.5 });
  for (const y of [0.45, 1.75]) add(new T.BoxGeometry(0.9, 0.08, 0.03), iron, 0.48, y, 0.075, hinge);
  add(new T.TorusGeometry(0.1, 0.022, 6, 14), iron, 1.12, 1.25, 0.09, hinge);
  // ---- windows: frosted, glowing; a little neon in the right one ----
  const pane = tex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 40, 4, 32, 32, 44); g.addColorStop(0, "#ffe2a0"); g.addColorStop(1, "#d8823a"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(Math.random() * w, h - Math.random() * 14, 2 + Math.random() * 3, 0, 7); x.fill(); } });
  for (const x of [-2.7, 4.2]) {
    add(new T.PlaneGeometry(1.6, 1.3), new T.MeshBasicMaterial({ map: pane }), x, 2.55, -0.08);
    add(new T.BoxGeometry(1.8, 0.12, 0.12), beam, x, 3.25, -0.05); add(new T.BoxGeometry(1.8, 0.12, 0.12), beam, x, 1.85, -0.05);
    add(new T.BoxGeometry(0.08, 1.3, 0.06), beam, x, 2.55, -0.05); add(new T.BoxGeometry(1.6, 0.06, 0.06), beam, x, 2.55, -0.05);
    add(new T.BoxGeometry(1.9, 0.2, 0.4), std(0x5a3a22), x, 1.78, 0.12); add(new T.BoxGeometry(1.9, 0.1, 0.42), snowM, x, 1.92, 0.12);
  }
  const neon = add(new T.PlaneGeometry(0.9, 0.38), new T.MeshBasicMaterial({ transparent: true, map: tex(256, 108, (x, w, h) => { x.textAlign = "center"; x.fillStyle = "#fff4f0"; x.shadowColor = "#ff3020"; x.shadowBlur = 14; x.font = "italic bold 44px Georgia"; x.fillText("Biller", w / 2, 50); x.fillStyle = "#ff5a4a"; x.font = "bold 28px Georgia"; x.fillText("HIGH LIFE", w / 2, 90); }) }), 4.2, 2.6, -0.06);
  // ---- lanterns by the door ----
  const glowTex = tex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const lanterns = [];
  for (const x of [-0.75, 1.95]) {
    add(new T.BoxGeometry(0.06, 0.06, 0.45), iron, x, 2.75, 0.15);
    add(new T.BoxGeometry(0.26, 0.36, 0.26), new T.MeshStandardMaterial({ color: 0xffd080, emissive: 0xffa040, emissiveIntensity: 1.4 }), x, 2.5, 0.36);
    add(new T.ConeGeometry(0.22, 0.18, 4), iron, x, 2.78, 0.36).rotation.y = Math.PI / 4;
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffb060, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); s.scale.setScalar(1.6); s.position.set(x, 2.5, 0.4); scene.add(s); lanterns.push(s);
  }
  // ---- the hanging sign, sideways to the right of the door ----
  add(new T.BoxGeometry(0.07, 0.07, 1.7), iron, 2.6, 3.75, 0.8);
  add(new T.BoxGeometry(0.05, 0.6, 0.05), iron, 2.6, 3.45, 0.06).rotation.x = -0.9;
  const signPivot = new T.Group(); signPivot.position.set(2.6, 3.72, 1.05); root.add(signPivot);
  for (const z of [-0.45, 0.45]) add(new T.CylinderGeometry(0.012, 0.012, 0.32, 4), iron, 0, -0.16, z, signPivot);
  const signFace = tex(256, 192, (x, w, h) => {
    x.fillStyle = "#5a2a14"; x.fillRect(0, 0, w, h); x.strokeStyle = "#e9b84a"; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16);
    x.textAlign = "center"; x.fillStyle = "#ffe7b0"; x.font = "bold 36px Georgia"; x.fillText("The Lucky", w / 2, 70); x.fillText("Lum", w / 2, 112);
    x.fillStyle = "#e9b84a"; x.font = "bold 38px Georgia"; x.fillText("🍺 ⚂", w / 2, 164);
  });
  // thin along x, sticking straight out from the wall: the painted faces look sideways (±x), toward the street
  const sign = add(new T.BoxGeometry(0.06, 1.05, 1.45), [new T.MeshStandardMaterial({ map: signFace }), new T.MeshStandardMaterial({ map: signFace }), std(0x3a2414), std(0x3a2414), std(0x3a2414), std(0x3a2414)], 0, -0.78, 0, signPivot);
  add(new T.BoxGeometry(0.1, 0.06, 1.24), snowM, 0, -0.3, 0, signPivot);
  // ---- far right, fading into the snow: fence, barrels, a lamp post, pines ----
  for (let i = 0; i < 9; i++) { add(new T.BoxGeometry(0.12, 1.0, 0.12), beam, 7 + i * 1.1, 0.5, 2.6 + i * 0.25); add(new T.BoxGeometry(0.16, 0.1, 0.16), snowM, 7 + i * 1.1, 1.04, 2.6 + i * 0.25); }
  add(new T.BoxGeometry(9.8, 0.08, 0.06), beam, 11.4, 0.75, 3.6).rotation.y = -0.23;
  for (const [x, z] of [[5.6, 1.2], [6.3, 1.6], [5.9, 2.2]]) { add(new T.CylinderGeometry(0.42, 0.42, 0.95, 12), std(0x6a4322), x, 0.48, z); add(new T.CylinderGeometry(0.44, 0.44, 0.12, 12), snowM, x, 1.0, z); }
  add(new T.CylinderGeometry(0.07, 0.09, 3.4, 8), iron, 9.5, 1.7, 5.2);
  const lamp = add(new T.BoxGeometry(0.3, 0.4, 0.3), new T.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb060, emissiveIntensity: 1.3 }), 9.5, 3.5, 5.2);
  const lampGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffb060, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })); lampGlow.scale.setScalar(2.2); lampGlow.position.copy(lamp.position); scene.add(lampGlow);
  const pine = std(0x1e3a2e), pineSnow = std(0xdfe8f2);
  for (const [x, z, s] of [[12, -2, 1.3], [15, 1, 1.6], [18, -4, 2], [-9, -1, 1.5], [10.5, 8, 1.1], [20, 4, 1.8]]) for (let k = 0; k < 3; k++) { add(new T.ConeGeometry((1.2 - k * 0.3) * s, 1.4 * s, 8), pine, x, (0.9 + k * 0.85) * s, z); add(new T.ConeGeometry((0.9 - k * 0.24) * s, 0.5 * s, 8), pineSnow, x, (1.4 + k * 0.85) * s, z); }

  // ---- falling snow ----
  const flakes = 1600, fp = new Float32Array(flakes * 3), seeds = new Float32Array(flakes);
  for (let i = 0; i < flakes; i++) { fp.set([(Math.random() - 0.3) * 26, Math.random() * 9, -3 + Math.random() * 16], i * 3); seeds[i] = Math.random() * 6; }
  const snow = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(fp, 3)), new T.PointsMaterial({ map: glowTex, color: 0xffffff, size: 0.07, transparent: true, depthWrite: false, opacity: 0.9 }));
  scene.add(snow);

  // Static parts become a handful of meshes (the door, sign, lanterns and snow keep moving).
  foldStatic(root, new Set([hinge, signPivot, doorGlow]));

  // ---- camera & door choreography ----
  const REST = { pos: new T.Vector3(-5.6, 0.75, 8.6), look: new T.Vector3(-2.4, 2.4, 0) }; // low, off to the left: door and sign sit right of the logo
  const DOOR = { pos: new T.Vector3(0.62, 1.45, 0.9), look: new T.Vector3(0.62, 1.4, -2) };
  let anim = null; // { dir: 1 enter | -1 exit, t, done }
  const pos = new T.Vector3(), look = new T.Vector3();
  function enter() { return new Promise((done) => (anim = { dir: 1, t: 0, start: performance.now(), done })); }
  function exit() { anim = { dir: -1, t: 0, start: performance.now(), done: () => {} }; }

  function update(time, dt) {
    // snow drifts down with a little sway; wraps at the ground
    const p = snow.geometry.attributes.position;
    for (let i = 0; i < flakes; i++) { let y = p.getY(i) - dt * (0.5 + (i % 7) * 0.08); if (y < 0) y = 9; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(time * 0.8 + seeds[i]) * dt * 0.25 + dt * 0.12); if (p.getX(i) > 18) p.setX(i, -8); }
    p.needsUpdate = true;
    signPivot.rotation.x = Math.sin(time * 0.9) * 0.05;
    lanterns.forEach((l, i) => (l.material.opacity = 0.7 + Math.sin(time * 9 + i * 2) * 0.08 + Math.sin(time * 23 + i) * 0.04));
    doorLight.intensity = 12 + Math.sin(time * 7) * 1.2;
    // camera: an idle drift at rest; eased push to the door (door swings open) or pull back from it
    let k = 0;
    if (anim) {
      anim.t = anim.start ? Math.min(1, (performance.now() - anim.start) / 1250) : 1; // real time: always 1.25 s
      k = ease(anim.dir > 0 ? anim.t : 1 - anim.t);
      if (anim.t >= 1) { const d = anim.done; if (anim.dir < 0) k = 0; anim = anim.dir > 0 ? { dir: 0, t: 1, done: null, held: true } : null; d?.(); }
    }
    if (anim?.held) k = 1;
    const sway = (1 - k) * Math.sin(time * 0.25) * 0.15;
    pos.lerpVectors(REST.pos, DOOR.pos, k).add(new T.Vector3(sway, 0, 0));
    look.lerpVectors(REST.look, DOOR.look, k);
    camera.position.copy(pos); camera.lookAt(look);
    hinge.rotation.y = -Math.min(1, k * 1.4) * 1.45; // the door swings inward as you arrive
    doorLight.intensity += k * 18; doorGlow.material.color.setHex(0xffb060).multiplyScalar(1 + k * 0.25);
    scene.fog.density = 0.06 - k * 0.03;
    if (camera.aspect !== innerWidth / innerHeight) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  }
  function reset() { anim = null; }
  return { scene, camera, update, enter, exit, reset };
}
