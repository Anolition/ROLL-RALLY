// Fold every static mesh under `root` that shares a look (material type, colours, maps, flags) into one mesh.
// Anything under an object in `dynamic` (or flagged userData.dynamic) is left alone so it can keep moving.
import * as T from "./vendor/three.module.js";

export function foldStatic(root, dynamic = new Set()) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  const moving = (o) => { for (let p = o; p && p !== root; p = p.parent) if (dynamic.has(p) || p.userData.dynamic) return true; return false; };
  const groups = new Map(), victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || Array.isArray(o.material) || !o.geometry?.attributes?.position || moving(o)) return;
    const m = o.material, vc = !!m.vertexColors;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (vc && !geo.attributes.color) return;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k) && !(k === "color" && vc)) geo.deleteAttribute(k);
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.flatShading, m.transparent, m.opacity, m.side, m.map?.uuid, m.emissiveMap?.uuid, m.alphaMap?.uuid, vc, m.depthWrite, m.blending].join("|");
    const e = groups.get(key) || { mat: m, geos: [], cast: false, receive: false };
    e.geos.push(geo); e.cast ||= o.castShadow; e.receive ||= o.receiveShadow; groups.set(key, e); victims.push(o);
  });
  for (const o of victims) o.parent.remove(o);
  for (const [, e] of groups) {
    const names = Object.keys(e.geos[0].attributes), total = e.geos.reduce((n, g) => n + g.attributes.position.count, 0), out = new T.BufferGeometry();
    for (const name of names) {
      const size = e.geos[0].attributes[name].itemSize, arr = new Float32Array(total * size);
      let off = 0; for (const g of e.geos) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; g.dispose(); }
      out.setAttribute(name, new T.BufferAttribute(arr, size));
    }
    out.computeBoundingSphere();
    const mesh = new T.Mesh(out, e.mat); mesh.castShadow = e.cast; mesh.receiveShadow = e.receive; mesh.matrixAutoUpdate = false; mesh.userData.merged = true;
    root.add(mesh);
  }
  return { folded: victims.length, meshes: groups.size };
}

// Fold an animated rig (a wisp, Gorrak, Marigold): play its animation through a range of poses, note every part whose
// local transform or visibility ever changes, and merge only the parts that never move — each into the nearest moving
// ancestor, so they still ride along with it. Shader materials (spirit glow) are left as they are.
export function foldRig(root, pose, samples = 14) {
  const objs = [];
  root.traverse((o) => objs.push(o));
  const sig = (o) => { const p = o.position, q = o.quaternion, s = o.scale; return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z].map((v) => v.toFixed(4)).join(",") + o.visible; };
  pose(0.37, 0);
  const base = objs.map(sig), moving = new Set();
  for (let i = 1; i <= samples; i++) { pose(0.37 + i * 0.731, i); objs.forEach((o, k) => { if (sig(o) !== base[k]) moving.add(o); }); }
  pose(0.37, 0);
  root.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  root.traverse((o) => {
    // named parts stay separate (they're addressed by name); shader parts only merge with the very same material
    let hidden = false; for (let q = o; q && q !== root; q = q.parent) if (!q.visible) hidden = true;
    if (!o.isMesh || hidden || o.material?.visible === false || o.name || moving.has(o) || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry?.attributes?.position) return;
    let anchor = o.parent;
    while (anchor !== root && !moving.has(anchor)) anchor = anchor.parent;
    const m = o.material, vc = !!m.vertexColors;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (vc && !geo.attributes.color) return;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(k) && !(k === "color" && vc)) geo.deleteAttribute(k);
    geo.applyMatrix4(new T.Matrix4().copy(anchor.matrixWorld).invert().multiply(o.matrixWorld));
    const key = anchor.uuid + "|" + m.uuid;
    const e = groups.get(key) || { anchor, mat: m, geos: [], cast: false, receive: false };
    e.geos.push(geo); e.cast ||= o.castShadow; e.receive ||= o.receiveShadow; groups.set(key, e); victims.push(o);
  });
  for (const o of victims) o.parent?.remove(o);
  for (const [, e] of groups) {
    const names = Object.keys(e.geos[0].attributes), total = e.geos.reduce((n, g) => n + g.attributes.position.count, 0), out = new T.BufferGeometry();
    for (const name of names) {
      const size = e.geos[0].attributes[name].itemSize, arr = new Float32Array(total * size);
      let off = 0; for (const g of e.geos) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; g.dispose(); }
      out.setAttribute(name, new T.BufferAttribute(arr, size));
    }
    out.computeBoundingSphere();
    const mesh = new T.Mesh(out, e.mat); mesh.castShadow = e.cast; mesh.receiveShadow = e.receive; mesh.userData.merged = true;
    e.anchor.add(mesh);
  }
  return { folded: victims.length, meshes: groups.size };
}
