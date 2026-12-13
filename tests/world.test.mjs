import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';

test('0.9 world, effects and bloom files ship in the build', async () => {
  for (const file of ['dist/world.js', 'dist/fx.js', 'dist/vendor/jsm/postprocessing/EffectComposer.js', 'dist/vendor/jsm/postprocessing/UnrealBloomPass.js', 'dist/vendor/jsm/postprocessing/OutputPass.js', 'dist/vendor/jsm/shaders/OutputShader.js']) {
    const info = await stat(file);
    assert.ok(info.isFile() && info.size > 0, `${file} is missing from the deployable build`);
  }
  const html = await readFile('dist/index.html', 'utf8');
  assert.match(html, /<script type="importmap">/, 'post-processing addons need the "three" importmap');
  assert.ok(html.indexOf('importmap') < html.indexOf('src="app.js"'), 'importmap must come before the app module');
});

test('every course has a sky palette and the course screen keeps its single CSS authority block', async () => {
  const src = await readFile('src/world.js', 'utf8');
  for (const id of ['wildwood', 'sky', 'ember', 'frost', 'glimmer', 'dune']) assert.match(src, new RegExp(`\\b${id}: \\{`), `missing sky for ${id}`);
  const css = await readFile('src/styles.css', 'utf8');
  assert.equal((css.match(/^\.course-layout \{/gm) || []).length, 1, 'one stylesheet, each block defined once');
  assert.ok(css.length < 90000, 'the rewrite keeps styles.css compact');
});
