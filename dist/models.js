// Scenery props for the race courses. Wisps live in wisps.js and Gerald in gerald.js.
import * as T from "./vendor/three.module.js";
export { createWisp, animateWisp, tickWisps } from "./wisps.js";
export { createWizard, animateWizard } from "./gerald.js";
const gold = new T.MeshStandardMaterial({ color: 0xd8b16b, metalness: 0.65, roughness: 0.35 });
const dark = new T.MeshStandardMaterial({ color: 0x19333a, roughness: 0.55 });
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function createArch(accent = 0xe9b965) {
  const g = new T.Group();
  g.name = "Rally stone gateway";
  const stone = new T.MeshStandardMaterial({ color: 0x969285, roughness: 0.94 });
  for (const sign of [-1, 1]) {
    g.add(mesh(new T.BoxGeometry(1.7, 7, 1.8), stone, sign * 7, 3.5, 0));
    g.add(mesh(new T.BoxGeometry(2.3, 0.5, 2.2), gold, sign * 7, 6.6, 0));
  }
  g.add(mesh(new T.BoxGeometry(15.8, 1.2, 1.8), stone, 0, 7.6, 0));
  for (let i = -5; i <= 5; i += 2) {
    const banner = mesh(
      new T.BoxGeometry(0.8, 1.5, 0.1),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.2 }),
      i,
      6.4,
      0.95,
    );
    g.add(banner);
  }
  return g;
}
export function createCrystal(color = 0x65d6ff) {
  const g = new T.Group();
  g.name = "Arcane crystal";
  const mat = new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.2,
  });
  g.add(mesh(new T.OctahedronGeometry(1, 0), mat, 0, 1, 0));
  return g;
}
export function createTower(accent = 0xe9b965, roofColor = 0x3a5d62, height = 25) {
  const g = new T.Group();
  g.name = "Lanternwatch tower";
  const stone = new T.MeshStandardMaterial({ color: 0xb0aaa0, roughness: 0.9 });
  g.add(mesh(new T.CylinderGeometry(3, 3.6, height, 8), stone, 0, height / 2, 0));
  g.add(
    mesh(
      new T.ConeGeometry(4.1, 8, 8),
      new T.MeshStandardMaterial({ color: roofColor, roughness: 0.8 }),
      0,
      height + 4,
      0,
    ),
  );
  for (let j = 0; j < 4; j++) {
    const window = mesh(
      new T.BoxGeometry(0.7, 1.7, 0.1),
      new T.MeshBasicMaterial({ color: accent }),
      Math.sin((j * Math.PI) / 2) * 3.05,
      height * 0.65,
      Math.cos((j * Math.PI) / 2) * 3.05,
    );
    window.rotation.y = (j * Math.PI) / 2;
    g.add(window);
  }
  return g;
}
export function createTree() {
  const g = new T.Group();
  g.name = "Lanternwood pine";
  const wood = new T.MeshStandardMaterial({ color: 0x56453a, roughness: 1 }),
    leaf = new T.MeshStandardMaterial({ color: 0x315c35, roughness: 1, flatShading: true });
  g.add(mesh(new T.CylinderGeometry(0.3, 0.55, 7, 5), wood, 0, 3.5, 0));
  g.add(mesh(new T.ConeGeometry(4, 9, 7), leaf, 0, 8, 0));
  g.add(mesh(new T.ConeGeometry(3, 7, 7), leaf, 0, 11, 0));
  return g;
}
export function createLantern(accent = 0xe9b965) {
  const g = new T.Group();
  g.name = "Arcane track lantern";
  g.add(mesh(new T.CylinderGeometry(0.08, 0.12, 3.5, 6), dark, 0, 1.7, 0));
  g.add(
    mesh(
      new T.OctahedronGeometry(0.43),
      new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.4 }),
      0,
      3.7,
      0,
    ),
  );
  return g;
}

export function createHouse(accent = 0xe9b965) {
  const g = new T.Group();
  g.name = "Timbered roadside cottage";
  const plaster = new T.MeshStandardMaterial({ color: 0xc7b38a, roughness: 1 }),
    wood = new T.MeshStandardMaterial({ color: 0x49392b, roughness: 1 });
  g.add(mesh(new T.BoxGeometry(7, 6, 6), plaster, 0, 3, 0));
  const roof = mesh(new T.ConeGeometry(6, 4, 4), wood, 0, 8, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  for (const x of [-3.4, 0, 3.4]) g.add(mesh(new T.BoxGeometry(0.2, 6, 0.2), wood, x, 3, 3.05));
  for (const y of [1, 3.5, 5.8]) g.add(mesh(new T.BoxGeometry(7, 0.2, 0.2), wood, 0, y, 3.05));
  g.add(mesh(new T.BoxGeometry(1.3, 2.4, 0.2), wood, 0, 1.2, 3.1));
  for (const x of [-2, 2])
    g.add(
      mesh(
        new T.BoxGeometry(0.9, 1.2, 0.12),
        new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4 }),
        x,
        4.4,
        3.12,
      ),
    );
  g.add(mesh(new T.BoxGeometry(0.8, 3, 0.8), wood, 2.5, 8, -1));
  return g;
}
export function createBulwark(accent) {
  const g = createTower(accent, 0x464d46, 16);
  g.name = "Castle bulwark";
  const stone = new T.MeshStandardMaterial({ color: 0x8d8979, roughness: 1 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.add(mesh(new T.BoxGeometry(1, 1.5, 1), stone, Math.sin(a) * 3, 16, Math.cos(a) * 3));
  }
  return g;
}
