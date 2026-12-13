// Roll & Rally 0.10 — wisps and mounts, rebuilt from scratch.
// Style: Rayman-like floating limbs (mitten hands, little shoes, no arms or legs), glowing spirit
// bodies (custom shader: soft gradient, fresnel rim, core glow, gentle wobble), cartoon faces that are
// placed mathematically on the body surface, and one signature silhouette per element.
// Local space: +Z is forward (the face), +Y is up, the mount sits at y≈0.3, the body floats above it.
import * as T from "./vendor/three.module.js";
import { foldRig } from "./fold.js";
import { STAFF_RACERS } from "./racers.js"; // the staff ride in racing models built for their rides (not their tavern models)
// Staff are drawn near their real tavern size (WISP_SIZES), but a little smaller in races so they don't block the view.
const STAFF_BOOTH_SIZE = { gerald: 2.0, marigold: 2.2, gorrak: 2.0 }; // people-sized at the booth table
const STAFF_RACE_SIZE = { gerald: 1.1, marigold: 1.3, gorrak: 1.0 }; // Gorrak is broad: a little smaller in races keeps the road visible
import { RACERS, COSMETICS, WISP_SIZES, STAFF_FX } from "./core.js";

export const WISP_TIME = { value: 0 };
export function tickWisps(t) { WISP_TIME.value = t; }

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime, uWobble;
varying vec3 vN, vV, vP;
void main() {
  vec3 p = position;
  // Displace along the horizontal radius (identical on both sides of the lathe seam, so no crack).
  vec3 radial = vec3(p.x, 0.0, p.z);
  float rl = length(radial);
  p += (rl > 1e-4 ? radial / rl : vec3(0.0)) * sin(p.y * 7.0 + uTime * 4.2) * uWobble;
  vP = p;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uTop, uBottom, uRim, uCore;
uniform float uHmin, uHmax, uTime, uOpacity, uRimPow, uFlicker, uGlow;
varying vec3 vN, vV, vP;
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float h = clamp((vP.y - uHmin) / (uHmax - uHmin), 0.0, 1.0);
  vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, h));
  float facing = max(dot(n, v), 0.0);
  float light = dot(n, normalize(vec3(0.35, 0.85, 0.45))) * 0.5 + 0.5;
  // Keep the body saturated (≈0.45–0.9) and let only the rim push into bloom.
  col *= 0.46 + 0.44 * light;
  col += uCore * pow(facing, 4.0) * 0.12 * uGlow;
  col += uRim * pow(1.0 - facing, uRimPow) * 0.75;
  col *= 1.0 + sin(uTime * 11.0 + vP.y * 9.0 + vP.x * 5.0) * uFlicker;
  gl_FragColor = vec4(col, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function spiritMat({ top, bottom, rim, core = 0xffffff, hmin = -0.8, hmax = 0.8, opacity = 1, rimPow = 2.2, flicker = 0, wobble = 0, glow = 1, side = T.FrontSide }) {
  const m = new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {
      uTop: { value: new T.Color(top) }, uBottom: { value: new T.Color(bottom) }, uRim: { value: new T.Color(rim) }, uCore: { value: new T.Color(core) },
      uHmin: { value: hmin }, uHmax: { value: hmax }, uOpacity: { value: opacity }, uRimPow: { value: rimPow },
      uFlicker: { value: flicker }, uWobble: { value: wobble }, uGlow: { value: glow }, uTime: { value: 0 },
    }]),
    vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: opacity < 1, depthWrite: opacity >= 0.95, side,
  });
  m.uniforms.uTime = WISP_TIME;
  return m;
}
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, flatShading: true, ...o });
const basic = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}

let GLOW_TEX;
function glowTex() {
  if (GLOW_TEX || typeof document === "undefined") return GLOW_TEX || null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  GLOW_TEX = new T.CanvasTexture(c);
  GLOW_TEX.colorSpace = T.SRGBColorSpace;
  return GLOW_TEX;
}
const additive = (color, opacity = 0.6) => new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, map: glowTex(), fog: false });

// ---------- body shapes (lathe profiles, bottom to top) ----------
function teardrop(R, tip) {
  const p = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * (Math.PI / 2); p.push([R * Math.cos(a), R * Math.sin(a)]); }
  for (let i = 1; i <= 14; i++) { const u = i / 14; p.push([Math.max(0.001, R * Math.pow(1 - u, 1.25) * (1 + 0.18 * Math.sin(u * Math.PI))), u * tip]); }
  return p;
}
function round(R, squash = 1) {
  const p = [];
  for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (i / 20) * Math.PI; p.push([Math.max(0.001, R * Math.cos(a)), R * squash * Math.sin(a)]); }
  return p;
}
function ghost(R) {
  const p = [[R * 0.7, -R * 1.45], [R * 0.95, -R * 1.2], [R * 1.02, -R * 0.7], [R * 1.0, -R * 0.2]];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2); p.push([Math.max(0.001, R * Math.cos(a)), R * Math.sin(a)]); }
  return p;
}
const lathe = (prof) => {
  // Keep three's own lathe normals: they are averaged across the seam (computeVertexNormals splits it).
  return new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), 32);
};
function radiusAt(prof, y) {
  for (let i = 1; i < prof.length; i++) {
    const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
    if ((y >= y0 && y <= y1) || (y <= y0 && y >= y1)) return r0 + ((y - y0) / (y1 - y0 || 1)) * (r1 - r0);
  }
  return prof[Math.floor(prof.length / 2)][0];
}

// ---------- element designs ----------
const ELEMENTS = {
  kobold: {
    shape: (R) => round(R, 1.0), R: 0.64, hat: 1.0, solid: 0xd8642a, limb: 0xc4542a, noMouth: true, claws: true,
    mat: { top: 0xf0905a, bottom: 0xb8441a, rim: 0xffb07a },
    eye: 0x1a0d05, brow: 0x5a2008, cheek: 0xff8a5a,
    build(b, m, R, anims) {
      const scale = std(0xd8642a, { flatShading: false, roughness: 0.55 }), belly = std(0xf4d8a8, { flatShading: false }), brass = std(0xd8a648, { metalness: 0.7, roughness: 0.3, flatShading: false });
      const snout = mesh(new T.CapsuleGeometry(R * 0.2, R * 0.55, 6, 12), scale, 0, -R * 0.2, R * 0.95, b); snout.rotation.x = Math.PI / 2; snout.scale.set(0.78, 1.25, 0.62); snout.position.z += R * 0.08;
      for (const s of [-1, 1]) { const n = mesh(new T.BoxGeometry(R * 0.07, R * 0.02, R * 0.04), basic(0x2a0d05), s * R * 0.08, -R * 0.06, R * 1.38, b); n.rotation.y = s * 0.4; }
      for (let k = 0; k < 4; k++) { const sp = mesh(new T.ConeGeometry(R * 0.06, R * 0.22, 5), std(0xa8441a), 0, R * (0.95 - k * 0.12), -R * (0.15 + k * 0.22), b); sp.rotation.x = -0.5 - k * 0.25; }
      mesh(new T.SphereGeometry(R * 0.5, 16, 10), belly, 0, -R * 0.42, R * 0.55, b).scale.set(1, 0.9, 0.5);
      for (const s of [-1, 1]) {
        const horn = mesh(new T.ConeGeometry(R * 0.11, R * 0.5, 8), std(0xf0e2c0), s * R * 0.42, R * 0.82, -R * 0.2, b); horn.rotation.set(-0.6, 0, s * -0.4);
        const frill = mesh(new T.ConeGeometry(R * 0.2, R * 0.55, 3), scale, s * R * 0.92, R * 0.25, -R * 0.1, b); frill.rotation.z = s * 1.3; frill.scale.z = 0.3;
        const lens = mesh(new T.TorusGeometry(R * 0.17, R * 0.045, 8, 16), brass, s * R * 0.24, R * 0.62, R * 0.62, b); lens.rotation.x = -0.6;
        mesh(new T.CircleGeometry(R * 0.15, 14), new T.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.55 }), s * R * 0.24, R * 0.62, R * 0.63, b).rotation.x = -0.6;
      }
      mesh(new T.TorusGeometry(R * 0.85, R * 0.035, 6, 24, Math.PI), std(0x3a2a1a), 0, R * 0.55, 0, b).rotation.y = Math.PI / 2;
      const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new T.Vector3(Math.sin(u * 3) * 0.25, -R * 0.55 - u * 0.5 + Math.sin(u * 4) * 0.1, -R * 0.75 - u * 0.9)); }
      const tail = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, R * 0.12, 8), scale, 0, 0, 0, b);
      const pack = mesh(new T.BoxGeometry(R * 0.9, R * 0.8, R * 0.5), std(0x6b4a2a), 0, 0, -R * 0.95, b);
      const trap = mesh(new T.TorusGeometry(R * 0.25, R * 0.05, 6, 16), std(0x6a6a6a, { metalness: 0.7 }), 0, R * 0.5, -R * 1.0, b); trap.rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, tooth = mesh(new T.ConeGeometry(R * 0.04, R * 0.12, 4), std(0x8a8a8a, { metalness: 0.7 }), Math.cos(a) * R * 0.25, R * 0.56, -R * 1.0 + Math.sin(a) * R * 0.25, b); }
      anims.push((t) => { tail.rotation.y = Math.sin(t * 3) * 0.3; pack.rotation.z = Math.sin(t * 2.6) * 0.04; });
    },
  },
  fairy: {
    shape: (R) => round(R, 1.05), R: 0.52, hat: 1.0,
    mat: { top: 0xfff4fc, bottom: 0xff8ad8, rim: 0xffffff, core: 0xfff0fa, hmin: -0.5, hmax: 0.55, wobble: 0.01 },
    eye: 0x3a0d2a, brow: 0x8a2a6a, cheek: 0xff7ac8,
    build(b, m, R, anims) {
      const wingTex = glowTex();
      const wingMat = new T.MeshBasicMaterial({ color: 0xbff0ff, map: wingTex, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
      const wings = [];
      for (const s of [-1, 1]) for (const up of [1, -1]) {
        const pivot = new T.Group(); pivot.position.set(s * R * 0.35, R * (up > 0 ? 0.35 : 0.0), -R * 0.6); b.add(pivot);
        const w = new T.Mesh(new T.PlaneGeometry(R * (up > 0 ? 2.1 : 1.5), R * (up > 0 ? 1.3 : 1.0)), wingMat); w.position.x = s * R * (up > 0 ? 1.0 : 0.72); w.rotation.z = s * (up > 0 ? 0.35 : -0.35); pivot.add(w);
        pivot.userData.s = s; wings.push(pivot);
      }
      for (const s of [-1, 1]) { const ant = mesh(new T.CylinderGeometry(0.012, 0.018, R * 0.8, 5), std(0x6a2a5a), s * R * 0.2, R * 1.25, R * 0.1, b); ant.rotation.z = s * -0.35; mesh(new T.SphereGeometry(R * 0.11, 10, 8), spiritMat({ top: 0xfff6a0, bottom: 0xffcc3d, rim: 0xffffff }), s * R * 0.35, R * 1.6, R * 0.12, b); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, petal = mesh(new T.ConeGeometry(R * 0.22, R * 0.6, 6), std(i % 2 ? 0xff9ae8 : 0xffd0f4, { flatShading: false }), Math.cos(a) * R * 0.65, -R * 0.85, Math.sin(a) * R * 0.65, b); petal.rotation.set(Math.sin(a) * 0.9 + Math.PI, 0, -Math.cos(a) * 0.9); }
      const dust = []; for (let i = 0; i < 6; i++) dust.push(mesh(new T.OctahedronGeometry(0.04), basic(0xfff6c0), 0, 0, 0, b));
      anims.push((t) => {
        wings.forEach((p, i) => (p.rotation.y = p.userData.s * (0.25 + Math.sin(t * 38 + i) * 0.55)));
        dust.forEach((d, i) => { const k = (t * 0.9 + i / 6) % 1; d.position.set(Math.sin(i * 2 + t) * 0.4, -R * 0.4 - k * 1.2, -R * 0.6 - k * 0.6); d.scale.setScalar(1 - k); });
      });
    },
  },
  slime: {
    shape: (R) => round(R, 0.78), R: 0.8, hat: 0.85, noFeet: true,
    mat: { top: 0xc8ff9a, bottom: 0x2a9a3a, rim: 0xeaffd0, core: 0xe8ffd0, hmin: -0.6, hmax: 0.6, opacity: 0.72, wobble: 0.06, rimPow: 1.6 },
    eye: 0x0a2a0a, brow: 0x1a5a1a, cheek: 0xb8ff7a,
    build(b, m, R, anims) {
      const hilt = new T.Group(); hilt.position.set(R * 0.15, -R * 0.15, -R * 0.15); hilt.rotation.z = 0.7; b.add(hilt);
      mesh(new T.BoxGeometry(0.06, 0.5, 0.04), std(0xc8d0d8, { metalness: 0.8, roughness: 0.25 }), 0, 0.3, 0, hilt);
      mesh(new T.BoxGeometry(0.3, 0.05, 0.06), std(0xd8a648, { metalness: 0.7 }), 0, 0.04, 0, hilt);
      mesh(new T.CylinderGeometry(0.035, 0.035, 0.18, 6), std(0x5a3418), 0, -0.07, 0, hilt);
      const coin = mesh(new T.CylinderGeometry(0.1, 0.1, 0.02, 14), std(0xffcc3d, { metalness: 0.8, roughness: 0.3 }), -R * 0.3, -R * 0.3, -R * 0.05, b); coin.rotation.x = 1.2;
      const bubbles = []; for (let i = 0; i < 5; i++) bubbles.push(mesh(new T.SphereGeometry(0.04 + (i % 3) * 0.025, 8, 6), new T.MeshBasicMaterial({ color: 0xeaffd0, transparent: true, opacity: 0.6 }), 0, 0, 0, b));
      for (let i = 0; i < 4; i++) { const a = i * 1.6, drip = mesh(new T.SphereGeometry(R * 0.14, 10, 8), m, Math.cos(a) * R * 0.75, -R * 0.65, Math.sin(a) * R * 0.75, b); drip.scale.y = 1.4; }
      anims.push((t) => { hilt.rotation.y = t * 0.6; coin.rotation.z = t * 1.2; bubbles.forEach((p, i) => { const k = (t * 0.25 + i / 5) % 1; p.position.set(Math.sin(i * 2.3) * R * 0.4, -R * 0.5 + k * R * 1.0, Math.cos(i * 1.7) * R * 0.3); }); });
    },
  },
  mimic: {
    shape: (R) => round(R, 0.9), R: 0.7, hat: 1.15, solid: 0x8a5530, limb: 0x7a4a26, hideShell: true, faceOffset: [0, 0.18, 0.1], noMouth: true,
    mat: { top: 0xb8782a, bottom: 0x7a4a26, rim: 0xffd28a },
    eye: 0xffe27a, glowEyes: true, brow: 0x2a1408, cheek: 0xff8a5a,
    build(b, m, R, anims, u) {
      const wood = std(0x8a5530), woodDark = std(0x5a341a), iron = std(0x4a4440, { metalness: 0.6, roughness: 0.4 }), gold = std(0xffcc3d, { metalness: 0.8, roughness: 0.3, flatShading: false });
      mesh(new T.BoxGeometry(R * 1.9, R * 1.0, R * 1.45), wood, 0, -R * 0.35, 0, b);
      for (const x of [-0.65, 0.65]) mesh(new T.BoxGeometry(R * 0.12, R * 1.04, R * 1.5), iron, x * R, -R * 0.35, 0, b);
      const lid = new T.Group(); lid.position.set(0, R * 0.15, -R * 0.72); b.add(lid);
      const top = mesh(new T.CylinderGeometry(R * 0.73, R * 0.73, R * 1.92, 16, 1, false, 0, Math.PI), woodDark, 0, 0, R * 0.72, lid); top.rotation.z = Math.PI / 2; top.scale.set(0.55, 1, 1);
      const tooth = std(0xf4ecd6);
      for (let i = 0; i < 6; i++) { mesh(new T.ConeGeometry(R * 0.075, R * 0.24, 4), tooth, (-0.75 + i * 0.3) * R, -R * 0.1, R * 1.4, lid).rotation.x = Math.PI; mesh(new T.ConeGeometry(R * 0.075, R * 0.24, 4), tooth, (-0.6 + i * 0.3) * R, R * 0.22, R * 0.66, b); }
      const tongue = mesh(new T.SphereGeometry(R * 0.32, 12, 8), std(0xd8506a, { flatShading: false }), 0, R * 0.12, R * 0.5, b); tongue.scale.set(1, 0.3, 1.4);
      mesh(new T.BoxGeometry(R * 0.32, R * 0.4, R * 0.05), gold, 0, -R * 0.3, R * 0.74, b);
      mesh(new T.CircleGeometry(R * 0.06, 10), basic(0x1a0d05), 0, -R * 0.3, R * 0.775, b);
      u.lid = lid;
      anims.push((t, s) => { const chomp = s.attack > 0 || s.idle === "chat" || s.idle === "cheer" ? Math.abs(Math.sin(t * 9)) : Math.max(0, Math.sin(t * 2.2)) * 0.35; lid.rotation.x = -chomp * 0.7; tongue.position.z = R * 0.5 + chomp * R * 0.2; });
    },
    after(body, face, u) { if (u.lid) { u.lid.attach(face); } },
  },
  dragon: {
    shape: (R) => round(R, 0.95), R: 0.66, hat: 1.05, solid: 0xc4342a, limb: 0xa82a22, noMouth: true, claws: true,
    mat: { top: 0xe05a4a, bottom: 0x8a1a12, rim: 0xffa08a },
    eye: 0x2a0a05, brow: 0x5a0d08, cheek: 0xff8a6a,
    build(b, m, R, anims) {
      const scale = std(0xc4342a, { flatShading: false, roughness: 0.5 }), belly = std(0xf4d08a, { flatShading: false }), bone = std(0xf0e2c0, { flatShading: false });
      const snout = mesh(new T.CapsuleGeometry(R * 0.22, R * 0.5, 6, 12), scale, 0, -R * 0.14, R * 0.95, b); snout.rotation.x = Math.PI / 2; snout.scale.set(0.85, 1.2, 0.68); snout.position.z += R * 0.06;
      const nostrils = [-1, 1].map((s) => { const n = mesh(new T.BoxGeometry(R * 0.08, R * 0.025, R * 0.05), basic(0x2a0505), s * R * 0.09, R * 0.0, R * 1.36, b); n.rotation.y = s * 0.4; return n; });
      mesh(new T.SphereGeometry(R * 0.55, 16, 10), belly, 0, -R * 0.38, R * 0.5, b).scale.set(1, 1, 0.5);
      for (const s of [-1, 1]) {
        const pts = [new T.Vector3(s * R * 0.35, R * 0.7, -R * 0.1), new T.Vector3(s * R * 0.55, R * 1.05, -R * 0.4), new T.Vector3(s * R * 0.5, R * 1.25, -R * 0.75)];
        mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, R * 0.07, 6), bone, 0, 0, 0, b);
      }
      const wingShape = new T.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(1, 0.6); wingShape.lineTo(0.85, 0.15); wingShape.lineTo(0.7, 0.35); wingShape.lineTo(0.55, 0.05); wingShape.lineTo(0.4, 0.25); wingShape.lineTo(0.25, -0.05); wingShape.lineTo(0, 0);
      const wingMat = std(0x8a1a12, { side: T.DoubleSide }), wings = [];
      for (const s of [-1, 1]) { const pivot = new T.Group(); pivot.position.set(s * R * 0.5, R * 0.35, -R * 0.5); b.add(pivot); const w = new T.Mesh(new T.ShapeGeometry(wingShape), wingMat); w.scale.set(s * R * 1.3, R * 1.1, 1); pivot.add(w); pivot.userData.s = s; wings.push(pivot); }
      const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new T.Vector3(Math.sin(u * 4) * 0.2, -R * 0.5 - u * 0.4, -R * 0.75 - u * 1.0)); }
      const tail = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, R * 0.11, 8), scale, 0, 0, 0, b);
      const spade = mesh(new T.ConeGeometry(R * 0.18, R * 0.35, 4), scale, pts[14].x, pts[14].y, pts[14].z - 0.12, b); spade.rotation.x = -Math.PI / 2;
      const puffs = []; for (let i = 0; i < 4; i++) puffs.push(mesh(new T.SphereGeometry(R * 0.08, 8, 6), new T.MeshBasicMaterial({ color: 0x9a9a9a, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0, 0, b));
      anims.push((t) => {
        wings.forEach((p) => (p.rotation.y = p.userData.s * (-0.4 + Math.sin(t * 5) * 0.35)));
        tail.rotation.y = Math.sin(t * 2.4) * 0.25; spade.rotation.z = Math.sin(t * 2.4) * 0.3;
        puffs.forEach((p, i) => { const k = (t * 0.6 + i / 4) % 1; p.position.set((i % 2 ? 1 : -1) * R * 0.09, R * 0.02 + k * R * 0.6, R * 1.4 + k * R * 0.3); p.scale.setScalar(0.5 + k * 1.5); p.material.opacity = 0.5 * (1 - k); });
      });
    },
  },
  fire: {
    shape: (R) => teardrop(R, R * 1.75), R: 0.72, hat: 1.05,
    mat: { top: 0xffd24a, bottom: 0xff4410, rim: 0xffa030, core: 0xfff6c8, hmin: -0.7, hmax: 1.2, flicker: 0.05, wobble: 0.015 },
    eye: 0x2b0d05, brow: 0x7a1d05, cheek: 0xff7a3a,
    build(b, m, R, anims) {
      const flame = spiritMat({ top: 0xfff7b0, bottom: 0xff6a1a, rim: 0xffe08a, hmin: -0.3, hmax: 0.35, flicker: 0.1, wobble: 0.04 });
      const tongues = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i - 2.5) * 0.55, h = 0.45 + (i % 3) * 0.12;
        const t = mesh(new T.ConeGeometry(0.14, h, 10), flame, Math.sin(a) * R * 0.62, R * 0.45 + (i % 2) * 0.12, Math.cos(a) * R * 0.62, b);
        t.rotation.set(Math.cos(a) * -0.55, 0, Math.sin(a) * 0.55);
        t.userData.base = h; tongues.push(t);
      }
      const sparks = [];
      for (let i = 0; i < 6; i++) sparks.push(mesh(new T.OctahedronGeometry(0.045), basic(0xffd36a), 0, 0, 0, b));
      anims.push((t, s) => {
        tongues.forEach((m, i) => m.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * 9 + i * 1.7)) + (s.boost > 0 ? 0.4 : 0), 1));
        sparks.forEach((p, i) => { const k = (t * 0.7 + i / 6) % 1; p.position.set(Math.sin(i * 2.1 + t) * 0.45, R * 0.6 + k * 1.3, -0.25 + Math.cos(i * 1.3) * 0.3); p.scale.setScalar(1 - k); });
      });
    },
  },
  water: {
    shape: (R) => teardrop(R, R * 1.35), R: 0.75, hat: 0.95,
    mat: { top: 0xd8fbff, bottom: 0x1b6fd1, rim: 0xeaffff, core: 0xbff3ff, hmin: -0.75, hmax: 1.0, opacity: 0.9, wobble: 0.018 },
    eye: 0x07213f, brow: 0x0c3d74, cheek: 0x7fc7ff,
    build(b, m, R, anims) {
      const crest = mesh(new T.TorusGeometry(0.36, 0.11, 10, 24, Math.PI * 1.25), m, 0, R * 0.95, -R * 0.35, b);
      crest.rotation.set(0, Math.PI / 2, Math.PI * 0.15);
      const bubbles = [];
      const bm = spiritMat({ top: 0xffffff, bottom: 0x9fe2ff, rim: 0xffffff, opacity: 0.55 });
      for (let i = 0; i < 5; i++) bubbles.push(mesh(new T.SphereGeometry(0.05 + (i % 3) * 0.035, 12, 10), bm, 0, 0, 0, b));
      anims.push((t) => {
        crest.rotation.z = Math.PI * 0.15 + Math.sin(t * 2.2) * 0.12;
        bubbles.forEach((p, i) => { const a = t * (0.8 + i * 0.13) + i * 1.3; p.position.set(Math.cos(a) * (R + 0.25), Math.sin(t * 1.7 + i) * 0.4, Math.sin(a) * (R + 0.25)); });
      });
    },
  },
  wind: {
    shape: (R) => round(R, 0.95), R: 0.64, hat: 0.68,
    mat: { top: 0xffffff, bottom: 0x58dcb8, rim: 0xffffff, core: 0xe9fff7, hmin: -0.6, hmax: 0.7, wobble: 0.02 },
    eye: 0x0b3a2f, brow: 0x1c6b57, cheek: 0x9df3d8,
    build(b, m, R, anims) {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * Math.PI * 3.2; pts.push(new T.Vector3(Math.cos(a) * (0.25 + u * 0.15), -R * 0.6 - u * 0.75, -R * 0.4 - Math.sin(a) * (0.25 + u * 0.15) - u * 0.3)); }
      const tail = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.06, 8), m, 0, 0, 0, b);
      const ring = new T.Group(); b.add(ring);
      for (let i = 0; i < 3; i++) {
        const arc = mesh(new T.TorusGeometry(R + 0.22 + i * 0.07, 0.025, 6, 40, Math.PI * 0.8), m, 0, (i - 1) * 0.2, 0, ring);
        arc.rotation.set(Math.PI / 2 + (i - 1) * 0.3, 0, i * 2.1);
      }
      const curl = mesh(new T.TorusGeometry(0.16, 0.05, 8, 20, Math.PI * 1.6), m, 0, R * 0.98, -0.05, b);
      curl.rotation.y = Math.PI / 2;
      anims.push((t, s) => { ring.rotation.y = t * (s.boost > 0 ? 6 : 2.2); tail.rotation.y = Math.sin(t * 3) * 0.3; curl.rotation.x = Math.sin(t * 2) * 0.3; });
    },
  },
  earth: {
    shape: (R) => round(R, 0.92), R: 0.8, hat: 0.98,
    mat: { top: 0xffc56a, bottom: 0x9a4d17, rim: 0xffd79a, core: 0xfff0c0, hmin: -0.7, hmax: 0.75 },
    eye: 0x2a1405, brow: 0x3a2412, cheek: 0xffa45a,
    build(b, m, R, anims) {
      const rock = std(0x7a6a58), rock2 = std(0x5d5044), moss = std(0x5d9a3a, { roughness: 1 });
      const spots = [[0, 0.75, -0.25, 0.42], [-0.62, 0.35, -0.3, 0.3], [0.62, 0.35, -0.3, 0.3], [0, 0.2, -0.75, 0.38], [-0.45, -0.35, -0.5, 0.28], [0.45, -0.35, -0.5, 0.28], [-0.72, -0.05, 0.05, 0.22], [0.72, -0.05, 0.05, 0.22]];
      spots.forEach(([x, y, z, s], i) => { const r = mesh(new T.DodecahedronGeometry(s, 0), i % 2 ? rock : rock2, x * R, y * R, z * R, b); r.rotation.set(i, i * 2, i * 0.5); r.scale.set(1, 0.7, 1); });
      const gem = mesh(new T.OctahedronGeometry(0.16, 0), spiritMat({ top: 0xb8ff7a, bottom: 0x2e9a4a, rim: 0xeaffc8 }), 0.12, R * 1.08, -0.1, b);
      gem.scale.y = 1.8;
      const pebbles = [];
      for (let i = 0; i < 3; i++) pebbles.push(mesh(new T.DodecahedronGeometry(0.09, 0), rock, 0, 0, 0, b));
      anims.push((t) => { gem.rotation.y = t * 1.2; pebbles.forEach((p, i) => { const a = t * 1.4 + i * 2.1; p.position.set(Math.cos(a) * (R + 0.35), Math.sin(t * 2 + i) * 0.15 - 0.2, Math.sin(a) * (R + 0.35)); p.rotation.x = t * 2; }); });
    },
  },
  ice: {
    shape: (R) => round(R, 1.0), R: 0.7, hat: 1.05,
    mat: { top: 0xd2f1ff, bottom: 0x3a8fd6, rim: 0xbfeaff, core: 0xeaf8ff, hmin: -0.7, hmax: 0.7, rimPow: 2.0 },
    eye: 0x0a2a48, brow: 0x2a6a9a, cheek: 0xbfe8ff,
    build(b, m, R, anims) {
      const crys = spiritMat({ top: 0xffffff, bottom: 0x8fd8ff, rim: 0xffffff, hmin: -0.2, hmax: 0.5, opacity: 0.92, rimPow: 1.4 });
      const crown = new T.Group(); crown.position.set(0, R * 0.78, -0.12); b.add(crown);
      [[0, 0.62, 0], [-0.24, 0.42, 0.45], [0.24, 0.42, -0.45], [-0.42, 0.3, 0.9], [0.42, 0.3, -0.9]].forEach(([x, h, rz]) => { const c = mesh(new T.OctahedronGeometry(0.12, 0), crys, x, h * 0.5, 0, crown); c.scale.set(0.9, h * 3.2, 0.9); c.rotation.z = rz * 0.35; });
      for (const s of [-1, 1]) { const c = mesh(new T.OctahedronGeometry(0.1, 0), crys, s * R * 0.92, R * 0.2, -0.2, b); c.scale.set(0.8, 2.4, 0.8); c.rotation.z = s * -0.9; }
      const flake = new T.Group(); b.add(flake);
      for (let i = 0; i < 3; i++) { const arm = mesh(new T.BoxGeometry(0.28, 0.025, 0.025), basic(0xeaffff), 0, 0, 0, flake); arm.rotation.z = (i * Math.PI) / 3; }
      anims.push((t) => { flake.position.set(Math.cos(t * 1.1) * (R + 0.35), 0.3 + Math.sin(t * 1.7) * 0.2, Math.sin(t * 1.1) * (R + 0.35)); flake.rotation.set(t, t * 1.3, 0); crown.rotation.y = Math.sin(t * 0.8) * 0.15; });
    },
  },
  storm: {
    shape: (R) => round(R, 0.88), R: 0.7, hat: 1.0,
    mat: { top: 0xe6e2ff, bottom: 0x4d4f93, rim: 0xfff19a, core: 0xffffff, hmin: -0.6, hmax: 0.7 },
    eye: 0x12123a, brow: 0x2b2b66, cheek: 0xb8b2ff,
    build(b, m, R, anims) {
      [[0, 0.75, -0.1, 0.42], [-0.55, 0.45, -0.25, 0.36], [0.55, 0.45, -0.25, 0.36], [-0.72, 0.0, -0.15, 0.3], [0.72, 0.0, -0.15, 0.3], [0, 0.35, -0.6, 0.45]].forEach(([x, y, z, s]) => mesh(new T.SphereGeometry(s, 18, 14), m, x * R, y * R, z * R, b));
      const bolt = basic(0xfff27a), bolts = [];
      for (const s of [-1, 1]) {
        const g = new T.Group(); g.position.set(s * 0.32, R * 0.98, -0.05); g.rotation.z = s * -0.35; b.add(g);
        [[0, 0, 0.32, -0.3], [0.06, 0.24, 0.26, 0.5], [0.0, 0.44, 0.24, -0.4]].forEach(([x, y, l, r]) => { const k = mesh(new T.BoxGeometry(0.07, l, 0.06), bolt, x * s, y, 0, g); k.rotation.z = r * s; });
        bolts.push(g);
      }
      const sparks = [];
      for (let i = 0; i < 4; i++) sparks.push(mesh(new T.OctahedronGeometry(0.05), bolt, 0, 0, 0, b));
      anims.push((t) => {
        const flash = Math.sin(t * 23) > 0.6 || Math.sin(t * 7.3) > 0.92;
        bolts.forEach((g, i) => g.scale.setScalar(flash ? 1.12 : 1 + Math.sin(t * 6 + i) * 0.04));
        sparks.forEach((p, i) => { p.visible = Math.sin(t * 17 + i * 3) > 0.2; p.position.set(Math.sin(t * 5 + i * 2) * (R + 0.2), Math.cos(t * 4 + i) * 0.5, Math.cos(t * 5 + i * 2) * (R + 0.2) - 0.1); });
      });
    },
  },
  nature: {
    shape: (R) => round(R, 1.02), R: 0.74, hat: 1.0,
    mat: { top: 0xe2ff96, bottom: 0x3b9636, rim: 0xf8ffc8, core: 0xffffe0, hmin: -0.7, hmax: 0.75 },
    eye: 0x13300c, brow: 0x2a5a1a, cheek: 0xff9ab0,
    build(b, m, R, anims) {
      const leafShape = new T.Shape();
      leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.22, 0.25, 0, 0.62); leafShape.quadraticCurveTo(-0.22, 0.25, 0, 0);
      const leafGeo = new T.ShapeGeometry(leafShape, 8), leafMat = std(0x6ccf4a, { side: T.DoubleSide, flatShading: false, roughness: 0.6 });
      const leaves = [];
      for (const s of [-1, 1]) { const l = mesh(leafGeo, leafMat, s * R * 0.62, R * 0.55, -0.05, b); l.rotation.set(0, s * 0.4, s * -0.9); leaves.push(l); }
      const flower = new T.Group(); flower.position.set(-0.18, R * 0.98, 0.05); b.add(flower);
      const petal = std(0xff8fb8, { roughness: 0.5 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, p = mesh(new T.SphereGeometry(0.1, 10, 8), petal, Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12, flower); p.scale.set(1, 0.35, 0.7); p.rotation.y = -a; }
      mesh(new T.SphereGeometry(0.075, 10, 8), std(0xffd84a), 0, 0.05, 0, flower);
      const pts = [];
      for (let i = 0; i <= 30; i++) { const u = i / 30, a = u * Math.PI * 2.4; pts.push(new T.Vector3(Math.cos(a) * (R + 0.06), -R * 0.5 + u * R * 1.1, Math.sin(a) * (R + 0.06) - 0.05)); }
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 50, 0.03, 6), std(0x2f7a2a), 0, 0, 0, b).rotation.y = Math.PI;
      anims.push((t) => { leaves.forEach((l, i) => (l.rotation.z = (i ? 0.9 : -0.9) + Math.sin(t * 2.4 + i) * 0.15)); flower.rotation.y = t * 0.6; });
    },
  },
  shadow: {
    shape: (R) => ghost(R), R: 0.66, hat: 0.95,
    mat: { top: 0x9a6bff, bottom: 0x14092b, rim: 0xd8b8ff, core: 0xc9a2ff, hmin: -0.95, hmax: 0.7, opacity: 0.94, wobble: 0.02 },
    eye: 0xe7ccff, glowEyes: true, brow: 0x2a1450, cheek: 0x8a5cff,
    build(b, m, R, anims) {
      const horn = spiritMat({ top: 0xffffff, bottom: 0x6a3fd0, rim: 0xffffff, hmin: -0.2, hmax: 0.3 });
      for (const s of [-1, 1]) { const h = mesh(new T.TorusGeometry(0.2, 0.05, 8, 20, Math.PI * 0.95), horn, s * 0.3, R * 0.85, -0.05, b); h.rotation.set(0, Math.PI / 2, s > 0 ? -0.2 : Math.PI + 0.2); }
      const wisps = [];
      const smoke = spiritMat({ top: 0x6a46c8, bottom: 0x0d0620, rim: 0xb894ff, opacity: 0.6, hmin: -0.3, hmax: 0.3 });
      for (let i = 0; i < 3; i++) { const w = mesh(new T.SphereGeometry(0.16, 12, 10), smoke, (i - 1) * 0.3, -R * 1.25, -0.15, b); w.scale.set(0.7, 1.6, 0.7); wisps.push(w); }
      anims.push((t) => wisps.forEach((w, i) => { w.position.y = -R * 1.25 - ((t * 0.6 + i / 3) % 1) * 0.5; w.scale.setScalar(0.9 - ((t * 0.6 + i / 3) % 1) * 0.6); w.position.x = (i - 1) * 0.3 + Math.sin(t * 2 + i) * 0.08; }));
    },
  },
};

// ---------- face ----------
function buildFace(b, prof, R, el) {
  const face = new T.Group(); b.add(face);
  const eyeMat = el.glowEyes ? basic(el.eye) : basic(el.eye);
  const eyes = [], lids = [], brows = [];
  for (const s of [-1, 1]) {
    const x = s * R * 0.3, y = R * 0.14, rr = radiusAt(prof, y), z = Math.sqrt(Math.max(0.01, rr * rr - x * x));
    const eg = new T.Group(); eg.position.set(x, y, z + R * 0.015); eg.rotation.y = Math.atan2(x, z); face.add(eg);
    const ball = mesh(new T.SphereGeometry(R * 0.15, 16, 12), eyeMat, 0, 0, 0, eg); ball.scale.set(0.82, 1.18, 0.5); ball.castShadow = false;
    mesh(new T.SphereGeometry(R * 0.045, 8, 6), basic(0xffffff), R * 0.04, R * 0.07, R * 0.06, eg).castShadow = false;
    mesh(new T.SphereGeometry(R * 0.022, 6, 5), basic(0xffffff), -R * 0.035, -R * 0.06, R * 0.06, eg).castShadow = false;
    eyes.push(eg); lids.push(ball);
    const by = y + R * 0.28, br = radiusAt(prof, by), bz = Math.sqrt(Math.max(0.01, br * br - (x * 1.05) ** 2)) + R * 0.02;
    const brow = mesh(new T.CapsuleGeometry(R * 0.03, R * 0.16, 4, 8), basic(el.brow), x * 1.05, by, bz, face);
    brow.rotation.set(0, Math.atan2(x, z), Math.PI / 2 + s * 0.12); brow.userData.side = s; brow.castShadow = false;
    brows.push(brow);
    const cheek = mesh(new T.CircleGeometry(R * 0.09, 14), additive(el.cheek, 0.45), s * R * 0.5, -R * 0.06, 0, face);
    const cr = radiusAt(prof, -R * 0.06), cz = Math.sqrt(Math.max(0.01, cr * cr - (R * 0.5) ** 2));
    cheek.position.z = cz + 0.01; cheek.rotation.y = Math.atan2(s * R * 0.5, cz);
  }
  const my = -R * 0.12, mr = radiusAt(prof, my), mz = mr + R * 0.01;
  const smile = mesh(new T.TorusGeometry(R * 0.1, R * 0.024, 6, 14, Math.PI), basic(el.eye), 0, my, mz, face);
  smile.rotation.z = Math.PI; smile.castShadow = false;
  const open = mesh(new T.SphereGeometry(R * 0.09, 12, 10), basic(0x1a0505), 0, my - R * 0.03, mz - R * 0.02, face);
  open.scale.set(1, 0.8, 0.45); open.visible = false;
  return { eyes, lids, brows, smile, open, group: face };
}

// ---------- limbs ----------
function mitten(mat, s) {
  const h = new T.Group();
  const palm = mesh(new T.SphereGeometry(0.2, 16, 12), mat, 0, 0, 0, h); palm.scale.set(0.85, 1, 0.72);
  const thumb = mesh(new T.SphereGeometry(0.085, 10, 8), mat, -s * 0.15, 0.06, 0.08, h); thumb.scale.set(1, 1.3, 1);
  const cuff = mesh(new T.TorusGeometry(0.13, 0.04, 8, 16), mat, 0, -0.17, 0, h); cuff.rotation.x = Math.PI / 2;
  return h;
}
function claw(mat, s) {
  const h = new T.Group(), talon = std(0xf0e2c0, { flatShading: false });
  const palm = mesh(new T.SphereGeometry(0.17, 14, 10), mat, 0, 0, 0, h); palm.scale.set(0.9, 0.85, 0.75);
  for (let i = 0; i < 3; i++) { const c = mesh(new T.ConeGeometry(0.045, 0.2, 6), talon, (i - 1) * 0.085, 0.17, 0.05, h); c.rotation.x = 0.35; }
  const thumb = mesh(new T.ConeGeometry(0.045, 0.16, 6), talon, -s * 0.16, 0.04, 0.08, h); thumb.rotation.z = s * 1.1;
  return h;
}
function shoe(mat) {
  const f = new T.Group();
  const s = mesh(new T.SphereGeometry(0.15, 14, 10), mat, 0, 0, 0.04, f); s.scale.set(0.95, 0.62, 1.45);
  return f;
}

// ---------- mounts ----------
function canvasTex(w, h, draw) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- signature mounts (one per wisp) ----------
const SIGNATURE = {
  // Marigold's "Nightshade": a blacked-out chopper. Raked chrome-black fork, teardrop tank with a violet pinstripe,
  // a big-bore V-twin, fishtail pipes that spit violet fire on boosts, a spiked rear fender and a purple underglow.
  nightshade(g, trim, anims) {
    const gloss = std(0x0e0c12, { metalness: 0.3, roughness: 0.38, flatShading: false }), matte = std(0x1a1820, { roughness: 0.9 }), chrome = std(0x2a2830, { metalness: 0.95, roughness: 0.12, flatShading: false });
    const bright = std(0xd8dce6, { metalness: 0.95, roughness: 0.1, flatShading: false }), violet = std(0x7a2aff, { emissive: 0x6a1aff, emissiveIntensity: 1.6, flatShading: false }), tire = std(0x121214, { roughness: 0.95, flatShading: false }), leather = std(0x231a26, { roughness: 0.6, flatShading: false });
    const rod = (a, b, r, mat, parent = g) => { const d = new T.Vector3().subVectors(b, a), o = mesh(new T.CylinderGeometry(r, r, d.length(), 10), mat, 0, 0, 0, parent); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; };
    const V3 = (x, y, z) => new T.Vector3(x, y, z);
    const wheel = (z, r, w) => {
      const wh = new T.Group(); wh.position.set(0, r, z); g.add(wh);
      mesh(new T.TorusGeometry(r - w * 0.5, w * 0.5, 10, 28), tire, 0, 0, 0, wh).rotation.y = Math.PI / 2;
      const rim = mesh(new T.TorusGeometry(r - w * 0.95, 0.028, 6, 28), violet, 0, 0, 0, wh); rim.rotation.y = Math.PI / 2; rim.castShadow = false;
      for (let k = 0; k < 6; k++) { const sp = mesh(new T.BoxGeometry(0.03, (r - w) * 2, 0.05), chrome, 0, 0, 0, wh); sp.rotation.x = (k / 6) * Math.PI; }
      mesh(new T.CylinderGeometry(0.1, 0.1, w * 1.3, 12), bright, 0, 0, 0, wh).rotation.z = Math.PI / 2;
      return wh;
    };
    const front = wheel(1.15, 0.44, 0.16), rear = wheel(-1.0, 0.48, 0.24);
    // fork, triple tree, risers and drag bars (the bars sit where Marigold's hands go)
    for (const sx of [-1, 1]) { rod(V3(sx * 0.13, 0.44, 1.15), V3(sx * 0.1, 1.2, 0.74), 0.045, chrome); rod(V3(sx * 0.13, 0.44, 1.15), V3(sx * 0.12, 0.72, 1.02), 0.06, gloss); }
    mesh(new T.BoxGeometry(0.34, 0.07, 0.16), bright, 0, 1.2, 0.74, g);
    for (const sx of [-1, 1]) rod(V3(sx * 0.08, 1.2, 0.74), V3(sx * 0.1, 1.29, 0.66), 0.03, bright);
    rod(V3(-0.47, 1.27, 0.6), V3(0.47, 1.27, 0.6), 0.028, chrome);
    for (const sx of [-1, 1]) { const grip = mesh(new T.CylinderGeometry(0.042, 0.042, 0.16, 10), matte, sx * 0.4, 1.27, 0.6, g); grip.rotation.z = Math.PI / 2; mesh(new T.SphereGeometry(0.035, 8, 6), bright, sx * 0.49, 1.27, 0.6, g); }
    // front fender and a little bat-wing headlight cowl
    const ff = mesh(new T.TorusGeometry(0.47, 0.1, 6, 16, Math.PI * 0.55), gloss, 0, 0.44, 1.15, g); ff.rotation.set(0, Math.PI / 2, Math.PI * 0.32); ff.scale.set(1, 1, 0.9);
    const lamp = mesh(new T.SphereGeometry(0.13, 14, 10), chrome, 0, 1.06, 0.92, g); lamp.scale.z = 0.8;
    const lens = mesh(new T.CircleGeometry(0.11, 16), new T.MeshBasicMaterial({ color: 0xe8dcff }), 0, 1.06, 1.025, g); lens.castShadow = false;
    for (const sx of [-1, 1]) { const shape = new T.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(0.18, 0.16, 0.36, 0.1); shape.lineTo(0.28, 0.02); shape.lineTo(0.32, -0.07); shape.lineTo(0.18, -0.02); shape.quadraticCurveTo(0.1, -0.08, 0, 0); const wing = mesh(new T.ShapeGeometry(shape), new T.MeshStandardMaterial({ color: 0x1a1420, side: T.DoubleSide, roughness: 0.6 }), sx * 0.1, 1.1, 0.95, g); wing.rotation.y = sx > 0 ? 0 : Math.PI; }
    // frame: backbone, down tubes, swingarm
    rod(V3(0, 1.18, 0.72), V3(0, 0.98, -0.55), 0.06, gloss);
    for (const sx of [-1, 1]) { rod(V3(sx * 0.06, 1.12, 0.74), V3(sx * 0.12, 0.36, 0.42), 0.045, gloss); rod(V3(sx * 0.12, 0.36, 0.42), V3(sx * 0.14, 0.36, -0.45), 0.045, gloss); rod(V3(sx * 0.14, 0.36, -0.45), V3(sx * 0.16, 0.48, -1.0), 0.05, gloss); rod(V3(sx * 0.14, 0.98, -0.55), V3(sx * 0.16, 0.48, -1.0), 0.04, chrome); }
    // the tank: glossy teardrop, violet pinstripe, a silver bat badge
    const tank = mesh(new T.SphereGeometry(0.4, 22, 14), gloss, 0, 1.1, 0.32, g); tank.scale.set(0.6, 0.42, 1.05);
    const stripe = mesh(new T.TorusGeometry(0.4, 0.012, 4, 30), violet, 0, 1.1, 0.32, g); stripe.scale.set(0.61, 1.06, 0.43); stripe.rotation.x = Math.PI / 2; stripe.castShadow = false;
    for (const sx of [-1, 1]) { const badge = mesh(new T.CircleGeometry(0.06, 6), bright, sx * 0.245, 1.1, 0.34, g); badge.rotation.y = sx * Math.PI / 2; }
    mesh(new T.CylinderGeometry(0.06, 0.06, 0.03, 12), bright, 0, 1.28, 0.36, g); // filler cap
    // V-twin: crankcase, two finned cylinders, chrome covers, a glowing air-cleaner ring
    mesh(new T.BoxGeometry(0.34, 0.32, 0.56), matte, 0, 0.5, 0.0, g);
    for (const [z, a] of [[0.2, -0.45], [-0.18, 0.45]]) { const cyl = new T.Group(); cyl.position.set(0, 0.68, z); cyl.rotation.x = a; g.add(cyl); for (let k = 0; k < 5; k++) mesh(new T.CylinderGeometry(0.15, 0.15, 0.025, 14), k % 2 ? matte : chrome, 0, k * 0.055, 0, cyl); mesh(new T.CylinderGeometry(0.12, 0.13, 0.08, 14), bright, 0, 0.29, 0, cyl); }
    const cleaner = mesh(new T.CylinderGeometry(0.15, 0.15, 0.06, 18), chrome, 0.22, 0.72, 0.0, g); cleaner.rotation.z = Math.PI / 2;
    const glowRing = mesh(new T.TorusGeometry(0.12, 0.02, 6, 18), violet, 0.255, 0.72, 0.0, g); glowRing.rotation.y = Math.PI / 2; glowRing.castShadow = false;
    // seat (its top is where Marigold sits), sissy bar, spiked rear fender, a red-violet tail light
    const seat = mesh(new T.SphereGeometry(0.3, 16, 10), leather, 0, 0.97, -0.33, g); seat.scale.set(0.82, 0.22, 1.25);
    const rf = mesh(new T.TorusGeometry(0.56, 0.15, 6, 18, Math.PI * 0.62), gloss, 0, 0.48, -1.0, g); rf.rotation.set(0, Math.PI / 2, Math.PI * 0.12); rf.scale.set(1, 1, 0.85);
    for (let k = 0; k < 4; k++) { const a = Math.PI * (0.22 + k * 0.13), sp = mesh(new T.ConeGeometry(0.035, 0.14, 6), bright, 0, 0.48 + Math.sin(a) * 0.7, -1.0 - Math.cos(a) * 0.7, g); sp.rotation.x = -(Math.PI / 2 - a); }
    const tail = mesh(new T.BoxGeometry(0.16, 0.06, 0.05), new T.MeshBasicMaterial({ color: 0xff2a8a }), 0, 0.98, -1.52, g); tail.castShadow = false;
    rod(V3(-0.14, 0.92, -0.75), V3(-0.12, 1.5, -0.86), 0.022, bright); rod(V3(0.14, 0.92, -0.75), V3(0.12, 1.5, -0.86), 0.022, bright); rod(V3(-0.12, 1.5, -0.86), V3(0.12, 1.5, -0.86), 0.022, bright);
    // foot pegs (her boots rest here)
    for (const sx of [-1, 1]) { const peg = mesh(new T.CylinderGeometry(0.035, 0.035, 0.2, 8), bright, sx * 0.26, 0.53, 0.04, g); peg.rotation.z = Math.PI / 2; }
    // fishtail pipes on the right, with violet fire on boosts
    const pipes = [0.72, 0.56].map((y, k) => { rod(V3(0.12, y, 0.2 - k * 0.38), V3(0.3, y - 0.18, -0.2), 0.045, chrome); rod(V3(0.3, y - 0.18, -0.2), V3(0.3, y - 0.1, -1.35), 0.05, chrome); const tip = mesh(new T.CylinderGeometry(0.075, 0.05, 0.16, 10), bright, 0.3, y - 0.1, -1.42, g); tip.rotation.x = Math.PI / 2; return y - 0.1; });
    const fire = pipes.map((y) => { const f = mesh(new T.ConeGeometry(0.1, 0.7, 10, 1, true), new T.MeshBasicMaterial({ color: 0xb04aff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0.3, y, -1.7, g); f.rotation.x = -Math.PI / 2; f.castShadow = false; return f; });
    // underglow: a soft violet pool on the road
    const glowTex = (() => { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext?.("2d"); if (!x) return null; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(160,80,255,0.9)"); gr.addColorStop(1, "rgba(120,40,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const under = mesh(new T.PlaneGeometry(1.3, 3.0), new T.MeshBasicMaterial({ map: glowTex, color: glowTex ? 0xffffff : 0x7a2aff, transparent: true, opacity: glowTex ? 0.75 : 0.25, blending: T.AdditiveBlending, depthWrite: false }), 0, 0.04, 0.05, g); under.rotation.x = -Math.PI / 2; under.castShadow = false;
    anims.push((t, s) => {
      const spin = t * (3 + Math.abs(s.speed || 0) * 0.75); front.rotation.x = spin; rear.rotation.x = spin;
      const b = s.boost > 0 ? 1.7 + Math.sin(t * 38) * 0.35 : 0.3 + Math.sin(t * 21) * 0.08;
      fire.forEach((f, k) => { f.scale.set(1, b, 1); f.position.z = -1.55 - b * 0.28; });
      under.material.opacity = (glowTex ? 0.6 : 0.2) + Math.sin(t * 3) * 0.1 + (s.boost > 0 ? 0.25 : 0);
      violet.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.3 + (s.boost > 0 ? 1 : 0);
    });
    return 0.98;
  },
  // Marigold's midnight bar cart: black lacquer, purple velvet, bottles rattling below, bat wings that flap at speed.
  barcart(g, trim, anims) {
    const lacquer = std(0x16141c, { metalness: 0.3, roughness: 0.25, flatShading: false }), velvet = std(0x5a2a8a, { roughness: 0.9 }), silver = std(0xc8ccd8, { metalness: 0.9, roughness: 0.2, flatShading: false });
    mesh(new T.BoxGeometry(1.3, 0.1, 2.2), lacquer, 0, 0.42, 0, g); // lower shelf
    mesh(new T.BoxGeometry(1.36, 0.12, 2.3), lacquer, 0, 0.82, 0, g); // the deck she stands on
    mesh(new T.BoxGeometry(1.2, 0.03, 2.1), velvet, 0, 0.895, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new T.CylinderGeometry(0.04, 0.04, 0.5, 8), silver, sx * 0.6, 0.62, sz * 1.05, g);
    mesh(new T.CylinderGeometry(0.045, 0.05, 1.5, 10), silver, 0, 1.6, 0.66, g).rotation.x = 0.05; // handlebar stem
    const bar = mesh(new T.CylinderGeometry(0.04, 0.04, 0.8, 10), silver, 0, 2.33, 0.62, g); bar.rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) mesh(new T.CylinderGeometry(0.055, 0.055, 0.18, 10), velvet, sx * 0.34, 2.33, 0.62, g).rotation.z = Math.PI / 2; // grips
    const glass = [0x5a2a6a, 0x2a5a3a, 0x8a1a2a, 0x2a2a5a];
    for (let k = 0; k < 4; k++) { mesh(new T.CylinderGeometry(0.08, 0.09, 0.3, 8), std(glass[k], { roughness: 0.15, metalness: 0.1 }), -0.45 + k * 0.3, 0.62, -0.5 + (k % 2) * 0.3, g); }
    const wheels = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = new T.Group(); w.position.set(sx * 0.66, 0.24, sz * 0.85); g.add(w); mesh(new T.CylinderGeometry(0.24, 0.24, 0.1, 14), lacquer, 0, 0, 0, w).rotation.z = Math.PI / 2; mesh(new T.TorusGeometry(0.2, 0.025, 6, 14), velvet, 0, 0, 0, w).rotation.y = Math.PI / 2; wheels.push(w); }
    const wings = [-1, 1].map((sx) => { const piv = new T.Group(); piv.position.set(sx * 0.68, 0.82, -0.2); g.add(piv);
      const shape = new T.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(0.5, 0.5, 1.1, 0.35); shape.lineTo(0.85, 0.1); shape.lineTo(0.95, -0.15); shape.lineTo(0.6, -0.05); shape.lineTo(0.55, -0.3); shape.quadraticCurveTo(0.3, -0.1, 0, 0);
      const wing = mesh(new T.ShapeGeometry(shape), new T.MeshStandardMaterial({ color: 0x241a2e, side: T.DoubleSide, roughness: 0.7 }), 0, 0, 0, piv); wing.rotation.y = sx > 0 ? 0 : Math.PI; return piv; });
    anims.push((t, s) => { wheels.forEach((w) => (w.rotation.x = t * (3 + Math.abs(s.speed || 0) * 0.8))); const f = Math.sin(t * (6 + Math.abs(s.speed || 0) * 0.25)) * (0.25 + (s.boost > 0 ? 0.35 : 0)); wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.25 + f))); });
    return 0.9;
  },
  // Gorrak's rolling keg: a giant barrel on its side, iron hoops, a dripping tap up front and a foam-puffing bung.
  keg(g, trim, anims) {
    const oak = std(0x8a5a2e, { roughness: 0.8 }), oakDark = std(0x5a3a1c), iron = std(0x3a3632, { metalness: 0.6, roughness: 0.4 }), brass = std(0xe8b84a, { metalness: 0.8, roughness: 0.3, flatShading: false });
    const barrel = new T.Mesh(new T.CylinderGeometry(0.78, 0.78, 2.3, 20, 3), oak); barrel.position.y = 0.95; barrel.rotation.x = Math.PI / 2; barrel.castShadow = true; g.add(barrel);
    { const p = barrel.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.1 * Math.cos((y / 1.15) * Math.PI / 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } barrel.geometry.computeVertexNormals(); } // bulge
    for (const z of [-0.95, -0.35, 0.35, 0.95]) mesh(new T.TorusGeometry(0.8 + 0.07 * Math.cos((z / 1.15) * Math.PI / 2), 0.04, 6, 24), iron, 0, 0.95, z, g);
    for (const z of [-1.16, 1.16]) mesh(new T.CircleGeometry(0.74, 20), oakDark, 0, 0.95, z, g).rotation.y = z < 0 ? Math.PI : 0;
    const tap = mesh(new T.CylinderGeometry(0.05, 0.06, 0.32, 8), brass, 0, 0.62, 1.3, g); tap.rotation.x = Math.PI / 2;
    mesh(new T.BoxGeometry(0.06, 0.18, 0.05), brass, 0, 0.74, 1.42, g);
    const drip = mesh(new T.SphereGeometry(0.05, 8, 6), std(0xf2d070, { roughness: 0.2 }), 0, 0.5, 1.44, g);
    mesh(new T.BoxGeometry(0.1, 0.14, 0.08), brass, 0, 1.79, 0.98, g); mesh(new T.TorusGeometry(0.08, 0.022, 6, 14), brass, 0, 1.88, 0.98, g); // the rein ring Gorrak steers by
    const foam = []; for (let k = 0; k < 3; k++) { const f = mesh(new T.SphereGeometry(0.14 - k * 0.03, 10, 8), std(0xfff6e0, { flatShading: false }), 0, 1.45, 1.15, g); f.castShadow = false; foam.push(f); }
    const wheels = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = mesh(new T.CylinderGeometry(0.32, 0.32, 0.2, 12), oakDark, sx * 0.86, 0.32, sz * 0.85, g); w.rotation.z = Math.PI / 2; wheels.push(w); }
    anims.push((t, s) => {
      barrel.rotation.y = 0; wheels.forEach((w) => (w.rotation.x = t * (2 + Math.abs(s.speed || 0) * 0.6)));
      drip.position.y = 0.5 - ((t * 0.8) % 1) * 0.35; drip.visible = ((t * 0.8) % 1) < 0.9;
      foam.forEach((f, k) => { const c = (t * (s.boost > 0 ? 2.2 : 0.9) + k / 3) % 1; f.position.set(Math.sin(t + k) * 0.1, 1.45 + c * 0.7, 1.15 + c * 0.5); /* foam spills off the front, not into the chase camera */ f.scale.setScalar(1 + c * 1.2); f.visible = c < 0.95; });
    });
    return 1.6;
  },
  // Gerald's hot rod: candy-red, chrome blower, side pipes, flames, a fat rear end and fire on every boost.
  hotrod(g, trim, anims) {
    const paint = std(0xb8141e, { metalness: 0.45, roughness: 0.28, flatShading: false }), chrome = std(0xdfe4ea, { metalness: 0.95, roughness: 0.14, flatShading: false });
    const tire = std(0x18181c, { roughness: 0.95 }), dark = std(0x2a2630), leather = std(0x5a2a1a, { roughness: 0.7 });
    mesh(new T.BoxGeometry(1.5, 0.42, 2.7), paint, 0, 0.58, 0, g);
    mesh(new T.BoxGeometry(1.24, 0.3, 1.05), paint, 0, 0.92, 0.8, g);
    const engine = new T.Group(); engine.position.set(0, 1.04, 0.95); engine.scale.set(0.85, 0.7, 0.85); g.add(engine);
    mesh(new T.BoxGeometry(0.72, 0.3, 0.62), chrome, 0, 0.1, 0, engine);
    mesh(new T.BoxGeometry(0.52, 0.22, 0.4), dark, 0, 0.36, 0, engine);
    mesh(new T.BoxGeometry(0.6, 0.06, 0.48), chrome, 0, 0.5, 0, engine);
    for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) { const p = mesh(new T.CylinderGeometry(0.06, 0.07, 0.5, 8), chrome, sx * 0.86, 0.5, 0.55 - k * 0.32, g); p.rotation.z = sx * 0.9; } mesh(new T.CylinderGeometry(0.08, 0.1, 1.6, 10), chrome, sx * 0.9, 0.38, -0.35, g).rotation.x = Math.PI / 2; }
    const flameTex = (() => { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext?.("2d"); if (!x) return null; x.fillStyle = "#b8141e"; x.fillRect(0, 0, 256, 64);
      for (const [col, sc] of [["#ff9a1a", 1], ["#ffe14a", 0.62]]) { x.fillStyle = col; x.beginPath(); x.moveTo(256, 10); for (let k = 0; k < 5; k++) { const y0 = 6 + k * 13; x.quadraticCurveTo(256 - 120 * sc, y0, 256 - (150 + (k % 2) * 60) * sc, y0 + 6); x.quadraticCurveTo(256 - 110 * sc, y0 + 9, 256, y0 + 12); } x.closePath(); x.fill(); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    for (const sx of [-1, 1]) { const d = mesh(new T.PlaneGeometry(1.5, 0.36), new T.MeshStandardMaterial({ map: flameTex, color: flameTex ? 0xffffff : 0xff8a1a, roughness: 0.3, metalness: 0.3 }), sx * 0.752, 0.6, 0.45, g); d.rotation.y = sx * Math.PI / 2; if (sx < 0) d.scale.x = -1; }
    mesh(new T.BoxGeometry(1.1, 0.55, 0.14), leather, 0, 1.0, -0.5, g);
    mesh(new T.BoxGeometry(1.6, 0.07, 0.42), paint, 0, 1.2, -1.3, g);
    for (const sx of [-1, 1]) mesh(new T.BoxGeometry(0.07, 0.4, 0.12), chrome, sx * 0.5, 0.98, -1.25, g);
    mesh(new T.BoxGeometry(1.3, 0.14, 0.1), chrome, 0, 0.48, 1.36, g);
    for (const sx of [-1, 1]) mesh(new T.SphereGeometry(0.11, 10, 8), new T.MeshBasicMaterial({ color: 0xfff2c0 }), sx * 0.5, 0.74, 1.36, g);
    const wheels = [];
    for (const [x, z, r, w] of [[-0.86, 0.95, 0.3, 0.24], [0.86, 0.95, 0.3, 0.24], [-0.9, -0.85, 0.46, 0.42], [0.9, -0.85, 0.46, 0.42]]) {
      const wh = new T.Group(); wh.position.set(x, r, z); g.add(wh);
      mesh(new T.CylinderGeometry(r, r, w, 18), tire, 0, 0, 0, wh).rotation.z = Math.PI / 2;
      mesh(new T.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 12), chrome, 0, 0, 0, wh).rotation.z = Math.PI / 2;
      wheels.push(wh);
    }
    const fire = []; for (const sx of [-1, 1]) { const f = mesh(new T.ConeGeometry(0.16, 0.9, 10, 1, true), new T.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), sx * 0.9, 0.38, -1.55, g); f.rotation.x = -Math.PI / 2; f.castShadow = false; fire.push(f); }
    anims.push((t, s) => {
      wheels.forEach((w) => (w.rotation.x = t * (3 + Math.abs(s.speed || 0) * 0.7)));
      engine.position.y = 1.04 + Math.sin(t * 46) * 0.012;
      const b = s.boost > 0 ? 1.6 + Math.sin(t * 40) * 0.3 : 0.35 + Math.sin(t * 23) * 0.08;
      fire.forEach((f) => { f.scale.set(1, b, 1); f.position.z = -1.55 - b * 0.3; });
    });
    return 0.78;
  },
  spellbook(g, trim, anims) {
    const cover = std(0x7a1d24), pageM = std(0xf4ead4, { flatShading: false }), rune = new T.MeshBasicMaterial({ color: 0x8fe8ff });
    const halves = [];
    for (const s of [-1, 1]) {
      const half = new T.Group(); half.position.y = 0.32; half.rotation.z = s * 0.18; g.add(half);
      mesh(new T.BoxGeometry(1.1, 0.06, 1.7), cover, s * 0.58, 0, 0, half);
      mesh(new T.BoxGeometry(1.0, 0.16, 1.58), pageM, s * 0.54, 0.1, 0, half);
      for (let k = 0; k < 3; k++) mesh(new T.BoxGeometry(0.5, 0.01, 0.06), rune, s * 0.55, 0.19, -0.4 + k * 0.4, half);
      halves.push(half);
    }
    mesh(new T.CylinderGeometry(0.08, 0.08, 1.7, 8), trim, 0, 0.3, 0, g).rotation.x = Math.PI / 2;
    anims.push((t) => halves.forEach((h, i) => (h.rotation.z = (i ? 1 : -1) * (0.18 + Math.sin(t * 3) * 0.05))));
    return 0.48;
  },
  cauldron(g, trim, anims) {
    const iron = std(0x2a2826, { metalness: 0.5, roughness: 0.5, flatShading: false });
    const prof = [[0.55, 0], [0.95, 0.25], [1.05, 0.55], [0.95, 0.8], [0.88, 0.82]].map(([r, y]) => new T.Vector2(r, y));
    const pot = mesh(new T.LatheGeometry(prof, 24), iron, 0, 0.1, 0, g); pot.material.side = T.DoubleSide;
    const rim = mesh(new T.TorusGeometry(0.9, 0.07, 8, 24), trim, 0, 0.92, 0, g); rim.rotation.x = Math.PI / 2;
    const brew = mesh(new T.CircleGeometry(0.88, 24), new T.MeshStandardMaterial({ color: 0x6aff7a, emissive: 0x2a9a3a, emissiveIntensity: 0.7 }), 0, 0.78, 0, g); brew.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; mesh(new T.CylinderGeometry(0.07, 0.1, 0.25, 6), iron, Math.cos(a) * 0.55, 0.05, Math.sin(a) * 0.55, g); }
    const bub = []; for (let i = 0; i < 5; i++) bub.push(mesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshStandardMaterial({ color: 0xaaffaa, emissive: 0x3a8a3a }), 0, 0, 0, g));
    anims.push((t) => bub.forEach((b, i) => { const k = (t * 0.8 + i / 5) % 1; b.position.set(Math.sin(i * 2.1) * 0.5, 0.8 + k * 0.25, Math.cos(i * 1.7) * 0.5); b.scale.setScalar(1 - k); }));
    return 0.62;
  },
  teacup(g, trim, anims) {
    const china = new T.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.25, side: T.DoubleSide, map: canvasTex(256, 64, (x, w, h) => { x.fillStyle = "#f8f6f0"; x.fillRect(0, 0, w, h); x.strokeStyle = "#3a6ac2"; x.lineWidth = 3; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 32 + 16, 32, 10, 0, 7); x.stroke(); } }) });
    mesh(new T.CylinderGeometry(1.3, 1.1, 0.08, 32), china, 0, 0.08, 0, g);
    const prof = [[0.45, 0], [0.75, 0.15], [0.92, 0.5], [0.98, 0.72]].map(([r, y]) => new T.Vector2(r, y));
    mesh(new T.LatheGeometry(prof, 28), china, 0, 0.12, 0, g);
    const handle = mesh(new T.TorusGeometry(0.25, 0.06, 8, 16, Math.PI * 1.3), china, 1.05, 0.5, 0, g); handle.rotation.z = -Math.PI * 0.65;
    mesh(new T.CircleGeometry(0.9, 24), new T.MeshStandardMaterial({ color: 0x9a5a2a, roughness: 0.2 }), 0, 0.72, 0, g).rotation.x = -Math.PI / 2;
    mesh(new T.TorusGeometry(0.97, 0.03, 6, 28), trim, 0, 0.84, 0, g).rotation.x = Math.PI / 2;
    return 0.6;
  },
  kart(g, trim, anims) {
    const wood = std(0x8a5530), plank = std(0x6b4020), iron = std(0x4a4440, { metalness: 0.6 });
    mesh(new T.BoxGeometry(1.4, 0.35, 2.2), wood, 0, 0.45, 0, g);
    for (let k = 0; k < 4; k++) mesh(new T.BoxGeometry(1.45, 0.06, 0.05), plank, 0, 0.62, -0.9 + k * 0.6, g);
    const wheels = [];
    [[-0.78, 0.7, 0.3], [0.78, 0.7, 0.26], [-0.78, -0.7, 0.34], [0.78, -0.7, 0.3]].forEach(([x, z, r]) => { const w = mesh(new T.CylinderGeometry(r, r, 0.14, 10), iron, x, r, z, g); w.rotation.z = Math.PI / 2; wheels.push(w); });
    for (let k = 0; k < 4; k++) { const sp = mesh(new T.ConeGeometry(0.07, 0.3, 5), iron, -0.45 + k * 0.3, 0.45, 1.25, g); sp.rotation.x = Math.PI / 2; }
    mesh(new T.CylinderGeometry(0.03, 0.03, 1.4, 5), plank, -0.55, 1.2, -0.9, g);
    const flag = mesh(new T.PlaneGeometry(0.6, 0.38), new T.MeshStandardMaterial({ color: 0xc4342a, side: T.DoubleSide }), -0.27, 1.7, -0.9, g);
    const pipe = mesh(new T.CylinderGeometry(0.08, 0.1, 0.5, 8), iron, 0.5, 0.7, -1.15, g); pipe.rotation.x = -0.6;
    anims.push((t, s) => { wheels.forEach((w) => (w.rotation.x = t * (2 + Math.abs(s.speed || 0) * 0.6))); flag.rotation.y = Math.sin(t * 7) * 0.4; });
    return 0.66;
  },
  moth(g, trim, anims) {
    const fuzz = std(0xe8e0c8, { flatShading: false, roughness: 1 });
    const body = mesh(new T.CapsuleGeometry(0.32, 1.3, 6, 12), fuzz, 0, 0.4, 0, g); body.rotation.x = Math.PI / 2;
    const wingTex = canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "#d8e8ff"); gr.addColorStop(1, "#7a9ad8"); x.fillStyle = gr; x.beginPath(); x.ellipse(64, 64, 62, 46, 0, 0, 7); x.fill(); x.fillStyle = "#2a3a6a"; x.beginPath(); x.arc(70, 58, 14, 0, 7); x.fill(); x.fillStyle = "#ffe27a"; x.beginPath(); x.arc(70, 58, 6, 0, 7); x.fill(); });
    const wingM = new T.MeshStandardMaterial({ map: wingTex, transparent: true, side: T.DoubleSide, roughness: 0.8 }), wings = [];
    for (const s of [-1, 1]) for (const z of [0.25, -0.45]) { const pivot = new T.Group(); pivot.position.set(s * 0.25, 0.45, z); g.add(pivot); const w = new T.Mesh(new T.PlaneGeometry(1.7, 1.1), wingM); w.rotation.x = -Math.PI / 2; w.position.x = s * 0.85; pivot.add(w); pivot.userData.s = s; wings.push(pivot); }
    for (const s of [-1, 1]) { const ant = mesh(new T.CylinderGeometry(0.02, 0.03, 0.8, 5), std(0x8a7a5a), s * 0.18, 0.75, 1.1, g); ant.rotation.set(0.8, 0, s * -0.4); }
    anims.push((t) => wings.forEach((p, i) => (p.rotation.z = p.userData.s * (Math.sin(t * 9 + (i % 2) * 0.6) * 0.45))));
    return 0.72;
  },
  bubble(g, trim, anims) {
    const film = new T.MeshStandardMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0.3, depthWrite: false, side: T.DoubleSide });
    const ball = mesh(new T.SphereGeometry(1.7, 32, 20), film, 0, 1.55, 0, g); ball.castShadow = false;
    const sheen = mesh(new T.TorusGeometry(1.7, 0.025, 6, 48), new T.MeshBasicMaterial({ color: 0xff9ae8, transparent: true, opacity: 0.4 }), 0, 1.55, 0, g);
    const small = []; for (let i = 0; i < 4; i++) small.push(mesh(new T.SphereGeometry(0.12 + i * 0.03, 12, 8), film, 0, 0, 0, g));
    anims.push((t) => { ball.scale.set(1 + Math.sin(t * 3) * 0.03, 1 - Math.sin(t * 3) * 0.03, 1); sheen.rotation.set(t * 0.7, t, 0); small.forEach((b, i) => { const a = t * 1.2 + i * 1.6; b.position.set(Math.cos(a) * 1.75, 0.6 + Math.sin(t * 2 + i) * 0.3, Math.sin(a) * 1.75); }); });
    return 0.4; // inside the bubble
  },
  hoard(g, trim, anims) {
    const goldM = std(0xe8b030, { metalness: 0.55, roughness: 0.5, flatShading: false });
    mesh(new T.CylinderGeometry(1.15, 1.2, 0.14, 28), std(0x6b4020), 0, 0.22, 0, g);
    const pile = new T.InstancedMesh(new T.CylinderGeometry(0.13, 0.13, 0.03, 10), goldM, 90), d = new T.Object3D();
    for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90) * 1.0, h = (1 - r) * 0.35; d.position.set(Math.cos(a) * r, 0.31 + h + (i % 3) * 0.02, Math.sin(a) * r); d.rotation.set((i % 5) * 0.3, 0, (i % 7) * 0.2); d.updateMatrix(); pile.setMatrixAt(i, d.matrix); }
    g.add(pile);
    for (const [x, z, c] of [[0.5, 0.3, 0xff3a5a], [-0.4, -0.5, 0x3ab0ff], [-0.6, 0.4, 0x3aff7a]]) mesh(new T.OctahedronGeometry(0.11), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4 }), x, 0.45, z, g);
    return 0.66;
  },
  egg(g, trim, anims) {
    const shellM = new T.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.6, side: T.DoubleSide, map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = "#f2e6c8"; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${150 + Math.random() * 60},${50 + Math.random() * 40},30,.5)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 0, 7); x.fill(); } }) });
    const geo = new T.SphereGeometry(1.05, 24, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) if (pa.getY(i) > -0.25) { const a = Math.atan2(pa.getZ(i), pa.getX(i)); pa.setY(i, pa.getY(i) + (Math.abs(Math.sin(a * 6)) - 0.5) * 0.25); }
    geo.computeVertexNormals();
    const shell = mesh(geo, shellM, 0, 0.95, 0, g); shell.scale.set(1, 1.15, 1.25);
    const ember = mesh(new T.CircleGeometry(0.7, 20), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.35 }), 0, 0.42, 0, g); ember.rotation.x = -Math.PI / 2;
    anims.push((t) => (ember.material.opacity = 0.25 + Math.sin(t * 5) * 0.1));
    return 0.5;
  },
  skillet(g, trim, anims) {
    const iron = std(0x2b2826, { metalness: 0.6, roughness: 0.5 });
    mesh(new T.CylinderGeometry(1.15, 1.0, 0.16, 32), iron, 0, 0.26, 0, g);
    const rim = mesh(new T.TorusGeometry(1.12, 0.09, 8, 36), iron, 0, 0.38, 0, g); rim.rotation.x = Math.PI / 2;
    mesh(new T.BoxGeometry(0.28, 0.1, 1.6), iron, 0, 0.36, -1.85, g);
    mesh(new T.TorusGeometry(0.14, 0.04, 6, 12), trim, 0, 0.36, -2.6, g).rotation.x = Math.PI / 2;
    const coal = new T.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff4a0a, emissiveIntensity: 1.4, flatShading: true }), coals = [];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, c = mesh(new T.DodecahedronGeometry(0.16 + (i % 3) * 0.04, 0), coal, Math.cos(a) * 0.6 * ((i % 3) / 3 + 0.4), 0.38, Math.sin(a) * 0.6 * ((i % 3) / 3 + 0.4), g); coals.push(c); }
    anims.push((t) => coals.forEach((c, i) => (c.material.emissiveIntensity = 1.1 + Math.sin(t * 6 + i) * 0.4)));
    return 0.46;
  },
  shell(g, trim, anims) {
    const half = () => { const geo = new T.SphereGeometry(1.3, 48, 10, 0, Math.PI * 2, 0, Math.PI / 2), pa = geo.attributes.position; // full 360° shell
      for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), z = pa.getZ(k), a = Math.atan2(x, z), r = 1 + Math.cos(a * 22) * 0.05; pa.setXYZ(k, x * r, pa.getY(k) * 0.32, z * r); }
      geo.computeVertexNormals(); return geo; };
    const shellM = std(0xd8807a, { flatShading: false, roughness: 0.65, side: T.DoubleSide }), inner = std(0xc8968a, { flatShading: false, roughness: 0.8, side: T.DoubleSide });
    const bowl = mesh(half(), shellM, 0, 0.42, 0.25, g); bowl.scale.y = -1; bowl.rotation.y = Math.PI;
    const lining = mesh(half(), inner, 0, 0.44, 0.25, g); lining.scale.set(0.96, -0.9, 0.96); lining.rotation.y = Math.PI;
    const hinge = new T.Group(); hinge.position.set(0, 0.42, -0.9); g.add(hinge);
    const top = mesh(half(), shellM, 0, 0, 1.15, hinge); top.rotation.y = Math.PI;
    anims.push((t) => (hinge.rotation.x = -1.05 + Math.sin(t * 1.4) * 0.08));
    mesh(new T.SphereGeometry(0.2, 18, 14), std(0xfff8f0, { metalness: 0.3, roughness: 0.12, flatShading: false }), 0, 0.42, 0.95, g);
    return 0.42;
  },
  cloud(g, trim, anims) {
    const puff = std(0xf6fbff, { flatShading: false, roughness: 1, emissive: 0x6a7a90, emissiveIntensity: 0.25 }), puffs = [];
    [[0, 0, 0, 0.75], [0.7, -0.05, 0.3, 0.55], [-0.7, -0.05, 0.3, 0.55], [0.5, 0, -0.65, 0.6], [-0.5, 0, -0.65, 0.6], [0, -0.05, 0.85, 0.5], [0, 0.05, -1.25, 0.45]].forEach(([x, y, z, r]) => { const m = mesh(new T.SphereGeometry(r, 18, 12), puff, x, 0.3 + y, z, g); m.scale.y = 0.55; puffs.push(m); });
    anims.push((t) => puffs.forEach((p, i) => p.scale.set(1 + Math.sin(t * 2 + i) * 0.05, 0.55 + Math.sin(t * 2.6 + i) * 0.04, 1)));
    return 0.58;
  },
  minecart(g, trim, anims) {
    const wood = std(0x7a4a26), iron = std(0x3a3532, { metalness: 0.6, roughness: 0.5 });
    mesh(new T.BoxGeometry(1.5, 0.1, 2.2), wood, 0, 0.42, 0, g);
    for (const [w, d, x, z] of [[0.1, 2.2, -0.75, 0], [0.1, 2.2, 0.75, 0], [1.5, 0.1, 0, 1.1], [1.5, 0.1, 0, -1.1]]) mesh(new T.BoxGeometry(w, 0.55, d), wood, x, 0.7, z, g);
    for (const z of [-0.8, 0.8]) mesh(new T.BoxGeometry(1.62, 0.6, 0.08), iron, 0, 0.7, z, g);
    const wheels = [];
    for (const x of [-0.82, 0.82]) for (const z of [-0.7, 0.7]) { const w = mesh(new T.CylinderGeometry(0.26, 0.26, 0.1, 14), iron, x, 0.26, z, g); w.rotation.z = Math.PI / 2; wheels.push(w); }
    const ore = std(0xffcc3d, { metalness: 0.8, roughness: 0.3 });
    for (let i = 0; i < 5; i++) mesh(new T.DodecahedronGeometry(0.14, 0), ore, -0.45 + i * 0.22, 0.56, -0.85, g);
    anims.push((t, s) => wheels.forEach((w) => (w.rotation.x = t * (2 + Math.abs(s.speed || 0) * 0.6))));
    return 0.47;
  },
  sled(g, trim, anims) {
    const wood = std(0x9a6232), steel = std(0xd8e8f0, { metalness: 0.8, roughness: 0.25, flatShading: false });
    for (let i = 0; i < 6; i++) mesh(new T.BoxGeometry(1.25, 0.08, 0.32), wood, 0, 0.5, -1.0 + i * 0.4, g);
    for (const x of [-0.55, 0.55]) {
      const pts = [new T.Vector3(x, 0.22, -1.3), new T.Vector3(x, 0.2, 0.6), new T.Vector3(x, 0.32, 1.25), new T.Vector3(x, 0.72, 1.4), new T.Vector3(x, 0.7, 1.05)];
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, 0.05, 8), steel, 0, 0, 0, g);
      for (const z of [-0.8, 0.2]) mesh(new T.BoxGeometry(0.06, 0.28, 0.06), steel, x, 0.36, z, g);
    }
    mesh(new T.TorusGeometry(0.4, 0.035, 6, 16, Math.PI), std(0xc4342a), 0, 0.7, 1.05, g).rotation.x = -0.3;
    return 0.56;
  },
  coil(g, trim, anims) {
    const copper = std(0xb8682e, { metalness: 0.45, roughness: 0.55, flatShading: false });
    const board = mesh(new T.BoxGeometry(1.5, 0.14, 2.8), copper, 0, 0.3, 0, g);
    board.geometry = new T.CapsuleGeometry(0.75, 1.3, 6, 16); board.rotation.x = Math.PI / 2; board.scale.set(1, 1, 0.18);
    const bolt = new T.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.55 }), arcs = [];
    for (const x of [-0.55, 0.55]) {
      mesh(new T.CylinderGeometry(0.08, 0.12, 0.9, 10), copper, x, 0.8, -0.9, g);
      for (let k = 0; k < 4; k++) mesh(new T.TorusGeometry(0.14, 0.03, 6, 14), copper, x, 0.5 + k * 0.17, -0.9, g).rotation.x = Math.PI / 2;
      mesh(new T.SphereGeometry(0.12, 12, 10), std(0xe8e0c0, { emissive: 0x8a7a30, emissiveIntensity: 0.35 }), x, 1.3, -0.9, g);
    }
    for (let k = 0; k < 4; k++) { const a = mesh(new T.BoxGeometry(1.1 / 4 + 0.05, 0.02, 0.02), bolt, -0.41 + k * 0.275, 1.3 + (k % 2 ? 0.08 : -0.08), -0.9, g); a.rotation.z = k % 2 ? 0.3 : -0.3; arcs.push(a); }
    anims.push((t) => { const on = Math.sin(t * 31) > 0.55 && Math.sin(t * 7) > 0; arcs.forEach((a) => (a.visible = on)); });
    return 0.4;
  },
  leaf(g, trim, anims) {
    const sh = new T.Shape(); sh.moveTo(0, -1.6); sh.quadraticCurveTo(1.25, -0.4, 0, 1.8); sh.quadraticCurveTo(-1.25, -0.4, 0, -1.6);
    const geo = new T.ShapeGeometry(sh, 16); geo.rotateX(-Math.PI / 2);
    const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, x * x * 0.12 + Math.max(0, -z - 1.0) * 0.35); }
    geo.computeVertexNormals();
    mesh(geo, std(0x5cbf3a, { side: T.DoubleSide, flatShading: false, roughness: 0.6 }), 0, 0.3, 0, g);
    mesh(new T.BoxGeometry(0.06, 0.05, 3.2), std(0x3a8a2a), 0, 0.33, 0.1, g);
    mesh(new T.SphereGeometry(0.12, 12, 10), std(0xbff3ff, { transparent: true, opacity: 0.7, flatShading: false, roughness: 0.05 }), 0.45, 0.4, 0.6, g);
    return 0.36;
  },
  moon(g, trim, anims) {
    const r1 = 1.35, r2 = 1.12, d = 0.58, ix = (d * d + r1 * r1 - r2 * r2) / (2 * d), a0 = Math.acos(ix / r1), b0 = Math.atan2(Math.sqrt(r1 * r1 - ix * ix), ix - d);
    const sh = new T.Shape(), N = 40;
    for (let k = 0; k <= N; k++) { const a = a0 + (k / N) * (Math.PI * 2 - 2 * a0); k ? sh.lineTo(Math.cos(a) * r1, Math.sin(a) * r1) : sh.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); }
    for (let k = 0; k <= N; k++) { const a = Math.PI * 2 - b0 - (k / N) * (Math.PI * 2 - 2 * b0); sh.lineTo(d + Math.cos(a) * r2, Math.sin(a) * r2); }
    const geo = new T.ExtrudeGeometry(sh, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 24 });
    geo.translate(0.98, 0, 0); geo.rotateX(-Math.PI / 2); geo.rotateY(-Math.PI / 2);
    const moonM = new T.MeshStandardMaterial({ color: 0xf2e2a8, emissive: 0x8a7030, emissiveIntensity: 0.22, roughness: 0.8 });
    mesh(geo, moonM, 0, 0.12, 0, g);
    for (const [x, z, r] of [[0.15, 0.05, 0.12], [-0.25, 0.25, 0.08], [0.35, 0.55, 0.07], [-0.3, -0.35, 0.09]]) { const c = mesh(new T.CircleGeometry(r, 14), std(0xe0c890), x, 0.57, z, g); c.rotation.x = -Math.PI / 2; }
    const stars = [];
    for (let k = 0; k < 5; k++) stars.push(mesh(new T.OctahedronGeometry(0.08), new T.MeshBasicMaterial({ color: 0xfff6c0 }), 0, 0, 0, g));
    anims.push((t) => stars.forEach((st, k) => { const a = t * 0.8 + k * 1.26; st.position.set(Math.cos(a) * 1.6, 0.6 + Math.sin(t * 2 + k) * 0.2, Math.sin(a) * 1.6); st.rotation.y = t * 3; }));
    return 0.56;
  },
};
function buildMount(id, trimColor, elColor, anims, u) {
  const g = new T.Group(); g.name = "Mount · " + id;
  const trim = std(trimColor, { metalness: 0.7, roughness: 0.35, flatShading: false });
  const wood = std(0x8a5530), woodDark = std(0x5a341a);
  let top = 0.36;
  if (SIGNATURE[id]) {
    top = SIGNATURE[id](g, trim, anims);
  } else if (id === "shield") {
    const face = canvasTex(256, 256, (x, w) => {
      x.fillStyle = "#8a5530"; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? "#7a4a28" : "#94603a"; x.fillRect(i * 29, 0, 27, w); }
      x.strokeStyle = "#" + new T.Color(elColor).getHexString(); x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 84, 0, Math.PI * 2); x.stroke();
      x.font = "bold 34px serif"; x.fillStyle = x.strokeStyle; x.textAlign = "center"; x.textBaseline = "middle";
      "ᚱᚨᛚᛚᚤ✦ᛞ✦".split("").forEach((c, i) => { const a = (i / 8) * Math.PI * 2; x.save(); x.translate(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); x.rotate(a + Math.PI / 2); x.fillStyle = "#fff6d0"; x.fillText(c, 0, 0); x.restore(); });
    });
    const disc = mesh(new T.CylinderGeometry(1.22, 1.12, 0.14, 40), [std(0x6b3f20), std(0xffffff, { map: face, flatShading: false }), std(0x6b3f20)], 0, 0.28, 0, g);
    disc.scale.z = 1.08;
    const rim = mesh(new T.TorusGeometry(1.22, 0.07, 10, 48), trim, 0, 0.35, 0, g); rim.rotation.x = Math.PI / 2; rim.scale.y = 1.08;
    mesh(new T.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), trim, 0, 0.35, 0, g).scale.y = 0.5;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mesh(new T.SphereGeometry(0.06, 8, 6), trim, Math.cos(a) * 1.05, 0.36, Math.sin(a) * 1.12, g); }
    top = 0.38;
  } else if (id === "broom") {
    const handle = mesh(new T.CylinderGeometry(0.075, 0.06, 3.3, 10), wood, 0, 0.5, 0.15, g); handle.rotation.x = Math.PI / 2;
    const straw = std(0xe0b35a), straw2 = std(0xc8913a);
    const bristle = new T.Group(); bristle.position.set(0, 0.5, -1.55); g.add(bristle);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = 0.08 + (i % 3) * 0.08, s = mesh(new T.CylinderGeometry(0.035, 0.012, 1.15, 5), i % 2 ? straw : straw2, Math.cos(a) * r, Math.sin(a) * r, -0.5, bristle); s.rotation.set(Math.PI / 2 + Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25); }
    for (const z of [0.02, -0.18]) { const band = mesh(new T.TorusGeometry(0.15, 0.04, 8, 16), trim, 0, 0, z, bristle); band.rotation.x = 0; }
    mesh(new T.SphereGeometry(0.1, 10, 8), trim, 0, 0.5, 1.8, g);
    for (const z of [0.55, -0.15]) { const step = mesh(new T.BoxGeometry(0.7, 0.05, 0.28), woodDark, 0, 0.58, z, g); step.castShadow = true; }
    anims.push((t, s) => { bristle.rotation.z = Math.sin(t * 8) * 0.06 * (s.speed > 5 ? 1 : 0.3); });
    top = 0.62;
  } else if (id === "surfshield") {
    const sh = new T.Shape();
    sh.moveTo(0, 1.75); sh.quadraticCurveTo(0.95, 1.25, 0.95, 0.2); sh.quadraticCurveTo(0.9, -0.9, 0, -1.55); sh.quadraticCurveTo(-0.9, -0.9, -0.95, 0.2); sh.quadraticCurveTo(-0.95, 1.25, 0, 1.75);
    const paint = canvasTex(256, 256, (x, w) => {
      x.fillStyle = "#" + new T.Color(elColor).multiplyScalar(0.75).getHexString(); x.fillRect(0, 0, w, w);
      x.fillStyle = "#f4e6c4"; x.beginPath(); x.moveTo(0, 150); x.lineTo(128, 70); x.lineTo(256, 150); x.lineTo(256, 190); x.lineTo(128, 110); x.lineTo(0, 190); x.fill();
      x.fillStyle = "#2a1a10"; x.beginPath(); x.arc(128, 200, 22, 0, Math.PI * 2); x.fill();
    });
    const geo = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 18 });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 1) / 2, (uv.getY(i) + 1.6) / 3.4);
    const board = mesh(geo, [std(0xffffff, { map: paint, flatShading: false }), trim], 0, 0.28, 0, g); board.rotation.x = -Math.PI / 2;
    top = 0.44;
  } else {
    const weave = canvasTex(256, 384, (x, w, h) => {
      x.fillStyle = "#7a1f2a"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#e9b84a"; x.fillRect(10, 10, w - 20, 14); x.fillRect(10, h - 24, w - 20, 14); x.fillRect(10, 10, 14, h - 20); x.fillRect(w - 24, 10, 14, h - 20);
      x.fillStyle = "#24305e";
      for (let j = 0; j < 4; j++) { x.save(); x.translate(w / 2, 70 + j * 82); x.rotate(Math.PI / 4); x.fillRect(-32, -32, 64, 64); x.fillStyle = "#e9b84a"; x.fillRect(-14, -14, 28, 28); x.fillStyle = "#24305e"; x.restore(); }
      for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
    const geo = new T.PlaneGeometry(1.9, 2.9, 8, 16); geo.rotateX(-Math.PI / 2);
    const carpet = mesh(geo, std(0xffffff, { map: weave, side: T.DoubleSide, flatShading: false, roughness: 0.95 }), 0, 0.32, 0, g);
    carpet.receiveShadow = true;
    const base = Float32Array.from(geo.attributes.position.array), tassel = std(0xe9b84a);
    for (const end of [-1, 1]) for (let i = 0; i < 9; i++) {
      const f = mesh(new T.CylinderGeometry(0.022, 0.012, 0.32, 5), tassel, -0.8 + i * 0.2, 0.32, end * 1.61, g);
      f.rotation.x = (end * Math.PI) / 2; f.name = "Carpet fringe laid flat";
    }
    anims.push((t, s) => {
      const p = geo.attributes.position, amp = 0.05 + Math.min(1, Math.abs(s.speed || 0) / 30) * 0.06;
      for (let i = 0; i < p.count; i++) { const z = base[i * 3 + 2], x = base[i * 3]; p.setY(i, Math.sin(z * 2.4 - t * 7) * amp * Math.sin(Math.PI * (z / 2.9 + 0.5)) + Math.sin(x * 3 + t * 3) * 0.015); }
      p.needsUpdate = true;
    });
    u.carpet = carpet;
    top = 0.4;
  }
  const hover = mesh(new T.PlaneGeometry(2.8, 2.8), additive(elColor, 0.55), 0, 0.05, 0, g); hover.rotation.x = -Math.PI / 2; hover.castShadow = false;
  anims.push((t, s) => { hover.material.opacity = 0.35 + Math.sin(t * 4) * 0.1 + (s.boost > 0 ? 0.3 : 0); hover.scale.setScalar(1 + Math.sin(t * 3) * 0.04); });
  return { group: g, top };
}

// ---------- cosmetics ----------
function buildHat(id, metal, y) {
  const g = new T.Group(); g.position.y = y; g.name = "Hat · " + id;
  if (id === "crown") {
    mesh(new T.CylinderGeometry(0.3, 0.3, 0.16, 20, 1, true), metal, 0, 0.05, 0, g).material.side = T.DoubleSide;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, p = mesh(new T.ConeGeometry(0.075, 0.2, 6), metal, Math.cos(a) * 0.29, 0.22, Math.sin(a) * 0.29, g); mesh(new T.OctahedronGeometry(0.04), basic([0xff4a5a, 0x4ad0ff, 0x6aff7a][i % 3]), 0, -0.1, 0.02, p); }
    g.rotation.z = 0.12;
  } else if (id === "wizard") {
    const felt = std(0x46307a), star = basic(0xffe46a);
    mesh(new T.CylinderGeometry(0.58, 0.6, 0.05, 24), felt, 0, 0, 0, g);
    mesh(new T.CylinderGeometry(0.32, 0.34, 0.1, 20), metal, 0, 0.06, 0, g);
    const c1 = mesh(new T.ConeGeometry(0.33, 0.6, 18, 1, true), felt, 0, 0.36, 0, g);
    const c2 = mesh(new T.ConeGeometry(0.16, 0.42, 14), felt, 0.08, 0.78, -0.04, g); c2.rotation.z = -0.5;
    mesh(new T.OctahedronGeometry(0.07), star, 0.18, 0.4, 0.25, g);
    mesh(new T.OctahedronGeometry(0.045), star, -0.2, 0.25, 0.2, g);
    c1.material.side = T.DoubleSide; g.userData.tip = c2;
  } else if (id === "horns") {
    const bone = std(0xf0e2c0, { flatShading: false, roughness: 0.6 });
    for (const s of [-1, 1]) {
      const a = new T.Group(); a.position.set(s * 0.26, 0, 0); a.rotation.z = s * -0.45; g.add(a);
      mesh(new T.CylinderGeometry(0.035, 0.05, 0.5, 8), bone, 0, 0.25, 0, a);
      const t1 = mesh(new T.CylinderGeometry(0.025, 0.035, 0.26, 7), bone, s * 0.08, 0.36, 0, a); t1.rotation.z = s * -0.8;
      const t2 = mesh(new T.CylinderGeometry(0.02, 0.03, 0.2, 7), bone, -s * 0.05, 0.48, 0, a); t2.rotation.z = s * 0.6;
      mesh(new T.TorusGeometry(0.055, 0.018, 6, 12), metal, 0, 0.08, 0, a).rotation.x = Math.PI / 2;
    }
  } else if (id === "victory") {
    const goldM = std(0xffcc3d, { metalness: 0.85, roughness: 0.25, flatShading: false, emissive: 0x6a4a08, emissiveIntensity: 0.4 });
    mesh(new T.TorusGeometry(0.32, 0.05, 8, 28), goldM, 0, 0.04, 0, g).rotation.x = Math.PI / 2;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, leaf = mesh(new T.SphereGeometry(0.09, 8, 6), goldM, Math.cos(a) * 0.33, 0.1, Math.sin(a) * 0.33, g); leaf.scale.set(0.5, 1.4, 0.3); leaf.rotation.set(0, -a, (i % 2 ? 1 : -1) * 0.5); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, p = mesh(new T.ConeGeometry(0.07, 0.32, 6), goldM, Math.cos(a) * 0.3, 0.28, Math.sin(a) * 0.3, g); mesh(new T.SphereGeometry(0.04, 8, 6), basic(0xfff6c0), 0, 0.17, 0, p); }
    mesh(new T.OctahedronGeometry(0.11), new T.MeshStandardMaterial({ color: 0xff2a4a, emissive: 0xa0102a, emissiveIntensity: 1, metalness: 0.3, roughness: 0.1 }), 0, 0.16, 0.33, g);
    g.userData.spin = 0.4;
  } else if (id === "flower") {
    mesh(new T.TorusGeometry(0.32, 0.035, 6, 24), std(0x3f8a2a), 0, 0.03, 0, g).rotation.x = Math.PI / 2;
    [0xff8fb8, 0xffd84a, 0xb8a0ff, 0xff8f5a, 0x8fd8ff, 0xffffff].forEach((c, i) => { const a = (i / 6) * Math.PI * 2, f = new T.Group(); f.position.set(Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.32); g.add(f); for (let k = 0; k < 5; k++) { const pa = (k / 5) * Math.PI * 2, p = mesh(new T.SphereGeometry(0.05, 8, 6), std(c, { flatShading: false }), Math.cos(pa) * 0.06, 0, Math.sin(pa) * 0.06, f); p.scale.set(1, 0.4, 1); } mesh(new T.SphereGeometry(0.035, 8, 6), std(0xffe066), 0, 0.02, 0, f); });
  } else if (id === "mushroom") {
    const cap = mesh(new T.SphereGeometry(0.48, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xd8342a, { flatShading: false, roughness: 0.5 }), 0, 0, 0, g); cap.scale.y = 0.62;
    for (let i = 0; i < 7; i++) { const a = i * 2.1, el = 0.35 + (i % 3) * 0.3, sp = mesh(new T.SphereGeometry(0.06, 8, 6), std(0xfff6e8, { flatShading: false }), Math.cos(a) * Math.cos(el) * 0.47, Math.sin(el) * 0.3, Math.sin(a) * Math.cos(el) * 0.47, g); sp.scale.set(1, 0.4, 1); }
  } else if (id === "jester") {
    const cols = [0x6a3fb0, 0xe9b84a, 0xc4342a];
    mesh(new T.CylinderGeometry(0.34, 0.36, 0.14, 18), std(0x6a3fb0), 0, 0.04, 0, g);
    cols.forEach((c, i) => { const a = -0.9 + i * 0.9, horn = new T.Group(); horn.rotation.z = a; horn.position.y = 0.08; g.add(horn); const cone = mesh(new T.ConeGeometry(0.12, 0.55, 10), std(c), 0, 0.3, 0, horn); cone.rotation.z = a * 0.6; mesh(new T.SphereGeometry(0.06, 10, 8), metal, Math.sin(-a * 0.6) * 0.28 + 0, 0.56, 0, horn); });
  } else if (id === "tophat") {
    const felt = std(0x1e1a24, { flatShading: false, roughness: 0.7 });
    mesh(new T.CylinderGeometry(0.5, 0.5, 0.04, 24), felt, 0, 0, 0, g);
    mesh(new T.CylinderGeometry(0.28, 0.3, 0.5, 22), felt, 0, 0.27, 0, g);
    mesh(new T.CylinderGeometry(0.305, 0.305, 0.09, 22), metal, 0, 0.08, 0, g);
    g.rotation.z = -0.12;
  } else if (id === "tricorn") {
    const felt = std(0x2a1e18);
    const brim = mesh(new T.CylinderGeometry(0.62, 0.62, 0.05, 3), felt, 0, 0.02, 0, g); brim.rotation.y = Math.PI;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 6, w = mesh(new T.BoxGeometry(0.6, 0.18, 0.04), felt, Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3, g); w.rotation.y = a; }
    mesh(new T.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), felt, 0, 0.02, 0, g).scale.y = 0.8;
    mesh(new T.BoxGeometry(0.62, 0.04, 0.04), metal, 0, 0.13, 0.31, g);
    const feather = mesh(new T.SphereGeometry(0.08, 8, 6), std(0xffffff), -0.2, 0.3, -0.1, g); feather.scale.set(0.5, 3.2, 0.4); feather.rotation.z = 0.6;
  } else if (id === "viking") {
    mesh(new T.SphereGeometry(0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal, 0, -0.04, 0, g).scale.y = 0.9;
    mesh(new T.TorusGeometry(0.36, 0.04, 6, 24), std(0x6b4020), 0, -0.02, 0, g).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const pts = [new T.Vector3(s * 0.3, 0.08, 0), new T.Vector3(s * 0.55, 0.18, 0), new T.Vector3(s * 0.66, 0.42, 0), new T.Vector3(s * 0.6, 0.62, 0)];
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.06, 8), std(0xf0e2c0, { flatShading: false }), 0, 0, 0, g);
    }
  } else if (id === "knight") {
    mesh(new T.SphereGeometry(0.37, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), metal, 0, -0.05, 0, g);
    mesh(new T.BoxGeometry(0.06, 0.3, 0.06), metal, 0, -0.12, 0.36, g);
    for (let k = 0; k < 7; k++) { const p = mesh(new T.SphereGeometry(0.08, 8, 6), std(0xc4342a), 0, 0.36 - k * 0.02, -0.06 - k * 0.07, g); p.scale.set(0.7, 1.4, 1); }
  } else if (id === "halo") {
    const halo = mesh(new T.TorusGeometry(0.36, 0.045, 10, 32), new T.MeshStandardMaterial({ color: 0xfff2a0, emissive: 0xffd040, emissiveIntensity: 1.6 }), 0, 0.45, 0, g);
    halo.rotation.x = Math.PI / 2 - 0.2;
    g.userData.spin = 1;
  }
  return g;
}

// ---------- public API ----------
export function createWisp(type = "fire", mountId = "shield", cosmetics = {}) {
  const isG = !!STAFF_RACERS[type], r = RACERS[type] || RACERS.fire, el = isG ? { ...ELEMENTS.fire, hideShell: true, noFeet: true, build() {}, after: null } : ELEMENTS[type] || ELEMENTS.fire, R = el.R;
  const g = new T.Group(); g.name = r.name + " Wisp";
  const trimColor = (COSMETICS.trims.find((c) => c.id === cosmetics.trim) || COSMETICS.trims[0]).color;
  const metal = std((COSMETICS.headwear.find((c) => c.id === cosmetics.headwear) || COSMETICS.headwear[0]).color, { metalness: 0.75, roughness: 0.3, flatShading: false });
  const anims = [], u = g.userData;
  const mount = buildMount(mountId, trimColor, r.color, anims, u);
  const board = mount.group; g.add(board);

  const body = new T.Group(); body.name = "Animated spirit"; g.add(body);
  const bodyY = mount.top + 0.55 + R;
  body.position.y = bodyY;
  const prof = el.shape(R), bodyMat = el.solid ? std(el.solid, { flatShading: false, roughness: 0.55 }) : spiritMat(el.mat);
  const shell = mesh(new T.Mesh(lathe(prof)).geometry, bodyMat, 0, 0, 0, body); shell.name = "Spirit body"; shell.visible = !el.hideShell;
  el.build(body, bodyMat, R, anims, u);
  const face = buildFace(body, prof, R, el);
  if (el.faceOffset) face.group.position.set(...el.faceOffset);
  el.after?.(body, face.group, u);
  if (isG) { // staff ride in their own racing models, standing or sitting right on the ride
    face.group.visible = false; body.visible = false;
    const rc = STAFF_RACERS[type](mountId); rc.position.y = mount.top; g.add(rc);
    u.racer = rc; u.isStaff = true; u.raceSize = STAFF_RACE_SIZE[type]; u.boothScale = STAFF_BOOTH_SIZE[type];
  }
  if (!isG && cosmetics.hat && cosmetics.hat !== "none") {
    const hat = buildHat(cosmetics.hat, metal, R * el.hat);
    body.add(hat);
    if (hat.userData.spin) anims.push((t) => (hat.rotation.y = t * hat.userData.spin));
  }

  const limbMat = el.solid ? std(el.limb ?? el.solid, { flatShading: false, roughness: 0.55 }) : spiritMat({ ...el.mat, hmin: -0.25, hmax: 0.25, opacity: 1, wobble: 0 });
  const hands = [-1, 1].map((s) => {
    const h = (el.claws ? claw : mitten)(limbMat, s); h.name = s > 0 ? "right-hand" : "left-hand";
    h.userData.base = new T.Vector3(s * (R + 0.42), bodyY - R * 0.15, 0.15); h.position.copy(h.userData.base); g.add(h); return h;
  });
  const feetMat = el.solid ? std(new T.Color(el.solid).multiplyScalar(0.6).getHex(), { flatShading: false }) : spiritMat({ top: el.mat.bottom, bottom: new T.Color(el.mat.bottom).multiplyScalar(0.5).getHex(), rim: el.mat.rim, hmin: -0.1, hmax: 0.1 });
  if (isG) hands.forEach((h) => (h.visible = false));
  const feet = [-1, 1].map((s) => { const f = shoe(feetMat); f.userData.base = new T.Vector3(s * 0.3, mount.top + 0.1, 0.05); f.position.copy(f.userData.base); f.visible = !el.noFeet; g.add(f); return f; });
  u.noMouth = !!el.noMouth;

  const exhaust = new T.Group(); exhaust.position.set(0, mount.top + 0.25, -1.4); exhaust.visible = false; g.add(exhaust);
  const ex1 = mesh(new T.ConeGeometry(0.42, 1.8, 16, 1, true), new T.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, -0.8, exhaust);
  ex1.rotation.x = -Math.PI / 2;
  const ex2 = mesh(new T.ConeGeometry(0.2, 1.1, 12, 1, true), new T.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, -0.5, exhaust);
  ex2.rotation.x = -Math.PI / 2;
  exhaust.traverse((o) => (o.castShadow = false));
  if (isG) { exhaust.scale.setScalar(0.5); ex1.material.color.setHex(STAFF_FX[type]?.trail ?? r.color); } // their rides breathe their own fire; this is just a whisper of colour

  const ward = new T.Mesh(new T.IcosahedronGeometry(2.0, 2), new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false }));
  ward.add(new T.Mesh(new T.IcosahedronGeometry(2.02, 1), new T.MeshBasicMaterial({ color: 0xffe9a8, wireframe: true, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false })));
  ward.position.y = bodyY; ward.visible = false; ward.name = "Ward bubble"; g.add(ward);

  Object.assign(u, { body, bodyY, hands, feet, board, exhaust, ward, anims, ...face, size: WISP_SIZES[type] || 1, element: type, phase: (type.length * 1.37) % 6.28, R, mountTop: mount.top });
  // Performance: merge every part that never moves (≈50 meshes → ≈15 per wisp), keeping all animation intact.
  const POSES = [{}, { boost: 1, drifting: true, driftSign: 1, attack: 0.4, speed: 30 }, { idle: "dance" }, { idle: "sleep" }, { idle: "chat", talk: true }, { stun: 1 }, { y: 1, trickSpin: 2 }, { idle: "cheer" }, { idle: "wave" }, { idle: "sit", mounted: false }, { drifting: true, driftSign: -1, speed: 20 }, { idle: "juggle" }, { talk: true }, { boost: 1 }];
  u.foldStats = foldRig(g, (t, i) => animateWisp(g, t, POSES[i % POSES.length]));
  return g;
}

// state: drifting, driftSign, attack, boost, y, trickSpin, stun, speed, steer, idle ('dance'|'sleep'|'juggle'|'cheer'|'chat'|'sit'|'wave'), talk, look, mounted
export function animateWisp(g, time, s = {}) {
  if (typeof s === "boolean") s = { boost: s };
  const u = g.userData, t = time + u.phase;
  const drift = s.drifting ? Math.sign(s.driftSign || 0) : 0;
  const attack = s.attack > 0 ? Math.sin((1 - s.attack / 0.55) * Math.PI) : 0;
  const hit = s.stun > 0 ? Math.sin(time * 38) * Math.min(0.32, s.stun * 0.3) : 0;
  const air = s.y > 0, idle = s.idle, boosting = s.boost > 0;

  let bob = Math.sin(t * 2.6) * 0.08, sq = 1 + Math.sin(t * 5.2) * 0.035, sway = 0, tiltX = 0;
  if (idle === "dance") { bob = Math.abs(Math.sin(t * 4.2)) * 0.45; sq = 1 + Math.cos(t * 8.4) * 0.09; sway = Math.sin(t * 4.2) * 0.22; }
  else if (idle === "sleep") { bob = Math.sin(t * 1.1) * 0.06; sq = 1 + Math.sin(t * 1.1) * 0.06; tiltX = 0.25; sway = 0.2; }
  else if (idle === "cheer") { bob = Math.abs(Math.sin(t * 6.5)) * 0.55; sq = 1 + Math.cos(t * 13) * 0.08; }
  else if (idle === "sit") { bob = Math.sin(t * 1.8) * 0.04; }
  else if (idle === "chat") { bob = Math.sin(t * 2) * 0.05; sway = Math.sin(t * 1.3) * 0.1; }
  if (air) sq = 1.1;
  if (s.stun > 0) sq = 0.9;
  if (boosting) sq *= 1.05;

  if (u.racer) u.racer.userData.animate(time, s);
  const body = u.body;
  body.position.y = u.bodyY + bob;
  body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  body.rotation.z = Math.sin(t * 1.3) * 0.035 + drift * 0.19 + hit + sway - (s.steer || 0) * 0.12;
  body.rotation.x = air ? Math.sin(s.trickSpin || t) * 0.22 : boosting ? -0.18 - attack * 0.15 : -attack * 0.2 + hit * 0.35 + tiltX;
  body.rotation.y = attack * 0.2 + (s.look || 0) + Math.sin(t * 0.6) * 0.06;

  // Face: blink, mood brows, mouth.
  const blink = idle === "sleep" || t % 3.3 < 0.12 || (t + 1.4) % 5.1 < 0.1;
  u.lids.forEach((b) => (b.scale.y = blink ? 0.12 : 1.18));
  const lookX = Math.sin(t * 0.7) * 0.03 * (idle ? 1 : 0.3);
  u.eyes.forEach((e) => (e.position.x = (e.position.x > 0 ? 1 : -1) * u.R * 0.3 + lookX));
  const fierce = boosting || drift !== 0 || attack > 0 ? 1 : 0, worried = s.stun > 0 ? 1 : 0;
  u.brows.forEach((b) => { const side = b.userData.side; b.rotation.z = Math.PI / 2 + side * (0.12 - fierce * 0.45 + worried * 0.5 + (idle === "cheer" ? 0.25 : 0)); b.position.y = u.R * 0.42 + (idle === "cheer" ? 0.05 : 0) - fierce * 0.03; });
  const talk = s.talk || idle === "chat";
  const openMouth = attack > 0.2 || s.stun > 0 || idle === "cheer" || air || (talk && Math.sin(t * 14) > 0);
  u.open.visible = openMouth;
  u.smile.visible = !openMouth;
  u.open.scale.y = 0.8 + (talk ? Math.abs(Math.sin(t * 14)) * 0.5 : 0.3);
  u.smile.scale.set(idle === "sleep" ? 0.6 : 1, idle === "sleep" ? 0.3 : 1, 1);
  if (u.noMouth) u.open.visible = u.smile.visible = false; // snouts and chest-mouths do the talking

  // Hands
  u.hands.forEach((h, i) => {
    const side = i ? 1 : -1, b = h.userData.base, lead = h.name === "right-hand";
    let x = b.x, y = b.y + Math.sin(t * 3 + i) * 0.08, z = b.z, rx = 0, rz = side * -0.2;
    if (drift) { y = u.mountTop + 0.55; x = side * (u.R + 0.25); z = 0.3; rz = side * -0.6; }
    if (boosting) { z = -0.45; y -= 0.1; rx = 0.5; }
    if (idle === "cheer" || idle === "dance") { y = b.y + 0.8 + Math.sin(t * (idle === "dance" ? 4.2 : 9) + i * Math.PI) * 0.25; x = side * (u.R + 0.35); rz = side * 0.4; }
    if (idle === "juggle") { y = b.y + 0.2 + Math.max(0, Math.sin(t * 5 + i * Math.PI)) * 0.5; x = side * (u.R + 0.2); z = 0.45; }
    if (idle === "sleep") { y = b.y - 0.3; z = 0.35; x = side * (u.R + 0.1); }
    if (idle === "chat") { y = b.y + Math.max(0, Math.sin(t * 3.2 + i * 2)) * 0.35; z = 0.4; }
    if (idle === "wave" && lead) { y = b.y + 0.75; x = side * (u.R + 0.25) + Math.sin(t * 9) * 0.12; rz = Math.sin(t * 9) * 0.4; }
    const punch = attack * (lead ? 1 : 0.18);
    z += punch * 1.15; y += punch * 0.2;
    h.position.set(x, y + (body.position.y - u.bodyY) * 0.6, z);
    h.rotation.set(rx, 0, rz);
    h.scale.setScalar(1 + punch * 0.18);
  });
  // Feet
  u.feet.forEach((f, i) => {
    const b = f.userData.base;
    const tap = idle === "dance" ? Math.max(0, Math.sin(t * 8.4 + i * Math.PI)) * 0.15 : idle === "chat" && i ? Math.max(0, Math.sin(t * 6)) * 0.06 : 0;
    f.position.set(b.x + (air ? (i ? 0.08 : -0.08) : 0), b.y + tap + (air ? -0.08 : 0) + (idle === "sit" ? 0.0 : 0), b.z);
    f.rotation.x = air ? 0.4 : 0;
  });
  // Mount
  const board = u.board;
  board.visible = s.mounted !== false;
  board.rotation.z = drift * 0.15 - (s.steer || 0) * 0.06;
  board.rotation.x = air ? Math.sin(s.trickSpin || t) * 0.18 : boosting ? -0.08 : 0;
  board.rotation.y = air ? Math.sin(s.trickSpin || t) * 0.12 : 0;
  board.position.y = Math.sin(t * 3) * 0.04;
  u.exhaust.visible = boosting;
  if (boosting) u.exhaust.scale.set(1, 1, 0.8 + Math.sin(time * 35) * 0.15);
  for (const a of u.anims) a(t, s);
}
