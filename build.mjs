import { mkdir, cp, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist/vendor', { recursive: true });
await cp('src', 'dist', { recursive: true });
await cp('node_modules/three/build/three.module.js', 'dist/vendor/three.module.js');
await cp('node_modules/three/build/three.core.js', 'dist/vendor/three.core.js');
// Only the post-processing files the bloom pipeline needs (they import 'three' via the importmap in index.html).
for (const file of ['postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js', 'postprocessing/Pass.js', 'postprocessing/ShaderPass.js', 'postprocessing/MaskPass.js', 'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js'])
  await cp(`node_modules/three/examples/jsm/${file}`, `dist/vendor/jsm/${file}`);
await cp('node_modules/three/LICENSE', 'dist/vendor/THREE-LICENSE.txt');
console.log('Built standalone 3D game with bundled Three.js.');
await import('./export-models.mjs');
