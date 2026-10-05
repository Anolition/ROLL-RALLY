import { mkdir, cp, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist/vendor', { recursive: true });
await cp('src', 'dist', { recursive: true });
await cp('node_modules/three/build/three.module.js', 'dist/vendor/three.module.js');
await cp('node_modules/three/build/three.core.js', 'dist/vendor/three.core.js');
await cp('node_modules/three/LICENSE', 'dist/vendor/THREE-LICENSE.txt');
console.log('Built standalone 3D game with bundled Three.js.');
await import('./export-models.mjs');
