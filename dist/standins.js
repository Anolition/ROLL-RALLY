// The stand-ins, built by recolouring the tavern models: Borrak (Gorrak's blue twin) and Peggy (Marigold's cheerful cover).
// Shared by the tavern (counter & booth) and the race portrait (Peggy can take the announcer's mic).
import * as T from "./vendor/three.module.js";
import { createGorrak } from "./gorrak.js";
import { createMarigold, createMarigoldCaller } from "./marigold.js";

export function recolor(model, map, retexture) {
  model.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const c = o.material.color?.getHex();
    if (map[c] !== undefined || (retexture && o.material.map)) {
      o.material = o.material.clone();
      if (map[c] !== undefined) o.material.color.setHex(map[c]);
      if (retexture && o.material.map) o.material.map = retexture();
    }
  });
  return model;
}
const stripeTex = (a, b) => () => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); c.width = 8; c.height = 64; const x = c.getContext?.("2d"); if (!x) return null;
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(0, i * 8, 8, 8); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 4); t.colorSpace = T.SRGBColorSpace; return t;
};
export const BORRAK_COLORS = { 0x6f9a4a: 0x5a7ab8, 0x557a38: 0x46609a, 0x9aba78: 0x8aa8d8, 0xe8dcc0: 0xf4b8cc, 0x5a3418: 0x2a2a3a, 0x1e1814: 0xece4d4 };
export const PEGGY_COLORS = { 0x1c1a22: 0xf4a8c8, 0x2e2a36: 0xfff0a0, 0x6a3aa8: 0x7ad0f0, 0x16141c: 0xf2d27a, 0x2a2a3e: 0x8ab8f0, 0x5a2a6a: 0xff6a8a, 0x8a5ad8: 0x4aa8e8, 0x3a3540: 0xffffff, 0x2a2830: 0xd8c8b0, 0x5a3a6a: 0xe8a050 };
export const makeBorrak = () => { const m = recolor(createGorrak(), BORRAK_COLORS); m.name = "Borrak · counter"; return m; };
export const makePeggyCaller = () => { const m = recolor(createMarigoldCaller(), PEGGY_COLORS, stripeTex("#ffffff", "#ff9ac8")); m.name = "Peggy · on the mic"; return m; };
export const makePeggy = () => { const m = recolor(createMarigold(), PEGGY_COLORS, stripeTex("#ffffff", "#ff9ac8")); m.name = "Peggy · booth"; return m; };
