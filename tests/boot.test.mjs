import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';

test('production build includes the app modules, renderer, and generated models needed to leave the loader',async()=>{
 for(const file of ['dist/app.js','dist/core.js','dist/scene.js','dist/audio.js','dist/dice.js','dist/models.js','dist/vendor/three.module.js','dist/vendor/three.core.js','dist/wisps.js','dist/gerald.js','dist/tavern.js','dist/setpieces.js','dist/gorrak.js','dist/marigold.js','dist/fold.js','dist/exterior.js','dist/lines.js','dist/fonts/fredoka-latin-600-normal.woff2','dist/fonts/grenze-gotisch-latin-900-normal.woff2','dist/models/stone-gateway.glb']){
  const info=await stat(file);assert.ok(info.isFile()&&info.size>0,`${file} is missing from the deployable build`);
 }
 const html=await readFile('dist/index.html','utf8');assert.match(html,/<script type="module" src="app\.js"><\/script>/);
 assert.match(html,/id="wizard-canvas"/);assert.match(html,/id="course-preview-route"/);assert.match(html,/Selected race map preview/);
});

test('loader has a visible recovery path when a module fails or startup stalls',async()=>{
 const html=await readFile('src/index.html','utf8');
 assert.match(html,/__RALLY_FAIL_BOOT__/);
 assert.match(html,/__RALLY_BOOT_FAILED__/);
 assert.match(html,/16000/);
 assert.match(html,/game files did not all arrive/i);
});
