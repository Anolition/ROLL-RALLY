// Roll & Rally 0.9 — racing feel: elemental ribbon trails, Mario-Kart-style drift sparks,
// landing dust, pickup/hit bursts and speed lines while boosting.
import * as T from "./vendor/three.module.js";
import { glow } from "./world.js";

const TIER_COLORS = [0xffe2b0, 0x5fb4ff, 0xffc23e, 0xd36bff];
export const driftTier = (r) => (r.drift >= 2.1 ? 3 : r.drift >= 1.4 ? 2 : r.drift >= 0.8 ? 1 : 0);

export class Trail {
  constructor(color, n = 22) {
    this.n = n;
    this.points = [];
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    g.setAttribute("aAlpha", new T.BufferAttribute(new Float32Array(n * 2), 1));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.material = new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(color) }, uHot: { value: new T.Color(0xfff1c8) } },
      vertexShader: `attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor, uHot; varying float vA; void main(){ vec3 c = mix(uColor, uHot, vA * vA * 0.6); gl_FragColor = vec4(c * vA * 1.1, vA); }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = "Wisp trail";
    this.tmp = new T.Vector3();
    this.side = new T.Vector3();
  }
  setColor(hex) { this.material.uniforms.uColor.value.setHex(hex); }
  reset() { this.points.length = 0; }
  update(head, camPos, intensity, width) {
    const pts = this.points;
    if (!pts.length || pts[pts.length - 1].distanceToSquared(head) > 0.09) pts.push(head.clone());
    else pts[pts.length - 1].copy(head);
    while (pts.length > this.n) pts.shift();
    const pos = this.mesh.geometry.attributes.position, al = this.mesh.geometry.attributes.aAlpha, m = pts.length;
    for (let i = 0; i < this.n; i++) {
      const j = Math.min(i, m - 1), p = pts[Math.max(0, j)] || head;
      const prev = pts[Math.max(0, j - 1)] || p, next = pts[Math.min(m - 1, j + 1)] || p;
      this.tmp.subVectors(next, prev);
      if (this.tmp.lengthSq() < 1e-6) this.tmp.set(0, 0, 1);
      this.side.subVectors(p, camPos).cross(this.tmp).normalize();
      const t = m > 1 ? j / (m - 1) : 0, w = width * (0.15 + t * 0.85);
      pos.setXYZ(i * 2, p.x + this.side.x * w, p.y + this.side.y * w, p.z + this.side.z * w);
      pos.setXYZ(i * 2 + 1, p.x - this.side.x * w, p.y - this.side.y * w, p.z - this.side.z * w);
      const camFade = Math.min(1, Math.max(0, (p.distanceTo(camPos) - 3) / 5)); // no giant ribbons in the lens
      const a = i < m ? Math.pow(t, 1.4) * intensity * camFade : 0;
      al.setX(i * 2, a);
      al.setX(i * 2 + 1, a);
    }
    pos.needsUpdate = al.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

export class Sparks {
  constructor(max = 900) {
    this.max = max;
    this.cursor = 0;
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.span = new Float32Array(max).fill(1);
    this.grav = new Float32Array(max);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute("aSize", new T.BufferAttribute(new Float32Array(max), 1));
    g.setAttribute("aLife", new T.BufferAttribute(new Float32Array(max), 1));
    this.points = new T.Points(g, new T.ShaderMaterial({
      uniforms: { uMap: { value: glow() }, uScale: { value: 560 } },
      vertexShader: `attribute float aSize, aLife; attribute vec3 color; varying vec3 vC; varying float vL;
        uniform float uScale;
        void main(){ vC = color; vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * uScale * (0.4 + aLife * 0.6) / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying float vL;
        void main(){ float a = texture2D(uMap, gl_PointCoord).a * vL; if (a < 0.01) discard; gl_FragColor = vec4(vC * a * 1.5, a); }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }));
    this.points.frustumCulled = false;
    this.points.name = "Spark pool";
    this.c = new T.Color();
  }
  emit(x, y, z, vx, vy, vz, color, size, life, gravity = 9) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const g = this.points.geometry.attributes;
    g.position.setXYZ(i, x, y, z);
    this.c.setHex(color);
    g.color.setXYZ(i, this.c.r, this.c.g, this.c.b);
    g.aSize.setX(i, size);
    this.vel.set([vx, vy, vz], i * 3);
    this.life[i] = this.span[i] = life;
    this.grav[i] = gravity;
  }
  burst(pos, color, count = 24, speed = 6, size = 0.5, life = 0.7, gravity = 4) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = speed * (0.4 + Math.random() * 0.6);
      this.emit(pos.x, pos.y, pos.z, Math.cos(a) * r * s, Math.abs(u) * s * 0.9 + 1, Math.sin(a) * r * s, color, size * (0.6 + Math.random() * 0.6), life * (0.6 + Math.random() * 0.5), gravity);
    }
  }
  update(dt) {
    const g = this.points.geometry.attributes, p = g.position.array, v = this.vel;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { if (g.aLife.array[i] !== 0) g.aLife.array[i] = 0; continue; }
      this.life[i] -= dt;
      v[i * 3 + 1] -= this.grav[i] * dt;
      const drag = Math.exp(-dt * 2.2);
      v[i * 3] *= drag; v[i * 3 + 2] *= drag;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      g.aLife.array[i] = Math.max(0, this.life[i] / this.span[i]);
    }
    g.position.needsUpdate = g.aLife.needsUpdate = true;
  }
}

export class SpeedLines {
  constructor(count = 28) {
    this.count = count;
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(0.02, 0.02, 2.4),
      new T.MeshBasicMaterial({ color: 0xfff2d2, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false }), count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    this.mesh.name = "Speed lines";
    this.data = Array.from({ length: count }, () => this.spawn({}, true));
    this.d = new T.Object3D();
  }
  spawn(o, anywhere = false) {
    // Spawn on a ring near the edge of the view so streaks stay in the periphery and fly outward.
    const a = Math.random() * Math.PI * 2, r = 0.78 + Math.random() * 0.35, z = anywhere ? 4 + Math.random() * 14 : 18;
    o.x = Math.cos(a) * r * z * 0.95; o.y = Math.sin(a) * r * z * 0.55; o.z = -z;
    return o;
  }
  update(dt, intensity, speed) {
    this.mesh.material.opacity = intensity * 0.32;
    this.mesh.visible = intensity > 0.02;
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.count; i++) {
      const o = this.data[i];
      o.z += dt * (14 + speed * 0.8);
      if (o.z > -1) this.spawn(o);
      this.d.position.set(o.x, o.y, o.z);
      this.d.scale.set(1, 1, 1 + intensity * 2);
      this.d.updateMatrix();
      this.mesh.setMatrixAt(i, this.d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Crackling lightning ribbon between two points (Magic Missile). Re-jagged every frame.
export class Bolt {
  constructor(color = 0xff2a1a, n = 18) {
    this.n = n;
    this.inner = new Trail(0xfff0e8, n);
    this.outer = new Trail(color, n);
    this.group = new T.Group();
    this.group.add(this.outer.mesh, this.inner.mesh);
    this.tmp = new T.Vector3();
  }
  update(from, to, camPos, alpha) {
    this.group.visible = alpha > 0.02;
    if (!this.group.visible) return;
    const pts = [], side = new T.Vector3(), up = new T.Vector3(0, 1, 0), dir = this.tmp.subVectors(to, from);
    side.crossVectors(dir, up).normalize();
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1), env = Math.sin(u * Math.PI);
      pts.push(from.clone().lerp(to, u).addScaledVector(side, (Math.random() - 0.5) * 1.3 * env).add(new T.Vector3(0, (Math.random() - 0.5) * 0.9 * env, 0)));
    }
    for (const [trail, w] of [[this.outer, 0.32], [this.inner, 0.11]]) { trail.points = pts.map((p) => p.clone()); trail.update(pts[pts.length - 1], camPos, alpha, w); }
  }
  dispose() { this.inner.dispose(); this.outer.dispose(); }
}

export { TIER_COLORS };
