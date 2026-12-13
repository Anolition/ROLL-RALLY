// Roll & Rally 0.9 — "the world beyond the rail".
// Everything that makes a course feel big: painted shader sky, layered distant ranges,
// one hero landmark per course, floating motes, roadside detail and the course-select route glow.
// All objects are added to `scene.world`, so the existing disposeGroup(world) cleans them up.
import * as T from "./vendor/three.module.js";
import { basis, roadClearance, seeded } from "./core.js";

export const SKIES = {
  wildwood: {
    zenith: 0x3c6a86, horizon: 0xdcc9a0, ground: 0xa3b296, sun: 0xffd08a, sunEl: 0.36, sunAz: 0.9,
    cloudLit: 0xfff0d2, cloudShade: 0x7f8e92, clouds: 0.55, stars: 0, aurora: 0,
    ranges: [0x8aa3a4, 0x5d7e72, 0x37543f], caps: null, style: "rolling",
  },
  sky: {
    zenith: 0x2a73c0, horizon: 0xdcf0f5, ground: 0xc3dbe6, sun: 0xfff3d6, sunEl: 0.5, sunAz: 2.2,
    cloudLit: 0xffffff, cloudShade: 0xa0b8c9, clouds: 0.78, stars: 0, aurora: 0,
    ranges: [0xb4ccda, 0x8ea8b8, 0x6b8597], caps: 0xf4f8fb, style: "peaks",
  },
  ember: {
    zenith: 0x150c17, horizon: 0xb8462a, ground: 0x5b3632, sun: 0xff6a2c, sunEl: 0.12, sunAz: -0.6,
    cloudLit: 0x7a3c31, cloudShade: 0x1e1316, clouds: 0.72, stars: 0.35, aurora: 0,
    ranges: [0x5c3330, 0x3a2224, 0x221517], caps: null, style: "jagged",
  },
  glimmer: {
    zenith: 0x070618, horizon: 0x3b2a6e, ground: 0x2c2a56, sun: 0xcfe0ff, sunEl: 0.55, sunAz: 1.4,
    cloudLit: 0x6a5aa8, cloudShade: 0x1e1838, clouds: 0.3, stars: 1, aurora: 0.7,
    ranges: [0x3a3270, 0x2a2456, 0x1c1a3a], caps: null, style: "rolling",
  },
  dune: {
    zenith: 0x2f86d8, horizon: 0xffe2a8, ground: 0xe8c08a, sun: 0xfff2c8, sunEl: 0.75, sunAz: -1.2,
    cloudLit: 0xffffff, cloudShade: 0xd8b88a, clouds: 0.12, stars: 0, aurora: 0,
    ranges: [0xd8a868, 0xc8904e, 0xa8703a], caps: null, style: "rolling",
  },
  frost: {
    zenith: 0x0a1530, horizon: 0x9dc1d2, ground: 0x9bbacb, sun: 0xe3f5ff, sunEl: 0.42, sunAz: -2.4,
    cloudLit: 0xcad9e6, cloudShade: 0x44587a, clouds: 0.3, stars: 1, aurora: 1,
    ranges: [0xa3bdcd, 0x7e9db4, 0x5a7c96], caps: 0xf2f8fc, style: "jagged",
  },
};

export function sunDirection(id) {
  const s = SKIES[id] || SKIES.wildwood;
  return new T.Vector3(Math.cos(s.sunEl) * Math.sin(s.sunAz), Math.sin(s.sunEl), Math.cos(s.sunEl) * Math.cos(s.sunAz)).normalize();
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunColor, uCloudLit, uCloudShade, uAurora;
uniform float uTime, uCloud, uStars, uAuroraAmt;
varying vec3 vDir;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.52));
  col = mix(col, uHorizon, exp(-max(h, 0.0) * 16.0) * 0.55);
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 6.0) * 0.18 + pow(sd, 60.0) * 0.4);
  if (uStars > 0.0) {
    vec3 sp = d * 260.0; vec3 cell = floor(sp); float r = h31(cell);
    float star = step(0.993, r) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5));
    star *= smoothstep(0.03, 0.3, h) * (0.55 + 0.45 * sin(uTime * 2.3 + r * 80.0));
    col += vec3(1.0, 0.94, 0.82) * star * uStars * 1.4;
  }
  if (uAuroraAmt > 0.0 && h > 0.0) {
    vec2 ap = d.xz / (h + 0.22);
    float a = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float w = fbm(ap * 0.7 + vec2(uTime * 0.02, fi * 3.1));
      float band = sin(ap.x * 1.6 + fi * 2.1 + w * 5.0 + uTime * 0.12);
      a += smoothstep(0.82, 1.0, band) * (1.0 - fi * 0.25);
    }
    a *= smoothstep(0.06, 0.3, h) * smoothstep(0.9, 0.42, h);
    col += mix(uAurora, uAurora.bgr * 1.2, smoothstep(0.2, 0.6, h)) * a * uAuroraAmt * 0.9;
  }
  if (h > -0.03 && uCloud > 0.0) {
    vec2 cp = d.xz / (h + 0.13) * 1.15 + vec2(uTime * 0.011, uTime * 0.004);
    float n = fbm(cp * 0.85);
    float m = smoothstep(0.66 - uCloud * 0.3, 0.86 - uCloud * 0.22, n) * smoothstep(-0.02, 0.14, h);
    float shade = fbm(cp * 0.85 + uSunDir.xz * 0.12);
    vec3 cc = mix(uCloudShade, uCloudLit, clamp((n - shade) * 3.0 + 0.55, 0.0, 1.0));
    cc += uSunColor * pow(sd, 5.0) * 0.4 * m;
    col = mix(col, cc, m * 0.92);
  }
  col += uSunColor * smoothstep(0.9984, 0.9992, sd) * 2.2;
  col = mix(col, uGround, smoothstep(0.0, -0.06, h));
  col += (h21(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeSky(s, id) {
  const c = (hex) => new T.Color(hex);
  const mat = new T.ShaderMaterial({
    uniforms: {
      uZenith: { value: c(s.zenith) }, uHorizon: { value: c(s.horizon) }, uGround: { value: c(s.ground) },
      uSunDir: { value: sunDirection(id) }, uSunColor: { value: c(s.sun) },
      uCloudLit: { value: c(s.cloudLit) }, uCloudShade: { value: c(s.cloudShade) },
      uAurora: { value: c(0x58f0be) }, uTime: { value: 0 }, uCloud: { value: s.clouds },
      uStars: { value: s.stars }, uAuroraAmt: { value: s.aurora },
    },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const sky = new T.Mesh(new T.SphereGeometry(50, 48, 24), mat);
  sky.name = "Painted sky";
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  return sky;
}

// Periodic ridge function so the ring closes seamlessly.
function ridgeFn(rand, style, amp) {
  const terms = [];
  for (let k = 2; k < 48; k++) terms.push({ k, a: (1 / Math.pow(k, style === "rolling" ? 1.25 : 0.95)) * (0.6 + rand() * 0.8), p: rand() * 7 });
  const norm = terms.reduce((s, t) => s + t.a, 0);
  const fine = style === "rolling" ? Array.from({ length: 6 }, () => ({ k: 90 + Math.floor(rand() * 90), p: rand() * 7 })) : [];
  return (th) => {
    let v = 0;
    for (const t of terms) {
      const s = Math.sin(t.k * th + t.p);
      v += t.a * (style === "rolling" ? s : 1 - Math.abs(s) * 1.6);
    }
    v = v / norm;
    let f = 0;
    for (const t of fine) f += Math.abs(Math.sin(t.k * th + t.p));
    return amp * (0.55 + v * 0.9) + f * amp * 0.012;
  };
}

function rangeRing({ radius, base, amp, style, color, haze, hazeAmt, cap, rand, segs = 420 }) {
  const fn = ridgeFn(rand, style, amp), wob = rand() * 6;
  const rows = [1, 0.8, 0.45, 0];
  const pos = [], col = [], idx = [];
  const rock = new T.Color(color).lerp(new T.Color(haze), hazeAmt);
  const capC = cap ? new T.Color(cap).lerp(new T.Color(haze), hazeAmt * 0.8) : rock.clone().multiplyScalar(1.12);
  const foot = new T.Color(haze);
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2, top = fn(th), r = radius * (1 + Math.sin(th * 3 + wob) * 0.05);
    for (const row of rows) {
      const y = base + top * row;
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r);
      const c = row === 1 ? (cap && top > amp * 0.72 ? capC : rock.clone().multiplyScalar(1.06))
        : row === 0.8 ? (cap && top > amp * 0.85 ? capC.clone().lerp(rock, 0.5) : rock)
        : row === 0.45 ? rock.clone().lerp(foot, 0.35) : foot;
      col.push(c.r, c.g, c.b);
    }
    if (i < segs) for (let k = 0; k < rows.length - 1; k++) {
      const a = i * rows.length + k, b = a + rows.length;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
  m.name = "Distant range";
  return m;
}

// Distant objects: lit by the sun but immune to fog, with colour pushed toward the horizon haze.
function hazeMat(color, haze, amt, opts = {}) {
  const c = new T.Color(color);
  return new T.MeshLambertMaterial({
    color: c.clone().multiplyScalar(1 - amt),
    emissive: new T.Color(haze).multiplyScalar(amt * 0.85).add(opts.glow ? new T.Color(opts.glow) : new T.Color(0)),
    fog: false, flatShading: true, transparent: !!opts.opacity, opacity: opts.opacity ?? 1,
  });
}
function hazeObject(obj, haze, amt) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    o.material = hazeMat(src.color || 0x888888, haze, amt);
    o.castShadow = o.receiveShadow = false;
  });
  return obj;
}
// Displace by a smooth noise of each vertex's own position, so vertices that share a spot (seams, split faces) move
// together and the mesh never cracks open into loose triangles.
export function lumpNoise(x, y, z, seed) { return Math.sin(x * 1.7 + seed) * Math.cos(z * 1.3 - seed * 0.7) * 0.6 + Math.sin(y * 2.3 + x * 0.9 + seed * 1.9) * 0.4; }
function jitter(geo, rand, amt) {
  const p = geo.attributes.position, sd = rand() * 100, k = 1 / Math.max(0.5, amt * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + lumpNoise(x * k, y * k, z * k, sd) * amt * 0.5, y + lumpNoise(z * k, x * k, y * k, sd + 3) * amt * 0.3, z + lumpNoise(y * k, z * k, x * k, sd + 7) * amt * 0.5); }
  geo.computeVertexNormals();
  return geo;
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
let GLOW;
export const glow = () => (GLOW ||= glowTexture());

function landmarks(group, id, s, rand, animated, helpers) {
  const haze = s.ground;
  const at = (angle, dist) => new T.Vector3(Math.sin(angle) * dist, 0, Math.cos(angle) * dist);
  if (id === "wildwood") {
    // The Elder Oak: a colossal tree on the horizon, the forest's "Lanternwatch".
    const oak = new T.Group(), bark = hazeMat(0x4a3a2c, haze, 0.38), leaf = hazeMat(0x2f5a33, haze, 0.36);
    const trunk = new T.Mesh(jitter(new T.CylinderGeometry(20, 42, 190, 11, 6), rand, 8), bark);
    trunk.position.y = 80;
    oak.add(trunk);
    for (let i = 0; i < 6; i++) {
      const root = new T.Mesh(new T.ConeGeometry(16, 70, 6), bark), a = (i / 6) * Math.PI * 2;
      root.position.set(Math.sin(a) * 38, 0, Math.cos(a) * 38);
      root.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
      oak.add(root);
    }
    for (let i = 0; i < 9; i++) {
      const blob = new T.Mesh(jitter(new T.IcosahedronGeometry(52 + rand() * 34, 1), rand, 14), leaf), a = rand() * Math.PI * 2;
      blob.position.set(Math.sin(a) * (40 + rand() * 60), 190 + rand() * 70, Math.cos(a) * (40 + rand() * 60));
      blob.scale.y = 0.62;
      oak.add(blob);
    }
    // Lanterns hung in the canopy — they bloom at dusk.
    const lamps = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(
      Array.from({ length: 40 * 3 }, (_, i) => (i % 3 === 1 ? 150 + rand() * 90 : (rand() - 0.5) * 220)), 3)),
      new T.PointsMaterial({ map: glow(), color: 0xffc46a, size: 14, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    oak.add(lamps);
    oak.position.copy(at(2.35, 820)).setY(-20);
    group.add(oak);
    // Hilltop keep on the opposite horizon.
    const keep = new T.Group();
    for (let i = 0; i < 4; i++) {
      const t = helpers.createTower(0xe9b965, 0x3a5d62, 26 + i * 6);
      t.position.set((i - 1.5) * 16, 0, (i % 2) * 10);
      keep.add(t);
    }
    keep.scale.setScalar(2.4);
    hazeObject(keep, haze, 0.5);
    const hill = new T.Mesh(new T.SphereGeometry(110, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hazeMat(0x3c5a40, haze, 0.5));
    hill.scale.y = 0.45;
    keep.position.copy(at(-0.75, 760)).setY(30);
    hill.position.copy(keep.position).setY(-20);
    group.add(hill, keep);
  }
  if (id === "sky") {
    const rock = hazeMat(0x6f6a64, haze, 0.32), grass = hazeMat(0x5c8a5a, haze, 0.3), fall = new T.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.55, fog: false, depthWrite: false });
    for (let i = 0; i < 9; i++) {
      const isle = new T.Group(), r = 26 + rand() * 46;
      const ch = r * (1.6 + rand()), under = new T.Mesh(jitter(new T.ConeGeometry(r, ch, 7, 3), rand, r * 0.18), rock);
      under.rotation.x = Math.PI;
      under.position.y = -ch / 2 - r * 0.2; // the rock's wide top sits well under the grass (it used to poke up through it, brown over green)
      const top = new T.Mesh(new T.CylinderGeometry(r * 1.25, r * 1.18, 6, 7), grass);
      isle.add(under, top);
      if (rand() > 0.35) {
        const t = hazeObject(helpers.createTower(0x65d6ff, 0x3a5d62, 18 + rand() * 14), haze, 0.35);
        t.scale.setScalar(1.6 + r / 40);
        t.position.set((rand() - 0.5) * r * 0.6, 2, (rand() - 0.5) * r * 0.6);
        isle.add(t);
      }
      if (rand() > 0.4) {
        const w = new T.Mesh(new T.PlaneGeometry(r * 0.22, r * 3.2), fall);
        w.position.set(r * 0.85, -r * 1.5, 0);
        w.rotation.y = Math.PI / 2;
        isle.add(w);
      }
      const a = (i / 9) * Math.PI * 2 + rand() * 0.4, dist = 480 + rand() * 420;
      isle.position.copy(at(a, dist)).setY(50 + rand() * 210);
      isle.rotation.y = rand() * 6;
      isle.userData.bob = { base: isle.position.y, speed: 0.15 + rand() * 0.2, phase: rand() * 6 };
      animated.push(isle);
      group.add(isle);
    }
    // A cloud sea far below the ruins.
    const sea = new T.Mesh(new T.RingGeometry(520, 2400, 64, 1), new T.MeshBasicMaterial({ color: new T.Color(0xeaf4f8), fog: false }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -165;
    group.add(sea);
  }
  if (id === "ember") {
    const volcano = new T.Group(), rockM = hazeMat(0x2b1e1c, haze, 0.25);
    // a smooth cone (light, coherent noise only) so the crater and lava flows sit exactly on it, never poking out of its edge
    const cone = new T.Mesh(jitter(new T.CylinderGeometry(70, 360, 380, 24, 7, true), rand, 6), rockM);
    cone.position.y = 170;
    const lip = new T.Mesh(new T.TorusGeometry(68, 6, 6, 24), rockM); lip.rotation.x = Math.PI / 2; lip.position.y = 357; // a rocky rim hides the crater edge
    const crater = new T.Mesh(new T.CircleGeometry(64, 24), new T.MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
    crater.rotation.x = -Math.PI / 2;
    crater.position.y = 350;
    volcano.add(cone, lip, crater);
    const lavaM = new T.MeshBasicMaterial({ color: 0xff5a1c, fog: false, side: T.DoubleSide });
    const radiusAt = (y) => 360 - (290 * (y + 20)) / 380; // the cone's radius at height y (volcano space)
    for (let i = 0; i < 7; i++) {
      const a0 = (i / 7) * Math.PI * 2 + rand(), w = 5 + rand() * 4, pos = [], idx = [];
      for (let k = 0; k <= 20; k++) {
        const y = 352 - k * (300 / 20) * (0.6 + 0.4 * (i % 2)), a = a0 + Math.sin(k * 0.5 + i) * 0.04, r = radiusAt(y) + 7, tw = (w / r); // hugs the slope, wiggling as it runs down
        for (const sd of [-1, 1]) pos.push(Math.sin(a + sd * tw) * r, y, Math.cos(a + sd * tw) * r);
        if (k) { const q = (k - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      volcano.add(new T.Mesh(g, lavaM));
    }
    const smokeM = new T.MeshLambertMaterial({ color: 0x2a2224, emissive: 0x3a1a12, transparent: true, opacity: 0.75, fog: false, depthWrite: false });
    const smoke = [];
    for (let i = 0; i < 14; i++) {
      const puff = new T.Mesh(new T.IcosahedronGeometry(60, 1), smokeM);
      puff.userData.t = i / 14;
      volcano.add(puff);
      smoke.push(puff);
    }
    volcano.userData.smoke = smoke;
    volcano.position.copy(at(0.5, 900)).setY(-40);
    animated.push(volcano);
    group.add(volcano);
    // Obsidian spires flanking the view.
    for (let i = 0; i < 6; i++) {
      const spire = new T.Mesh(jitter(new T.ConeGeometry(18 + rand() * 14, 140 + rand() * 120, 5), rand, 8), hazeMat(0x1d1416, haze, 0.35, { glow: 0x1a0502 }));
      spire.position.copy(at(-1.8 + i * 0.5 + rand() * 0.2, 560 + rand() * 120)).setY(40);
      spire.rotation.z = (rand() - 0.5) * 0.3;
      group.add(spire);
    }
  }
  if (id === "frost") {
    const iceM = new T.MeshLambertMaterial({ color: 0x8fc8de, emissive: 0x28506a, transparent: true, opacity: 0.88, fog: false, flatShading: true });
    const deep = new T.MeshLambertMaterial({ color: 0x5b93b5, emissive: 0x1a3550, fog: false, flatShading: true });
    for (let c = 0; c < 3; c++) {
      const cluster = new T.Group();
      for (let i = 0; i < 7; i++) {
        const h = 120 + rand() * 300, spire = new T.Mesh(new T.ConeGeometry(14 + rand() * 22, h, 5 + Math.floor(rand() * 2)), i % 3 ? iceM : deep);
        spire.position.set((rand() - 0.5) * 120, h / 2 - 20, (rand() - 0.5) * 80);
        spire.rotation.set((rand() - 0.5) * 0.4, rand() * 3, (rand() - 0.5) * 0.4);
        cluster.add(spire);
      }
      cluster.position.copy(at(-2.4 + c * 1.9 + rand() * 0.3, 640 + rand() * 260)).setY(-10);
      group.add(cluster);
    }
  }
}

export function buildWorld(scene, config, id, helpers) {
  const s = SKIES[id] || SKIES.wildwood, rand = seeded(9001 + id.length * 17), length = config.length;
  const group = new T.Group();
  group.name = "World beyond the rail";
  const animated = [];

  scene.scene.fog = new T.Fog(s.ground, 80, 520);
  scene.scene.background = new T.Color(s.ground);
  const sky = makeSky(s, id);
  group.add(sky);

  // Far ground skirt so the terrain never ends in a visible edge.
  const skirt = new T.Mesh(new T.RingGeometry(500, 2600, 64, 1), new T.MeshBasicMaterial({ color: new T.Color(config.terrain).lerp(new T.Color(s.ground), 0.5), fog: true }));
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = -22;
  if (id !== "sky") group.add(skirt);

  const [far, mid, near] = s.ranges;
  const style = s.style, sink = id === "sky" ? -170 : 0; // Skyfall's mountains sit far below the sky road
  group.add(
    rangeRing({ radius: 1450, base: -60 + sink, amp: style === "rolling" ? 330 : 520, style: style === "rolling" ? "peaks" : style, color: far, haze: s.ground, hazeAmt: 0.62, cap: s.caps, rand }),
    rangeRing({ radius: 1100, base: -50 + sink, amp: style === "rolling" ? 210 : 340, style, color: mid, haze: s.ground, hazeAmt: 0.42, cap: s.caps, rand }),
    rangeRing({ radius: 780, base: -40 + sink, amp: style === "rolling" ? 120 : 190, style, color: near, haze: s.ground, hazeAmt: 0.24, cap: s.caps, rand }),
  );
  landmarks(group, id, s, rand, animated, helpers);

  // Floating motes (lums) drifting along the road — the "magic in the air".
  const moteCount = 240, motePos = new Float32Array(moteCount * 3), moteSeed = [];
  for (let i = 0; i < moteCount; i++) {
    const p = basis(rand() * length, id), d = (6 + rand() * 38) * (rand() > 0.5 ? 1 : -1);
    const y = p.y + 1 + rand() * 9;
    motePos.set([p.x + p.nx * d, y, p.z + p.nz * d], i * 3);
    moteSeed.push({ y, ph: rand() * 6.28, sp: 0.4 + rand() * 0.8 });
  }
  const moteColor = { wildwood: 0xffd27a, sky: 0xbff3ff, ember: 0xff8a3c, frost: 0x9ffff0, glimmer: 0xd8a0ff, dune: 0xffe0a0 }[id];
  const motes = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(motePos, 3)),
    new T.PointsMaterial({ map: glow(), color: moteColor, size: 0.9, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  motes.userData.seed = moteSeed;
  group.add(motes);

  // Roadside ground detail: grass tufts, ash shards or ice teeth.
  const tuftGeo = new T.BufferGeometry();
  {
    const v = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5;
      v.push(-cx, 0, -cz, cx, 0, cz, 0, 1, 0);
    }
    tuftGeo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    tuftGeo.computeVertexNormals();
  }
  const detailGeo = id === "wildwood" || id === "sky" ? tuftGeo : new T.ConeGeometry(0.35, 1, 4);
  const detailMat = id === "ember"
    ? new T.MeshStandardMaterial({ color: 0x1f1716, emissive: 0x5a1a08, emissiveIntensity: 0.6, roughness: 0.6, flatShading: true })
    : id === "frost"
      ? new T.MeshStandardMaterial({ color: 0xcfeaf3, roughness: 0.25, metalness: 0.1, flatShading: true })
      : new T.MeshStandardMaterial({ color: new T.Color(config.trees).multiplyScalar(1.25), roughness: 1, side: T.DoubleSide });
  const detailCount = 2200, detail = new T.InstancedMesh(detailGeo, detailMat, detailCount), dummy = new T.Object3D();
  let placed = 0;
  for (let i = 0; i < detailCount * 2 && placed < detailCount; i++) {
    const p = basis(rand() * length, id), d = (8.2 + Math.pow(rand(), 1.6) * 40) * (rand() > 0.5 ? 1 : -1);
    const x = p.x + p.nx * d, z = p.z + p.nz * d;
    if (roadClearance(x, z, id, 0.6) < 0.8) continue;
    const sc = 0.5 + rand() * 1.1;
    dummy.position.set(x, helpers.groundHeight(x, z) + 0.02, z);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.3);
    dummy.scale.set(sc * 1.2, sc * (id === "wildwood" || id === "sky" ? 1.1 : 1.6), sc * 1.2);
    dummy.updateMatrix();
    detail.setMatrixAt(placed++, dummy.matrix);
  }
  detail.count = placed;
  detail.receiveShadow = true;
  detail.userData.detail = true; // the scene clears these out of set-piece zones (lakes, caves, forts)
  if (id !== "sky") group.add(detail); // Skyfall has no ground: these tufts were the floating 'ice spikes'

  // Course-select route glow: a lit ribbon riding the whole lap plus a travelling comet.
  const pts = [];
  for (let i = 0; i < 300; i++) {
    const p = basis((i / 300) * length, id);
    pts.push(new T.Vector3(p.x, p.y + 2.2, p.z));
  }
  const curve = new T.CatmullRomCurve3(pts, true);
  // Drawn over the scenery (depthTest off) so the route always reads like ink on a map.
  const routeMat = new T.MeshBasicMaterial({ color: config.accent, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false });
  const route = new T.Mesh(new T.TubeGeometry(curve, 600, 3.2, 6, true), routeMat);
  route.name = "Route glow";
  route.renderOrder = 5;
  const comet = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xfff1c4, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
  comet.renderOrder = 6;
  comet.scale.setScalar(20);
  const startP = basis(0, id);
  // Start-line marker: a pulsing wax-seal glow sitting on the grid.
  const beacon = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff5a3a, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true }));
  beacon.renderOrder = 6;
  beacon.scale.setScalar(26);
  beacon.position.set(startP.x, startP.y + 4, startP.z);
  const routeGroup = new T.Group();
  routeGroup.add(route, comet, beacon);
  routeGroup.visible = false;
  group.add(routeGroup);

  // Bounds for framing the course-select camera.
  const box = new T.Box3().setFromPoints(pts);
  const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());

  helpers.world.add(group);
  return {
    sky, motes, animated, routeGroup, curve, comet, routeMat, beacon,
    center, radius: Math.max(size.x, size.z) * 0.5,
    update(time, camera, screen) {
      sky.position.copy(camera.position);
      sky.material.uniforms.uTime.value = time;
      const a = motes.geometry.attributes.position, seed = motes.userData.seed;
      for (let i = 0; i < seed.length; i++) a.setY(i, seed[i].y + Math.sin(time * seed[i].sp + seed[i].ph) * 0.9);
      a.needsUpdate = true;
      for (const o of animated) {
        if (o.userData.bob) o.position.y = o.userData.bob.base + Math.sin(time * o.userData.bob.speed + o.userData.bob.phase) * 6;
        if (o.userData.smoke) for (const p of o.userData.smoke) {
          const t = (p.userData.t + time * 0.02) % 1;
          p.position.set(Math.sin(t * 9 + p.userData.t * 20) * 30 + t * 140, 380 + t * 520, Math.cos(t * 7) * 20);
          p.scale.setScalar(0.6 + t * 2.4);
        }
      }
      const showRoute = screen === "course";
      routeGroup.visible = showRoute;
      if (showRoute) {
        comet.position.copy(curve.getPointAt((time * 0.06) % 1));
        routeMat.opacity = 0.6 + Math.sin(time * 2.4) * 0.2;
        beacon.material.opacity = 0.25 + Math.sin(time * 3) * 0.1;
      }
    },
  };
}
